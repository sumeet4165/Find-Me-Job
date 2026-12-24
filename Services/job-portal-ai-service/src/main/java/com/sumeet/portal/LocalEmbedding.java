package com.sumeet.portal;

import java.util.*;
import org.springframework.ai.document.Document;
import org.springframework.ai.embedding.*;

// Bounded domain feature vectors. No model server, network or GPU needed.
class LocalEmbedding implements EmbeddingModel {
    static final int SIZE=1024;
    static final List<String> concepts=List.of(
        "kafka|rabbitmq|messaging|event driven|asynchronous|distributed systems|microservices",
        "backend|server side|spring boot|springboot|rest api|java|hibernate|redis",
        "frontend|front end|react|reactjs|angular|vue|javascript|typescript|css",
        "database|sql|postgres|postgresql|mysql|relational",
        "cloud|infrastructure|devops|kubernetes|k8s|docker|aws|terraform|azure",
        "data science|machine learning|artificial intelligence|pytorch|tensorflow|python",
        "analytics|analysis|analyst|power bi|tableau|excel|dashboard",
        "mobile|android|ios|flutter|kotlin|swift",
        "design|ux|ui|figma|wireframes",
        "testing|qa|automation|selenium|quality assurance",
        "internship|intern|entry level|fresher|junior",
        "remote|work from home|wfh");
    static String normalize(String s){
        return s.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}0-9+#]+"," ").trim();
    }
    @Override public float[] embed(String text){
        var v=new float[SIZE];
        var s=" "+normalize(text)+" ";
        for(String term:s.split(" +")){
            if(term.length()<2||Set.of("the","of","and","for","to","in","with","at","on","is","an","job","jobs","skills").contains(term))continue;
            v[32+Math.floorMod(term.hashCode(),SIZE-32)]=1;
        }
        for(int i=0;i<concepts.size();i++)
            for(String word:concepts.get(i).split("\\|"))
                if(s.contains(" "+word+" ")){v[i]=1.4f;break;}
        v[31]=0.01f;
        return v;
    }
    @Override public int dimensions(){return SIZE;}
    @Override public float[] embed(Document doc){return embed(doc.getText());}
    @Override public EmbeddingResponse call(EmbeddingRequest req){
        List<Embedding> list=new ArrayList<>();
        for(String s:req.getInstructions())list.add(new Embedding(embed(s),list.size()));
        return new EmbeddingResponse(list);
    }
}
