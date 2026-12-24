import React from "react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Bookmark,
  MapPin,
  Search,
  ArrowUpRight,
  ArrowRight,
  BriefcaseBusiness,
} from "lucide-react";
import { usePortal, save, run } from "./store";
import { seeker, modes, AI } from "./shared";

function Pin({ job }) {
  const { saved = [], user } = usePortal();
  const go = useNavigate();
  const pin = saved.find((x) => x.data.jobId === job.id);
  if (user && user.role !== seeker) return null;
  return (
    <button
      className="icon"
      aria-label={pin ? "Remove saved job" : "Save job"}
      onClick={() =>
        !user
          ? go("/login")
          : run(() =>
              pin
                ? save("/saved/" + pin.id, null, "DELETE")
                : save("/saved/" + job.id, {}),
            )
      }
    >
      <Bookmark fill={pin ? "currentColor" : "none"} />
    </button>
  );
}
function Jobs({ savedOnly }) {
  const { jobs, companies, saved = [], metadata, user } = usePortal();
  const [q, query] = useState(""),
    [loc, where] = useState(""),
    [mode, filter] = useState(""),
    [cat, category] = useState("");
  const result = jobs.filter(
    ({ id, data: d }) =>
      (!savedOnly || saved.some((x) => x.data.jobId === id)) &&
      d.status !== "Closed" &&
      companies.some((c) => c.id == d.companyId && c.data.active) &&
      (!d.deadline || new Date(d.deadline + "T23:59:59") >= new Date()) &&
      (!mode || d.mode === mode) &&
      (!cat || d.category === cat) &&
      Object.values(d).join(" ").toLowerCase().includes(q.toLowerCase()) &&
      (d.location || "").toLowerCase().includes(loc.toLowerCase()),
  );
  return (
    <>
      <section className="hero">
        <div className="rings" />
        <small>CAREER EXPLORER</small>
        <h1>
          {savedOnly ? (
            "Saved jobs"
          ) : (
            <>
              Find your next <em>role.</em>
            </>
          )}
        </h1>
        <div className="search">
          <Search />
          <input
            aria-label="Search jobs"
            placeholder="Job title, company or skill"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
          <MapPin />
          <input
            aria-label="Location"
            placeholder="Location"
            value={loc}
            onChange={(e) => where(e.target.value)}
          />
          {user && q && (
            <AI task="search" input={q} set={query}>
              AI search
            </AI>
          )}
          <button
            onClick={() =>
              document
                .getElementById("results")
                .scrollIntoView({ behavior: "smooth" })
            }
          >
            Search jobs
          </button>
        </div>
      </section>
      <div className="row spread" id="results">
        <h2>
          {result.length}{" "}
          {result.length === 1 ? "opportunity" : "opportunities"}
        </h2>
        <div className="row">
          <select
            aria-label="Work mode"
            value={mode}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All work modes</option>
            {modes.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Category"
            value={cat}
            onChange={(e) => category(e.target.value)}
          >
            <option value="">All categories</option>
            {metadata
              .filter((m) => m.data.type === "category")
              .map((x) => (
                <option key={x.id}>{x.data.name}</option>
              ))}
          </select>
        </div>
      </div>
      <div className="grid">
        {result.map((j) => (
          <article className="panel job" key={j.id}>
            <div className="row">
              <span className="mark">{j.data.company?.[0]}</span>
              <b>{j.data.company}</b>
              <Pin job={j} />
            </div>
            <Link to={"/jobs/" + j.id}>
              <h2>{j.data.title}</h2>
            </Link>
            <p>
              <MapPin /> {j.data.location || "Flexible"}
            </p>
            <Tags data={j.data} />
            <div className="row spread foot">
              <b>{j.data.salary || "Salary undisclosed"}</b>
              <Link to={"/jobs/" + j.id}>
                View role <ArrowUpRight />
              </Link>
            </div>
          </article>
        ))}
      </div>
      {!result.length && (
        <section className="panel empty">
          <BriefcaseBusiness />
          <h2>
            {savedOnly
              ? "No saved roles yet"
              : !jobs.length
                ? "No open roles yet"
                : "No matching jobs"}
          </h2>
          <p>
            {savedOnly
              ? "Use the bookmark on a job to save it here."
              : !jobs.length
                ? user
                  ? "Complete your resume while you wait for new openings."
                  : "Create an employer profile to post a role, or start your resume as a job seeker."
                : "Try different filters or check back for new listings."}
          </p>
          {!jobs.length && !savedOnly && (
            <Link className="btn start" to={user ? "/resumes" : "/signup"}>
              {user ? "My resumes" : "Get started"} <ArrowUpRight />
            </Link>
          )}
        </section>
      )}
    </>
  );
}
function Tags({ data: d }) {
  return (
    <div className="row">
      {[d.mode, d.type, d.level, d.category, d.tags]
        .filter(Boolean)
        .map((s, i) => (
          <span className="pill" key={i}>
            {s}
          </span>
        ))}
    </div>
  );
}
function Details() {
  const { jobs, user, resumes = [], applications = [] } = usePortal();
  const { id } = useParams();
  const job = jobs.find((j) => j.id == id);
  const [answer, set] = useState("");
  if (!job) return <h2>Job unavailable</h2>;
  const d = job.data,
    cv = resumes.find((x) => x.data.primary) || resumes[0];
  return (
    <>
      <Link to="/">← Back to jobs</Link>
      <div className="columns">
        <section className="panel stack">
          <small>{d.company}</small>
          <h1>{d.title}</h1>
          <Tags data={d} />
          <h2>About the role</h2>
          <p>{d.description}</p>
          <b>Skills</b>
          <p>{d.skills}</p>
          {cv && (
            <AI
              task="match"
              input={{
                job: d,
                skills: cv.data.skills,
                experience: cv.data.experience,
              }}
              set={set}
            >
              Compare my skills
            </AI>
          )}
          {answer && <p className="insight">{answer}</p>}
        </section>
        <aside className="panel stack">
          <div className="row spread">
            <h2>{d.salary || "Salary undisclosed"}</h2>
            <Pin job={job} />
          </div>
          <p>{d.location}</p>
          <p>Openings · {d.openings || 1}</p>
          <p>Deadline · {d.deadline || "Open until filled"}</p>
          {(!user || user.role === seeker) &&
            (applications.some((a) => a.data.jobId == id) ? (
              <Link to="/applications">Application submitted</Link>
            ) : (
              <Link className="btn" to={user ? "/apply/" + id : "/login"}>
                Apply now <ArrowRight />
              </Link>
            ))}
        </aside>
      </div>
    </>
  );
}

export { Jobs, Details };
