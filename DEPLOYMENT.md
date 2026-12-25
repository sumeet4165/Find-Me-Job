# Deployment guide

The default installation is local. Run `./start.sh` from the repository root with Docker Compose, JDK 21 or 22, Maven, OpenSSL, Node 22 and npm. Cold startup includes image builds and Eureka registration. Use `docker compose logs -f gateway` to follow routing. Open http://localhost:5173 only after the readiness check succeeds.

## Databases and upgrades

The six stateful services use PostgreSQL 16 on one local instance. The user service retains the original portal database. Company, job, resume, preference and application use fmj_company, fmj_job, fmj_resume, fmj_preference and fmj_application. Each service has its own login. AI uses Redis and notifications consume Kafka. The startup script generates private credentials in .env. Keep that file with the volume, out of Git. Never use docker compose down -v unless deliberately discarding local data.

Upgrades from the shared-store version stop when portal.records contains legacy data. Back up the original database first. Preserve record IDs when importing company into fmj_company, job and metadata into fmj_job, resume into fmj_resume, saved into fmj_preference and application, note, alert and evidence into fmj_application. Advance each identity sequence beyond its maximum imported ID, validate counts, and archive the original table before switching. The original working database was empty at the time of this upgrade.

## Optional VPS and Vercel setup

1. Provision a Linux host with Docker Compose and the build tools above. Point an API domain to it. Restrict inbound traffic to HTTPS and authorized administration. Keep databases, registry, mail inbox and Kafka private.
2. Clone this repository on the host, create a fresh private .env with unique random POSTGRES_PASSWORD and JWT_SECRET, then set GEMINI_API_KEY, GEMINI_MODEL and FRONTEND_ORIGIN. Use the exact final HTTPS frontend origin without a trailing slash. Run ./start.sh. Never copy the local test database or reuse demo keys on a public server.
3. Terminate HTTPS with a reverse proxy. For Caddy, use a site block like the following with your actual domain. Route directly to the gateway. Preserve the Origin header and Authorization header.

```
api.example.org {
    reverse_proxy 127.0.0.1:8080
}
```

4. In Vercel import the existing repository with web as root, Vite preset, npm ci install command, npm run build build command, dist output. Set VITE_API_URL to the HTTPS API origin from step 3 without /api. The SPA rewrite lives in web/vercel.json. No database or Gemini credentials belong in frontend variables.
5. After changing FRONTEND_ORIGIN, run `docker compose up -d --no-deps --force-recreate gateway`. Verify the browser preflight and test sign-in, public and private listings, resume visibility and application submission with a local test organization. Review error handling, consent for third-party AI processing, backups, mail authentication, quotas and access controls before opening the site to applicants.

## Email

Leave SMTP_HOST=mail, SMTP_PORT=1025, SMTP_AUTH=false and SMTP_TLS=false for local Mailpit on http://localhost:8025. To use an approved external STARTTLS provider, configure SMTP_HOST, SMTP_PORT (usually 587), SMTP_USER, SMTP_PASSWORD, SMTP_TLS=true, SMTP_AUTH=true and an authorized MAIL_FROM in the server environment. Recreate the notification container after changing the environment. Use a separate broker or test environment to avoid sending existing local test events. No public deployment or external delivery was performed.

For a no-card, credit-limited student demo see [Azure for Students](AZURE-STUDENT-DEMO.md).
