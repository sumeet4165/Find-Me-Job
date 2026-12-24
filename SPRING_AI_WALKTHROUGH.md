# FindMeJob · Spring AI in 12 phases

Use a seeker login in one browser and an admin login in a separate browser profile. Open [AI tools](http://localhost:5173/tools) for the seeker and **Overview → AI usage** for the admin. Refresh the counters after each experiment. The steps are capabilities built in phases. A single upload does not invoke all twelve.

## Follow one uploaded PDF

Use your existing searchable PDF. For the example, assume the preview contains Java, Spring Boot, React and Kafka. Select **Java Backend Engineer · PrismForge Labs** if it is still open, or another job with comparable requirements. Check your actual preview before drawing conclusions about your skills.

~~~mermaid
flowchart TD
  Browser[React and Redux] --> Gateway[Spring Cloud Gateway]
  Gateway --> Resume[Resume service and stored document]
  Resume -->|Authorized download through gateway| Browser
  Browser --> Parser[Browser PDF.js or DOCX XML reader]
  Parser -->|Detected skills through gateway| Index[AI service and Kafka worker]
  Index --> Redis[Redis private skill vector and cache]
  Index --> PG[PostgreSQL and pgvector job index]
  Gateway --> AI[Spring Boot AI service]
  AI --> Local[Local matching and chat lookups]
  Local --> PG
  Local --> APIs[Jobs, companies, applications and saved jobs]
  AI --> Redis
  AI --> History[PostgreSQL conversation history]
  AI -->|When requested and uncached| Client[Spring AI ChatClient]
  Client --> Gemini[Google Gemini]
  Gemini -->|Structured output or streamed text| AI
~~~

The original PDF is stored by the resume service. The browser reads the text layer, normalizes whitespace and checks job skills, a built-in vocabulary and aliases. It uses word boundaries so JavaScript alone does not imply Java. Scanned images need a searchable text layer. Pattern matching removes common email addresses, web links and phone numbers from the preview, capped at 14,000 characters. Names and other personal details can remain. Review **Preview text and detected skills** before choosing cloud tools. Uploading alone makes no Gemini request.

## Test each phase

| Phase | What happens | What to try and what to expect |
|---|---|---|
| 1 · Spring AI client | The AI service chooses a task prompt and calls Gemini through ChatClient. The key stays on the service. | Open **Resume analyzer**, choose the PDF and generate once. Look for document feedback. This can share the full extracted preview and detected skills. |
| 2 · Structured output | The service requests JSON and validates fields, including a feedback score from 0 to 100. | Inspect that same answer for strengths, gaps, improvements and targets. The score describes document quality. |
| 3 · Cache and limits | A Spring AI advisor checks Redis by user, model, task, prompt and input for supported non-streaming tasks. Successful results last four hours. | Repeat the identical analysis. **Cache hits** should rise without an extra **Gemini attempt**. Resume analyzer and AI career feedback both use feedback. Draft streams have separate behavior. |
| 4 · Skill evidence | Gemini proposes skills and quotes. The server keeps only quotes present in the supplied text. Inferences still need human review. | Open **Skill evidence → Find evidence with Gemini**. Compare a Spring Boot quote with your PDF preview. A quote proves the text exists, not proficiency. |
| 5 · Local embeddings | A lightweight Spring AI EmbeddingModel turns skill words and related concepts into 1,024 numbers. It uses hashing and curated groups, with no local LLM. | Open **Job match recommendations → Find matches without Gemini**. Compare two resumes with different skills. Ranking can change without a Gemini attempt. |
| 6 · Vector search | PostgreSQL with pgvector orders current listings by similarity. The service checks active companies, deadlines, posting status and filters. | Try Remote, then a city without listings. Expect up to five eligible jobs, possibly zero. |
| 7 · Retrieval-augmented generation | **Explain matches with Gemini** sends resume evidence and up to five retrieved listings. The server checks returned job IDs. The gap analyzer separately selects up to 24 relevant lines and 5,000 characters of uploaded experience. | Compare local results with explanations. In **Skill gap analyzer**, select the PDF and a job, then **Analyze**. Check matching, partial, missing and learning items against the posting. A missing mention can mean missing evidence. |
| 8 · Read-only tools | The assistant now chooses local service calls in Java. It does not let Gemini loop over tools. No apply or status changes are available. | Open **Career assistant**. Select each shortcut and press **Send**. Compare results with Saved jobs and Applications. Saved results include up to 15 open jobs, statuses up to 30 records and search up to five nearest roles excluding prior applications. |
| 9 · Chat memory | Spring AI keeps eight messages per user in PostgreSQL. Reads ignore conversations inactive for seven days. Advice uses up to four earlier messages of up to 900 characters each. | Refresh after a lookup. Enable Gemini and ask “Which skill from that first role should I practice?” Repeat immediately for a cached reply. Clear history only if you want to delete the conversation. Cached advice expires separately after 20 minutes. |
| 10 · Streaming | The gateway forwards newline-delimited JSON events as they arrive. Browser rendering can combine chunks. | Open **Cover letter builder**, select the PDF and role and choose **Generate draft**. Edit, expand and copy without another call. Regeneration can consume another request. |
| 11 · Background indexing | Kafka workers reconcile job changes about every 90 seconds and build private skill vectors in Redis for four hours. A missing vector can be computed locally on demand. | Load a new searchable resume, then refresh admin metrics. A new skill set should produce an indexing event. Reopening identical skills may reuse existing data. |
| 12 · Observability | Admin metrics show app-level attempts, cache hits, elapsed time, failures and indexing. Counters reset on service restart except the Redis daily budget. | Compare **Tool requests** with **Gemini attempts** before and after the three shortcuts. Expect three additional requests and zero additional attempts when no other users are active. Token totals cover non-streaming calls only. |

## Keep usage low

- Start with local matching and the three quick lookups. Career assistant opens in local-only mode. Choosing a shortcut fills the composer. Press Enter to send or Shift+Enter for another line.
- For advice, enable Gemini. The current question, recent chat and relevant records may leave the app. The assistant does not automatically attach your resume. A fresh question uses at most one model attempt. An identical immediate repeat with unchanged context can reuse the cached answer. New facts, different context or expiry can cause a new attempt.
- An attempted generation may count even after a timeout. Retry in Career assistant is manual. Local limits are 8 attempts per user per minute, 10 per project per minute and 150 per UTC day. These are app limits. The admin panel cannot measure Google's remaining allowance. Keep billing disabled.
- The assistant recognizes common lookup wording. For precise city, salary or mode filtering use the dedicated recommendations form. Local ranking and keyword extraction can miss synonyms. Check the original posting.

## Reproduce checks from the project directory

With the local stack running, use Node 22 and Chrome. The coach integration test requires an empty demo seeker history and removes the test conversation. Run it when nobody else is using the demo seeker. Leave LIVE_AI unset for local tests.

~~~sh
mvn -o -pl Services/job-portal-ai-service -am test
node web/stream.test.mjs
node web/spring-ai.test.mjs
node web/coach.test.mjs
node web/ai-ui.test.mjs
~~~

For an optional synthetic advice and cache check, run LIVE_AI=1 node web/coach.test.mjs with an unbilled project. It may use one Gemini request.
