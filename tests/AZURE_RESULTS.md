# Azure demo verification

Target [FindMeJob](https://findmejob-4165.koreacentral.cloudapp.azure.com/) in Korea Central. These checks describe a single run with synthetic data. The VM shuts down nightly at 23:00 IST.

## Results

- [x] 17 running containers. Eureka reported UP for the gateway and eight application services after the AI rollout. The public API returned 18 jobs after cleanup.
- [x] Identity, duplicate registration, profile changes, role enforcement and three demo logins.
- [x] Company and job creation, publishing, draft privacy, concurrent views, salary validation and image update.
- [x] Resume defaults, sharing, revocation, upload validation, PDF and DOCX downloads and application snapshots.
- [x] Saved jobs, duplicate applications, notes, repeat interview handling, review evidence, alerts and withdrawal.
- [x] Admin company suspension, user suspension and reactivation, and metadata lifecycle.
- [x] 11 React views with live data. Browser checks on 16 pages at seven widths, city suggestions, filters, review, laptop layouts and letter editing. The first navigation hit the local five-second timeout. The complete run passed with a 20-second Azure test allowance.
- [x] Kafka topics, job indexing, filtered vector retrieval, local career queries, history and deletion. Mailpit contained interview notifications.
- [x] Gemini interview coaching and duplicate cache hit, search filters, feedback, recommendations, tips, job draft, requirements, responsibilities, benefits, screening evidence, funnel insights, match and keyword search. 13 attempts plus one retry. Only tips timed out. It passed after the AI image update. Earlier deployment checks covered summary, gap, cover and extraction with four separate live calls.
- [x] 24 AI module tests passed during the rebuild. Local tests covered search, PDF generation, dashboard calculations, retry handling and streamed Unicode rendering.

The browser upload, status and coach suites simulate selected responses. Separate API checks used the deployed services. The live tests ran across two AI image versions. Only tips and local lookups were retested after the change. External delivery, every possible input, load endurance, disaster recovery and a shutdown/restart cycle were outside this run. Synthetic accounts, companies, drafts, applications and test mail remain. All five workflow postings were returned to draft.

## Running selected checks

Run from the repository root with the VM started. The ignored .env.azure-demo file is a JSON mapping of the three email addresses to their passwords. Keep it private.

```sh
TEST_AZURE=1 node web/ui.test.mjs
TEST_AZURE=1 node web/spring-ai.test.mjs
```

These next commands create test records. The last command also consumes Gemini quota. Supply only the required task names, separated by spaces. Omitting task names runs the full remaining-feature suite.

```sh
TEST_AZURE=1 node tests/azure-workflows.mjs workflow
API=https://findmejob-4165.koreacentral.cloudapp.azure.com/api DEMO_FILE=.env.azure-demo LIVE_AI=1 node tests/live-ai.mjs tips
```

## Deploying changes

The VM runs a copy of the project in /home/azureuser/portal. GitHub pushes do not update it automatically. Transfer reviewed source files over SSH, excluding secrets, generated output and local data. Keep the existing server .env and volumes. Run commands in the server portal directory.

- Frontend changes require a new web build and image. Run `(cd web && npm ci && npm run build)` and `sudo docker compose up -d --build --no-deps web`.
- For the AI service run `sudo mvn -B -pl Services/job-portal-ai-service -am package` then `sudo docker compose up -d --build --no-deps ai`. Rebuild all affected consumers after shared library changes.
- Environment-only changes require recreating the affected service, for example `sudo docker compose up -d --no-deps --force-recreate ai`. Restart alone retains the old environment.
- Documentation and test changes need no runtime rebuild. Database edits through the app are live. Plan migrations and backups separately for schema changes.
- After a rollout check `sudo docker compose ps`, service registration, HTTPS and a representative authenticated workflow. Do not delete volumes. Starting the existing VM uses the enabled findmejob systemd unit and existing images.
