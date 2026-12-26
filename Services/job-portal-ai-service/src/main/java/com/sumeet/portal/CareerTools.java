package com.sumeet.portal;

import java.util.*;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.web.client.RestClient;
import static com.sumeet.portal.Store.Item;

// Request-local, read-only tools. Service destinations and identity are never model arguments.
public class CareerTools {
    private final Catalog catalog;
    private final RestClient http;
    private int remaining=3;
    CareerTools(Catalog catalog,String authorization){
        this.catalog=catalog;
        http=RestClient.builder().requestInterceptor(com.sumeet.trace.Flow.client()).defaultHeader("Authorization",authorization).build();
    }
    private List<Item> list(String service,String path){
        String base=System.getenv().getOrDefault(service,"http://localhost:5002");
        return List.of(http.get().uri(base+path).retrieve().body(Item[].class));
    }
    private synchronized void guard(){
        if(--remaining<0)throw new IllegalStateException("Tool budget exceeded");
    }
    @Tool(description="Find up to five active jobs, excluding jobs I already applied to. Use empty strings for unspecified city or work mode, and zero for unspecified salary.")
    public List<Catalog.Opening> searchJobs(@ToolParam(description="Skills or role") String query,
        @ToolParam(description="City") String city,@ToolParam(description="Remote, Hybrid, On-site or empty") String mode,
        @ToolParam(description="Minimum annual salary in rupees") long minimum){
        guard();
        Set<Long> applied=new HashSet<>();
        for(Item a:list("APPLICATIONS","/applications"))applied.add(Long.parseLong(a.text("jobId")));
        return catalog.find(query,city,mode,minimum,applied);
    }
    @Tool(description="List my job titles and current application statuses")
    public List<Map<String,String>> myApplications(){
        guard();
        return list("APPLICATIONS","/applications").stream().limit(30).map(a->Map.of("title",a.text("title"),"status",a.text("status"),"company",a.text("company"))).toList();
    }
    @Tool(description="Read my saved jobs that are still open")
    public List<Catalog.Opening> mySavedJobs(){
        guard();
        var ids=list("PREFERENCES","/saved").stream().map(x->x.text("jobId")).toList();
        return catalog.active().stream().filter(j->ids.contains(""+j.id())).limit(15).toList();
    }
}
