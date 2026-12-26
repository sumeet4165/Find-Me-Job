package com.sumeet.portal;

import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import static com.sumeet.portal.Store.*;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;

@RestController
@Profile({"application","local"})
@RequestMapping("/applications")
class Applications {
    private final Store db;
    private final Session session;
    private final Documents files;
    private final KafkaTemplate<String,String> kafka;
    @Value("${EVENTS:false}") boolean events;

    Applications(Store db, Session session, Documents files, KafkaTemplate<String,String> kafka){
        this.db=db;
        this.session=session;
        this.files=files;
        this.kafka=kafka;
    }

    record Apply(long jobId,long resumeId,String cover,String additional,String expectedSalary,String availableFrom){}

    @org.springframework.transaction.annotation.Transactional
    @PostMapping Item submit(@RequestBody Apply form){
        long uid=session.require("JOB_SEEKER");
        Item job=session.fetch("JOBS","jobs",form.jobId());
        if("Closed".equals(job.text("status")) || (!job.text("deadline").isBlank() &&
                java.time.LocalDate.parse(job.text("deadline")).isBefore(java.time.LocalDate.now())))
            throw new ResponseStatusException(CONFLICT,"Applications closed");
        Item company=session.fetch("COMPANIES","companies",Long.parseLong(job.text("companyId")));
        if(!Boolean.TRUE.equals(company.data().get("active"))) throw new ResponseStatusException(CONFLICT);
        Item resume=session.fetch("RESUMES","resumes",form.resumeId());
        resume.check(uid);
        if(form.expectedSalary()!=null && !form.expectedSalary().isBlank() && Long.parseLong(form.expectedSalary())<0)
            throw new ResponseStatusException(BAD_REQUEST);
        if(form.availableFrom()!=null && !form.availableFrom().isBlank()) java.time.LocalDate.parse(form.availableFrom());
        var data=new HashMap<String,Object>();
        data.put("jobId",job.id());
        data.put("employer",job.owner());
        data.put("title",job.text("title"));
        data.put("company",job.text("company"));
        data.put("name",session.user().fullName());
        data.put("email",session.user().email());
        var snapshot=new HashMap<>(resume.data());
        snapshot.remove("shareId");
        snapshot.remove("feedback");
        data.put("resume",snapshot);
        data.put("expectedSalary",form.expectedSalary());
        data.put("availableFrom",form.availableFrom());
        data.put("history",List.of(stamp("Submitted","")));
        data.put("cover",form.cover());
        data.put("additional",form.additional());
        data.put("status","Submitted");
        Item item=db.add("application",uid,""+job.id(),data);
        if(snapshot.containsKey("fileName")) files.save(item.id(),session.resumeDocument(form.resumeId()));
        alert(job.owner(),"New applicant for "+job.text("title"));
        alert(uid,"Applied for "+job.text("title"));
        notifyApplicant(item);
        return item;
    }

    @GetMapping("/{id}/document")
    org.springframework.http.ResponseEntity<byte[]> document(@PathVariable long id){
        Item item=db.get("application",id);
        if(item.owner()!=session.user().id()) managed(id);
        var snapshot=(Map<?,?>)item.data().get("resume");
        return files.download(id,Objects.toString(snapshot.get("fileName"),""));
    }

    @GetMapping("/counts") Map<String,Long> counts(){
        return db.list("application",null).stream()
            .filter(i->!"Withdrawn".equals(i.text("status")))
            .collect(java.util.stream.Collectors.groupingBy(i->i.text("jobId"),java.util.stream.Collectors.counting()));
    }

    @GetMapping List<Item> list(){
        long uid=session.require("EMPLOYER","JOB_SEEKER","ADMIN");
        if(session.admin()) return db.list("application",null);
        if(session.user().role().equals("ROLE_JOB_SEEKER")) return db.list("application",uid);
        return db.list("application",null).stream().filter(i->i.text("employer").equals(""+uid)).toList();
    }

    private Item managed(long id){
        long uid=session.require("EMPLOYER");
        Item item=db.get("application",id);
        if(!item.text("employer").equals(""+uid)) throw new ResponseStatusException(FORBIDDEN);
        return item;
    }

    private Map<String,String> stamp(String status,String interview){
        return Map.of("status",status,"at",java.time.Instant.now().toString(),"interview",interview);
    }

    private void alert(long owner,String text){
        db.add("alert",owner,null,Map.of("message",text,"seen",false));
    }

    @GetMapping("/alerts") List<Item> alerts(){
        return db.list("alert",session.user().id());
    }

    @PutMapping("/alerts/read") void read(){
        for(Item a:alerts()){
            a.data().put("seen",true);
            db.update("alert",a.id(),a.data());
        }
    }

    @org.springframework.transaction.annotation.Transactional
    @PutMapping("/{id}/{status}")
    Item change(@PathVariable long id,@PathVariable String status,
                @RequestBody(required=false) Map<String,String> input){
        Item item=db.locked("application",id);
        if(status.equals("Withdrawn")) item.check(session.require("JOB_SEEKER"));
        else {
            managed(id);
            if(!Set.of("Reviewing","Shortlisted","Interview","Rejected","Hired").contains(status))
                throw new ResponseStatusException(BAD_REQUEST);
        }
        if(Set.of("Withdrawn","Hired","Rejected").contains(item.text("status")))
            throw new ResponseStatusException(CONFLICT,"Application is closed");
        var info=input==null?Map.<String,String>of():input;
        String time=status.equals("Interview")?info.getOrDefault("interview",""):"";
        // The row lock above serializes retries, including clicks from other tabs.
        if(status.equals(item.text("status")) && time.equals(item.text("interview"))) return item;
        if(!time.isBlank() && !java.time.Instant.parse(time).isAfter(java.time.Instant.now()))
            throw new ResponseStatusException(BAD_REQUEST,"Choose a future interview time");
        var history=new ArrayList<Object>();
        if(item.data().get("history") instanceof List<?> old) history.addAll(old);
        else history.add(Map.of("status",item.text("status"),"at",item.created()));
        history.add(stamp(status,time));
        item.data().put("history",history);
        item.data().put("status",status);
        item.data().put("interview",time);
        if(!status.equals("Withdrawn") && !info.getOrDefault("note","").isBlank())
            addNote(id,Map.of("text",info.get("note")));
        var saved=db.update("application",id,item.data());
        long recipient=status.equals("Withdrawn")?Long.parseLong(item.text("employer")):item.owner();
        alert(recipient,item.text("title")+" · "+status+" "+time);
        notifyApplicant(saved);
        return saved;
    }

    @PutMapping("/{id}/review/evidence")
    Item review(@PathVariable long id,@RequestBody Map<String,Object> body){
        managed(id);
        var existing=db.list("evidence",id);
        var data=Map.<String,Object>of("summary",required(body,"summary"));
        return existing.isEmpty()?db.add("evidence",id,"report",data):db.update("evidence",existing.getFirst().id(),data);
    }

    @GetMapping("/reviews")
    List<Item> reviews(){
        session.require("EMPLOYER");
        var ids=list().stream().map(Item::id).collect(java.util.stream.Collectors.toSet());
        return db.list("evidence",null).stream().filter(e->ids.contains(e.owner())).toList();
    }

    @PostMapping("/{id}/notes")
    Item addNote(@PathVariable long id,@RequestBody Map<String,Object> body){
        managed(id);
        return db.add("note",id,null,Map.of("text",required(body,"text")));
    }

    @GetMapping("/{id}/notes")
    List<Item> notes(@PathVariable long id){
        managed(id);
        return db.list("note",id);
    }

    private void notifyApplicant(Item item){
        if(events) com.sumeet.trace.Messaging.send(kafka,"application-events",""+item.id(),item.text("email")+"\n"+item.text("status")+"\n"+item.text("title")+" "+item.text("interview"));
    }
}
