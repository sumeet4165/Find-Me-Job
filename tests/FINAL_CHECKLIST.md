# Local release verification

Tested the local Docker stack through the gateway with synthetic accounts and documents. See [commands](README.md) and the [12-phase walkthrough](../SPRING_AI_WALKTHROUGH.md). Tests create local records, job views and Mailpit messages. Run against a disposable database for a pristine demo.

## Builds and infrastructure

- [x] All 16 Maven reactor entries built with the local database configuration from start.sh. 24 JUnit cases passed, including 16 AI prompt and response contract cases with synthetic outputs.
- [x] Production Vite build and local web image rebuild. React Router emitted module directive warnings during bundling.
- [x] 17 containers running. Eureka reported the gateway and eight application services UP.
- [x] Local Kafka job indexing and pgvector retrieval, including work mode and no-match filters.
- [x] Mailpit received application submission, interview and withdrawal messages. External email delivery was outside scope.

## Workflows through the local API

- [x] Identity, duplicate signup, login, profile edits, role restrictions.
- [x] Companies, employer job ownership, draft visibility, publishing, salary validation, concurrent views and profile images.
- [x] Resume creation and defaults, sharing and revocation, PDF and DOCX uploads, malformed and oversize rejection, protected download and retained application copy.
- [x] Save, unsave, apply, duplicate rejection, private notes, interview and repeated interview, review evidence, alert read state, withdrawal and terminal status protection.
- [x] Admin account management, company suspension and metadata management. The admin test restores its synthetic account role.
- [x] Eleven React views rendered from live gateway responses. Fixed the test to locate its Vite root when launched from the repository directory.

## Browser and AI

- [x] Chrome seeker, employer and admin routes, laptop and phone widths, search and city suggestions, application review, letter editing and handoff.
- [x] Search visibility, dashboard calculations, skill coverage, duplicate handling, legacy resume sections and four multi-page PDF exports.
- [x] Synthetic PDF and DOCX extraction and browser skill matching. Simulated analysis and gap results, shortlist and interview writes, chat failure, retry and clear.
- [x] Live admin metrics and three local assistant lookups with zero new Gemini attempts. Local-only advice blocked as intended.
- [x] Fragmented Unicode, interrupted streams and reduced motion. A separate live synthetic cover letter produced seven events.
- [x] Changed AI retry handling so transient GET failures can retry once. Generation requests and deletes do not repeat automatically after errors. Tested GET, POST and DELETE across six status codes.
- [x] Tested the production image with owner-only build files. Initial login returned 403. After assigning the image assets to nginx, portal and login returned HTTP 200 and uploads, AI UI, three-role UI, laptop and status browser suites all passed.
- [x] Live synthetic resume feedback and gap analysis passed on the final Chrome run. Structured feedback, Redis cache counters and cover-letter streaming passed through the gateway. Live coaching produced one Gemini answer and a cache hit on repetition.

## Limits and remaining risks

- Earlier live feedback and gap requests returned 502 with provider I/O errors. Later runs passed. This does not establish uninterrupted Gemini availability or a remaining Google quota.
- To conserve the free allowance, the legacy bulk provider scripts tests/ai.mjs, tests/coach.mjs and tests/funnel.mjs were not run against Google. Offline contracts cover expected shapes and instructions, not the quality of generated text.
- Tested Chrome locally. No Safari, production hosting, external mail delivery, load testing or long-duration expiry checks. Synthetic accounts, job listings, applications and messages remain in the local stack.
