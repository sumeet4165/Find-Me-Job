package com.sumeet.trace;

import io.opentelemetry.api.common.*;
import io.opentelemetry.api.trace.*;
import io.opentelemetry.exporter.otlp.http.trace.OtlpHttpSpanExporter;
import io.opentelemetry.sdk.resources.Resource;
import io.opentelemetry.sdk.trace.*;
import io.opentelemetry.sdk.trace.export.BatchSpanProcessor;
import io.opentelemetry.sdk.trace.samplers.Sampler;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.beans.factory.annotation.Value;
import java.time.Duration;

@AutoConfiguration
@ConditionalOnProperty(name="eye.enabled",havingValue="true")
public class TraceConfig {
    @Bean(destroyMethod="close")
    SdkTracerProvider eyeProvider(@Value("${eye.service}") String service,
                                  @Value("${eye.endpoint}") String endpoint) {
        var exporter=OtlpHttpSpanExporter.builder().setEndpoint(endpoint+"/v1/traces")
            .setCompression("gzip").setTimeout(Duration.ofSeconds(2)).build();
        var provider=SdkTracerProvider.builder()
            .setResource(Resource.create(Attributes.of(AttributeKey.stringKey("service.name"),service)))
            .addSpanProcessor(new ActivityLog(service))
            .setSampler(Sampler.parentBased(Sampler.alwaysOn()))
            .addSpanProcessor(BatchSpanProcessor.builder(exporter).setMaxQueueSize(256)
                .setMaxExportBatchSize(64).setScheduleDelay(Duration.ofSeconds(2)).build()).build();
        Flow.tracer=provider.get("findmejob");
        return provider;
    }

    @Bean
    RequestTrace eyeRequestTrace(SdkTracerProvider provider,@Value("${eye.service}") String service){
        return new RequestTrace(service);
    }
}
