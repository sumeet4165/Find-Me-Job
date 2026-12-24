Run against a local development stack only. These scripts create synthetic records and messages. The admin test temporarily promotes a newly created test user in the local Compose database and restores its role in a finally block. The AI test sends synthetic text to Gemini and consumes six requests.

```sh
export API=http://127.0.0.1:5173/api
node tests/auth.mjs
node tests/apply.mjs
node tests/admin.mjs
node tests/ai.mjs
```

The application test also runs domain.mjs. Set TEST_AI=1 to include live skill comparison during that flow. Check the local SMTP inbox at http://localhost:8025 for Submitted and Interview notifications.
