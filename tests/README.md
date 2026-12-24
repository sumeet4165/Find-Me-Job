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
