# Local verification

Run from the project root after ./start.sh. HTTP and render tests create synthetic database records and Mailpit messages. Use a disposable stack if you want to keep the database empty. The admin test temporarily promotes a newly registered local test user and restores its original role in a finally block.

```sh
export API=http://127.0.0.1:5173/api
node tests/auth.mjs
node tests/publishing.mjs
node tests/apply.mjs
node tests/workflow.mjs
node tests/admin.mjs
(cd web && node search.test.mjs && node insights.test.mjs && node resume.test.mjs && node render.test.mjs)
```

The render test renders eleven React views from live gateway responses. The search, dashboard, retry and PDF tests are independent of the backend. Check the local SMTP inbox at http://localhost:8025 for submission, interview and withdrawal messages.

## Live Gemini checks

These send synthetic text to Google and consume provider quota. Run only with a configured key. The provider may throttle requests independently of Redis.

```sh
export API=http://127.0.0.1:5173/api
node tests/ai.mjs
node tests/coach.mjs
node tests/funnel.mjs
```

Run `API=http://127.0.0.1:5173/api node tests/documents.mjs` on a disposable local stack to check resume uploads, download permissions, validation and application copies. This creates test accounts.

### Responsive portal smoke test

With Chrome installed, the local Docker stack running, the web dependencies installed and the demo accounts seeded, run `node web/ui.test.mjs` from the repository root. The test reads the local demo credentials, signs into each role and checks 16 pages across seven widths. It exercises search, filters, location suggestions and application review. It needs an unapplied opening on the first results page and a resume. Opening job details increments views. No application is submitted. Optional screenshots can contain account details, so use a private directory outside Git for `SHOTS`.

With the same local demo setup, run `node web/uploads.test.mjs` for browser extraction and skill matching with synthetic PDF and DOCX responses. Set `LIVE_AI=1` to send synthetic samples and job context to the configured Gemini service instead of using stubbed responses. Run `node web/status.test.mjs` to check shortlist and interview feedback with simulated application updates.

Spring AI checks use the running demo stack. Run `node web/spring-ai.test.mjs` after Kafka has indexed the demo jobs. Use `LIVE_AI=1 node web/spring-ai.test.mjs` only with free quota to test synthetic structured feedback, Redis hits and streamed drafting.

Run `node web/ai-ui.test.mjs` with Chrome installed to check live admin metrics, local retrieval and the coach UI with simulated history and generation. The simulated history keeps the demo conversation intact. Set `LIVE_AI=1` to also draft a synthetic employer listing through Gemini without publishing it. The test reports observed editor text lengths. The number of intermediate renders depends on the model, network and browser.

Run `node web/stream.test.mjs` without services or API keys to verify split UTF-8 data, paced rendering, reduced motion and interrupted streams.

Run `node web/laptop.test.mjs` with Chrome and the local demo stack. It uses synthetic letter text to exercise editing, focus mode, restore, reload and handoff to an unapplied job without submitting. It checks for horizontal clipping on role pages at laptop and phone widths. Keep any optional SHOTS directory private and outside Git.
