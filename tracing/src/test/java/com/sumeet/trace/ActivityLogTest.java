package com.sumeet.trace;

import static org.junit.jupiter.api.Assertions.*;
import static io.opentelemetry.api.trace.SpanKind.*;
import org.junit.jupiter.api.Test;

class ActivityLogTest {
    @Test void businessLabels() {
        assertEquals("Submit job application", ActivityLog.action("fmj-application","POST /applications",SERVER));
        assertEquals("Process application event from Kafka", ActivityLog.action("fmj-notification","application-events process",CONSUMER));
        assertEquals("Handle resume request", ActivityLog.action("fmj-resume","GET /secret?email=private",SERVER));
        assertNull(ActivityLog.action("fmj-job","PostgreSQL SELECT secret",CLIENT));
        assertNull(ActivityLog.action("fmj-registry","GET /eureka",SERVER));
    }
}
