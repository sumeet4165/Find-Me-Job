import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useNavigate,
  useParams,
  useLocation,
  Navigate,
} from "react-router-dom";
import {
  Bookmark,
  MapPin,
  Search,
  ArrowUpRight,
  ArrowRight,
  Layers,
  BriefcaseBusiness,
  Sparkles,
  LogOut,
  X,
  Check,
  Plus,
} from "lucide-react";
import { store, usePortal, api, save, error, run, refresh } from "./store";
import "./style.css";

const seeker = "ROLE_JOB_SEEKER",
  employer = "ROLE_EMPLOYER",
  admin = "ROLE_ADMIN";
const roleNames = {
  [seeker]: "Job seeker",
  [employer]: "Employer",
  [admin]: "Administrator",
};
const links = {
  [seeker]: {
    "/": "Find jobs",
    "/saved": "Saved jobs",
    "/applications": "Applications",
    "/resumes": "Resumes",
  },
  [employer]: {
    "/": "Overview",
    "/company": "Company",
    "/jobs": "My jobs",
    "/applications": "Applicants",
  },
  [admin]: {
    "/": "Overview",
    "/users": "Users",
    "/companies": "Companies",
    "/metadata": "Job metadata",
  },
};
function App() {
  const { ready, user, error: message } = usePortal();
  const path = useLocation().pathname;
  useEffect(() => {
    window.scrollTo(0, 0);
    error("");
  }, [path]);
  const role = user?.role;
  return (
    <>
      <header>
        <nav>
          <Link className="logo" to="/">
            <Layers />
            FindMeJob
          </Link>
          <div className="links">
            {Object.entries(links[role] || { "/": "Find jobs" }).map(
              ([p, l]) => (
                <NavLink key={p} to={p}>
                  {l}
                </NavLink>
              ),
            )}
          </div>
          {user ? (
            <>
              <Link className="avatar" to="/profile" title={user.fullName}>
                {user.fullName[0]}
              </Link>
              <button
                className="icon"
                aria-label="Log out"
                onClick={() => {
                  sessionStorage.removeItem("token");
                  location.href = "/";
                }}
              >
                <LogOut />
              </button>
            </>
          ) : (
            <>
              <Link to="/login">Sign in</Link>
              <Link className="btn" to="/signup">
                Join now <ArrowUpRight />
              </Link>
            </>
          )}
        </nav>
      </header>
      {message && (
        <div role="alert">
          {message}
          <button className="icon" onClick={() => error("")}>
            <X />
          </button>
        </div>
      )}
      <main>
        {!ready ? (
          <button onClick={() => run(refresh)}>Connect to portal</button>
        ) : (
          <Routes>
            <Route
              path="/"
              element={
                role === admin || role === employer ? <Dashboard /> : <Jobs />
              }
            />
            <Route path="/login" element={<Auth key="login" />} />
            <Route path="/signup" element={<Auth signup key="new" />} />
            <Route path="/jobs/:id" element={<Details />} />
            {user && (
              <>
                <Route path="/profile" element={<Profile />} />
                <Route path="/applications" element={<Applications />} />
              </>
            )}
            {role === seeker && (
              <>
                <Route path="/saved" element={<Jobs savedOnly />} />
                <Route path="/resumes" element={<Resumes />} />
                <Route path="/apply/:id" element={<Apply />} />
              </>
            )}
            {role === employer && (
              <>
                <Route path="/company" element={<Company />} />
                <Route path="/jobs" element={<ManageJobs />} />
              </>
            )}
            {role === admin &&
              ["users", "companies", "metadata"].map((k) => (
                <Route
                  key={k}
                  path={"/" + k}
                  element={<Admin key={k} kind={k} />}
                />
              ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </>
  );
}
function Field({
  label,
  value,
  onChange,
  options,
  area,
  type = "text",
  required = false,
  list,
}) {
  const props = {
    value: value ?? "",
    required,
    onChange: (e) => onChange(e.target.value),
  };
  return (
    <label>
      {label}
      {options ? (
        <select {...props}>
          {options.map((o) => (
            <option key={o} value={o}>
              {o || "Any"}
            </option>
          ))}
        </select>
      ) : area ? (
        <textarea rows="4" {...props} />
      ) : (
        <input type={type} list={list} {...props} />
      )}
    </label>
  );
}
function Fields({ fields, data, set }) {
  return Object.entries(fields).map(([k, v]) => {
    const [label, opts, required] = Array.isArray(v) ? v : [v];
    return (
      <Field
        key={k}
        label={label}
        required={required}
        value={data[k]}
        onChange={(x) => set({ ...data, [k]: x })}
        area={opts === "area"}
        type={typeof opts === "string" ? opts : "text"}
        options={Array.isArray(opts) ? opts : null}
        list={k}
      />
    );
  });
}
function Form({ children, submit, title, action = "Save changes" }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        run(submit).finally(() => setBusy(false));
      }}
    >
      {title && <h2>{title}</h2>}
      {children}
      <button disabled={busy}>
        {busy ? "Working…" : action}
        <ArrowRight />
      </button>
    </form>
  );
}
function AI({ task, input, set, children }) {
  const [busy, pending] = useState(false);
  return (
    <button
      className="soft"
      type="button"
      title="Send the relevant text to Google Gemini"
      disabled={busy}
      onClick={() => {
        pending(true);
        run(async () =>
          set(
            (await api("/ai/" + task, { input: JSON.stringify(input) })).text,
          ),
        ).finally(() => pending(false));
      }}
    >
      <Sparkles />
      {busy ? "Thinking…" : children}
    </button>
  );
}
function Auth({ signup }) {
  const [data, set] = useState(signup ? { role: seeker } : {});
  const go = useNavigate();
  return (
    <section className="narrow">
      <Form
        title={signup ? "Create your account" : "Welcome back"}
        action={signup ? "Create account" : "Sign in"}
        submit={async () => {
          const res = await api(signup ? "/auth/signup" : "/auth/login", data);
          sessionStorage.token = res.jwt;
          await refresh();
          go("/");
        }}
      >
        {signup && (
          <>
            <Field
              label="Full name"
              required
              value={data.fullName}
              onChange={(fullName) => set({ ...data, fullName })}
            />
            <div className="row">
              {[seeker, employer].map((r) => (
                <button
                  type="button"
                  className={data.role === r ? "" : "soft"}
                  key={r}
                  onClick={() => set({ ...data, role: r })}
                >
                  {roleNames[r]}
                </button>
              ))}
            </div>
          </>
        )}
        <Fields
          data={data}
          set={set}
          fields={{
            email: ["Email", "email", true],
            password: [
              signup ? "Password · 8+ characters" : "Password",
              "password",
              true,
            ],
          }}
        />
        <Link to={signup ? "/login" : "/signup"}>
          {signup ? "Already registered? Sign in" : "Create an account"}
        </Link>
      </Form>
    </section>
  );
}
function Profile() {
  const { user } = usePortal();
  const [data, set] = useState(user);
  const go = useNavigate();
  return (
    <section className="narrow">
      <Form
        title={roleNames[user.role] + " profile"}
        submit={async () => {
          await save("/users/me", data, "PUT");
          go("/");
        }}
      >
        <p>{user.email}</p>
        <Fields
          data={data}
          set={set}
          fields={{
            fullName: ["Full name", "text", true],
            phone: "Phone",
            profileImage: "Profile image URL",
          }}
        />
      </Form>
    </section>
  );
}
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
const modes = ["Remote", "Hybrid", "On-site"];
function Jobs({ savedOnly }) {
  const { jobs, saved = [], metadata, user } = usePortal();
  const [q, query] = useState(""),
    [loc, where] = useState(""),
    [mode, filter] = useState(""),
    [cat, category] = useState("");
  const result = jobs.filter(
    ({ id, data: d }) =>
      (!savedOnly || saved.some((x) => x.data.jobId === id)) &&
      d.status !== "Closed" &&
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
          <h2>{savedOnly ? "No saved roles yet" : "No matching jobs"}</h2>
          <p>
            {savedOnly
              ? "Use the bookmark on a job to save it here."
              : "Try different filters or check back for new listings."}
          </p>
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
function Resumes() {
  const { resumes, user } = usePortal();
  const [item, edit] = useState(null);
  const data = item?.data,
    set = (data) => edit({ ...item, data });
  return (
    <>
      <div className="row spread">
        <h1>My resumes</h1>
        <button
          onClick={() =>
            edit({ data: { name: user.fullName, contact: user.email } })
          }
        >
          <Plus />
          New resume
        </button>
      </div>
      {item ? (
        <Form
          title="Resume editor"
          submit={async () => {
            await save(
              "/resumes" + (item.id ? "/" + item.id : ""),
              data,
              item.id ? "PUT" : "POST",
            );
            edit(null);
          }}
        >
          <Fields
            data={data}
            set={set}
            fields={{
              name: ["Resume name", "text", true],
              contact: "Contact information",
              summary: ["Professional summary", "area"],
            }}
          />
          <AI
            task="resume"
            input={{
              skills: data.skills,
              experience: data.experience,
              education: data.education,
            }}
            set={(summary) => set({ ...data, summary })}
          >
            Draft summary from experience
          </AI>
          <Fields
            data={data}
            set={set}
            fields={{
              experience: ["Work experience", "area"],
              education: ["Education", "area"],
              skills: "Skills",
              projects: ["Projects", "area"],
              certifications: "Certifications",
              awards: "Awards",
              languages: "Languages",
            }}
          />
          <button className="soft" type="button" onClick={() => edit(null)}>
            Cancel
          </button>
        </Form>
      ) : (
        <div className="grid">
          {resumes.map((r) => (
            <section key={r.id} className="panel stack">
              <h2>{r.data.name}</h2>
              <p>
                {r.data.score}% complete {r.data.primary && "· Default"}
              </p>
              <progress max="100" value={r.data.score} />
              <button onClick={() => edit(r)}>Edit resume</button>
              {!r.data.primary && (
                <button
                  className="soft"
                  onClick={() =>
                    run(() =>
                      save("/resumes/" + r.id + "/default", null, "PUT"),
                    )
                  }
                >
                  Make default
                </button>
              )}
              <button
                className="quiet"
                onClick={() =>
                  confirm("Delete this resume?") &&
                  run(() => save("/resumes/" + r.id, null, "DELETE"))
                }
              >
                Delete
              </button>
            </section>
          ))}
        </div>
      )}
      {!item && !resumes.length && (
        <p>Create a resume to compare skills and apply for roles.</p>
      )}
    </>
  );
}
function Apply() {
  const { resumes, jobs } = usePortal(),
    { id } = useParams(),
    go = useNavigate();
  const job = jobs.find((j) => j.id == id)?.data;
  const [step, next] = useState(0),
    [data, set] = useState({
      jobId: Number(id),
      resumeId: (resumes.find((r) => r.data.primary) || resumes[0])?.id,
    });
  const cv = resumes.find((r) => r.id === data.resumeId)?.data;
  if (!cv)
    return (
      <Link className="btn" to="/resumes">
        Create a resume first
      </Link>
    );
  if (!job) return <Navigate to="/" />;
  return (
    <section className="narrow">
      <small>
        STEP {step + 1} OF 4 · {job.company}
      </small>
      <h2>{job.title}</h2>
      <Form
        title={
          [
            "Select resume",
            "Cover letter",
            "Additional information",
            "Review application",
          ][step]
        }
        action={step === 3 ? "Submit application" : "Continue"}
        submit={async () => {
          if (step < 3) return next(step + 1);
          await save("/applications", data);
          go("/applications");
        }}
      >
        {step === 0 &&
          resumes.map((r) => (
            <button
              type="button"
              key={r.id}
              className={data.resumeId === r.id ? "" : "soft"}
              onClick={() => set({ ...data, resumeId: r.id })}
            >
              {r.data.name} {data.resumeId === r.id && <Check />}
            </button>
          ))}
        {step === 1 && (
          <>
            <Fields
              fields={{ cover: ["Letter", "area"] }}
              data={data}
              set={set}
            />
            <AI
              task="cover"
              input={{ job, experience: cv.experience, skills: cv.skills }}
              set={(cover) => set({ ...data, cover })}
            >
              Draft letter
            </AI>
          </>
        )}
        {step === 2 && (
          <Fields
            fields={{ additional: ["Availability and other details", "area"] }}
            data={data}
            set={set}
          />
        )}
        {step === 3 && (
          <>
            <b>{cv.name}</b>
            <p>{cv.contact}</p>
            <p>{data.cover}</p>
            <p>{data.additional}</p>
          </>
        )}
        {step > 0 && (
          <button className="soft" type="button" onClick={() => next(step - 1)}>
            Back
          </button>
        )}
      </Form>
    </section>
  );
}
function Applications() {
  const { applications, user } = usePortal();
  return (
    <>
      <h1>{user.role === employer ? "Applicants" : "My applications"}</h1>
      <div className="stack">
        {!applications.length && <p>No applications yet.</p>}
        {applications.map((a) => (
          <section className="panel stack" key={a.id}>
            <div className="row spread">
              <h2>{a.data.title}</h2>
              <span className="pill">{a.data.status}</span>
            </div>
            <p>
              {a.data.company} · {a.created.slice(0, 10)}
            </p>
            {user.role === employer ? (
              <Review item={a} />
            ) : (
              <p>{a.data.cover}</p>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
function Review({ item }) {
  const d = item.data,
    path = "/applications/" + item.id;
  const { jobs } = usePortal();
  const [notes, set] = useState([]),
    [note, write] = useState(""),
    [result, show] = useState("");
  const read = async () => set(await api(path + "/notes"));
  useEffect(() => {
    run(read);
  }, [path]);
  return (
    <>
      <b>
        {d.name} · {d.email}
      </b>
      <details>
        <summary>View application</summary>
        <p>{d.cover}</p>
        <p>{d.additional}</p>
        {Object.entries(d.resume)
          .filter(([k]) => !["primary", "score"].includes(k))
          .map(([k, v]) => (
            <p key={k}>
              <b>{k}</b> · {v}
            </p>
          ))}
      </details>
      <Field
        label="Application status"
        options={[
          "Submitted",
          "Reviewing",
          "Shortlisted",
          "Interview",
          "Rejected",
          "Hired",
        ]}
        value={d.status}
        onChange={(v) =>
          v !== "Submitted" && run(() => save(path + "/" + v, null, "PUT"))
        }
      />
      <AI
        task="screen"
        input={{
          requirements: jobs.find((j) => j.id === d.jobId)?.data.skills,
          skills: d.resume.skills,
          experience: d.resume.experience,
        }}
        set={show}
      >
        Review skill evidence
      </AI>
      {result && <p className="insight">{result}</p>}
      {notes.map((n) => (
        <p key={n.id}>{n.data.text}</p>
      ))}
      <div className="row">
        <input
          placeholder="Private note"
          value={note}
          onChange={(e) => write(e.target.value)}
        />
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
    </>
  );
}
function Dashboard() {
  const { user, applications, jobs, users, companies } = usePortal();
  const stats =
    user.role === admin
      ? { Users: users.length, Companies: companies.length, Jobs: jobs.length }
      : {
          "My jobs": jobs.filter((j) => j.owner === user.id).length,
          Applicants: applications.length,
          Interviews: applications.filter((a) => a.data.status === "Interview")
            .length,
        };
  return (
    <>
      <section className="hero">
        <div className="rings" />
        <small>{roleNames[user.role]} workspace</small>
        <h1>Welcome, {user.fullName.split(" ")[0]}</h1>
      </section>
      <div className="grid">
        {Object.entries(stats).map(([k, v]) => (
          <div className="panel" key={k}>
            <small>{k}</small>
            <h1>{v}</h1>
          </div>
        ))}
      </div>
      <h2>Recent applications</h2>
      {applications.slice(0, 8).map((a) => (
        <div className="panel row spread" key={a.id}>
          <b>{a.data.title}</b>
          {a.data.name}
          <span className="pill">{a.data.status}</span>
        </div>
      ))}
    </>
  );
}
function Company() {
  const { companies, user } = usePortal();
  const company = companies.find((c) => c.owner === user.id);
  const [data, set] = useState(company?.data || {});
  const go = useNavigate();
  return (
    <Form
      title="Company profile"
      submit={async () => {
        await save(
          company ? "/companies/" + company.id : "/companies",
          data,
          company ? "PUT" : "POST",
        );
        go("/jobs");
      }}
    >
      <Fields
        data={data}
        set={set}
        fields={{
          name: ["Company name", "text", true],
          website: ["Website", "url"],
          location: "Headquarters",
          industry: "Industry",
          about: ["About", "area"],
        }}
      />
    </Form>
  );
}
function ManageJobs() {
  const { companies, jobs, user, metadata } = usePortal();
  const company = companies.find((c) => c.owner === user.id);
  const [job, edit] = useState(null);
  if (!company)
    return (
      <Link className="btn" to="/company">
        Create your company profile
      </Link>
    );
  if (!company.data.active)
    return <p>Company suspended. Contact the administrator.</p>;
  const data = job?.data,
    set = (data) => edit({ ...job, data });
  if (job)
    return (
      <Form
        title={job.id ? "Edit job" : "Post a role"}
        submit={async () => {
          await save(
            job.id ? "/jobs/" + job.id : "/jobs",
            data,
            job.id ? "PUT" : "POST",
          );
          edit(null);
        }}
      >
        <Fields
          data={data}
          set={set}
          fields={{
            title: ["Job title", "text", true],
            category: "Category",
            location: "Location",
            mode: ["Work mode", modes],
            type: [
              "Employment",
              ["Full time", "Part time", "Contract", "Internship"],
            ],
            level: "Experience level",
            skills: "Skills",
            tags: "Tags",
            salary: "Salary range",
            openings: ["Openings", "number"],
            deadline: ["Deadline", "date"],
            status: ["Status", ["Open", "Closed"]],
          }}
        />
        {["category", "skills", "tags"].map((k) => (
          <datalist key={k} id={k}>
            {metadata
              .filter((m) => m.data.type === k.replace(/s$/, ""))
              .map((m) => (
                <option key={m.id}>{m.data.name}</option>
              ))}
          </datalist>
        ))}
        <AI
          task="job"
          input={data}
          set={(description) => set({ ...data, description })}
        >
          Draft job description
        </AI>
        <Fields
          fields={{ description: ["Job description", "area", true] }}
          data={data}
          set={set}
        />
        <button type="button" className="soft" onClick={() => edit(null)}>
          Cancel
        </button>
      </Form>
    );
  return (
    <>
      <div className="row spread">
        <h1>My jobs</h1>
        <button
          onClick={() =>
            edit({
              data: {
                companyId: company.id,
                mode: modes[0],
                type: "Full time",
                status: "Open",
              },
            })
          }
        >
          <Plus />
          Create job
        </button>
      </div>
      {jobs
        .filter((j) => j.owner === user.id)
        .map((j) => (
          <div key={j.id} className="panel row spread">
            <b>{j.data.title}</b>
            {j.data.status}
            <button className="soft" onClick={() => edit(j)}>
              Edit
            </button>
          </div>
        ))}
    </>
  );
}
function Admin({ kind }) {
  const state = usePortal();
  const [data, set] = useState({ type: "category" });
  return (
    <>
      <h1>{kind[0].toUpperCase() + kind.slice(1)}</h1>
      {kind === "metadata" && (
        <Form
          action="Add entry"
          submit={async () => {
            await save("/metadata", data);
            set({ ...data, name: "" });
          }}
        >
          <Fields
            data={data}
            set={set}
            fields={{
              type: ["Type", ["category", "skill", "tag"]],
              name: ["Name", "text", true],
            }}
          />
        </Form>
      )}
      {state[kind].map((x) => (
        <div key={x.id} className="row spread panel">
          <b>{x.fullName || x.data.name}</b>
          {kind === "users" ? (
            <>
              {x.email} {roleNames[x.role]}
              {x.id !== state.user.id && (
                <Field
                  label="Status"
                  value={x.status}
                  options={["ACTIVE", "INACTIVE", "SUSPENDED", "DELETED"]}
                  onChange={(v) =>
                    run(() =>
                      save("/admin/users/" + x.id + "/" + v, null, "PUT"),
                    )
                  }
                />
              )}
            </>
          ) : kind === "companies" ? (
            <button
              onClick={() =>
                run(() =>
                  save("/companies/" + x.id, { active: !x.data.active }, "PUT"),
                )
              }
            >
              {x.data.active ? "Suspend" : "Restore"}
            </button>
          ) : (
            <>
              {x.data.type}
              <button
                onClick={() =>
                  run(() => save("/metadata/" + x.id, null, "DELETE"))
                }
              >
                Delete
              </button>
            </>
          )}
        </div>
      ))}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Provider>,
);
