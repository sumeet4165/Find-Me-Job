package com.sumeet.portal;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.ZipInputStream;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/resumes")
class ResumeUpload {
    private final Store db;
    private final Session session;
    private final Documents files;
    private final Resumes resumes;

    ResumeUpload(Store db,Session session,Documents files,Resumes resumes){
        this.db=db;
        this.session=session;
        this.files=files;
        this.resumes=resumes;
    }

    @Transactional
    @PostMapping(value="/upload",consumes="application/octet-stream")
    Store.Item upload(@RequestParam String name, jakarta.servlet.http.HttpServletRequest req) throws IOException {
        long owner=session.require("JOB_SEEKER");
        int max=5*1024*1024;
        if(req.getContentLengthLong()>max) throw new ResponseStatusException(PAYLOAD_TOO_LARGE);
        byte[] content=req.getInputStream().readNBytes(max+1);
        if(content.length>max) throw new ResponseStatusException(PAYLOAD_TOO_LARGE);
        String file=name.replaceAll("[^\\p{L}\\p{N} _().-]","_").strip();
        String lower=file.toLowerCase(Locale.ROOT);
        if(file.length()>160 || !((lower.endsWith(".pdf") && isPdf(content)) ||
                (lower.endsWith(".docx") && isDocx(content))))
            throw new ResponseStatusException(UNSUPPORTED_MEDIA_TYPE,"Choose a valid PDF or DOCX file");
        Map<String,Object> data=new HashMap<>();
        data.put("name",file);
        data.put("fileName",file);
        data.put("bytes",content.length);
        data.put("fullName",session.user().fullName());
        data.put("contact",session.user().email());
        data.put("primary",resumes.mine().isEmpty());
        var item=db.add("resume",owner,null,data);
        files.save(item.id(),content);
        return item;
    }

    @GetMapping("/{id}/document")
    ResponseEntity<byte[]> download(@PathVariable long id){
        return files.download(id,resumes.one(id).text("fileName"));
    }

    private boolean isPdf(byte[] b){
        return b.length>10 && new String(b,0,5,StandardCharsets.US_ASCII).equals("%PDF-") &&
            new String(b,Math.max(0,b.length-1024),Math.min(b.length,1024),StandardCharsets.US_ASCII).contains("%%EOF");
    }

    private boolean isDocx(byte[] b){
        boolean types=false,document=false;
        try(var zip=new ZipInputStream(new ByteArrayInputStream(b))){
            int remaining=32*1024*1024,entries=0;
            byte[] buf=new byte[8192];
            for(var entry=zip.getNextEntry();entry!=null;entry=zip.getNextEntry()){
                if(++entries>1500 || entry.getName().endsWith("vbaProject.bin")) return false;
                for(int n;(n=zip.read(buf))!=-1;) if((remaining-=n)<0) return false;
                types|=entry.getName().equals("[Content_Types].xml");
                document|=entry.getName().equals("word/document.xml");
            }
            return types && document;
        }catch(IOException|IllegalArgumentException ex){return false;}
    }
}
