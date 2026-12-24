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
    private final KafkaTemplate<String,String> kafka;
    @Value("${EVENTS:false}") boolean events;

    Applications(Store db, Session session, KafkaTemplate<String,String> kafka){
        this.db=db;
        this.session=session;
        this.kafka=kafka;
    }

    record Apply(long jobId,long resumeId,String cover,String additional){}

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
        var data=new HashMap<String,Object>();
        data.put("jobId",job.id());
        data.put("employer",job.owner());
        data.put("title",job.text("title"));
        data.put("company",job.text("company"));
        data.put("name",session.user().fullName());
        data.put("email",session.user().email());
        data.put("resume",resume.data());
        data.put("cover",form.cover());
        data.put("additional",form.additional());
        data.put("status","Submitted");
        Item item=db.add("application",uid,""+job.id(),data);
        notifyApplicant(item);
        return item;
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

    @PutMapping("/{id}/{status}")
    Item change(@PathVariable long id,@PathVariable String status){
        var item=managed(id);
        if(!Set.of("Reviewing","Shortlisted","Interview","Rejected","Hired").contains(status))
            throw new ResponseStatusException(BAD_REQUEST);
        item.data().put("status",status);
        var saved=db.update("application",id,item.data());
        notifyApplicant(saved);
        return saved;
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
        if(events) kafka.send("application-events",""+item.id(),item.text("email")+"\n"+item.text("status")+"\n"+item.text("title"));
    }
}
