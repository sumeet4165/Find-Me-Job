package com.sumeet.portal;

import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import static com.sumeet.portal.Store.*;

@RestController
@Profile({"job","local"})
class Jobs {
    private final Store db;
    private final Session session;
    Jobs(Store db,Session session){this.db=db;this.session=session;}

    @GetMapping("/jobs")
    List<Item> list(@RequestParam(defaultValue="") String q,@RequestParam(defaultValue="") String location,
                    @RequestParam(defaultValue="") String mode,@RequestParam(defaultValue="") String category){
        return db.list("job",null).stream()
            .filter(i->i.data().values().toString().toLowerCase().contains(q.toLowerCase()))
            .filter(i->i.text("location").toLowerCase().contains(location.toLowerCase()))
            .filter(i->mode.isBlank()||mode.equals(i.text("mode")))
            .filter(i->category.isBlank()||category.equals(i.text("category"))).toList();
    }

    @GetMapping("/jobs/{id}") Item one(@PathVariable long id){return db.get("job",id);}

    @PostMapping("/jobs")
    Item create(@RequestBody Map<String,Object> body){
        return db.add("job",session.require("EMPLOYER"),null,validate(body));
    }

    @PutMapping("/jobs/{id}")
    Item edit(@PathVariable long id,@RequestBody Map<String,Object> body){
        one(id).check(session.require("EMPLOYER"));
        return db.update("job",id,validate(body));
    }

    private Map<String,Object> validate(Map<String,Object> body){
        validateFields(body,"title description companyId company location mode type level skills tags salary openings deadline category status");
        String date = Objects.toString(body.get("deadline"),"");
        if (!date.isBlank()) java.time.LocalDate.parse(date);
        if (!Objects.toString(body.get("openings"),"").isBlank() && Integer.parseInt(body.get("openings").toString()) < 1)
            throw new ResponseStatusException(BAD_REQUEST, "Specify a positive number of openings");
        required(body,"title");
        required(body,"description");
        long companyId=Long.parseLong(Objects.toString(body.get("companyId"),""));
        Item company=session.fetch("COMPANIES","companies",companyId);
        company.check(session.user().id());
        if(!Boolean.TRUE.equals(company.data().get("active"))) throw new ResponseStatusException(FORBIDDEN);
        body.put("company",company.text("name"));
        return body;
    }

    @GetMapping("/metadata") List<Item> metadata(){return db.list("metadata",null);}

    @PostMapping("/metadata")
    Item metadata(@RequestBody Map<String,Object> body){
        session.require("ADMIN");
        validateFields(body,"name type");
        String type=required(body,"type");
        if(!Set.of("category","tag","skill").contains(type)) throw new ResponseStatusException(BAD_REQUEST);
        return db.add("metadata",0,type+":"+required(body,"name").toLowerCase(),body);
    }

    @DeleteMapping("/metadata/{id}")
    void remove(@PathVariable long id){
        session.require("ADMIN");
        db.delete("metadata",id);
    }
}
