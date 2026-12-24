import { FileInfo } from "./FileInfo";
import { Suggest } from "./Suggest";
import { notify } from "./notify";
import {
  SlidersHorizontal,
  Clock3,
  Check,
  Sparkles,
  X,
  Wallet,
} from "lucide-react";
import React from "react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Bookmark,
  MapPin,
  ArrowUpRight,
  ArrowRight,
  BriefcaseBusiness,
} from "lucide-react";
import { usePortal, save, run } from "./store";
import { seeker, modes, AI } from "./shared";

function Pin({ job }) {
  const { saved = [], user } = usePortal();
  const go = useNavigate();
  const [pending, wait] = useState(false);
  const pin = saved.find((x) => x.data.jobId === job.id);
  if (user && user.role !== seeker) return null;
  return (
    <button
      className="icon"
      aria-pressed={!!pin}
      disabled={pending}
      aria-label={pin ? "Remove saved job" : "Save job"}
      onClick={() =>
        !user
          ? go("/login")
          : run(async () => {
              wait(true);
              try {
                await (pin
                  ? save("/saved/" + pin.id, null, "DELETE")
                  : save("/saved/" + job.id, {}));
                notify(pin ? "Removed from saved jobs" : "Job saved");
              } finally {
                wait(false);
              }
            })
      }
    >
      <Bookmark fill={pin ? "currentColor" : "none"} />
    </button>
  );
}
import { useEffect } from "react";
import { api } from "./store";
import { Output } from "./shared";
import { levels, types, pay, openJobs, search } from "./search";
export function JobCard({ job }) {
  const { companies, counts, applications = [] } = usePortal(),
    d = job.data,
    c = companies.find((c) => c.id == d.companyId)?.data;
  return (
    <article className="panel listing">
      <div>
        {c?.logo ? (
          <img className="mark" src={c.logo} alt="" />
        ) : (
          <span className="mark">{d.company[0]}</span>
        )}
      </div>
      <section className="stack">
        <Link to={"/jobs/" + job.id}>
          <h2>{d.title}</h2>
        </Link>
        <p>
          {[d.company, c?.industry || d.category].filter(Boolean).join(" · ")}
        </p>
        <div className="row facts">
          <span>
            <MapPin />
            {d.location || "Flexible"}
          </span>
          <span>
            <BriefcaseBusiness />
            {d.type}
          </span>
          <span>
            <Wallet />
            {pay(d)}
          </span>
        </div>
        <div className="row">
          {applications.some((a) => a.data.jobId === job.id) && (
            <span className="pill applied">
              <Check /> Applied
            </span>
          )}
          {[d.mode, d.level, d.skills, d.tags]
            .filter(Boolean)
            .flatMap((x) => String(x).split(","))
            .map((x, i) => (
              <span className="pill" key={i}>
                {x}
              </span>
            ))}
        </div>
        <p>
          <Clock3 />{" "}
          {new Date(job.created).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}{" "}
          · {counts[job.id] || 0} applicant{counts[job.id] === 1 ? "" : "s"} ·{" "}
          {d.openings || 1} opening{Number(d.openings || 1) === 1 ? "" : "s"} ·{" "}
          {d.views || 0} views
        </p>
      </section>
      <Pin job={job} />
    </article>
  );
}
function Jobs({ savedOnly }) {
  const { jobs, companies, user, saved = [], metadata } = usePortal();
  const [filters, show] = useState(false),
    [smart, enable] = useState(false);
  const cacheKey = "browse:" + (user?.id || "guest") + ":" + !!savedOnly;
  const initial = React.useMemo(
    () =>
      JSON.parse(
        typeof window === "undefined"
          ? "{}"
          : sessionStorage.getItem(cacheKey) || "{}",
      ),
    [cacheKey],
  );
  const [f, change] = useState(initial.f || {}),
    [sort, order] = useState(initial.sort || "Newest first"),
    [page, paginate] = useState(initial.page || 1),
    [prompt, ask] = useState("");
  useEffect(() => {
    sessionStorage.setItem(cacheKey, JSON.stringify({ f, sort, page }));
  }, [f, sort, page, cacheKey]);
  const jump = () => document.querySelector("#results").scrollIntoView();
  const active = Object.entries(f).flatMap(([key, v]) =>
    []
      .concat(v || [])
      .filter(Boolean)
      .map((value) => [key, value]),
  );
  const set = (v) => {
    change(v);
    paginate(1);
  };
  const result = search(
    openJobs(jobs, companies).filter(
      (j) => !savedOnly || saved.some((x) => x.data.jobId === j.id),
    ),
    f,
    sort,
  );
  const salaryCeiling = Math.max(
    500000,
    ...jobs.map((j) => +j.data.salaryMax || 0),
  );
  const pages = Math.max(1, Math.ceil(result.length / 8)),
    current = Math.min(page, pages);
  const options = {
    type: types,
    mode: modes,
    level: levels,
    category: [
      ...new Set([
        ...metadata
          .filter((m) => m.data.type === "category")
          .map((m) => m.data.name),
        ...jobs.map((j) => j.data.category).filter(Boolean),
      ]),
    ],
  };
  const toggle = (k, v) => {
    let arr = [].concat(f[k] || []);
    set({
      ...f,
      [k]: arr.includes(v) ? arr.filter((a) => a !== v) : [...arr, v],
    });
  };
  return (
    <>
      <section className="hero">
        <h1>
          {savedOnly ? (
            <>
              Your <em>saved jobs</em>
            </>
          ) : (
            <>
              Find your <em>next job</em>
            </>
          )}
        </h1>
        <p>
          {savedOnly
            ? "Pick up where you left off."
            : "Explore openings from " +
              new Set(openJobs(jobs, companies).map((j) => j.data.companyId))
                .size +
              " companies hiring now."}
        </p>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            document.activeElement.blur();
            jump();
          }}
        >
          <Suggest
            keyword
            label="Search jobs"
            placeholder="Job title, company or skill"
            value={f.q}
            onChange={(q) => set({ ...f, q })}
          />
          <Suggest
            label="Location"
            placeholder="City or location"
            value={f.location}
            onChange={(location) => set({ ...f, location })}
          />
          <button>
            Search jobs <ArrowRight />
          </button>
        </form>
        <div className="row shortcuts">
          <b>Quick filters</b>
          {[
            ["mode", "Remote"],
            ["mode", "Hybrid"],
            ["type", "Full time"],
            ["type", "Internship"],
          ].map(([k, v]) => (
            <button
              key={v}
              aria-pressed={[].concat(f[k] || []).includes(v)}
              onClick={() => toggle(k, v)}
            >
              {[].concat(f[k] || []).includes(v) && <Check />}
              {v}
            </button>
          ))}
          {user && (
            <button aria-expanded={smart} onClick={() => enable(!smart)}>
              <Sparkles /> AI search
            </button>
          )}
        </div>
        {user && smart && (
          <div className="row smart">
            <input
              placeholder="Describe a role, location and salary to search with AI"
              value={prompt}
              onChange={(e) => ask(e.target.value)}
            />
            <AI
              input={prompt}
              task="filters"
              set={(v) => {
                const obj = JSON.parse(v);
                set(
                  Object.fromEntries(
                    Object.entries(obj).filter(
                      ([k, v]) =>
                        [
                          "mode",
                          "level",
                          "q",
                          "location",
                          "type",
                          "min",
                          "max",
                        ].includes(k) &&
                        ["number", "string"].includes(typeof v) &&
                        v,
                    ),
                  ),
                );
              }}
            >
              Search with AI
            </AI>
          </div>
        )}
      </section>
      <div className="browse" id="results">
        <section className="matches">
          <div className="row spread resultTitle">
            <h2 aria-live="polite">
              {savedOnly ? "Saved jobs" : "Job openings"}{" "}
              <span>{result.length}</span>
            </h2>
            <button
              className="mobileFilter soft"
              aria-expanded={filters}
              onClick={() => {
                show(!filters);
                requestAnimationFrame(jump);
              }}
            >
              <SlidersHorizontal />
              Filters
            </button>
            <select
              aria-label="Sort"
              value={sort}
              onChange={(e) => {
                order(e.target.value);
                paginate(1);
              }}
            >
              {[
                "Newest first",
                "Oldest first",
                "Highest salary",
                "Most viewed",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {active.length > 0 && (
            <div className="row chips">
              {active.map(([k, v]) => (
                <button
                  className="soft"
                  key={k + v}
                  onClick={() =>
                    Array.isArray(f[k]) ? toggle(k, v) : set({ ...f, [k]: "" })
                  }
                >
                  {["min", "max"].includes(k)
                    ? k + " ₹" + Number(v).toLocaleString("en-IN")
                    : v}
                  <X />
                </button>
              ))}
              <button className="quiet" onClick={() => set({})}>
                Reset
              </button>
            </div>
          )}

          {result.slice((current - 1) * 8, current * 8).map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
          {!result.length && (
            <div className="empty panel">
              <BriefcaseBusiness />
              <h2>{jobs.length ? "No matching roles" : "No openings yet"}</h2>
              <p>
                {savedOnly
                  ? "Bookmark a job to save it here."
                  : jobs.length
                    ? "Try clearing your filters."
                    : "Employers can create a company and publish the first job. Job seekers can start a resume."}
              </p>
              {active.length ? (
                <button onClick={() => set({})}>Clear filters</button>
              ) : (
                <Link
                  className="btn start"
                  to={user ? (savedOnly ? "/" : "/resumes") : "/signup"}
                >
                  {user
                    ? savedOnly
                      ? "Browse jobs"
                      : "Build resume"
                    : "Get started"}
                </Link>
              )}
            </div>
          )}
          {pages > 1 && (
            <div className="row spread">
              <button
                disabled={current === 1}
                onClick={() => {
                  paginate(current - 1);
                  jump();
                }}
              >
                Previous
              </button>
              {current} / {pages}
              <button
                disabled={current === pages}
                onClick={() => {
                  paginate(current + 1);
                  jump();
                }}
              >
                Next
              </button>
            </div>
          )}
        </section>{" "}
        <aside className={"panel stack filters " + (filters ? "expanded" : "")}>
          <div className="row spread">
            <h2>
              <SlidersHorizontal /> Filters
            </h2>
            <button
              className="quiet"
              onClick={() => {
                set({});
                ask("");
              }}
            >
              Clear all
            </button>
          </div>
          {Object.entries(options).map(
            ([k, choices]) =>
              choices.length > 0 && (
                <section key={k}>
                  <small>
                    {
                      {
                        type: "Job type",
                        mode: "Work mode",
                        level: "Experience level",
                        category: "Category",
                      }[k]
                    }
                  </small>
                  {choices.map((v) => (
                    <label className="row" key={v}>
                      <input
                        type="checkbox"
                        checked={[].concat(f[k] || []).includes(v)}
                        onChange={() => toggle(k, v)}
                      />
                      {v}
                    </label>
                  ))}
                </section>
              ),
          )}
          <small>Annual salary</small>
          {["min", "max"].map((k) => (
            <label key={k}>
              {k === "min" ? "Minimum" : "Maximum"} ·{" "}
              {f[k] ? "₹" + Number(f[k]).toLocaleString("en-IN") : "Any"}
              <input
                type="range"
                min={k === "max" ? 1000 : 0}
                max={salaryCeiling}
                step="1000"
                value={f[k] || (k === "max" ? salaryCeiling : 0)}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  const next = {
                    ...f,
                    [k]: (k === "max" ? value === salaryCeiling : !value)
                      ? ""
                      : value,
                  };
                  if (k === "min" && +f.max && value > +f.max) next.max = value;
                  if (k === "max" && value < +f.min) next.min = value;
                  set(next);
                }}
              />
            </label>
          ))}
          <button
            className="done"
            onClick={() => {
              show(false);
              requestAnimationFrame(jump);
            }}
          >
            Show {result.length} jobs
          </button>
        </aside>
      </div>
    </>
  );
}
export function Gap({ job, initial = "", onSelect }) {
  const { resumes: all = [] } = usePortal(),
    resumes = all,
    [id, select] = useState(initial),
    [answer, set] = useState(null);
  const cv = (
    resumes.find((r) => r.id == id) ||
    resumes.find((r) => r.data.primary) ||
    resumes[0]
  )?.data;
  if (!cv) return <Link to="/resumes">Create a resume to compare skills</Link>;
  return (
    <div className="insight stack gapTool">
      <h2>AI skill gap analysis</h2>
      <FileInfo cv={cv} />
      <div className="row">
        <select
          aria-label="Resume to compare"
          value={id || (resumes.find((r) => r.data.primary) || resumes[0]).id}
          onChange={(e) => {
            select(e.target.value);
            onSelect?.(e.target.value);
            set(null);
          }}
        >
          {resumes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.data.name}
            </option>
          ))}
        </select>
        <AI
          key={id}
          cv={cv}
          task="gap"
          input={{
            job,
            skills: cv.skills,
            experience: cv.experience,
            projects: cv.projects,
          }}
          set={(v) => set(JSON.parse(v))}
        >
          Analyze
        </AI>
      </div>
      {answer &&
        ["matching", "partial", "missing", "learning"].map((k) => (
          <section key={k}>
            <b>{k.toUpperCase()}</b>
            <Output values={answer[k]} />
          </section>
        ))}
    </div>
  );
}
function Details() {
  const { jobs, user, applications = [], counts } = usePortal(),
    { id } = useParams();
  const job = jobs.find((j) => j.id == id),
    [views, set] = useState(0),
    [copied, copy] = useState(false);
  useEffect(() => {
    if (job) run(async () => set(await api("/jobs/" + id + "/view", {})));
  }, [id]);
  if (!job) return <h2>Job unavailable</h2>;
  const d = job.data;
  return (
    <>
      <Link to="/">← Back to jobs</Link>
      <div className="columns jobDetails">
        <section className="stack">
          <JobCard job={job} />
          {user?.role === seeker && <Gap job={d} />}
          <article className="panel stack">
            {[
              "description",
              "responsibilities",
              "requirements",
              "skills",
              "benefits",
              "tags",
            ].map(
              (k) =>
                d[k] && (
                  <section key={k}>
                    <h2>
                      {k === "description"
                        ? "About the role"
                        : k[0].toUpperCase() + k.slice(1)}
                    </h2>
                    <p>{d[k]}</p>
                  </section>
                ),
            )}
          </article>
        </section>
        <aside className="panel stack">
          {(!user || user.role === seeker) &&
            (applications.some((a) => a.data.jobId == id) ? (
              <Link to="/applications">View application</Link>
            ) : (
              <Link className="btn" to={user ? "/apply/" + id : "/login"}>
                Apply now <ArrowRight />
              </Link>
            ))}
          <div className="row">
            <Pin job={job} />
            <button
              className="soft"
              onClick={() =>
                run(async () => {
                  await navigator.clipboard.writeText(location.href);
                  copy(true);
                })
              }
            >
              {copied ? "Link copied" : "Share job"}
            </button>
          </div>
          {Object.entries({
            "Job type": d.type,
            "Work mode": d.mode,
            Experience: d.level,
            Salary: pay(d),
            Location: d.location,
            Openings: d.openings || 1,
            Deadline: d.deadline,
            Posted: job.created.slice(0, 10),
          }).map(
            ([k, v]) =>
              v && (
                <div className="row spread" key={k}>
                  <p>{k}</p>
                  <b>{v}</b>
                </div>
              ),
          )}
          <p>
            {counts[id] || 0} applicants · {views} views
          </p>
        </aside>
      </div>
    </>
  );
}
export { Jobs, Details };
