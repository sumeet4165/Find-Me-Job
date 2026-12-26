package com.sumeet.gateway;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URI;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

// BearerFilter still checks the token. Flush each NDJSON frame instead of buffering in Gateway MVC.
@RestController
class DraftStream {
    private final URI base;
    DraftStream(@Value("${AI_STREAM_URL:http://localhost:5002}") String target) {
        base=URI.create(target+"/ai/stream/");
    }
    @PostMapping(value="/ai/stream/{task:[a-z]+}",consumes="application/json")
    void forward(@PathVariable String task,@RequestHeader("Authorization") String bearer,
                 @RequestBody byte[] body,HttpServletResponse response) throws IOException {
        if(body.length>100000){response.sendError(413);return;}
        var upstream=(HttpURLConnection)base.resolve(task).toURL().openConnection();
        upstream.setInstanceFollowRedirects(false);
        upstream.setConnectTimeout(3000);
        upstream.setReadTimeout(41000);
        upstream.setRequestMethod("POST");
        upstream.setDoOutput(true);
        com.sumeet.trace.Flow.inject(v->upstream.setRequestProperty("traceparent",v));
        upstream.setRequestProperty("Authorization",bearer);
        upstream.setRequestProperty("Content-Type","application/json");
        upstream.setFixedLengthStreamingMode(body.length);
        try{
            try(var out=upstream.getOutputStream()){out.write(body);}
            int status=upstream.getResponseCode();
            if(status!=200){response.sendError(status>=400?status:502);return;}
            response.setContentType("application/x-ndjson;charset=UTF-8");
            response.setHeader("Cache-Control","no-store");
            response.setHeader("X-Accel-Buffering","no");
            try(var in=upstream.getInputStream()){
                var out=response.getOutputStream();
                byte[] buffer=new byte[4096];
                for(int n;(n=in.read(buffer))!=-1;){
                    out.write(buffer,0,n);
                    out.flush();
                }
            }
        }finally{upstream.disconnect();}
    }
}
