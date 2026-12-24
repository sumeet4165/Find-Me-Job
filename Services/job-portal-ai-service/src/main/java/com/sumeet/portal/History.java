package com.sumeet.portal;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.ai.chat.memory.*;
import org.springframework.ai.chat.messages.*;
import org.springframework.stereotype.Component;

@Component
class History implements ChatMemoryRepository {
    final ChatMemory memory;
    private final JdbcTemplate db;
    History(JdbcTemplate db){
        this.db=db;
        db.execute("CREATE TABLE IF NOT EXISTS conversations(actor text primary key, turns text not null, updated timestamptz default now())");
        memory=MessageWindowChatMemory.builder().maxMessages(8).chatMemoryRepository(this).build();
    }
    record Turn(String role,String text){}
    static Turn turn(Message m){return new Turn(m instanceof UserMessage?"user":"assistant",m.getText());}
    public List<String> findConversationIds(){return db.queryForList("SELECT actor FROM conversations",String.class);}
    public List<Message> findByConversationId(String id){
        List<Message> messages=new ArrayList<>();
        for(String data:db.queryForList("SELECT turns FROM conversations WHERE actor=? AND updated>now()-interval '7 days'",String.class,id)){
            for(var t:Assistant.JSON.readValue(data,Turn[].class))
                messages.add("user".equals(t.role())?new UserMessage(t.text()):new AssistantMessage(t.text()));
        }
        return messages;
    }
    public void saveAll(String id,List<Message> messages){
        String turns=Assistant.JSON.writeValueAsString(messages.stream().map(History::turn).toList());
        db.update("INSERT INTO conversations(actor,turns) VALUES(?,?) ON CONFLICT(actor) DO UPDATE SET turns=excluded.turns,updated=now()",id,turns);
    }
    public void deleteByConversationId(String id){db.update("DELETE FROM conversations WHERE actor=?",id);}
}
