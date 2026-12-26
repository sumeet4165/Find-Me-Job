# FindMeJob tracing with Eye of Agamotto

## Daily use

1. Start the Azure student VM and wait for the jobs page to respond.
2. From Eye's repository run `docker compose up -d engine collector`.
3. From FindMeJob on the Mac run `./monitoring/tunnel.sh start` and then `node monitoring/check.mjs https://findmejob-4165.koreacentral.cloudapp.azure.com`.
4. Submit an application. In [Eye](http://127.0.0.1:8181) open Traces, select fmj-gateway and search for POST /applications. Expand the entry and click Trace. If needed, copy the X-Trace-Id response header in the browser Network panel. Reopen the trace after a few seconds for the asynchronous notification.
5. Run `./monitoring/tunnel.sh stop` to disconnect. Deallocate the Azure VM separately to stop VM compute usage.

The helper uses your existing SSH key, VM and private Unix socket. No public ingestion port is required. After sleep or shutdown reconnect the tunnel. A dropped connection can lose spans and generate exporter warnings. Disk, compute and network usage still count against the Azure subscription.

## Coverage

The shared tracing module uses the OpenTelemetry Java SDK with a Spring Boot servlet filter. It propagates W3C traceparent through Gateway MVC, the AI streaming proxy, internal Spring RestClient calls and Kafka records. HTTP handlers, selected PostgreSQL operations, application-events publish and processing, AI index messages originating from a traced request and SMTP delivery are timed. Notification delivery is asynchronous. An SMTP success means the configured mail server accepted the message.

Gateway, user, job, company, resume, application, notification, preference, AI, config and registry have instrumentation. A request shows only participating services. Config and registry are control-plane services. PostgreSQL, mail and Kafka are measured from the Java clients. The web frontend has no browser SDK. Async stream response generation, every database query, startup work, scheduled reconciliation and third-party model internals are outside the span coverage.

Root GET /jobs and GET /companies requests and Eureka traffic are sampled at approximately 10%. Eureka registration renewals and health probes are skipped. Other root operations including Apply are sampled in full. Incoming valid W3C sampling decisions are inherited. Each service has a 256-span queue, 64-span batches, gzip and a two-second export timeout. No request bodies, raw SQL, authentication headers or exception messages are attached by the SDK.

## Deployment

Build with the same JDK and database setup as start.sh. Rebuild images from the packaged archives. The default compose.yaml leaves tracing disabled. For the monitored deployment keep the existing environment and production settings and include the monitoring file on every service recreation. On the existing VM prepend sudo to Docker commands.

```sh
./monitoring/install.sh
docker compose -f compose.yaml -f monitoring/compose.eye.yaml config -q
docker compose -f compose.yaml -f monitoring/compose.eye.yaml up -d --no-deps eye-relay
# Repeat one service at a time after building its image. Verify startup and registration between upgrades.
docker compose -f compose.yaml -f monitoring/compose.eye.yaml up -d --no-deps --no-build application
```

For Docker Desktop local testing set EYE_ENDPOINT=http://host.docker.internal:4318 in the environment of Compose. To disable tracing, recreate the selected container with just the original Compose file. Keep all database volumes. The SDK is packaged with the app and needs no separately installed agent.

## Verification

`TEST_AZURE=1 node monitoring/verify-apply.mjs` is a write test. Use it only with the internal test mailbox. It creates synthetic users, a company, posting, saved job, uploaded PDF, application, note and status update. The posting is returned to Draft in cleanup. Test data and emails remain. No Gemini generation is requested. The verifier checks the trace tree, producer and consumer parentage, and SMTP span. It also verifies AI history and preferences separately.
## Container monitoring

On your Mac start Eye and run `./monitoring/tunnel.sh start` from FindMeJob. Node 22 reads Docker statistics and logs over the existing SSH connection every 30 seconds plus query time. Open Overview → Containers to select Logs or Metrics. Stop with `./monitoring/tunnel.sh stop`. The reader exits on its next connection check. Run start again after sleep or VM shutdown.

The reader covers the 17 application and infrastructure containers in compose.yaml. The relay itself is excluded. CPU is Docker CPU percent and can exceed 100 on multiple cores. Running means Docker reported statistics, not that application health checks passed. Missing readings go stale after two minutes.

Log collection is best effort, up to 200 lines per container per poll. Raw output travels over SSH to the Mac. Only structured summaries with severity, logger, exception type, recognized events or HTTP method and status go into Eye. Arbitrary message bodies and URLs are omitted. Quiet services can have empty logs. Where present, MDC trace and span IDs connect log summaries to traces.

## Keeping traces after a VM restart

The Azure host starts FindMeJob via findmejob.service with plain `docker compose up -d --no-build` in its deployment directory. On this VM only, `compose.override.yaml` links to `monitoring/compose.eye.yaml`. This makes the default Compose command use the same tracing settings as manual deployments. Keep the link when updating that directory. On a fresh VM first confirm there is no other override file and prepare the relay socket directory using monitoring/install.sh. Then run these commands from the VM checkout.

```sh
ln -s monitoring/compose.eye.yaml compose.override.yaml
sudo docker compose config -q
sudo docker compose config --hash gateway
sudo docker compose -f compose.yaml -f monitoring/compose.eye.yaml config --hash gateway
```

The two hashes should match. If SSH times out after a network change, check that the Azure SSH-Mac rule allows the Mac's current public IPv4 as a single /32 on TCP 22. Leave telemetry ports private. Reconnect the tunnel on the Mac and check a new linked trace. Docker metrics alone do not establish that trace export is active.

## Reading business activity

Open Eye → Logs, select the last 5 minutes and search for `Submit job application`.
Expand a row and open its trace. The service column identifies the emitter. Each activity shows an operation, outcome, HTTP status when available and elapsed milliseconds. Completed means the individual operation finished. A database insert can still be rolled back and SMTP acceptance does not prove inbox delivery.

The shared ActivityLog processor runs only for sampled spans when Eye is enabled. It emits fixed descriptions, trace and span IDs and timings. Keep monitoring/actions.txt in sync with new Java labels. The watcher accepts only recognized labels in the complete format and suppresses routine Eureka endpoint resolution. Warnings and failures retain diagnostic summaries. Older records remain until retention expires. Allow a full polling cycle before reloading a trace.

Run `node monitoring/activity.test.mjs` for offline redaction tests. After a successful synthetic application run `node monitoring/check-logs.mjs TRACE_ID` to check application, database, Kafka and SMTP log correlation without submitting another request.

### Reconnect after a network change

From the FindMeJob root run `./monitoring/tunnel.sh status`. A missing control socket means there is no active local SSH master. With Docker, Eye and the Azure VM running, try `./monitoring/tunnel.sh start`. If TCP 22 times out while HTTPS works, compare `curl -4 https://api.ipify.org` with Azure Portal → Network security groups → findmejob-server-nsg → Inbound security rules → SSH-Mac. When the IP has changed, replace just the source address with your current IPv4 followed by /32. Keep TCP 22 and never allow all sources. Save, then restart the tunnel and run the read check in Daily use. A key authentication error requires checking the SSH username and key instead. Never share the private key.

## On-demand VM deployment

Open the FindMeJob domain with /monitoring/ appended. Caddy requires the observer login. The random password is stored only on the owner's Mac in ~/.ssh/eye-dashboard.txt. Never commit it. Use a private window and close it after a demo. Only web and query endpoints are proxied. The VM collector and engine bind to loopback on 14318 and 18181.

The VM's monitoring/relay.conf uses cloud-relay.conf. Nginx sends to eye-cloud-collector and optionally mirrors to the Mac socket. Keep this VM configuration when syncing files. The enabled eye-watch systemd service runs watch.mjs --on-vm --fresh in the Azure user's home directory. It reads local Docker reports and needs no SSH connection. The Mac tunnel is optional for the local dashboard only. Cloud traces and the Mac's existing history are separate.

Start findmejob-server in Azure, wait for services to register, then check /api/jobs and the authenticated dashboard. After a long shutdown, allow Caddy time to renew TLS. Stop through Azure and verify Stopped (deallocated) after use. Disk and network resources still consume credit.
