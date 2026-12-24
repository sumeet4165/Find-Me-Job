package com.sumeet.portal;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;
class RetrievalTest {
    @Test void retrievesConcepts(){
        var m=new LocalEmbedding();
        var q=m.embed("asynchronous messaging");
        assertTrue(dot(q,m.embed("Kafka"))>dot(q,m.embed("Accounting")));
        assertEquals(1024,q.length);
    }
    private double dot(float[] a,float[] b){
        double n=0;
        for(int i=0;i<a.length;i++)n+=a[i]*b[i];
        return n;
    }
    @Test void requiresQuotes(){
        String out=Assistant.validate("extract","{\"evidence\":[{\"skill\":\"Java\",\"quote\":\"Java API\"},{\"skill\":\"GCP\",\"quote\":\"fake\"}]}","{\"text\":\"Built Java API\"}");
        assertTrue(out.contains("Java"));
        assertFalse(out.contains("fake"));
    }
    @Test void selectsRelevantEvidence(){
        var obj=Assistant.JSON.createObjectNode().put("experience","unrelated\n".repeat(35)+"Built Redis cache");
        obj.putObject("job").put("skills","Redis");
        String result=Assistant.focus(obj.toString());
        assertTrue(result.contains("Built Redis"));
        assertTrue(result.length()<obj.toString().length());
    }
}
