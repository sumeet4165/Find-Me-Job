package com.sumeet.portal;

import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;

/** Each service stores its own copy, separate from the JSON returned by list endpoints. */
@Component
@Profile({"resume","application","local"})
class Documents {
    private final JdbcTemplate db;

    Documents(JdbcTemplate db, Store store) {
        this.db=db;
        db.execute("""
            create table if not exists resume_documents (
                record_id bigint primary key references records(id) on delete cascade,
                content bytea not null check(octet_length(content) between 1 and 5242880))
            """);
    }

    void save(long recordId,byte[] content){
        db.update("insert into resume_documents values(?,?)",recordId,content);
    }

    ResponseEntity<byte[]> download(long recordId,String fileName){
        if(fileName.isBlank()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        byte[] bytes=db.query("select content from resume_documents where record_id=?",
            (rs,i)->rs.getBytes(1),recordId).stream().findFirst()
            .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        return ResponseEntity.ok()
            .header("Content-Disposition",ContentDisposition.attachment().filename(fileName, StandardCharsets.UTF_8).build().toString())
            .header("X-Content-Type-Options","nosniff")
            .cacheControl(CacheControl.noStore())
            .contentType(MediaType.APPLICATION_OCTET_STREAM).body(bytes);
    }
}
