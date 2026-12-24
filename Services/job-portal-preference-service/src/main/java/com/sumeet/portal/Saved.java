package com.sumeet.portal;

import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import static com.sumeet.portal.Store.*;

@RestController
@Profile({"preference","local"})
@RequestMapping("/saved")
class Saved {
    private final Store db;
    private final Session session;
    Saved(Store db,Session session){this.db=db;this.session=session;}

    @GetMapping List<Item> saved(){return db.list("saved",session.require("JOB_SEEKER"));}

    @PostMapping("/{jobId}") Item save(@PathVariable long jobId){
        long owner=session.require("JOB_SEEKER");
        session.fetch("JOBS","jobs",jobId);
        return db.add("saved",owner,""+jobId,Map.of("jobId",jobId));
    }

    @DeleteMapping("/{id}") void remove(@PathVariable long id){
        db.get("saved",id).check(session.require("JOB_SEEKER"));
        db.delete("saved",id);
    }
}
