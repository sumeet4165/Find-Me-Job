package com.sumeet.portal;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import org.springframework.web.server.ResponseStatusException;

class QualityTest {
    @Test void promptsAreBounded(){
        assertThrows(ResponseStatusException.class,()->Assistant.instruction("anything"));
        assertTrue(Assistant.instruction("screen").contains("Do not rank"));
    }
    @Test void rejectUnsupportedClaims(){
        assertThrows(ResponseStatusException.class,()->Assistant.validate("feedback","{\"score\":200,\"gaps\":[],\"targets\":[],\"strengths\":[],\"improvements\":[]}",""));
        assertThrows(ResponseStatusException.class,()->Assistant.validate("gap","{}",""));
        assertThrows(ResponseStatusException.class,()->Assistant.validate("recommend","{\"matches\":[{\"id\":23}]}","{\"catalog\":[{\"id\":2}]}"));
    }
}
