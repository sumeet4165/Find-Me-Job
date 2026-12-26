package com.sumeet.portal;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

import static org.springframework.http.HttpStatus.*;

@Component
@org.springframework.context.annotation.Profile("!ai & !notification")
class Store {
    private final JdbcTemplate db;
    private final JsonMapper json = new JsonMapper();

    Store(JdbcTemplate db, org.springframework.transaction.support.TransactionTemplate transactions) {
        this.db = db;
        transactions.executeWithoutResult(tx -> {
            db.execute("select pg_advisory_xact_lock(172910)");
            db.execute("""
            create table if not exists records (
                id bigint generated always as identity primary key,
                kind text not null, owner_id bigint not null, ref text,
                body jsonb not null, created timestamptz default now(),
                unique(kind,owner_id,ref))
            """);
        });
    }

    record Item(long id, long owner, String created, Map<String,Object> data) {
        String text(String key) { return Objects.toString(data.get(key),""); }
        void check(long uid) {
            if (owner != uid) throw new ResponseStatusException(FORBIDDEN);
        }
    }

    List<Item> list(String kind, Long owner) {
        return com.sumeet.trace.Flow.db("SELECT "+kind,()->db.query("select * from records where kind=? and owner_id=coalesce(?,owner_id) order by id desc",
            (rs,i) -> new Item(rs.getLong("id"),rs.getLong("owner_id"),rs.getString("created"),
                json.readValue(rs.getString("body"),Map.class)),kind,owner));
    }

    Item get(String kind,long id) {
        return com.sumeet.trace.Flow.db("SELECT "+kind,()->db.query("select * from records where kind=? and id=?",
            (rs,i) -> new Item(id,rs.getLong("owner_id"),rs.getString("created"),
                json.readValue(rs.getString("body"),Map.class)),kind,id)
            .stream().findFirst().orElseThrow(()->new ResponseStatusException(NOT_FOUND)));
    }

    Item add(String kind,long owner,String ref,Map<String,Object> data) {
        Long id = com.sumeet.trace.Flow.db("INSERT "+kind,()->db.queryForObject("insert into records(kind,owner_id,ref,body) values (?,?,?,?::jsonb) returning id",
            Long.class,kind,owner,ref,json.writeValueAsString(data)));
        return get(kind,id);
    }

    Item locked(String kind,long id) {
        db.queryForList("select id from records where kind=? and id=? for update",kind,id);
        return get(kind,id);
    }

    Item update(String kind,long id,Map<String,Object> data) {
        com.sumeet.trace.Flow.db("UPDATE "+kind,()->db.update("update records set body=?::jsonb where kind=? and id=?",json.writeValueAsString(data),kind,id));
        return get(kind,id);
    }

    void delete(String kind,long id) {
        db.update("delete from records where kind=? and id=?",kind,id);
    }

    static void validateFields(Map<String,Object> data, String keys) {
        var allowed = Set.of(keys.split(" "));
        for (var entry : data.entrySet()) {
            var value = entry.getValue();
            if (!allowed.contains(entry.getKey()) || !(value instanceof String || value instanceof Number || value instanceof Boolean)
                    || value.toString().length() > (entry.getKey().equals("logo")?180000:20000)) {
                throw new ResponseStatusException(BAD_REQUEST, "Invalid field " + entry.getKey());
            }
        }
    }

    static String required(Map<String,Object> body,String key) {
        if (!(body.get(key) instanceof String s) || s.isBlank() || s.length()>20000)
            throw new ResponseStatusException(BAD_REQUEST,"Invalid "+key);
        return s.strip();
    }
}
