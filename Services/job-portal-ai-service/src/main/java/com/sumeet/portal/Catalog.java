package com.sumeet.portal;

import java.util.*;
import java.time.LocalDate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.beans.factory.annotation.Value;
import static com.sumeet.portal.Store.Item;

@Component
class Catalog {
    final JdbcTemplate db;
    final LocalEmbedding embedding=new LocalEmbedding();
    private final RestClient http=RestClient.builder().requestInterceptor(com.sumeet.trace.Flow.client()).build();
    private final String jobs,companies;

    Catalog(JdbcTemplate db,@Value("${JOBS:http://localhost:5002}")String jobs,
            @Value("${COMPANIES:http://localhost:5002}")String companies){
        this.db=db;this.jobs=jobs;this.companies=companies;
        db.execute("CREATE EXTENSION IF NOT EXISTS vector");
        db.execute("CREATE TABLE IF NOT EXISTS job_vectors(id bigint primary key, content text, features vector(1024))");
    }
    record Opening(long id,String title,String company,String skills,String location,String mode,String level,String salary,long maximum){
        String context(){return String.join(" ",title,skills,location,mode,level);}
        static Opening from(Item j){
            return new Opening(j.id(),j.text("title"),j.text("company"),j.text("skills"),j.text("location"),
                j.text("mode"),j.text("level"),j.text("salary"),j.text("salaryMax").matches("[0-9]{1,12}")?Long.parseLong(j.text("salaryMax")):0);
        }
    }
    List<Opening> active(){
        Set<String> enabled=new HashSet<>();
        for(Item c:http.get().uri(companies+"/companies").retrieve().body(Item[].class))
            if(Boolean.TRUE.equals(c.data().get("active")))enabled.add(""+c.id());
        return Arrays.stream(http.get().uri(jobs+"/jobs").retrieve().body(Item[].class))
            .filter(j->enabled.contains(j.text("companyId"))&&!Set.of("Draft","Closed").contains(j.text("status")))
            .filter(j->j.text("deadline").isEmpty()||j.text("deadline").compareTo(LocalDate.now().toString())>=0)
            .map(Opening::from).toList();
    }
    void index(Opening job){
        String text=job.context();
        db.update("INSERT INTO job_vectors VALUES(?,?,?::vector) ON CONFLICT(id) DO UPDATE SET content=excluded.content,features=excluded.features WHERE job_vectors.content IS DISTINCT FROM excluded.content",
            job.id(),text,Arrays.toString(embedding.embed(text)));
    }
    List<Opening> find(String query,String city,String mode,long minimum,Set<Long> exclude){
        return nearest(Arrays.toString(embedding.embed(query)),city,mode,minimum,exclude);
    }
    List<Opening> nearest(String vector,String city,String mode,long minimum,Set<Long> exclude){
        List<Opening> current=active();
        Map<Long,String> indexed=new HashMap<>();
        db.query("SELECT id,content FROM job_vectors",rs->{indexed.put(rs.getLong(1),rs.getString(2));});
        Map<Long,Opening> allowed=new HashMap<>();
        for(var j:current){
            if(!j.context().equals(indexed.get(j.id())))index(j);
            if(!exclude.contains(j.id())&&j.maximum()>=minimum&&
                j.location().toLowerCase(Locale.ROOT).contains(city.toLowerCase(Locale.ROOT))&&
                (mode.isBlank()||mode.equalsIgnoreCase(j.mode())))allowed.put(j.id(),j);
        }
        return db.queryForList("SELECT id FROM job_vectors ORDER BY features <=> ?::vector,id DESC",Long.class,
            vector).stream().map(allowed::get).filter(Objects::nonNull).limit(5).toList();
    }
}
