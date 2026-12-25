package com.sumeet.portal;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.prompt.Prompt;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RotatingChatModelTest {
    @Test void bothPathsShareASequenceAndErrorsDoNotFailOver(){
        var a=mock(ChatModel.class);
        var b=mock(ChatModel.class);
        var c=mock(ChatModel.class);
        var d=mock(ChatModel.class);
        var pool=new RotatingChatModel(List.of(a,b,c,d));
        var q=new Prompt("test");
        when(c.call(q)).thenThrow(new IllegalStateException("429"));
        pool.call(q);
        pool.stream(q);
        assertThrows(IllegalStateException.class,()->pool.call(q));
        verifyNoInteractions(d);
        pool.stream(q);
        pool.call(q);
        verify(a,times(2)).call(q);
        verify(b).stream(q);
        verify(c).call(q);
        verify(d).stream(q);
        verifyNoMoreInteractions(a,b,c,d);
    }
}
