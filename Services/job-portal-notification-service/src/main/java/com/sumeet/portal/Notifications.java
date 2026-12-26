package com.sumeet.portal;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
@Profile("notification")
class Notifications {
    private final JavaMailSender mail;
    @Value("${MAIL_FROM:portal@example.invalid}") String from;
    Notifications(JavaMailSender mail){this.mail=mail;}

    @KafkaListener(topics="application-events",groupId="portal-notifications")
    void deliver(org.apache.kafka.clients.consumer.ConsumerRecord<String,String> record){
        com.sumeet.trace.Messaging.receive(record,this::handleEvent);
    }
    private void handleEvent(String event){
        var parts=event.split("\n",3);
        var msg=new SimpleMailMessage();
        msg.setFrom(from);
        msg.setTo(parts[0]);
        msg.setSubject("Application update: "+parts[1]);
        msg.setText("Your application for "+parts[2]+" is now "+parts[1]+".");
        com.sumeet.trace.Flow.operation("SMTP send",io.opentelemetry.api.trace.SpanKind.CLIENT,()->{mail.send(msg);return null;});
    }
}
