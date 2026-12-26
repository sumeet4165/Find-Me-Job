package com.sumeet.trace;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.util.concurrent.CompletableFuture;
import io.opentelemetry.api.trace.*;
import io.opentelemetry.sdk.trace.SdkTracerProvider;
import org.springframework.mock.web.*;
import org.junit.jupiter.api.*;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.core.KafkaTemplate;

class TracingTest {
    SdkTracerProvider sdk;
    @BeforeEach void setup(){
        sdk=SdkTracerProvider.builder().build();
        Flow.tracer=sdk.get("test");
    }
    @AfterEach void done(){sdk.close();Flow.tracer=TracerProvider.noop().get("noop");}

    @Test void submitStartsSampledAndPropagates() throws Exception {
        var response=new MockHttpServletResponse();
        new RequestTrace("fmj-gateway").doFilter(new MockHttpServletRequest("POST","/applications"),response,(req,res)->{
            var http=(jakarta.servlet.http.HttpServletRequest)req;
            var parent=Span.fromContext(Flow.parent(http.getHeader("traceparent"))).getSpanContext();
            assertTrue(parent.isSampled());
            assertEquals(Span.current().getSpanContext().getSpanId(),parent.getSpanId());
            assertEquals(response.getHeader("X-Trace-Id"),parent.getTraceId());
            assertEquals(7,Flow.db("INSERT application",()->7));
        });
        assertFalse(Span.current().getSpanContext().isValid());
    }
    @Test void noSamplingHealth(){
        assertTrue(RequestTrace.skip("GET","/actuator/health"));
        assertTrue(RequestTrace.skip("PUT","/eureka/apps/test/1"));
        assertFalse(RequestTrace.skip("POST","/applications"));
    }
    @Test void kafkaCarriesTraceAndKeepsValue(){
        KafkaTemplate<String,String> kafka=mock(KafkaTemplate.class);
        var span=Flow.tracer.spanBuilder("submit").startSpan();
        when(kafka.send(any(ProducerRecord.class))).thenAnswer(inv->{
            ProducerRecord<String,String> message=inv.getArgument(0);
            var record=new ConsumerRecord<String,String>("application-events",0,0L,message.key(),message.value());
            message.headers().forEach(h->record.headers().add(h));
            Messaging.receive(record,value->{
                assertEquals("payload",value);
                assertEquals(span.getSpanContext().getTraceId(),Span.current().getSpanContext().getTraceId());
                assertNotEquals(span.getSpanContext().getSpanId(),Span.current().getSpanContext().getSpanId());
            });
            return CompletableFuture.completedFuture(null);
        });
        try(var scope=span.makeCurrent()){Messaging.send(kafka,"application-events","1","payload");}
        finally{span.end();}
        verify(kafka).send(any(ProducerRecord.class));
    }
}
