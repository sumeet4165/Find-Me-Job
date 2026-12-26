package com.sumeet.trace;

import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.trace.*;
import io.opentelemetry.context.Context;
import io.opentelemetry.sdk.trace.*;
import org.slf4j.LoggerFactory;
import java.util.concurrent.TimeUnit;

/** Only emit fixed labels. Never log raw routes, query strings, payloads or exception messages. */
final class ActivityLog implements SpanProcessor {
    private static final org.slf4j.Logger LOG = LoggerFactory.getLogger(ActivityLog.class);
    private static final AttributeKey<Long> HTTP = AttributeKey.longKey("http.response.status_code");
    private final String service;

    ActivityLog(String service) { this.service = service; }
    public void onStart(Context parent, ReadWriteSpan span) {}
    public boolean isStartRequired() { return false; }
    public boolean isEndRequired() { return true; }

    static String action(String service, String name, SpanKind kind) {
        if (kind != SpanKind.SERVER) return switch (name) {
            case "application-events publish" -> "Publish application event to Kafka";
            case "application-events process" -> "Process application event from Kafka";
            case "SMTP send" -> "Send notification to mail server";
            case "PostgreSQL INSERT application" -> "Insert application record";
            case "PostgreSQL INSERT alert" -> "Insert notification alert";
            default -> null;
        };
        if (service.equals("fmj-gateway")) return "Handle gateway request";
        return switch (name) {
            case "POST /auth/login" -> "Sign in";
            case "GET /users/me" -> "Read signed-in user";
            case "GET /jobs" -> "Browse jobs";
            case "GET /jobs/{id}" -> "Read job details";
            case "POST /jobs" -> "Create job";
            case "PUT /jobs/{id}" -> "Update job";
            case "GET /companies/{id}" -> "Read company details";
            case "GET /resumes/{id}" -> "Read resume";
            case "GET /resumes/{id}/document" -> "Fetch resume document";
            case "POST /resumes/upload" -> "Upload resume";
            case "POST /applications" -> "Submit job application";
            case "GET /applications" -> "List applications";
            case "PUT /applications/{id}/{status}" -> "Update application status";
            case "POST /applications/{id}/notes" -> "Add application note";
            case "POST /saved" -> "Save job";
            case "GET /saved" -> "List saved jobs";
            default -> switch (service) {
                case "fmj-ai" -> "Handle AI request";
                case "fmj-company" -> "Handle company request";
                case "fmj-user" -> "Handle account request";
                case "fmj-job" -> "Handle job request";
                case "fmj-application" -> "Handle application request";
                case "fmj-resume" -> "Handle resume request";
                case "fmj-preference" -> "Handle preference request";
                case "fmj-notification" -> "Handle notification request";
                default -> null;
            };
        };
    }

    public void onEnd(ReadableSpan span) {
        String action = action(service, span.getName(), span.getKind());
        if (action == null) return;
        var ctx = span.getSpanContext();
        long code = span.getAttribute(HTTP) == null ? 0 : span.getAttribute(HTTP);
        boolean failed = span.toSpanData().getStatus().getStatusCode() == StatusCode.ERROR || code >= 500;
        String result = failed ? "Failed" : code >= 400 ? "Rejected" : "Completed";
        String status = code >= 400 || (!failed && code > 0) ? " HTTP " + code : "";
        var event = failed ? LOG.atError() : code >= 400 ? LOG.atWarn() : LOG.atInfo();
        event.log("FMJ activity [{} / {}] {} | {}{} | {} ms", ctx.getTraceId(), ctx.getSpanId(),
                action, result, status, TimeUnit.NANOSECONDS.toMillis(span.getLatencyNanos()));
    }
}
