import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Send, Sparkles } from "lucide-react";
import { api, run } from "./store";
import { streamText } from "./stream";

export function Coach() {
  const [turns, show] = useState([]),
    [draft, edit] = useState(""),
    [busy, wait] = useState(false),
    [ready, start] = useState(false),
    tail = useRef();
  useEffect(() => {
    run(async () => {
      show(await api("/ai/history"));
      start(true);
    });
  }, []);
  useEffect(() => {
    if (busy)
      tail.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [turns, busy]);
  async function ask() {
    const input = draft.trim();
    if (!input || busy) return;
    const base = [...turns, { role: "user", text: input }];
    wait(true);
    edit("");
    const answer = (text) =>
      show([...base, { role: "assistant", text }].slice(-8));
    answer("Checking…");
    try {
      await streamText("coach", input, answer);
    } catch (e) {
      edit(input);
      show(turns);
      throw e;
    } finally {
      wait(false);
    }
  }
  return (
    <section className="narrow stack">
      <Link to="/tools">← AI tools</Link>
      <div className="row spread">
        <h1>Career assistant</h1>
        <button
          disabled={!turns.length || busy}
          className="quiet"
          onClick={() =>
            run(async () => {
              await api("/ai/history", null, "DELETE");
              show([]);
            })
          }
        >
          Clear history
        </button>
      </div>
      <p>
        Gemini can read your saved jobs, application statuses and current
        openings when needed. Only you can apply or change a status. Your last
        eight messages are kept for seven days.
      </p>
      <div className="panel stack conversation">
        {!turns.length && (
          <>
            <h2>
              <Sparkles /> What would you like to explore?
            </h2>
            {[
              "Show my saved jobs",
              "Find remote Java openings I haven’t applied to",
              "Summarize my application statuses",
            ].map((q) => (
              <button key={q} className="soft" onClick={() => edit(q)}>
                {q}
              </button>
            ))}
          </>
        )}
        {turns.map((m, i) => (
          <section className={m.role} key={i}>
            <small>{m.role === "user" ? "You" : "Career assistant"}</small>
            <p>{m.text}</p>
          </section>
        ))}
        <div ref={tail} />
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          run(ask);
        }}
      >
        <textarea
          aria-label="Message"
          maxLength={1200}
          placeholder="Ask about your job search…"
          value={draft}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              run(ask);
            }
          }}
          disabled={busy || !ready}
        />
        <button disabled={!ready || busy || !draft.trim()}>
          <Send />
          {busy ? "Working…" : "Send to Gemini"}
        </button>
      </form>
    </section>
  );
}
