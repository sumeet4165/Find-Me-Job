# Find Me Job implementation progress

Current phase — local release verified. Public hosting excluded by owner.

[Code With Zosh tutorial](https://www.youtube.com/watch?v=46Uu_vyqJB8) · 69:32:14

## Baseline

- [x] Inspect the existing source, history and working tree. Starting revision was 2f17f87. Removed six generated classes from Git tracking.
- [x] Check the published chapters and stack. The instructor lists Spring Boot 4, Spring Cloud, Kafka, React 19, Redis, PostgreSQL, Docker and Gemini.
- [x] Scope revised by owner. Use the chapter list and opening demo (03:04 skill gaps and learning guidance). Independent implementation approved.
- [x] Document the implementation, roles, storage, API routes and integration choices in README.md.

## Implementation checklist by chapter

- [x] 00:00:00–01:05:26 Sample the demo and choose service boundaries and storage for the independent implementation.
- [x] 01:05:26–03:55:15 Compare existing Maven modules, shared library and user service. Verify auth from 02:04:30 and user API from 03:33:21.
- [x] 03:55:15 Company service
- [x] 05:36:47 Jobs, categories, skills and tags
- [x] 09:00:31 Resumes, experience, skills, education, projects and languages
- [x] 13:00:01 Applications and notes
- [x] 15:07:03 Preferences and saved jobs
- [x] 15:43:34 Eureka, Config Server and gateway with JWT, routing and circuit breaker
- [x] 17:55:55 Gemini for resumes, jobs, applications and search
- [x] 21:54:33 Images and Docker Compose
- [x] 23:50:56 Frontend overview
- [x] 26:02:20 Notifications, email and Kafka
- [x] 27:26:24 React jobs, details, application steps, profile, applications and saved jobs
- [x] 34:13:38 Employer dashboard, applications, postings, AI screening and company profile
- [x] 39:37:40 Admin users, companies, metadata and dashboard
- [x] 43:52:57 Registration, login and navigation
- [x] 45:53:32 Resume editor including certifications and awards
- [x] 51:08:46 Redux and API integration across roles, resume scoring and application status
- [x] 63:49:47 Verify Redux Toolkit setup, thunks and slices against prior integration chapters
- [x] 69:01:41 Prepare SPA rewrites and configurable gateway origin.
- [x] Keep deployment local and provide optional Vercel, VPS and SMTP instructions in DEPLOYMENT.md.
- [x] Verify the local workflows described below and document setup, limits and tests.

## Decisions and issues

Preserve existing work. Check configuration for embedded secrets and exclude generated files from new commits. Maven currently runs on Java 27 while the project targets 21. PostgreSQL 16 and user service started. Maven package and node tests/auth.mjs passed on JDK 22. Boot 4.0.3 with Cloud 2025.1.2.

For each completed phase, build, run, test, inspect logs, fix regressions, update this checklist, review the diff, stage intended files only, commit and verify the push to origin/main.

HTTP workflow tests passed through application review, including live Gemini 3.1 Flash Lite skill comparison with synthetic data. Verified Kafka delivery of Submitted and Interview messages to Mailpit via SMTP. All nine Eureka registrations observed. Gateway HTTP workflow passed in Docker.

Verified production web build and Docker nginx proxy. Browser test registered a seeker, created a resume, selected it, completed all four application steps and confirmed Submitted.

Regression passed after adding gateway JWT verification. Admin tests cover metadata and company and account suspension. All six Gemini actions returned text with synthetic input.

The startup script completed on this Mac with an existing Docker volume. The React screens are split by feature. The UI browser test covered the seeker flow. Employer and admin operations were tested at the HTTP layer. Test accounts and business data were removed after verification. No real outbound email or public deployment was attempted. The later split moved stateful services to separate databases and executable modules. See README.md for deployment gaps.

- [x] Publishing API and profile images tested with tests/publishing.mjs and tests/apply.mjs on an isolated database.

- [x] Verified structured resumes, public link revocation, private notes, employer evidence, interview times, alerts and withdrawal with tests/workflow.mjs.

- [x] All eight live coaching and job drafting actions passed tests/coach.mjs. Frontend build and search.test.mjs passed. Added image uploads, draft controls, filters, pay slider, sort, sharing and structured skill gaps.

- [x] Resume sections, templates, PDF download, share controls, coaching tools and application fields built. Multi-page PDF and legacy resume tests passed.

- [x] Employer dashboard metrics and empty queues passed insights.test.mjs. React build, PDF and search regression passed.

- [x] All 16 Maven modules built. Six distinct PostgreSQL databases and service logins verified. Full API regression passed via nginx. Nine React pages rendered from live gateway records. Mailpit received Kafka updates. Local deployment selected.

- [x] Live hiring insights passed through the rebuilt AI service and web proxy. Retry tests cover 502–504, quota and validation errors.

- [x] Tested transparent skill overlap and review list isolation. Eleven React views rendered against live API data including the screening dashboard and candidate directory.

## Scope and verification limits

The demo informed the UI and features. Candidate percentages show exact skill overlap. Automatic review lists never change hiring status. Employers make shortlisting decisions. External mail, public hosting, pixel-by-pixel video comparison and exhaustive browser testing were not performed. The browser check verified filtering, registration, a Classic resume with a structured skill, and live Gemini feedback on retry. The last round of local test records was removed.

- [x] PDF and DOCX uploads, byte-for-byte downloads, role and owner access, invalid files, size limits and independent application snapshots verified through nginx.

- [x] Verified local demo logins and repeat runs with 6 companies, 18 public jobs, 9 resumes and 21 applications. Documented private file uploads and testing.

- [x] Built the revised portal and exercised three role logins, city selection, filters and job navigation in Chrome across five viewport sizes.

- [x] Verified 16 role pages at seven widths in Chrome and exercised application review, filters, autocomplete and directory searches. Frontend build, search, resume and insights tests passed.

- [x] Built and restarted application service and verified that retrying a scheduled demo interview through the gateway leaves its history unchanged.

- [x] Verified existing PDF and application snapshot extraction, synthetic PDF feedback and DOCX gap analysis with Gemini, simulated status confirmations, and the three-role browser suite.

- [x] Chrome tests verified no browser dialogs or automatic AI requests and one request per successful analysis click with simulated Gemini responses.

- [x] Phases 1–3. Maven tests passed. Gateway tests returned structured gap and feedback responses and a cached feedback request completed in 90 ms. Limited SDK attempts after a transient timeout.

- [x] Phases 4–7. Five Maven checks and web build passed. Verified four Gemini excerpts against a synthetic resume and indexed 18 jobs in isolated pgvector. Local and Gemini-assisted searches returned the relevant Java role.

- [x] Phases 8–10. A demo saved-jobs tool query returned seven stream events. Follow-up recalled the first opening, and all four test messages were removed through the history endpoint. Maven and production web builds passed.

- [x] Phases 11–12. Kafka consumed 18 job events and one private skill index event. Verified admin restrictions, local filters, cached feedback, three-role UI and upload and status regressions. Network test detected gateway buffering of stream events.

- [x] Gateway and AI Maven package passed. Verified live structured feedback, Redis reuse and a seven-event synthetic cover letter stream over three network chunks.

- [x] Verified live employer draft rendering, local matches and admin metrics. Coach UI tests simulate history writes. Added reduced-motion, Unicode and stream interruption coverage and documented the local setup.

- [x] Verified long synthetic draft, focus mode, restore after clearing, reload and job-specific handoff in Chrome. The layout audit also identified horizontal table scrolling on smaller displays.

- [x] Verified responsive layouts and draft editing in Chrome across three roles. Production build and live synthetic Gemini draft passed.

- [x] Seven AI tests passed. Live portal returned all three quick lookups without provider attempts and one synthetic advice request followed by a cache hit.

- [x] Chrome checked four laptop heights and mobile width, retry and clear. Web build, three-role flows, streaming, local search and dashboard tests passed. Upload AI and status writes simulated.

- [x] All 16 reactor entries built. 24 JUnit tests and eleven rendered views passed. Local API workflows and Mailpit notifications verified.

- [x] Final local checklist recorded. Rebuilt web image, verified five Chrome suites, live feedback, gap, streaming and cached career advice. Provider I/O failures observed before successful reruns.
