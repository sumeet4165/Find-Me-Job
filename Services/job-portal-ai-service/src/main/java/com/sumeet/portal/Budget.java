package com.sumeet.portal;

import java.util.*;
import java.time.Duration;
import java.util.concurrent.atomic.LongAdder;
import org.springframework.ai.chat.client.*;
import org.springframework.ai.chat.client.advisor.api.*;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.*;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@org.springframework.stereotype.Component
class Budget {
    final io.micrometer.core.instrument.simple.SimpleMeterRegistry meters=new io.micrometer.core.instrument.simple.SimpleMeterRegistry();
    final StringRedisTemplate redis;
    final java.util.concurrent.ConcurrentMap<String,LongAdder> tasks=new java.util.concurrent.ConcurrentHashMap<>();
    void track(String task){tasks.computeIfAbsent(task,k->new LongAdder()).increment();}
    void elapsed(long start){meters.timer("generation").record(System.nanoTime()-start,java.util.concurrent.TimeUnit.NANOSECONDS);}
    Map<String,Object> metrics(){
        var clock=meters.timer("generation");
        var usage=redis.opsForValue().get("ai:v2:limit:daily:"+System.currentTimeMillis()/86400000);
        var counts=new TreeMap<String,Long>();tasks.forEach((name,count)->counts.put(name,count.sum()));
        return Map.of("requests",calls.sum()+hits.sum()+local.sum(),"provider",calls.sum(),"cached",hits.sum(),"failures",failures.sum(),
            "tokens",tokens.sum(),"tasks",counts,"daily",usage==null?"0":usage,
            "averageMs",Math.round(clock.mean(java.util.concurrent.TimeUnit.MILLISECONDS)),
            "indexed",meters.counter("index.jobs").count(),"profiles",meters.counter("index.resumes").count());
    }
    final LongAdder local=new LongAdder(),hits=new LongAdder(),calls=new LongAdder(),failures=new LongAdder(),tokens=new LongAdder();
    Budget(StringRedisTemplate redis){this.redis=redis;}

    void limit(String who,int max,long seconds){
        var key="ai:v2:limit:"+who+":"+System.currentTimeMillis()/1000/seconds;
        long count=redis.opsForValue().increment(key);
        if(count==1)redis.expire(key,Duration.ofSeconds(seconds*2));
        if(count>max)throw new ResponseStatusException(TOO_MANY_REQUESTS,"AI quota reached. Please try later.");
    }
    void reserve(long uid){
        limit("user:"+uid,8,60);
        limit("project",10,60);
        limit("daily",150,86400);
        calls.increment();
    }
    CallAdvisor forRequest(long uid,String task,String model,String instruction,String input){
        String key="ai:v2:result:"+uid+":"+task+":"+org.springframework.util.DigestUtils.md5DigestAsHex(
            (model+"\n"+instruction+"\n"+input).getBytes(java.nio.charset.StandardCharsets.UTF_8));
        return new CallAdvisor(){
            public int getOrder(){return 10;}
            public String getName(){return "PrivateResultCache";}
            public ChatClientResponse adviseCall(ChatClientRequest request,CallAdvisorChain chain){
                track(task);
                var cached=redis.opsForValue().get(key);
                if(cached!=null){
                    hits.increment();
                    return new ChatClientResponse(new ChatResponse(List.of(new Generation(new AssistantMessage(cached)))),request.context());
                }
                reserve(uid);long start=System.nanoTime();
                try{
                    var result=chain.nextCall(request);
                    var response=result.chatResponse();
                    String text=Assistant.validate(task,response.getResult().getOutput().getText(),input);
                    tokens.add(response.getMetadata().getUsage().getTotalTokens());
                    redis.opsForValue().set(key,text,Duration.ofHours(4));
                    return result;
                }catch(RuntimeException e){failures.increment();throw e;}finally{elapsed(start);}
            }
        };
    }
}
