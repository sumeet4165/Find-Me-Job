import { Builder } from "./Letter";
import { Coach } from "./Coach";
import { Suggest } from "./Suggest";
import { FileInfo } from "./FileInfo";
import { UploadResume, Document } from "./Documents";
import React, { useState, useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Fields, Form, AI, Output } from "./shared";
import { api, save, usePortal, run } from "./store";
import {
  sections,
  templates,
  rows,
  lines,
  contact,
  evidence,
  pdf,
} from "./resumeData";
import { JobCard, Gap } from "./Jobs";
import { openJobs } from "./search";
import {
  FileText,
  Sparkles,
  Target,
  Compass,
  PenLine,
  Plus,
} from "lucide-react";

export function Paper({ data: d }) {
  return (
    <article className={"paper " + (d.template || "Professional")}>
      <section>
        <h2>{d.fullName || d.name}</h2>
        <b>{d.headline}</b>
        <p>{contact(d)}</p>
      </section>
      <p>{d.summary}</p>
      {Object.keys(sections).map(
        (k) =>
          lines(d, k).length > 0 && (
            <section key={k}>
              <h3>{k}</h3>
              {lines(d, k).map((v, i) => (
                <p key={i}>{v}</p>
              ))}
            </section>
          ),
      )}
    </article>
  );
}
function Preview({ data }) {
  return (
    <>
      <div className="row">
        <button
          type="button"
          onClick={() =>
            run(async () => {
              (await pdf(data)).save("Resume.pdf");
            })
          }
        >
          Download PDF
        </button>
        <button className="soft" type="button" onClick={() => window.print()}>
          Print preview
        </button>
      </div>
      <Paper data={data} />
    </>
  );
}
export function PublicResume() {
  const { token } = useParams(),
    [data, set] = useState();
  useEffect(() => {
    api("/resumes/public/" + token)
      .then(set)
      .catch(() => set(null));
  }, [token]);
  return data ? (
    <section className="narrow">
      <Preview data={data} />
    </section>
  ) : (
    <p>
      {data === null ? "This resume link is unavailable." : "Loading resume…"}
    </p>
  );
}
function Editor({ record, close }) {
  const [data, set] = useState(record.data);
  return (
    <div className="columns editor">
      <Form
        title="Resume editor"
        submit={async () => {
          await save(
            "/resumes" + (record.id ? "/" + record.id : ""),
            data,
            record.id ? "PUT" : "POST",
          );
          close();
        }}
      >
        <div className="fieldPairs">
          <Fields
            data={data}
            set={set}
            fields={{
              name: ["Resume label", "text", true],
              template: ["Template", templates],
              fullName: "Full name",
              headline: "Professional title",
              contact: "Email",
              phone: "Phone",
              city: "Location",
              website: "Portfolio",
              summary: ["Summary", "area"],
            }}
          />
        </div>
        <AI
          task="resume"
          input={evidence(data)}
          set={(summary) => set((current) => ({ ...current, summary }))}
        >
          Draft summary
        </AI>
        {Object.entries(sections).map(([k, labels]) => {
          const values = rows(data, k),
            change = (list) => set({ ...data, [k]: list });
          return (
            <details key={k}>
              <summary>
                {k.toUpperCase()} · {values.length}
              </summary>
              {values.map((row, i) => (
                <div className="stack insight" key={i}>
                  <Fields
                    data={row}
                    fields={Object.fromEntries(
                      labels.map((l) => [
                        l,
                        ["Achievements", "Description"].includes(l)
                          ? [l, "area"]
                          : l,
                      ]),
                    )}
                    set={(v) => change(values.map((r, j) => (i === j ? v : r)))}
                  />
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => change(values.filter((r, j) => i !== j))}
                  >
                    Remove entry
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="soft"
                onClick={() => change([...values, {}])}
              >
                + Add {k}
              </button>
            </details>
          );
        })}
        <button className="quiet" type="button" onClick={close}>
          Cancel
        </button>
      </Form>
      <aside className="stack">
        <Preview data={data} />
      </aside>
    </div>
  );
}
export function Resumes() {
  const { resumes, user } = usePortal(),
    [item, edit] = useState(null),
    [preview, view] = useState(null),
    [copied, copy] = useState(null);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [!!item, !!preview]);
  const create = (template) =>
    edit({
      data: {
        name: "My resume",
        fullName: user.fullName,
        contact: user.email,
        phone: user.phone || "",
        template,
      },
    });
  if (item) return <Editor record={item} close={() => edit(null)} />;
  if (preview)
    return (
      <section className="narrow stack">
        <button className="quiet" onClick={() => view(null)}>
          ← My resumes
        </button>
        <Preview data={preview} />
      </section>
    );
  return (
    <>
      <div className="row spread">
        <h1>My resumes</h1>
        <UploadResume />
        <button onClick={() => create(templates[0])}>
          <Plus />
          New resume
        </button>
      </div>
      {resumes.some((r) => r.data.primary) && (
        <p className="notice">
          ★ Default resume · {resumes.find((r) => r.data.primary).data.name}
        </p>
      )}
      <div className="grid">
        {resumes.map(({ id, data: d }) =>
          d.fileName ? (
            <section key={id} className="panel stack">
              <Document path={"/resumes/" + id} data={d} />
              <p>
                Private · Sent to employers only when you apply with this file.
              </p>
              <FileInfo cv={d} />
              <div className="row">
                {Object.entries(tasks).map(([task, [label, Icon]]) => (
                  <Link
                    className="btn soft"
                    key={task}
                    to={"/tools?task=" + task + "&cv=" + id}
                  >
                    <Icon />
                    {label}
                  </Link>
                ))}
              </div>
              {!d.primary && (
                <button
                  className="soft"
                  onClick={() =>
                    run(() => save("/resumes/" + id + "/default", null, "PUT"))
                  }
                >
                  Set as default
                </button>
              )}
              <button
                className="quiet"
                onClick={() =>
                  confirm(
                    "Delete this file? Submitted applications keep their copy.",
                  ) && run(() => save("/resumes/" + id, null, "DELETE"))
                }
              >
                Delete
              </button>
            </section>
          ) : (
            <section key={id} className="panel stack">
              <div className="mini">
                <Paper data={d} />
              </div>
              <div className="row spread">
                <h2>{d.name}</h2>
                <span className="pill">{d.template || templates[0]}</span>
              </div>
              <label>
                Completion · {d.score}%<progress max="100" value={d.score} />
              </label>
              <div className="row">
                <button className="soft" onClick={() => view(d)}>
                  View
                </button>
                <button onClick={() => edit({ id, data: d })}>Edit</button>
                <button
                  className="quiet"
                  onClick={() =>
                    confirm("Delete resume?") &&
                    run(() => save("/resumes/" + id, null, "DELETE"))
                  }
                >
                  Delete
                </button>
              </div>
              <Link className="btn soft" to={"/tools?task=feedback&cv=" + id}>
                ✧ AI career feedback
              </Link>
              {!d.primary && (
                <button
                  className="quiet"
                  onClick={() =>
                    run(() => save("/resumes/" + id + "/default", null, "PUT"))
                  }
                >
                  Set as default
                </button>
              )}
              <button
                className="quiet"
                onClick={() => {
                  if (
                    d.shareId ||
                    confirm(
                      "Anyone with the link will see the entire resume including contact details. Share?",
                    )
                  )
                    run(() =>
                      save(
                        "/resumes/" + id + "/visibility/" + !d.shareId,
                        null,
                        "PUT",
                      ),
                    );
                }}
              >
                {d.shareId
                  ? "Public · Revoke link"
                  : "Private · Create public link"}
              </button>
              {d.shareId && (
                <button
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(
                        location.origin + "/cv/" + d.shareId,
                      );
                      copy(id);
                    })
                  }
                >
                  {copied === id ? "Copied" : "Copy public link"}
                </button>
              )}
            </section>
          ),
        )}
      </div>
      <h2>Resume templates</h2>
      <div className="templateGrid">
        {templates.map((t) => (
          <button key={t} className="panel stack" onClick={() => create(t)}>
            <div className="mini">
              <Paper
                data={{
                  template: t,
                  fullName: user.fullName,
                  contact: user.email,
                  headline: t,
                  skills: "Skills",
                  experience: "Experience",
                }}
              />
            </div>
            {t}
          </button>
        ))}
      </div>
    </>
  );
}
const tasks = {
  extract: ["Skill evidence", Sparkles],
  analyze: ["Resume analyzer", FileText],
  cover: ["Cover letter builder", PenLine],
  gap: ["Skill gap analyzer", Target],
  recommend: ["Job match recommendations", Compass],
  feedback: ["AI career feedback", Sparkles],
};
export function Tools() {
  const { jobs, companies, resumes: all = [] } = usePortal(),
    resumes = all,
    [params] = useSearchParams();
  const [prefs, update] = useState({ city: "", mode: "", minimum: "" });
  const task = params.get("task"),
    [cv, select] = useState(params.get("cv") || ""),
    [job, choose] = useState(""),
    [out, set] = useState(null);
  const active = openJobs(jobs, companies),
    r =
      resumes.find((x) => x.id == cv) ||
      resumes.find((x) => x.data.primary) ||
      resumes[0],
    role = active.find((x) => x.id == job) || active[0];
  useEffect(() => {
    set(null);
    select(params.get("cv") || "");
  }, [params]);
  if (task === "coach") return <Coach />;
  if (!Object.hasOwn(tasks, task))
    return (
      <>
        <h1>AI-powered tools</h1>
        <p>Choose a tool to work with your resume and active openings.</p>
        <div className="tools">
          <Link className="panel stack" to="/tools?task=coach">
            <Sparkles />
            <h2>Career assistant</h2>
            <span>Ask about openings and applications →</span>
          </Link>
          {Object.entries(tasks).map(([k, [name, Icon]]) => (
            <Link key={k} className="panel stack" to={"/tools?task=" + k}>
              <Icon />
              <h2>{name}</h2>
              <p>
                {
                  {
                    extract: "See the lines that support each skill.",
                    analyze: "Check clarity, strengths and missing details.",
                    cover: "Write or refine a letter for an opening.",
                    gap: "Compare your experience with a role.",
                    recommend:
                      "Find openings that fit your skills and preferences.",
                    feedback: "Plan improvements and explore target roles.",
                  }[k]
                }
              </p>
            </Link>
          ))}
        </div>
      </>
    );
  if (!r)
    return (
      <Link className="btn" to="/resumes">
        Upload or create a resume to use AI tools
      </Link>
    );
  if (task === "cover" && active.length)
    return <Builder resumes={resumes} jobs={active} selected={r} />;
  const needsJob = ["gap", "cover"].includes(task);
  return (
    <section className="stack toolPage">
      <Link to="/tools">← All AI tools</Link>
      <h1>{tasks[task][0]}</h1>
      {!r.data.fileName && task !== "gap" && (
        <p>Uses Google Gemini. Check your resume text before sharing it.</p>
      )}
      {task !== "gap" && (
        <label>
          Resume
          <select
            value={r.id}
            onChange={(e) => {
              select(e.target.value);
              set(null);
            }}
          >
            {resumes.map((x) => (
              <option key={x.id} value={x.id}>
                {x.data.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {needsJob && role && (
        <label>
          Job
          <select
            value={role.id}
            onChange={(e) => {
              choose(e.target.value);
              set(null);
            }}
          >
            {active.map((x) => (
              <option key={x.id} value={x.id}>
                {x.data.title} · {x.data.company}
              </option>
            ))}
          </select>
        </label>
      )}
      {(needsJob || task === "recommend") && !role ? (
        <p>There are no open jobs yet.</p>
      ) : task === "gap" ? (
        <Gap key={role.id} job={role.data} initial={cv} onSelect={select} />
      ) : (
        <>
          <FileInfo cv={r.data} />
          {task === "recommend" && (
            <section className="panel stack">
              <h2>Match preferences</h2>
              <p>
                Search all current openings locally. Gemini can explain the five
                closest results.
              </p>
              <Suggest
                label="City"
                placeholder="Any city"
                value={prefs.city}
                onChange={(city) => {
                  set(null);
                  update({ ...prefs, city });
                }}
              />
              <Fields
                fields={{
                  mode: ["Work mode", ["", "Remote", "Hybrid", "On-site"]],
                  minimum: ["Minimum annual salary (₹)", "number"],
                }}
                data={prefs}
                set={(v) => {
                  set(null);
                  update(v);
                }}
              />
              <button
                disabled={!!r.data.fileName && !r.data.parsed}
                onClick={() =>
                  run(async () => {
                    const response = await api("/ai/retrieve", {
                      input: JSON.stringify({
                        resume: evidence(r.data),
                        detected: r.data.fileName ? r.data.skills : undefined,
                        ...prefs,
                      }),
                    });
                    set({
                      matches: JSON.parse(response.text).map((x) => ({
                        id: x.id,
                        reason:
                          "Local match · " +
                          [x.mode, x.location, x.skills]
                            .filter(Boolean)
                            .join(" · "),
                      })),
                    });
                  })
                }
              >
                Find matches without Gemini
              </button>
            </section>
          )}
          {task === "extract" && (
            <p>
              Check the quoted evidence before adding any inferred skills to
              your resume.
            </p>
          )}
          <AI
            key={r.id + ":" + role?.id + task}
            cv={r.data}
            task={task === "analyze" ? "feedback" : task}
            input={
              task === "extract"
                ? {
                    text: r.data.fileName
                      ? r.data.experience
                      : JSON.stringify(evidence(r.data)),
                  }
                : {
                    resume: evidence(r.data),
                    job: needsJob ? role?.data : undefined,
                    ...(task === "recommend"
                      ? {
                          detected: r.data.fileName ? r.data.skills : undefined,
                          ...prefs,
                        }
                      : {}),
                  }
            }
            set={(s) => set(task === "cover" ? s : JSON.parse(s))}
          >
            {task === "recommend"
              ? "Explain matches with Gemini"
              : task === "extract"
                ? "Find evidence with Gemini"
                : "Generate"}
          </AI>
        </>
      )}
      {task === "extract" && out?.evidence && (
        <div className="grid">
          {!out.evidence.length && <p>No verifiable excerpts found.</p>}
          {out.evidence.map((v, i) => (
            <article key={i} className="panel stack">
              <span className="pill">
                {v.category} · {v.inferred ? "Inferred" : "Stated"}
              </span>
              <h2>{v.skill}</h2>
              <p>“{v.quote}”</p>
            </article>
          ))}
        </div>
      )}
      {out && task === "recommend" && (
        <>
          {!out.matches?.length && <p>No relevant openings found.</p>}
          {out.matches?.map((m) => {
            const j = active.find((x) => x.id == m.id);
            return (
              j && (
                <section key={j.id}>
                  <p className="insight">{m.reason}</p>
                  <JobCard job={j} />
                </section>
              )
            );
          })}
        </>
      )}
      {out?.score != null && (
        <section className="panel stack">
          <h2>Profile strength · {out.score}/100</h2>
          <progress max="100" value={out.score} />
          {["strengths", "gaps", "improvements", "targets"].map((k) => (
            <div key={k}>
              <b>{k.toUpperCase()}</b>
              <Output values={out[k]} />
            </div>
          ))}
          <Link to={"/tools?task=recommend&cv=" + r.id}>
            Find matching jobs →
          </Link>
        </section>
      )}
    </section>
  );
}
