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

    @PostMapping Item create(@RequestBody Map<String,Object> data){
        data.put("primary",mine().isEmpty());
        return db.add("resume",session.user().id(),null,score(data));
    }

    @PutMapping("/{id}") Item edit(@PathVariable long id,@RequestBody Map<String,Object> data){
        data.put("primary",one(id).data().get("primary"));
        return db.update("resume",id,score(data));
    }

    private Map<String,Object> score(Map<String,Object> data){
        validateFields(data,"name contact summary experience education skills projects languages certifications awards primary score");
        required(data,"name");
        var fields=List.of("name","contact","summary","experience","education","skills","projects","languages","certifications","awards");
        data.put("score",10*fields.stream().filter(k->!Objects.toString(data.get(k),"").isBlank()).count());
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
