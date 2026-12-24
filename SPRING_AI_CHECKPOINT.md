# FindMeJob Spring AI checkpoint

The installation runs locally on an 8 GB Mac. Use an unbilled Gemini project and local Mailpit. Keep credentials in ignored configuration.

- 2972a5e covers 1–3. Spring AI 2.0.4 ChatClient and Google GenAI integration, JSON schemas and output validation, per-user Redis caching and quotas. Live synthetic feedback 1201 ms then 90 ms cached.
- 064cf83 covers 4–7. Skill evidence with exact quote validation, local Spring AI domain feature embeddings, pgvector in isolated vectors container, RAG over five active jobs with filters and focused gap excerpts. Four synthetic quotes verified. Compact hashed concepts and synonyms rather than a neural model. Local retrieval available without Gemini.
- b6c1c5f covers 8–10. Read-only openings, saved jobs and application status tools. Eight-message PostgreSQL chat memory, history deletion and NDJSON streaming drafts. Live demo saved jobs and follow-up remembered the first role. Test chat was cleared.
- a7272f0 covers 11–12. Kafka job reconciliation every 90 seconds and private skills indexing after local parsing. Redis holds transient skills and vectors. No automatic cloud inference. Admin Micrometer dashboard, unit tests and web/spring-ai.test.mjs. Verified 18 job index events, one resume event, admin role check and local filters. Chrome regression passed for 3 roles, status, upload stubs, search, insights and PDF exports.

## Gateway and browser checks

Commit 67f04b3 adds a dedicated authenticated stream route. The gateway forwards NDJSON frames to the browser. A live cover-letter test delivered seven events in three network chunks. Network chunk boundaries can vary. The browser suite verifies the admin usage panel and local matches against the real stack. Coach UI tests simulate writes to protect existing chat history. The end-to-end tool and memory tests used synthetic demo data.

Run from the git root with Docker Desktop, Node 22 and JDK 22.

```sh
export JAVA_HOME=$(/usr/libexec/java_home -v 22)
export MAVEN_OPTS=-Xmx320m
docker compose ps
mvn -o -pl Services/job-portal-ai-service,cloud/gateway -am package
(cd web && npm run build)
docker compose up -d --no-deps --build ai gateway web
# Allow Eureka to refresh after a restart, usually 30–60 seconds.
node web/spring-ai.test.mjs
LIVE_AI=1 node web/spring-ai.test.mjs
node web/ai-ui.test.mjs
node web/ui.test.mjs
node web/status.test.mjs
node web/uploads.test.mjs
node web/search.test.mjs && node web/insights.test.mjs && node web/resume.test.mjs
```

Fresh install uses ./start.sh. scripts/databases.mjs --keys-only also generates VECTOR_DB_PASSWORD. Never overwrite existing database passwords. No raw account data or prompts in logs or commits.

## Final local verification

The stack ran with 17 containers, about 2.83 GiB combined container use at one sample. This excludes Docker VM overhead, the browser and Maven. Five backend tests and the production frontend build passed. Chrome showed 27 intermediate and final states on a 2,542-character synthetic job draft. The browser paces large bursts for up to 36 frames, except with reduced motion. No job was published. Run `node web/stream.test.mjs` for deterministic stream checks and `LIVE_AI=1 node web/ai-ui.test.mjs` for the optional employer draft smoke test.
