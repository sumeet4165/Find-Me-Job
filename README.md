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

### Local demo accounts and resume uploads

With the local Compose stack running, run `node scripts/demo.mjs` from the repository root. It creates fictional companies, vacancies, candidates, resumes and applications. It promotes its own demo admin through the local Postgres container. Keep this setup on your development machine with local Mailpit.

Open [Sign in](http://localhost:5173/login) and use the generated passwords in the private, Git-ignored `.env.demo` file. The three main addresses are `seeker@demo.findmejob.test`, `employer@demo.findmejob.test` and `admin@demo.findmejob.test`. Keep the file while using this database. Reruns reuse the accounts and skip existing applications.

In [Resumes](http://localhost:5173/resumes) or during an application, select **Upload resume** and choose a PDF or DOCX up to 5 MB. The receiving employer can download the submitted copy even after the candidate deletes the original. The browser reads searchable PDFs up to 50 pages and DOCX body text, including previously uploaded files and existing application copies. Scanned images need OCR before upload. Text extraction does not modify the original document or convert it to editable sections. Open **Preview text and detected skills** to preview the excerpt. The browser removes common email, URL and phone formats, but other personal information can remain. Clicking an AI action shares detected skills and up to 14,000 characters of extracted text with Google Gemini. No file bytes are sent to Gemini. Skill coverage counts explicit matches and common aliases. Related database experience is shown separately when SQL needs verification.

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

| Service | Routes relative to http://localhost:8080 | Responsibility |
|---|---|---|
| Services/job-portal-user-service | POST /auth/signup, /auth/login · GET/PUT /users/me · GET /admin/users · PUT /admin/users/{id}/{status} | BCrypt credentials, profile, account status |
| company | GET/POST /companies · GET/PUT /companies/{id} | One company per employer, admin suspension |
| job | GET/POST /jobs · GET /jobs/mine · POST /jobs/{id}/view · GET/PUT /jobs/{id} · GET/POST /metadata · DELETE /metadata/{id} | Listings, q/location/mode/category filters, categories, tags and skills |
| resume | GET/POST /resumes · GET/PUT/DELETE /resumes/{id} · PUT /resumes/{id}/default · PUT /resumes/{id}/visibility/{true,false} · GET /resumes/public/{token} | Personal details, summary, experience, education, skills, projects, awards, certifications, languages and score |
| application | GET/POST /applications · PUT /applications/{id}/{status} · GET/POST /applications/{id}/notes · GET /applications/alerts, /applications/counts, /applications/reviews · PUT /applications/alerts/read, /applications/{id}/review/evidence | Snapshot on submission, applicant tracking, employer notes |
| preference | GET /saved · POST /saved/{jobId} · DELETE /saved/{savedId} | Bookmarks |
| ai | POST /ai/{resume,job,match,cover,screen,search,filters,feedback,gap,recommend,tips,requirements,responsibilities,benefits,insights} | JSON input field, text response. Redis limits requests per user. Screening summarizes evidence for human review. |
| notification | Kafka application-events | Spring Mail via local SMTP on mail:1025 |

Use Authorization: Bearer followed by the jwt returned from login for protected requests. See [HTTP tests](tests/README.md) for executable examples. The frontend source is split into Account, Jobs, Candidate, Resume, Applications and Workspace under web/src. Shared DTOs and enums live in common-lib. Each service builds an independent executable JAR from Services/job-portal-*-service. Services/portal now holds the shared JDBC repository, HTTP client and error handling. The root Maven reactor builds the business modules and the infrastructure under cloud.

PostgreSQL 16 listens on localhost:55432. Hibernate manages users in portal. Company, job, resume, application and preference each own a separate database and login, provisioned by scripts/databases.mjs. Each uses a records table with a type, owner ID, optional unique reference, creation time and JSONB document. Company and job owners are employer IDs. Resume, saved job and application owners are seeker IDs. Applications retain a snapshot of the submitted resume, its job and employer references, and status history. Internal notes and evidence reports belong to an application ID. A uniqueness constraint prevents duplicate submissions and bookmarks.

## What to try

- Employers can save private drafts, publish a role and add a company logo. Enter comma-separated skills and numeric minimum and maximum annual salary for skill coverage and salary filters.
- Job seekers can maintain multiple structured resumes, select a template, preview, download a PDF and revoke a public link. Anyone with a public link can view all resume details. On localhost the link works only where this installation is reachable.
- Open AI tools to request coaching, writing help, skill gaps or recommendations. The profile score describes document quality. It is separate from the ten-field completion meter. Recommendations retrieve up to five listings from the full active catalog using local pgvector search. Structured AI responses use Gemini JSON schemas. The browser retries non-streamed AI requests once on 502, 503 or 504. The AI service limits each account to eight requests per minute.
- The screening dashboard shows the exact percentage of posting skills found in the submitted skills list. A separate review list includes submitted or reviewing applications that mention every listed skill. It excludes postings with no required skills. This does not measure proficiency. Employers review evidence and decide status changes. No model automatically advances or rejects applicants.
- Scheduling an interview records an instant in the timeline, posts an in-app alert and queues an email. Mailpit captures local messages. Calendar invites and external delivery are outside the local setup.

## Deployment and limits

See [deployment and SMTP configuration](DEPLOYMENT.md). The selected installation is local only. Before public use, plan for schema migrations, email verification, Unicode PDF fonts, backup and privacy controls. The built-in PDF fonts have limited glyph coverage. Kafka event publication and database commits are separate operations, so delivery is not guaranteed if the broker fails.


## Spring AI on a local Mac

Use a Gemini key on an unbilled project only. Keep billing disabled. The app cannot verify external billing status. No paid fallback or local LLM server is configured. Free quota varies. Local limits are eight generation requests per user per minute, ten across the portal per minute and 150 per UTC day. A conversation turn can involve multiple provider calls. Redis counters count portal requests, not provider charges.

- **AI tools → Job match recommendations** offers local search without Gemini. The Spring AI embedding implementation encodes job vocabulary and related concepts as 1,024 local features. PostgreSQL with pgvector stores job vectors in a separate ai-index volume. Company, deadline, salary, mode and city filters determine eligible openings. Optional Gemini explanations use the top five.
- **Skill evidence** checks returned quotes against the supplied text. The gap analyzer selects relevant lines from uploaded experience. Keep personal details out of cloud requests. Redis caches validated reports for four hours by user, task, model, prompt and input.
- **Career assistant** can query the signed-in seeker's job statuses, saved openings and active listings using read-only tools. Chat memory keeps up to eight messages per user and expires after seven days of inactivity. Clear history deletes the local conversation. Drafts and chat use authenticated NDJSON streams through the gateway.
- The Kafka worker reconciles jobs every 90 seconds. Browser parsing triggers local indexing for uploaded resumes. Temporary skill text is held in Redis for up to three minutes and feature vectors for four hours. Kafka receives an opaque profile reference. These background operations do not invoke Gemini.
- **Admin overview → AI usage** shows the local request budget, service counters, latency, non-streamed provider token reports and Kafka activity. Counters other than Redis quotas reset when the AI container restarts.

See [the engineering checkpoint](SPRING_AI_CHECKPOINT.md) for build and test commands.

[Spring AI walkthrough and 12 hands-on checks](SPRING_AI_WALKTHROUGH.md)
