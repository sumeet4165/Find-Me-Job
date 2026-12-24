# Find Me Job

A Spring Boot 4 and React 19 job portal. Employers publish jobs and review applications. Job seekers build resumes, compare skills and apply. Administrators manage accounts, companies and job metadata.

## Local startup

Use Docker Desktop with Compose v2, a JDK 21 or 22, Maven 3.9+, Node 22 with npm, curl and OpenSSL. The build targets Java 21. On this Mac Maven otherwise defaults to JDK 27, so use JDK 22 for manual builds.

From the directory containing this file, run the following for a fresh checkout or after source changes.

```sh
./start.sh
```

The script creates a private .env if missing, starts PostgreSQL, runs Maven package including the Spring context test, builds the frontend, builds container images and waits for public gateway routes. Allow several minutes for image downloads and service registration. To restart existing containers without rebuilding, use the following.

```sh
docker compose up -d
docker compose ps
docker compose logs --tail 60 gateway
```

Open [the portal](http://localhost:5173), [Eureka](http://localhost:8761) and [the local inbox](http://localhost:8025). Stop with `docker compose stop`. The portal-data volume keeps the database. For hot reload, stop only the web container and run `cd web && npm run dev`. Vite proxies /api to the running gateway on port 8080.

### Environment

Use unquoted KEY=value lines as in .env.example. Keep .env private. POSTGRES_PASSWORD initializes the local database on first use. Changing that variable later does not update the database role. JWT_SECRET must contain at least 32 random bytes. Changing it invalidates tokens. Only the AI service consumes GEMINI_API_KEY. Set GEMINI_MODEL to select another available model. The default is gemini-3.1-flash-lite. Recreate the AI service after key changes with `docker compose up -d --no-deps --force-recreate ai`. Without a key the other features work and AI calls return 503. Gemini quota and billing depend on the Google project. Clicking an AI action sends relevant text to Google. Use synthetic data for demos.

### Try the workflow

1. Join as an employer. Open Company, create a profile, then open My jobs and publish a vacancy.
2. Sign out and join as a job seeker. Create a resume, find the role, bookmark it and review matching skills. Apply using the four steps. Follow progress under Applications.
3. Sign back in as the employer. Review the submitted snapshot and private notes. Change the status and open Mailpit to see the email.
4. To create an administrator, register a dedicated local account and verify its email and identity yourself. Public sign-up cannot grant admin rights. In the local database console, replace the example address below with that account. Confirm exactly one row changed and sign in again.

```sh
docker compose exec postgres psql -U postgres -d portal
```

```sql
UPDATE users SET role='ROLE_ADMIN' WHERE email='your-local-account@example.invalid';
```

## Architecture and API

The web container serves the React Router app and proxies /api to Spring Cloud Gateway MVC. Redux Toolkit loads the current role's data. Gateway verifies JWTs, applies per-service circuit breakers and resolves services with Eureka. The user service issues 24-hour JWTs and verifies active status. Protected business operations retrieve the current account from /users/me. Backend calls use Compose DNS for company, job and resume lookups. Config Server serves the native configuration in cloud/config/src/main/resources/config.

| Module or profile | Routes relative to http://localhost:8080 | Responsibility |
|---|---|---|
| Services/job-portal-user-service | POST /auth/signup, /auth/login · GET/PUT /users/me · GET /admin/users · PUT /admin/users/{id}/{status} | BCrypt credentials, profile, account status |
| company | GET/POST /companies · GET/PUT /companies/{id} | One company per employer, admin suspension |
| job | GET/POST /jobs · GET/PUT /jobs/{id} · GET/POST /metadata · DELETE /metadata/{id} | Listings, q/location/mode/category filters, categories, tags and skills |
| resume | GET/POST /resumes · GET/PUT/DELETE /resumes/{id} · PUT /resumes/{id}/default | Personal details, summary, experience, education, skills, projects, awards, certifications, languages and score |
| application | GET/POST /applications · PUT /applications/{id}/{status} · GET/POST /applications/{id}/notes | Snapshot on submission, applicant tracking, employer notes |
| preference | GET /saved · POST /saved/{jobId} · DELETE /saved/{savedId} | Bookmarks |
| ai | POST /ai/{resume,job,match,cover,screen,search} | JSON input field, text response. Redis limits requests per user. Screening summarizes evidence for human review. |
| notification | Kafka application-events | Spring Mail via local SMTP on mail:1025 |

Use Authorization: Bearer followed by the jwt returned from login for protected requests. See [HTTP tests](tests/README.md) for executable examples. The frontend source is split into Account, Jobs, Candidate, Applications and Workspace under web/src. Shared DTOs and enums live in common-lib. The seven business profiles use one Services/portal artifact with a separate JVM per profile under Compose. Local development can also run the local profile for synchronous features in one process.

PostgreSQL 16 listens on localhost:55432, database portal, local user postgres. Hibernate manages users. Business services share a records table with a type, owner ID, optional unique reference, creation time and JSONB document. Company and job owners are employer IDs. Resume, saved job and application owners are seeker IDs. Applications retain the submitted resume and refer to a job and employer. Notes belong to an application ID. Unique references prevent duplicate applications and bookmarks. Resume sections are edited together. Referential checks run in the services. This shared store trades database isolation for a smaller development setup.

## Deployment and limits

Local Compose binds only to loopback. web/vercel.json supports SPA deep links. For a separate Vercel frontend use web as the root, npm run build, dist output, and VITE_API_URL set to the public HTTPS gateway base without a trailing slash. Set FRONTEND_ORIGIN to the exact frontend origin and recreate gateway. No hosted deployment is provisioned here.

Before public use, configure TLS and production SMTP, rotate historical secrets, provision least-privilege database users, add migrations, pagination, email verification and reliable event delivery. Kafka sends are asynchronous and database writes are not atomic with publication. Local Mailpit captures messages without sending external mail. Use only test data until deployment controls and privacy handling have been reviewed.
