package com.sumeet.trace;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import io.opentelemetry.api.trace.*;
import io.opentelemetry.context.Context;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.core.Ordered;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerMapping;
import org.slf4j.MDC;

final class RequestTrace extends OncePerRequestFilter implements Ordered {
    private final String service;
    RequestTrace(String service){this.service=service;}
    public int getOrder(){return Ordered.HIGHEST_PRECEDENCE+5;}
    static boolean skip(String method,String path){
        return path.startsWith("/actuator/") || path.equals("/health") ||
            (method.equals("PUT") && path.startsWith("/eureka/apps/"));
    }
    @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)
        throws ServletException,IOException {
        String path=req.getRequestURI(), method=req.getMethod();
        if(skip(method,path)){chain.doFilter(req,res);return;}
        Context parent=Flow.parent(req.getHeader("traceparent"));
        boolean browse=method.equals("GET") && (path.equals("/jobs") || path.equals("/companies"));
        if(!Span.fromContext(parent).getSpanContext().isValid() &&
            (browse || path.startsWith("/eureka/")) && ThreadLocalRandom.current().nextInt(10)!=0){
            // Carry the unsampled decision downstream so services cannot create orphan roots.
            parent=Context.root().with(Span.wrap(SpanContext.create(
                IdGeneratorHolder.IDS.generateTraceId(),IdGeneratorHolder.IDS.generateSpanId(),
                TraceFlags.getDefault(),TraceState.getDefault())));
        }
        String route=path.split("/",3).length>1?path.split("/",3)[1]:"";
        String name=method+" /"+(Set.of("auth","users","admin","companies","jobs","resumes","applications",
            "saved","metadata","ai","alerts","eureka").contains(route)?route:"other");
        var span=Flow.tracer.spanBuilder(name).setParent(parent).setSpanKind(SpanKind.SERVER).startSpan();
        try(var scope=span.makeCurrent();var id=MDC.putCloseable("traceId",span.getSpanContext().getTraceId());
            var sid=MDC.putCloseable("spanId",span.getSpanContext().getSpanId())){
            if(service.equals("fmj-gateway")){
                if(span.isRecording())res.setHeader("X-Trace-Id",span.getSpanContext().getTraceId());
                String[] header={null};
                Flow.inject(v->header[0]=v);
                req=new Forward(req,header[0]);
            }
            chain.doFilter(req,res);
        }catch(IOException|ServletException|RuntimeException ex){span.setStatus(StatusCode.ERROR);throw ex;}
        finally{
            Object pattern=req.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
            if(pattern!=null && !service.equals("fmj-gateway"))span.updateName(method+" "+pattern);
            span.setAttribute("http.response.status_code",res.getStatus());
            if(res.getStatus()>=500)span.setStatus(StatusCode.ERROR);
            span.end();
        }
    }
    private static class IdGeneratorHolder {
        static final io.opentelemetry.sdk.trace.IdGenerator IDS=io.opentelemetry.sdk.trace.IdGenerator.random();
    }
    static final class Forward extends HttpServletRequestWrapper {
        final String value;
        Forward(HttpServletRequest request,String value){super(request);this.value=value;}
        public String getHeader(String name){return name.equalsIgnoreCase("traceparent")?value:super.getHeader(name);}
        public Enumeration<String> getHeaders(String name){
            return name.equalsIgnoreCase("traceparent")?Collections.enumeration(List.of(value)):super.getHeaders(name);
        }
        public Enumeration<String> getHeaderNames(){
            var names=Collections.list(super.getHeaderNames());
            names.removeIf(n->n.equalsIgnoreCase("traceparent"));
            names.add("traceparent");
            return Collections.enumeration(names);
        }
    }
}
