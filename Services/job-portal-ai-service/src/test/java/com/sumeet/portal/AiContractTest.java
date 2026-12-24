package com.sumeet.portal;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;

class AiContractTest {
    @ParameterizedTest
    @ValueSource(strings={"match","search","resume","job","cover","screen","tips",
            "requirements","responsibilities","benefits","insights"})
    void textActionsHaveInstructionsAndRejectEmptyOutput(String task){
        assertFalse(Assistant.instruction(task).isBlank());
        assertEquals("Sample response", Assistant.validate(task," Sample response ","{}"));
        assertThrows(ResponseStatusException.class,()->Assistant.validate(task,"  ","{}"));
    }

    @ParameterizedTest
    @ValueSource(strings={"extract","filters","feedback","gap","recommend"})
    void structuredActionsAcceptExpectedShapeAndRejectNonObjects(String task){
        assertFalse(Assistant.instruction(task).isBlank());
        String output=switch(task){
            case "extract" -> """
                {"evidence":[{"skill":"Java","quote":"Java API","category":"language","inferred":false}]}
                """;
            case "feedback" -> """
                {"score":81,"strengths":[],"gaps":[],"improvements":[],"targets":[]}
                """;
            case "gap" -> """
                {"matching":["Java"],"missing":["SQL"],"partial":[],"learning":[]}
                """;
            case "filters" -> """
                {"q":"Java","location":"Pune","mode":"","type":"","level":"","min":"","max":""}
                """;
            case "recommend" -> """
                {"matches":[{"id":7,"reason":"Java"}]}
                """;
            default -> throw new AssertionError(task);
        };
        String input="""
            {"text":"Built a Java API","catalog":[{"id":7}]}
            """;
        assertEquals(Assistant.JSON.readTree(output),Assistant.JSON.readTree(Assistant.validate(task,output,input)));
        assertThrows(ResponseStatusException.class,()->Assistant.validate(task,"[]",input));
    }
}
