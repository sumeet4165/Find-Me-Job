package com.sumeet.portal;

import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import static com.sumeet.portal.Store.*;

@RestController
@Profile({"company","local"})
@RequestMapping("/companies")
class Companies {
    private final Store db;
    private final Session session;
    Companies(Store db,Session session){this.db=db;this.session=session;}

    @GetMapping List<Item> list(){return db.list("company",null);}
    @GetMapping("/{id}") Item one(@PathVariable long id){return db.get("company",id);}

    @PostMapping Item create(@RequestBody Map<String,Object> body){
        long owner=session.require("EMPLOYER");
        validateFields(body,"name website industry location about active logo");
        required(body,"name");
        body.put("active",true);
        return db.add("company",owner,"profile",body);
    }

    @PutMapping("/{id}") Item edit(@PathVariable long id,@RequestBody Map<String,Object> body){
        var company=one(id);
        if(session.admin()){
            if(!(body.get("active") instanceof Boolean)) throw new ResponseStatusException(BAD_REQUEST);
            company.data().put("active",body.get("active"));
            return db.update("company",id,company.data());
        }
        company.check(session.require("EMPLOYER"));
        validateFields(body,"name website industry location about active logo");
        required(body,"name");
        body.put("active",company.data().get("active"));
        return db.update("company",id,body);
    }
}
