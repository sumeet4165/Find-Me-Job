package com.sumeet.gateway;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class GenerationLimitTest {
    @Test void windowsArePerUserAndResetOnTheMinute(){
        var limit=new GenerationLimit();
        for(int i=0;i<12;i++)assertEquals(0,limit.retryAfter(7,70));
        assertEquals(50,limit.retryAfter(7,70));
        assertEquals(0,limit.retryAfter(8,70));
        assertEquals(0,limit.retryAfter(7,120));
    }
    @Test void localWorkDoesNotCompeteWithGeneration(){
        assertTrue(GenerationLimit.applies("POST","/ai/stream/cover"));
        assertTrue(GenerationLimit.applies("POST","/ai/gap"));
        for(String path:new String[]{"/ai/stream/coach","/ai/retrieve","/ai/index/1","/auth/login"})
            assertFalse(GenerationLimit.applies("POST",path));
        assertFalse(GenerationLimit.applies("GET","/ai/history"));
    }
}
