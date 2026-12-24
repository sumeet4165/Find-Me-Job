package com.sumeet.portal;

import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CoachTest {
    @Test void localLookupsAndAdvice(){
        var tools=mock(CareerTools.class);
        when(tools.myApplications()).thenReturn(List.of(Map.of("title","Developer","company","Company","status","Interview")));
        assertTrue(CoachLookup.read("Summarize my application statuses",tools).facts().contains("Interview"));
        assertTrue(CoachLookup.read("Show my saved jobs",tools).direct());
        assertTrue(CoachLookup.read("Find remote Java openings I haven’t applied to",tools).direct());
        verify(tools).searchJobs(anyString(),eq(""),eq("Remote"),eq(0L));
        assertFalse(CoachLookup.read("Compare my saved jobs",tools).direct());
        assertFalse(CoachLookup.read("Help me prepare for an interview",tools).direct());
    }
    @Test void errorTypes(){
        assertTrue(Coach.reason(new RuntimeException(new java.io.InterruptedIOException())).contains("timed out"));
        assertTrue(Coach.reason(new RuntimeException("429")).contains("rate limit"));
        assertFalse(Coach.reason(new RuntimeException("offline")).contains("limit"));
    }
}
