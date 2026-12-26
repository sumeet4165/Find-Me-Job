package com.sumeet.trace;

import static org.junit.jupiter.api.Assertions.*;
import static io.opentelemetry.api.trace.SpanKind.*;
import org.junit.jupiter.api.Test;

class ActivityLogTest {
    @Test void actualSpanLog() {
        var logger = (ch.qos.logback.classic.Logger) org.slf4j.LoggerFactory.getLogger(ActivityLog.class);
        var sink = new ch.qos.logback.core.read.ListAppender<ch.qos.logback.classic.spi.ILoggingEvent>();
        sink.start();
        logger.addAppender(sink);
        try (var provider = io.opentelemetry.sdk.trace.SdkTracerProvider.builder()
                .addSpanProcessor(new ActivityLog("fmj-application")).build()) {
            var span = provider.get("test").spanBuilder("POST /applications").setSpanKind(SERVER).startSpan();
            span.setAttribute("http.response.status_code",409L);
            span.setAttribute("private","do-not-log");
            span.end();
            var line = sink.list.getFirst();
            assertEquals(ch.qos.logback.classic.Level.WARN, line.getLevel());
            assertTrue(line.getFormattedMessage().contains(span.getSpanContext().getSpanId()));
            assertTrue(line.getFormattedMessage().contains("Submit job application | Rejected HTTP 409"));
            assertFalse(line.getFormattedMessage().contains("do-not-log"));
        } finally {
            logger.detachAppender(sink);
            sink.stop();
        }
    }

    @Test void businessLabels() {
        assertEquals("Submit job application", ActivityLog.action("fmj-application","POST /applications",SERVER));
        assertEquals("Process application event from Kafka", ActivityLog.action("fmj-notification","application-events process",CONSUMER));
        assertEquals("Handle resume request", ActivityLog.action("fmj-resume","GET /secret?email=private",SERVER));
        assertNull(ActivityLog.action("fmj-job","PostgreSQL SELECT secret",CLIENT));
        assertNull(ActivityLog.action("fmj-registry","GET /eureka",SERVER));
    }
}
