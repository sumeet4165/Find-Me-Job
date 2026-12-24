package com.sumeet.portal;

import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

record CoachLookup(String facts, boolean direct) {
    private static final Pattern ADVICE=Pattern.compile("\\b(why|how|recommend|advice|prepare|compare|prioritize|should|explain|write|best|improve|strategy|help|plan|suggest|tips|interview questions)\\b");
    private static final Pattern CITY=Pattern.compile("\\bin ([a-z]+)(?:[?.!,]|$| for | with )");
    static CoachLookup read(String input,CareerTools tools){
        String q=input.toLowerCase(Locale.ROOT).trim();
        boolean saved=q.matches(".*\\b(saved|bookmarked|shortlisted jobs)\\b.*");
        boolean status=q.matches(".*\\b(applications?|statuses|applied jobs|jobs i applied to)\\b.*");
        boolean search=!saved&&!status&&q.matches(".*\\b(jobs?|openings?|vacancies|positions?|roles?)\\b.*")
            &&q.matches(".*\\b(find|list|show|search|any|openings?|vacancies|remote|hybrid|available|unapplied)\\b.*");
        var facts=new ArrayList<String>();
        if(saved)facts.add(openings("Saved and still open",tools.mySavedJobs()));
        if(status){
            var rows=tools.myApplications();
            facts.add("Recent applications ("+rows.size()+", up to 30)"+rows.stream()
                .map(row->"\n• "+row.get("title")+" · "+row.get("company")+" — "+row.get("status"))
                .collect(Collectors.joining()));
        }
        if(search){
            var city=CITY.matcher(q);
            String mode=q.contains("remote")?"Remote":q.contains("hybrid")?"Hybrid":q.contains("on-site")?"On-site":"";
            String query=q.replaceAll("\\b(find|show|me|my|list|search|for|jobs?|openings?|positions?|remote|hybrid|roles?)\\b"," ")
                .replaceAll("i haven['’]t applied to","").trim();
            var results=tools.searchJobs(query,city.find()?city.group(1):"",mode,0);
            if(q.matches(".*\\bjava\\b.*"))results=results.stream().filter(j->Pattern.compile("(?i)\\bjava\\b").matcher(j.context()).find()).toList();
            facts.add(openings("Closest open roles you haven’t applied to",results));
        }
        return new CoachLookup(String.join("\n\n",facts),!facts.isEmpty()&&!ADVICE.matcher(q).find());
    }
    static String openings(String title,List<Catalog.Opening> jobs){
        if(jobs.isEmpty())return title+" — no matches found.";
        return title+" ("+jobs.size()+")"+jobs.stream().map(j->"\n• "+j.title()+" · "+j.company()+" · "+j.location()+" "+j.mode()+" · #"+j.id()).collect(Collectors.joining());
    }
}
