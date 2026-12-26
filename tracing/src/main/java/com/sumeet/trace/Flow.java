package com.sumeet.trace;

import io.opentelemetry.api.trace.*;
import io.opentelemetry.api.trace.propagation.W3CTraceContextPropagator;
import io.opentelemetry.context.*;
import io.opentelemetry.context.propagation.TextMapGetter;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import java.util.List;
import java.util.function.Supplier;
import java.util.function.Consumer;

public final class Flow {
    static volatile Tracer tracer=TracerProvider.noop().get("findmejob");
    private static final W3CTraceContextPropagator W3C=W3CTraceContextPropagator.getInstance();
    static Context parent(String header){
        return header==null?Context.root():W3C.extract(Context.root(),header,new TextMapGetter<String>(){
            public Iterable<String> keys(String s){return List.of("traceparent");}
            public String get(String s,String k){return "traceparent".equals(k)?s:null;}
        });
    }
    public static void inject(Consumer<String> setter){
        W3C.inject(Context.current(),setter,(target,k,v)->{if("traceparent".equals(k))target.accept(v);});
    }
    public static <T> T operation(String name,SpanKind kind,Supplier<T> work){
        if(!Span.current().isRecording())return work.get();
        var span=tracer.spanBuilder(name).setSpanKind(kind).startSpan();
        try(var scope=span.makeCurrent()){return work.get();}
        catch(RuntimeException ex){span.setStatus(StatusCode.ERROR);throw ex;}
        finally{span.end();}
    }
    public static <T> T db(String action,Supplier<T> work){
        return operation("PostgreSQL "+action,SpanKind.CLIENT,work);
    }
    public static ClientHttpRequestInterceptor client(){
        return (req,body,next)->{
            if(!Span.current().getSpanContext().isValid())return next.execute(req,body);
            var span=tracer.spanBuilder(req.getMethod()+" "+req.getURI().getHost()).setSpanKind(SpanKind.CLIENT).startSpan();
            try(var scope=span.makeCurrent()){
                inject(v->req.getHeaders().set("traceparent",v));
                var response=next.execute(req,body);
                int status=response.getStatusCode().value();
                span.setAttribute("http.response.status_code",status);
                if(status>=400)span.setStatus(StatusCode.ERROR);
                return response;
            }catch(java.io.IOException|RuntimeException ex){span.setStatus(StatusCode.ERROR);throw ex;}
            finally{span.end();}
        };
    }
}
