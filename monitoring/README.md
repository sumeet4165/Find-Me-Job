# FindMeJob to Eye of Agamotto

Optional Docker Compose overlay. Use the commands from the FindMeJob root. Start with gateway and job only. Recreating either interrupts requests while Spring starts and Eureka registers. Check available RAM first. Leave the standard deployment alone if resources are tight.

## Mac with Docker Desktop

Start Eye's engine and collector in its repository with `docker compose up -d engine collector`. Leave the sample lab off. In an already configured FindMeJob checkout with its dependencies running, use

```sh
./monitoring/install.sh
EYE_ENDPOINT=http://host.docker.internal:4318 docker compose -f compose.yaml -f monitoring/compose.eye.yaml up -d --no-deps --no-build job gateway
node monitoring/check.mjs
```

Wait for /jobs on port 8080 to return 200 before checking. The check sends a unique trace ID and requires both services to appear in Eye. Open http://127.0.0.1:8181 and select fmj-gateway or fmj-job in Traces. Check Metrics after 30 seconds.

## Azure pilot

Use the deployed checkout with its existing .env and any production Compose overrides. Verify that findmejob-web is the local nginx image, the default network is private, and the SSH user owns the socket directory. Do not expose collector ports publicly. Run install.sh on the VM as the SSH user before mounting the agent. In the VM checkout run

```sh
./monitoring/install.sh
export EYE_UID=$(id -u) EYE_GID=$(id -g)
docker compose -f compose.yaml -f monitoring/compose.eye.yaml up -d --no-deps --no-build eye-relay
pwd
```

On the Mac, start Eye as above. The helper targets the existing VM and its checkout at `/home/azureuser/portal`. Use sudo for Docker on this VM. Run only one tunnel at a time. The script unlinks a stale socket before reconnecting.

```sh
./monitoring/tunnel.sh
```

The tunnel runs in the background. Check with `./monitoring/tunnel.sh status`. In the VM checkout, recreate job first, wait for registration, then gateway. Retain any existing production overrides.

```sh
docker compose -f compose.yaml -f monitoring/compose.eye.yaml up -d --no-deps --no-build job
# After checking job health
docker compose -f compose.yaml -f monitoring/compose.eye.yaml up -d --no-deps --no-build gateway
```

On the Mac run `node monitoring/check.mjs https://findmejob-4165.koreacentral.cloudapp.azure.com`. Close the tunnel with `./monitoring/tunnel.sh stop` and check /api/jobs again. Export is asynchronous. Missing connectivity loses telemetry and may generate exporter warnings. No backlog replay is guaranteed. Other services are opt-in by explicitly naming them. Never run the overlay without specifying services on a small VM.

Logs and JDBC instrumentation are disabled. HTTP attributes may contain URLs and queries. Use demo data, avoid sensitive URLs, and review attributes before expanding coverage. The agent adds startup time and memory use. Monitor docker stats. Existing VM and traffic can consume student credits.

## Roll back

Recreate only instrumented services using the original Compose files, without the overlay. For the standard deployment use `docker compose -f compose.yaml up -d --no-deps --no-build --force-recreate job gateway`. Stop the optional relay with `docker compose -f compose.yaml -f monitoring/compose.eye.yaml stop eye-relay`. Leave the database volumes intact.
