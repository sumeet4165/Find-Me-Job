import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Copy,
  Download,
  Expand,
  Minimize2,
  Sparkles,
  Undo2,
  ArrowRight,
  Square,
  FileText,
} from "lucide-react";
import { FileInfo } from "./FileInfo";
import { run, usePortal } from "./store";
import { notify } from "./notify";
import { streamText } from "./stream";
import { evidence } from "./resumeData";

export function letterKey(userId, jobId, cvId) {
  return "letter:" + userId + ":" + jobId + ":" + cvId;
}
export function readLetter(key) {
  return sessionStorage.getItem(key) || "";
}

export function Letter({
  cv,
  job,
  storage,
  onEdit,
  onBusy,
  children,
  initial,
}) {
  const [text, setText] = useState(() => initial ?? readLetter(storage)),
    [backup, undo] = useState(null),
    [busy, wait] = useState(false),
    [expanded, expand] = useState(false),
    [copied, copy] = useState(false),
    [saved, mark] = useState(true);
  const request = useRef(),
    paper = useRef(),
    dialog = useRef();
  useEffect(() => () => request.current?.abort(), []);
  function edit(value) {
    copy(false);
    setText(value);
    onEdit?.(value);
    try {
      if (value) sessionStorage.setItem(storage, value);
      else sessionStorage.removeItem(storage);
      mark(true);
    } catch {
      mark(false);
    }
  }
  async function generate() {
    copy(false);
    const active = new AbortController();
    request.current = active;
    if (
      paper.current.getBoundingClientRect().top < 75 ||
      window.innerWidth <= 900
    )
      paper.current.scrollIntoView({ block: "start" });
    wait(true);
    onBusy?.(true);
    const original = text;
    undo(original || null);
    try {
      const result = await streamText(
        "cover",
        JSON.stringify({ resume: evidence(cv), job }),
        (value) => {
          if (!active.signal.aborted) setText(value);
        },
        active.signal,
      );
      if (!active.signal.aborted) {
        edit(result);
        notify("Draft ready to edit");
      }
    } catch (e) {
      setText(original);
      if (!active.signal.aborted) throw e;
    } finally {
      if (request.current === active) {
        request.current = null;
        wait(false);
        onBusy?.(false);
      }
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    a.download = "Cover letter - " + job.company + ".txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const editor = (full) => (
    <>
      <div className="row spread letterbar">
        <b>
          <FileText /> {words} {words === 1 ? "word" : "words"}
        </b>
        <div className="row">
          {backup !== null && !busy && (
            <button
              type="button"
              className="quiet"
              onClick={() => {
                edit(backup);
                undo(null);
              }}
            >
              <Undo2 />
              Restore
            </button>
          )}
          <button
            type="button"
            className="soft"
            disabled={!words || busy}
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(text);
                copy(true);
                if (!full) notify("Letter copied");
              })
            }
          >
            <Copy />
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            disabled={!words || busy}
            className="icon"
            title="Download as text"
            aria-label="Download letter"
            onClick={download}
          >
            <Download />
          </button>
          <button
            type="button"
            className="icon"
            title={full ? "Exit focus mode" : "Expand editor"}
            aria-label={full ? "Exit focus mode" : "Expand editor"}
            onClick={() => {
              if (full) dialog.current.close();
              else {
                expand(true);
                dialog.current.showModal();
                requestAnimationFrame(() =>
                  dialog.current.querySelector("textarea").focus(),
                );
              }
            }}
          >
            {full ? <Minimize2 /> : <Expand />}
          </button>
        </div>
      </div>
      <textarea
        aria-label={full ? "Expanded cover letter" : "Cover letter"}
        readOnly={busy}
        placeholder={
          "Dear hiring team at " +
          job.company +
          ",\n\nWrite your letter here, or generate a first draft from your resume."
        }
        value={text}
        onChange={(e) => edit(e.target.value)}
      />
      <div className="row spread letterfoot">
        <span role="status">
          {busy
            ? "Writing your draft…"
            : !saved
              ? "Storage unavailable · Copy before leaving"
              : words
                ? "Saved in this tab"
                : "Ready to write"}
        </span>
        {busy ? (
          <button
            className="quiet"
            type="button"
            onClick={() => request.current?.abort()}
          >
            <Square />
            Stop
          </button>
        ) : (
          words > 0 && (
            <button
              className="quiet"
              type="button"
              onClick={() => {
                undo(text);
                edit("");
              }}
            >
              Clear
            </button>
          )
        )}
      </div>
    </>
  );
  return (
    <div className="letterLayout">
      <aside className="panel stack letterSettings">
        {children}
        <div>
          <small>WRITING FOR</small>
          <h2>{job.title}</h2>
          <p>{[job.company, job.location].filter(Boolean).join(" · ")}</p>
        </div>
        {cv.fileName ? (
          <FileInfo cv={cv} />
        ) : (
          <p>
            Generating a draft shares your resume details and the role with
            Gemini.
          </p>
        )}
        <button
          type="button"
          disabled={busy || (!!cv.fileName && !cv.parsed)}
          onClick={() => run(generate)}
        >
          <Sparkles />
          {busy ? "Drafting…" : words ? "Regenerate draft" : "Generate draft"}
        </button>
        {words > 0 && !busy && (
          <small>You can restore the last draft after regenerating.</small>
        )}
      </aside>
      <section ref={paper} className="panel letterPaper">
        {editor(false)}
      </section>
      <dialog
        ref={dialog}
        className="focusLetter"
        aria-label="Cover letter editor"
        onClose={() => expand(false)}
      >
        {expanded && editor(true)}
      </dialog>
    </div>
  );
}

export function Builder({ resumes, jobs, selected }) {
  const { user, applications = [] } = usePortal();
  const [resumeId, pick] = useState(selected.id),
    [jobId, choose] = useState(jobs[0].id),
    [busy, wait] = useState(false);
  const r = resumes.find((x) => x.id == resumeId) || selected,
    j = jobs.find((x) => x.id == jobId) || jobs[0];
  const storage = letterKey(user.id, j.id, r.id);
  const applied = applications.some((a) => a.data.jobId === j.id);
  return (
    <section className="stack builder">
      <Link to="/tools">← All AI tools</Link>
      <div className="row spread">
        <h1>Cover letter builder</h1>
        {!busy && (
          <Link
            className="btn soft"
            to={applied ? "/applications" : "/apply/" + j.id + "?cv=" + r.id}
          >
            {applied ? "View applications" : "Use in application"}{" "}
            <ArrowRight />
          </Link>
        )}
      </div>
      <Letter
        key={storage}
        storage={storage}
        job={j.data}
        cv={r.data}
        onBusy={wait}
      >
        <label>
          Resume
          <select
            disabled={busy}
            value={r.id}
            onChange={(e) => pick(e.target.value)}
          >
            {resumes.map((x) => (
              <option key={x.id} value={x.id}>
                {x.data.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Job
          <select
            disabled={busy}
            value={j.id}
            onChange={(e) => choose(e.target.value)}
          >
            {jobs.map((x) => (
              <option key={x.id} value={x.id}>
                {x.data.title} · {x.data.company}
              </option>
            ))}
          </select>
        </label>
      </Letter>
    </section>
  );
}
