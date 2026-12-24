import { AiUsage } from "./AiUsage";
import { FileInfo } from "./FileInfo";
import { notify } from "./notify";
import { Document } from "./Documents";
import React, { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { usePortal, api, run, save } from "./store";
import { AI, Field, employer, admin } from "./shared";
import { Paper } from "./Resume";
import {
  skillCoverage,
  fullMatchQueue,
  metrics,
  statuses,
  terminal,
} from "./insights";
import { Bell, ArrowUpRight } from "lucide-react";
const date = (v) =>
  new Date(v).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function Alerts() {
  const { user, alerts = [] } = usePortal();
  const [open, toggle] = useState(false),
    [items, set] = useState(alerts);
  useEffect(() => set(alerts), [alerts]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden)
        api("/applications/alerts")
          .then(set)
          .catch(() => {});
    }, 30000);
    return () => clearInterval(timer);
  }, [user.id]);
  const ref = React.useRef(null);
  useEffect(() => {
    if (!open) return;
    function close(e) {
      if (
        e.key === "Escape" ||
        (e.type === "pointerdown" && !ref.current?.contains(e.target))
      )
        toggle(false);
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const unread = items.filter((a) => !a.data.seen).length;
  return (
    <div className="bell" ref={ref}>
      <button
        className="icon"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <Bell />
        {unread > 0 && <b>{unread}</b>}
      </button>
      {open && (
        <div className="panel stack inbox">
          <div className="row spread">
            <b>Notifications</b>
            <button
              className="quiet"
              onClick={() =>
                run(() => save("/applications/alerts/read", null, "PUT"))
              }
            >
              Mark all read
            </button>
          </div>
          {!items.length && <p>No updates yet.</p>}
          {items.map((a) => (
            <Link key={a.id} to="/applications" onClick={() => toggle(false)}>
              {!a.data.seen && "● "}
              {a.data.message}
              <p>{date(a.created)}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
function Timeline({ item }) {
  const d = item.data;
  return (
    <section className="stack">
      <h2>Status history</h2>
      {(d.history || [{ status: d.status, at: item.created }])
        .filter(
          (h, i, all) =>
            !i ||
            h.status !== all[i - 1].status ||
            h.interview !== all[i - 1].interview,
        )
        .map((h, i) => (
          <div key={i} className="event">
            <b>{h.status}</b>
            <p>{date(h.at)}</p>
            {h.interview && <p>Interview · {date(h.interview)}</p>}
          </div>
        ))}
    </section>
  );
}
function Review({ item }) {
  const { jobs, mine = [], reviews } = usePortal(),
    d = item.data,
    path = "/applications/" + item.id;
  const [notes, set] = useState([]),
    [note, write] = useState(""),
    [status, change] = useState(""),
    [busy, wait] = useState(false),
    [time, schedule] = useState("");
  const read = async () => set(await api(path + "/notes"));
  useEffect(() => {
    run(read);
  }, [path]);
  const job = [...mine, ...jobs].find((j) => j.id === d.jobId)?.data;
  const summary = reviews.find((r) => r.owner === item.id)?.data.summary;
  return (
    <>
      <Link to="/applications">← All applications</Link>
      <h1>
        {d.name} · {d.title}
      </h1>
      <p>{d.email}</p>
      <div className="columns applicantDetail">
        <section className="stack">
          <div className="panel stack">
            <h2>Application details</h2>
            <p>
              Applied {date(item.created)} · Salary{" "}
              {d.expectedSalary || "Flexible"} · Available{" "}
              {d.availableFrom || "By arrangement"}
            </p>
            <p>{d.additional}</p>
            <b>Cover letter</b>
            <p className="letterRead">{d.cover || "No letter attached"}</p>
          </div>
          <div className="panel stack">
            <h2>Internal notes</h2>
            {notes.map((n) => (
              <p key={n.id}>
                {n.data.text} · {date(n.created)}
              </p>
            ))}
            <Field area label="Private note" value={note} onChange={write} />
            <button
              disabled={!note.trim()}
              onClick={() =>
                run(async () => {
                  await api(path + "/notes", { text: note });
                  write("");
                  await read();
                })
              }
            >
              Add note
            </button>
          </div>
          {d.resume.fileName ? (
            <Document path={path} data={d.resume} />
          ) : (
            <Paper data={d.resume} />
          )}
        </section>
        <aside className="stack">
          <section className="panel stack">
            <small>Current status</small>
            <h2 aria-live="polite">{d.status}</h2>
            {d.interview && <p>{date(d.interview)}</p>}
            {!terminal(d.status) && (
              <>
                <Field
                  label="New status"
                  options={[
                    "Choose a status",
                    ...statuses
                      .slice(1, -1)
                      .filter((s) => s !== d.status || s === "Interview"),
                  ]}
                  value={status || "Choose a status"}
                  onChange={change}
                />
                {status === "Shortlisted" && (
                  <p>
                    Confirm to notify the candidate. Choose Interview to
                    schedule a time.
                  </p>
                )}
                {status === "Interview" && (
                  <Field
                    type="datetime-local"
                    label="Interview in your local time"
                    value={time}
                    onChange={schedule}
                  />
                )}
                <button
                  disabled={
                    busy ||
                    !statuses.includes(status) ||
                    (status === "Interview" && !time)
                  }
                  onClick={() =>
                    run(async () => {
                      if (status === "Interview") {
                        const next = new Date(time);
                        if (!(next > Date.now()))
                          throw Error("Choose a future interview time.");
                        if (next.getTime() === Date.parse(d.interview))
                          throw Error(
                            "This interview is already scheduled at that time.",
                          );
                      }
                      wait(true);
                      try {
                        await save(
                          path + "/" + status,
                          {
                            note,
                            interview:
                              status === "Interview"
                                ? new Date(time).toISOString()
                                : "",
                          },
                          "PUT",
                        );
                        notify(
                          status === "Interview"
                            ? "Interview scheduled · " + date(time)
                            : "Status updated to " + status,
                        );
                        change("");
                        schedule("");
                        write("");
                        await read();
                      } finally {
                        wait(false);
                      }
                    })
                  }
                >
                  {busy
                    ? "Saving…"
                    : status === "Interview"
                      ? "Schedule interview"
                      : status === "Shortlisted"
                        ? "Confirm shortlist"
                        : "Update status"}{" "}
                  {note && !busy ? "with note" : ""}
                </button>
              </>
            )}
          </section>
          <section className="panel">
            <Timeline item={item} />
          </section>
          <section className="panel stack">
            <FileInfo cv={d.resume} />
            <h2>Technical evidence</h2>
            <Coverage item={item} details />
            <p>
              Check the resume before making a decision. Gemini summarizes
              stated skills.
            </p>
            <AI
              cv={d.resume}
              task="screen"
              input={{
                requirements: job?.requirements,
                skillsNeeded: job?.skills,
                skills: d.resume.skills,
                experience: d.resume.experience,
              }}
              set={(summary) =>
                save(path + "/review/evidence", { summary }, "PUT")
              }
            >
              Review skill evidence
            </AI>
            {summary && <p className="insight">{summary}</p>}
          </section>
        </aside>
      </div>
    </>
  );
}
function Coverage({ item, details = false }) {
  const { mine = [] } = usePortal();
  const result = skillCoverage(item, mine);
  if (item.data.resume?.fileName && !item.data.resume.parsed)
    return (
      <span>
        {item.data.resume.parseError ? "Text unavailable" : "Reading resume…"}
      </span>
    );
  if (!result) return <span>No listed skills</span>;
  const { matched, missing, percent } = result;
  return (
    <div className="stack">
      <span className="pill" title={matched.join(", ")}>
        {percent}% · {matched.length}/{matched.length + missing.length} listed
        skills
      </span>
      {result.related && <span>Related evidence · {result.related}</span>}
      {details && (
        <>
          <p>Matched · {matched.join(", ") || "None listed"}</p>
          <p>Verify · {missing.join(", ") || "All listed"}</p>
        </>
      )}
    </div>
  );
}
function Table({ apps }) {
  const { reviews = [] } = usePortal();
  return (
    <div className="panel scroll applicants">
      <table>
        <thead>
          <tr>
            {[
              "Candidate",
              "Job position",
              "Status",
              "Skill coverage",
              "Evidence",
              "Applied",
              "Action",
            ].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {apps.map((a) => (
            <tr key={a.id}>
              <td data-label="Candidate">
                <b>{a.data.name}</b>
                <p>{a.data.email}</p>
              </td>
              <td data-label="Job position">{a.data.title}</td>
              <td data-label="Status">
                <span className="pill" data-stage={a.data.status}>
                  {a.data.status}
                </span>
              </td>
              <td data-label="Skill coverage">
                <Coverage item={a} />
              </td>
              <td data-label="Evidence">
                {reviews.some((r) => r.owner === a.id) ? "Ready" : "—"}
              </td>
              <td data-label="Applied">{a.created.slice(0, 10)}</td>
              <td data-label="Action">
                <Link
                  aria-label={"Review " + a.data.name + " for " + a.data.title}
                  to={"/applications/" + a.id}
                >
                  Review <ArrowUpRight />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!apps.length && <p>No applications to show.</p>}
    </div>
  );
}
export function Applications({ directory = false }) {
  const { user, applications } = usePortal(),
    { id } = useParams();
  const [q, set] = useState(""),
    [filter, select] = useState("");
  const list = applications.filter(
    (a) =>
      (!filter || a.data.status === filter) &&
      [a.data.title, a.data.name, a.data.email, a.data.company]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const item = applications.find((a) => a.id == id);
  if (item && user.role === employer)
    return <Review key={item.id} item={item} />;
  return (
    <section className="stack">
      <h1>
        {directory
          ? "Candidates"
          : user.role === employer
            ? "Applications"
            : "My applications"}
      </h1>
      <div className="row">
        <input
          type="search"
          aria-label="Search applications"
          placeholder="Search applications"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <select
          aria-label="Filter status"
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {directory ? (
        <div className="grid">
          {[...new Set(list.map((a) => a.owner))].map((owner) => {
            const group = list.filter((a) => a.owner === owner);
            return (
              <section className="panel stack" key={owner}>
                <h2>{group[0].data.name}</h2>
                <p>{group[0].data.email}</p>
                {group.map((a) => (
                  <Link key={a.id} to={"/applications/" + a.id}>
                    {a.data.title} · {a.data.status} →
                  </Link>
                ))}
              </section>
            );
          })}
        </div>
      ) : user.role === employer ? (
        <Table apps={list} />
      ) : (
        <>
          {!list.length && (
            <p>
              {q || filter
                ? "No applications match these filters."
                : "No applications yet."}
            </p>
          )}
          {list.map((a) => (
            <article className="panel stack" key={a.id}>
              <div className="row spread">
                <h2>{a.data.title}</h2>
                <span className="pill" data-stage={a.data.status}>
                  {a.data.status}
                </span>
              </div>
              <p>
                {a.data.company} · {date(a.created)}
              </p>
              {!["Rejected", "Withdrawn"].includes(a.data.status) && (
                <progress
                  aria-label="Application progress"
                  max="5"
                  value={Math.min(statuses.indexOf(a.data.status) + 1, 5)}
                />
              )}
              <details>
                <summary>View status history</summary>
                <Timeline item={a} />
                {a.data.resume.fileName && user.role !== admin && (
                  <Document
                    path={"/applications/" + a.id}
                    data={a.data.resume}
                  />
                )}
              </details>
              <div className="row spread">
                <Link to={"/jobs/" + a.data.jobId}>View job →</Link>
                {!terminal(a.data.status) && user.role !== admin && (
                  <button
                    className="quiet"
                    onClick={() =>
                      confirm("Withdraw this application?") &&
                      run(() =>
                        save(
                          "/applications/" + a.id + "/Withdrawn",
                          null,
                          "PUT",
                        ),
                      )
                    }
                  >
                    Withdraw
                  </button>
                )}
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
export function Dashboard({ screening = false }) {
  const [advice, setAdvice] = useState("");
  const {
      user,
      applications: apps,
      reviews = [],
      jobs,
      users,
      companies,
      mine = [],
    } = usePortal(),
    m = metrics(apps, reviews),
    isAdmin = user.role === admin;
  const open = mine.filter((j) => !["Closed", "Draft"].includes(j.data.status));
  const stats = isAdmin
    ? {
        Users: users.length,
        Companies: companies.length,
        Jobs: jobs.length,
        Applications: apps.length,
      }
    : screening
      ? {
          "Applications today": m.today,
          "Reviewed today": m.reviewedToday,
          Shortlisted: m.counts.Shortlisted,
          "Awaiting review": m.queue.length,
        }
      : {
          "Active jobs": open.length,
          Applications: apps.length,
          Interviews: m.counts.Interview,
          Hired: m.counts.Hired,
        };
  return (
    <section className="stack">
      <div className="row spread">
        <h1>
          {isAdmin
            ? "Admin overview"
            : screening
              ? "AI screening dashboard"
              : "Employer dashboard"}
        </h1>
        {!isAdmin && (
          <Link className="btn" to="/jobs">
            Manage jobs →
          </Link>
        )}
      </div>
      <div className="stats">
        {Object.entries(stats).map(([k, v]) => (
          <article className="panel" key={k}>
            <p>{k}</p>
            <h1>{v}</h1>
          </article>
        ))}
      </div>
      {isAdmin && <AiUsage />}
      <div className="columns">
        <section className="panel stack">
          <h2>Application breakdown</h2>
          {Object.entries(m.counts).map(([k, n]) => (
            <div className="bar" key={k}>
              {k}
              <progress max={apps.length || 1} value={n} />
              {n}
            </div>
          ))}
        </section>
        {isAdmin ? (
          <section className="panel stack">
            <h2>Manage portal</h2>
            {["users", "companies", "metadata"].map((k) => (
              <Link key={k} to={"/" + k}>
                {k} →
              </Link>
            ))}
          </section>
        ) : (
          <aside className="panel stack">
            <h2>Screening coverage</h2>
            <div className="ring" style={{ "--pct": m.coverage + "%" }}>
              <b>{m.coverage}%</b>
            </div>
            <p>
              {m.screened} of {m.active.length} active applications with
              evidence reports
            </p>
            <Link to="/screening">View screening queue →</Link>
          </aside>
        )}
      </div>
      {!isAdmin && (
        <>
          <div className="insight">
            {m.queue.length} applications awaiting evidence review.{" "}
            {open.length
              ? open.reduce((n, j) => n + (j.data.views || 0), 0) +
                " views across your open roles."
              : "Create a company and publish a role to begin."}
          </div>
          <AI
            input={{
              counts: m.counts,
              awaitingReview: m.queue.length,
              roles: open.map((j) => ({
                views: j.data.views || 0,
                openings: j.data.openings || 1,
              })),
            }}
            task="insights"
            set={setAdvice}
          >
            Generate hiring insights
          </AI>
          {advice && <p className="insight">{advice}</p>}
          <h2>{screening ? "Needs review" : "Recent applications"}</h2>
          <Table apps={screening ? m.queue : apps.slice(0, 6)} />
          {screening ? (
            <>
              <h2>Automatic review list · All listed skills</h2>
              <p>
                Exact matches between the job and resume skill lists. Experience
                and proficiency need human review. No status changes are made
                here.
              </p>
              <Table apps={fullMatchQueue(apps, mine)} />
              <h2>Employer shortlist</h2>
              <Table
                apps={apps.filter((a) => a.data.status === "Shortlisted")}
              />
              <h2>Reviewed</h2>
              <Table
                apps={apps.filter((a) => reviews.some((r) => r.owner === a.id))}
              />
            </>
          ) : (
            <div className="columns">
              <div className="panel stack">
                <h2>Active jobs</h2>
                {open.map((j) => (
                  <Link key={j.id} to={"/jobs/" + j.id}>
                    {j.data.title} · {j.data.views || 0} views
                  </Link>
                ))}
              </div>
              <div className="panel stack">
                <h2>Quick actions</h2>
                <Link to="/jobs">Post a role</Link>
                <Link to="/applications">Review applicants</Link>
                <Link to="/company">Company profile</Link>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
