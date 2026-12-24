package com.sumeet.portal;

import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import static com.sumeet.portal.Store.*;

@RestController
@RequestMapping("/resumes")
@Profile({"resume","local"})
class Resumes {
    private final Store db;
    private final Session session;
    Resumes(Store db,Session session){this.db=db;this.session=session;}

    @GetMapping List<Item> mine(){return db.list("resume",session.require("JOB_SEEKER"));}

    @GetMapping("/{id}") Item one(@PathVariable long id){
        Item r=db.get("resume",id);
        r.check(session.require("JOB_SEEKER"));
        return r;
    }

    @GetMapping("/public/{token}")
    Map<String,Object> shared(@PathVariable UUID token){
        var item=db.list("resume",null).stream().filter(r->token.toString().equals(r.text("shareId")))
            .findFirst().orElseThrow(()->new ResponseStatusException(NOT_FOUND));
        var data=new HashMap<>(item.data());
        data.remove("shareId");
        return data;
    }

    @PutMapping("/{id}/visibility/{visible}")
    Item visibility(@PathVariable long id,@PathVariable boolean visible){
        var r=one(id);
        if(r.data().containsKey("fileName")) throw new ResponseStatusException(BAD_REQUEST,"File resumes are private");
        if(visible) r.data().put("shareId",UUID.randomUUID().toString());
        else r.data().remove("shareId");
        return db.update("resume",id,r.data());
    }

    @PostMapping Item create(@RequestBody Map<String,Object> data){
        data.remove("shareId");
        data.put("primary",mine().isEmpty());
        return db.add("resume",session.user().id(),null,score(data));
    }

    @PutMapping("/{id}") Item edit(@PathVariable long id,@RequestBody Map<String,Object> data){
        var previous=one(id);
        if(previous.data().containsKey("fileName")) throw new ResponseStatusException(BAD_REQUEST,"Upload a new version instead");
        data.remove("shareId");
        if(!previous.text("shareId").isEmpty()) data.put("shareId",previous.text("shareId"));
        data.put("primary",previous.data().get("primary"));
        return db.update("resume",id,score(data));
    }

    private Map<String,Object> score(Map<String,Object> data){
        Set<String> sections=Set.of("experience","education","skills","projects","languages","certifications","awards");
        var flat=new HashMap<>(data);
        for(String section:sections){
            if(data.get(section) instanceof List<?> rows){
                if(rows.size()>80) throw new ResponseStatusException(BAD_REQUEST);
                for(Object row:rows){
                    if(!(row instanceof Map<?,?> fields) || fields.size()>8 ||
                        fields.values().stream().anyMatch(x->!(x instanceof String s) || s.length()>4000))
                        throw new ResponseStatusException(BAD_REQUEST);
                }
                flat.remove(section);
            }
        }
        validateFields(flat,"shareId template fullName phone city website headline name contact summary experience education skills projects languages certifications awards primary score");
        required(data,"name");
        var fields=List.of("name","contact","summary","experience","education","skills","projects","languages","certifications","awards");
        data.put("score",10*fields.stream().filter(k->data.get(k) instanceof List<?> rows ?
            rows.stream().anyMatch(row->((Map<?,?>)row).values().stream().anyMatch(v->!v.toString().isBlank())) :
            !Objects.toString(data.get(k),"").isBlank()).count());
        return data;
    }

    @org.springframework.transaction.annotation.Transactional
    @PutMapping("/{id}/default") void select(@PathVariable long id){
        one(id);
        for(var r:mine()){
            r.data().put("primary",r.id()==id);
            db.update("resume",r.id(),r.data());
        }
    }

    @DeleteMapping("/{id}") void delete(@PathVariable long id){
        boolean primary=Boolean.TRUE.equals(one(id).data().get("primary"));
        db.delete("resume",id);
        if(primary&&!mine().isEmpty()) select(mine().getFirst().id());
    }
}
