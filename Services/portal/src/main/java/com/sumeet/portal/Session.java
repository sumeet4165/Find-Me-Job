package com.sumeet.portal;

import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.*;
import org.springframework.web.context.annotation.RequestScope;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RequestScope
@org.springframework.stereotype.Component
class Session {
    record User(long id,String role,String fullName,String email) {}
    private final RestClient client;
    private final String users;
    private User current;

    Session(HttpServletRequest request,@Value("${USERS:http://localhost:5001}") String users) {
        this.users=users;
        client=RestClient.builder().requestInterceptor(com.sumeet.trace.Flow.client()).defaultHeader("Authorization",
                Objects.toString(request.getHeader("Authorization"),"")).build();
    }

    User user() {
        if(current==null) current=client.get().uri(users+"/users/me").retrieve().body(User.class);
        return current;
    }

    long require(String... roles) {
        if(Arrays.stream(roles).noneMatch(r->user().role().equals("ROLE_"+r)))
            throw new ResponseStatusException(FORBIDDEN);
        return user().id();
    }

    boolean admin() { return user().role().equals("ROLE_ADMIN"); }

    byte[] resumeDocument(long id){
        String host=System.getenv().getOrDefault("RESUMES","http://localhost:5002");
        return client.get().uri(host+"/resumes/"+id+"/document").retrieve().body(byte[].class);
    }

    Store.Item fetch(String service,String path,long id) {
        String host=System.getenv().getOrDefault(service,"http://localhost:5002");
        return client.get().uri(host+"/"+path+"/"+id).retrieve().body(Store.Item.class);
    }
}

@RestControllerAdvice
class Errors {
    @ExceptionHandler({NumberFormatException.class,java.time.format.DateTimeParseException.class})
    @ResponseStatus(BAD_REQUEST)
    Map<String,String> invalid(){return Map.of("message","Invalid number or date");}
    @ExceptionHandler(org.springframework.dao.DuplicateKeyException.class)
    @ResponseStatus(CONFLICT)
    Map<String,String> duplicate() { return Map.of("message","Already exists"); }

    @ExceptionHandler(RestClientException.class)
    org.springframework.http.ResponseEntity<?> upstream(RestClientException e) {
        var status=e instanceof RestClientResponseException r ? r.getStatusCode() : SERVICE_UNAVAILABLE;
        return org.springframework.http.ResponseEntity.status(status).body(Map.of("message","Service request failed"));
    }
}
