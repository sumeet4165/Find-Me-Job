import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Send, Bookmark, Briefcase, ClipboardList } from "lucide-react";
import { api, run } from "./store";
import { streamText } from "./stream";

const shortcuts = [
  [Bookmark, "Show my saved jobs"],
  [Briefcase, "Find remote Java openings I haven’t applied to"],
  [ClipboardList, "Summarize my application statuses"],
];

export function Coach() {
  const [turns, show] = useState([]),
    [draft, edit] = useState(""),
    [busy, wait] = useState(false),
    [ready, start] = useState(false),
    [error, fail] = useState(""),
    [local, setLocal] = useState(true),
    [source, setSource] = useState(""),
    [loading, setLoading] = useState(true),
    log = useRef(),
    input = useRef();
  async function load() {
    setLoading(true);
    fail("");
    try {
      show(await api("/ai/history"));
      start(true);
    } catch {
      fail("Couldn’t load chat history. Check your connection.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, error]);
  async function ask(text = draft) {
    const q = text.trim();
    if (!q || busy || !ready) return;
    const previous = turns.filter((t) => !t.failed);
    const base = [...previous, { role: "user", text: q }];
    wait(true);
    edit("");
    fail("");
    setSource("");
    const answer = (text) =>
      show([...base, { role: "assistant", text }].slice(-8));
    answer("Checking…");
    try {
      await streamText("coach", q, answer, undefined, {
        localOnly: local,
        source: setSource,
      });
    } catch (e) {
      show([...previous, { role: "user", text: q, failed: true }]);
      edit(q);
      fail(e.message);
      setSource("");
    } finally {
      wait(false);
      requestAnimationFrame(() =>
        input.current?.focus({ preventScroll: true }),
      );
    }
  }
  return (
    <section className="coach">
      <div className="row spread">
        <Link to="/tools">← AI tools</Link>
        <button
          className="quiet"
          disabled={!turns.length || busy}
          onClick={() =>
            run(async () => {
              await api("/ai/history", null, "DELETE");
              show([]);
              edit("");
              fail("");
              setSource("");
            })
          }
        >
          Clear history
        </button>
      </div>
      <h1>Career assistant</h1>
      <div className="coachGrid">
        <aside className="panel stack">
          <h2>Quick lookups</h2>
          <small>Always local · No Gemini quota</small>
          {shortcuts.map(([Icon, q]) => (
            <button
              key={q}
              className="soft"
              disabled={!ready || busy}
              onClick={() => {
                edit(q);
                input.current?.focus();
              }}
            >
              <Icon />
              {q}
            </button>
          ))}
          <small>
            Last 8 messages available for 7 days. Clear history to remove the
            conversation.
          </small>
        </aside>
        <div className="panel chatPane">
          <div
            className="conversation"
            ref={log}
            role="log"
            aria-label="Conversation"
          >
            {loading ? (
              <p>Loading history…</p>
            ) : (
              ready &&
              !turns.length && (
                <div className="chatWelcome">
                  <h2>What would you like to explore?</h2>
                  <p>
                    Choose a quick lookup or ask about your job search. For
                    tailored advice, turn on Gemini below.
                  </p>
                </div>
              )
            )}
            {turns.map((m, i) => (
              <section className={m.role} key={i}>
                <small>
                  {m.role === "user" ? "You" : "Career assistant"}
                  {m.role !== "user" && i === turns.length - 1 && source
                    ? " · " + source
                    : ""}
                </small>
                <p>{m.text}</p>
              </section>
            ))}
            {error && (
              <div role="alert" className="row spread">
                {error}
                <button
                  disabled={busy || (ready && !draft.trim())}
                  className="soft"
                  onClick={() => (ready ? ask() : load())}
                >
                  {ready ? "Retry" : "Reload"}
                </button>
              </div>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
          >
            <label className="coachToggle">
              <input
                type="checkbox"
                checked={!local}
                disabled={busy}
                onChange={(e) => setLocal(!e.target.checked)}
              />
              Allow Gemini for advice
            </label>
            <small>
              {local
                ? "Local only · No API calls to Gemini"
                : "Up to one request per question. Shares your question, recent chat and relevant job records."}
            </small>
            <div className="chatInput">
              <textarea
                ref={input}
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
                    ask();
                  }
                }}
                disabled={busy || !ready}
              />
              <button disabled={!ready || busy || !draft.trim()}>
                <Send />
                {busy ? "Checking…" : "Send"}
              </button>
            </div>
            <small>Enter to send · Shift + Enter for a new line</small>
          </form>
        </div>
      </div>
    </section>
  );
}
