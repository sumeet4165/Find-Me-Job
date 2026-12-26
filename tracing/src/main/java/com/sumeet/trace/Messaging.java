package com.sumeet.trace;

import io.opentelemetry.api.trace.*;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.kafka.core.KafkaTemplate;
import org.slf4j.MDC;
import java.util.function.Consumer;
import static java.nio.charset.StandardCharsets.US_ASCII;

public final class Messaging {
    public static void send(KafkaTemplate<String,String> kafka,String topic,String key,String body){
        if(!Span.current().getSpanContext().isValid()){kafka.send(topic,key,body);return;}
        var span=Flow.tracer.spanBuilder(topic+" publish").setSpanKind(SpanKind.PRODUCER).startSpan();
        try(var scope=span.makeCurrent()){
            var record=new ProducerRecord<String,String>(topic,key,body);
            Flow.inject(v->record.headers().add("traceparent",v.getBytes(US_ASCII)));
            kafka.send(record).whenComplete((result,error)->{
                if(error!=null)span.setStatus(StatusCode.ERROR);
                span.end();
            });
        }catch(RuntimeException e){span.setStatus(StatusCode.ERROR);span.end();throw e;}
    }

    public static void receive(ConsumerRecord<String,String> record,Consumer<String> handler){
        var header=record.headers().lastHeader("traceparent");
        if(header==null || header.value()==null){handler.accept(record.value());return;}
        var span=Flow.tracer.spanBuilder(record.topic()+" process").setSpanKind(SpanKind.CONSUMER)
            .setParent(Flow.parent(new String(header.value(),US_ASCII))).startSpan();
        try(var scope=span.makeCurrent();var id=MDC.putCloseable("traceId",span.getSpanContext().getTraceId());
            var sid=MDC.putCloseable("spanId",span.getSpanContext().getSpanId())){
            handler.accept(record.value());
        }catch(RuntimeException e){span.setStatus(StatusCode.ERROR);throw e;}
        finally{span.end();}
    }
}
