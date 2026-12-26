package com.sumeet.portal;

import java.util.*;
import java.time.Duration;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.config.TopicBuilder;
import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@EnableScheduling
@RestController
class IndexWorker {
    private boolean firstScan=true;
    private final KafkaTemplate<String,String> kafka;
    private final Session session;
    private final Catalog catalog;
    private final Budget budget;
    IndexWorker(KafkaTemplate<String,String> kafka,Session session,Catalog catalog,Budget budget){
        this.kafka=kafka;this.session=session;this.catalog=catalog;this.budget=budget;
    }
    static final String TOPIC="portal-local-index-v1";
    @Bean NewTopic indexTopic(){return TopicBuilder.name(TOPIC).partitions(1).replicas(1).build();}

    // Detect new, changed and removed public listings, including edits while the service was down.
    @Scheduled(initialDelay=12000,fixedDelay=90000)
    void reconcile(){
        catalog.db.update("DELETE FROM conversations WHERE updated<now()-interval '7 days'");
        var indexed=new HashMap<Long,String>();
        catalog.db.query("SELECT id,content FROM job_vectors",r->{indexed.put(r.getLong(1),r.getString(2));});
        for(var j:catalog.active()){
            if(!j.context().equals(indexed.remove(j.id()))||firstScan)publish(j);
        }
        firstScan=false;
        for(var id:indexed.keySet())catalog.db.update("DELETE FROM job_vectors WHERE id=?",id);
    }
    private void publish(Catalog.Opening j){
        com.sumeet.trace.Messaging.send(kafka,TOPIC,"job:"+j.id(),"job:"+Assistant.JSON.writeValueAsString(j));
    }

    // Messages for private profiles carry only an opaque key, never the resume or credentials.
    @PostMapping("/ai/index/{id}")
    @ResponseStatus(ACCEPTED)
    void prepare(@PathVariable long id,@RequestBody Map<String,Object> input){
        long uid=session.require("JOB_SEEKER");
        session.fetch("RESUMES","resumes",id).check(uid);
        String skills=Store.required(input,"skills");
        if(skills.length()>3000)throw new ResponseStatusException(BAD_REQUEST);
        String key=profileKey(uid,skills);
        if(!budget.redis.hasKey(key)&&Boolean.TRUE.equals(budget.redis.opsForValue().setIfAbsent(key+":pending",skills,Duration.ofMinutes(3))))
            com.sumeet.trace.Messaging.send(kafka,TOPIC,key,key);
    }
    static String profileKey(long uid,String skills){
        return "profile:"+uid+":"+UUID.nameUUIDFromBytes(skills.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }
    @KafkaListener(topics=TOPIC,groupId="local-index-worker-v1")
    void consume(org.apache.kafka.clients.consumer.ConsumerRecord<String,String> record){
        com.sumeet.trace.Messaging.receive(record,this::handleEvent);
    }
    private void handleEvent(String event){
        if(event.startsWith("job:")){
            catalog.index(Assistant.JSON.readValue(event.substring(4),Catalog.Opening.class));
            budget.meters.counter("index.jobs").increment();
        }else if(event.matches("profile:[0-9]+:[a-f0-9-]{36}")){
            var skills=budget.redis.opsForValue().get(event+":pending");
            if(skills==null)return;
            var vector=Arrays.toString(catalog.embedding.embed(skills));
            budget.redis.opsForValue().set(event,vector,Duration.ofHours(4));
            budget.redis.delete(event+":pending");
            budget.meters.counter("index.resumes").increment();
        }
    }
}
