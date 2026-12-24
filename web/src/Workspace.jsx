import { notify } from "./notify";
import React from "react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { usePortal, save, run } from "./store";
import { admin, roleNames, modes, Field, Fields, Form, AI } from "./shared";
import { Upload } from "./shared";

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
      <Upload
        label="Company logo"
        value={data.logo}
        set={(logo) => set({ ...data, logo })}
      />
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
  const { companies, mine: jobs, user, metadata } = usePortal();
  const company = companies.find((c) => c.owner === user.id);
  const [query, search] = useState("");
  const rows = jobs.filter(
    (j) =>
      j.owner === user.id &&
      [j.data.title, j.data.location, j.data.status]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const [job, edit] = useState(null);
  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [job?.id, !!job]);
  function updateDraft(key, value) {
    edit((current) =>
      current && current.id === job?.id
        ? { ...current, data: { ...current.data, [key]: value } }
        : current,
    );
  }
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
  async function publish(status) {
    await save(
      job.id ? "/jobs/" + job.id : "/jobs",
      { ...data, status },
      job.id ? "PUT" : "POST",
    );
    if (status === "Draft") notify("Draft saved");
    edit(null);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  if (job)
    return (
      <Form
        className="postingForm"
        title={job.id ? "Edit job" : "Post a role"}
        action={data.status === "Closed" ? "Close posting" : "Publish now"}
        submit={() => publish(data.status === "Closed" ? "Closed" : "Open")}
      >
        <div className="insight checklist">
          <b>Posting checklist</b>
          <div className="row">
            {[
              "title",
              "description",
              "category",
              "type",
              "mode",
              "level",
              "location",
              "salaryMin",
            ].map((k) => (
              <span key={k} className={data[k] ? "checked" : ""}>
                {data[k] ? "✓" : "○"}{" "}
                {{
                  salaryMin: "Minimum salary",
                  type: "Job type",
                  mode: "Work mode",
                  level: "Experience",
                }[k] || k[0].toUpperCase() + k.slice(1)}
              </span>
            ))}
          </div>
          Use a clear title and separate essential skills from optional
          benefits. Check AI drafts before publishing.
        </div>
        <div className="fieldPairs">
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
              level: [
                "Experience level",
                ["", "Entry", "Junior", "Mid", "Senior", "Lead", "Executive"],
              ],
              skills: "Skills",
              tags: "Tags",
              salaryMin: ["Minimum annual salary", "number"],
              salaryMax: ["Maximum annual salary", "number"],
              salary: "Salary display and currency",
              openings: ["Openings", "number"],
              deadline: ["Deadline", "date"],
              status: ["Status", ["Open", "Closed", "Draft"]],
            }}
          />
        </div>
        {["category", "skills", "tags"].map((k) => (
          <datalist key={k} id={k}>
            {metadata
              .filter((m) => m.data.type === k.replace(/s$/, ""))
              .map((m) => (
                <option key={m.id}>{m.data.name}</option>
              ))}
          </datalist>
        ))}
        <h3>Describe the role</h3>
        <AI
          task="job"
          input={data}
          set={(description) => updateDraft("description", description)}
        >
          Draft job description
        </AI>
        <Fields
          fields={{ description: ["Job description", "area", true] }}
          data={data}
          set={set}
        />
        {["requirements", "responsibilities", "benefits"].map((k) => (
          <React.Fragment key={k}>
            <Field
              area
              label={k[0].toUpperCase() + k.slice(1)}
              value={data[k]}
              onChange={(v) => set({ ...data, [k]: v })}
            />
            <AI
              input={{
                title: data.title,
                level: data.level,
                skills: data.skills,
              }}
              task={k}
              set={(v) => updateDraft(k, v)}
            >
              Draft {k} from title
            </AI>
          </React.Fragment>
        ))}
        <div className="row">
          <button
            type="button"
            className="soft"
            disabled={!data.title?.trim()}
            onClick={() => run(() => publish("Draft"))}
          >
            Save as draft
          </button>
          <button type="button" className="soft" onClick={() => edit(null)}>
            Cancel
          </button>
        </div>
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
      <DirectorySearch
        query={query}
        search={search}
        total={rows.length}
        label="jobs"
      />
      {rows.map((j) => (
        <div key={j.id} className="panel row spread">
          <div>
            <b>{j.data.title}</b>
            <p>
              {[j.data.location, j.data.mode, j.data.type]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <span className="pill" data-stage={j.data.status}>
            {j.data.status}
          </span>
          <button
            className="soft"
            onClick={() => {
              edit(j);
              window.scrollTo({ top: 0, behavior: "instant" });
            }}
          >
            Edit
          </button>
        </div>
      ))}
    </>
  );
}
function DirectorySearch({ query, search, total, label }) {
  return (
    <div className="row directory">
      <input
        type="search"
        aria-label={"Search " + label}
        placeholder={"Search " + label}
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <span role="status">
        {total} {total === 1 ? "result" : "results"}
      </span>
    </div>
  );
}
function Admin({ kind }) {
  const state = usePortal();
  const [query, search] = useState("");
  const rows = state[kind].filter((x) =>
    [
      x.fullName,
      x.email,
      x.status,
      roleNames[x.role],
      x.data?.name,
      x.data?.type,
      x.data?.location,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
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
      <DirectorySearch
        label={kind}
        query={query}
        search={search}
        total={rows.length}
      />
      {rows.map((x) => (
        <div key={x.id} className="row spread panel">
          <div>
            <b>{x.fullName || x.data?.name}</b>
            <p>{x.email || x.data?.location}</p>
          </div>
          {kind === "users" ? (
            <>
              <span className="pill">{roleNames[x.role]}</span>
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
              <span className="pill">{x.data.type}</span>
              <button
                onClick={() =>
                  confirm("Delete " + x.data.name + "?") &&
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

export { Company, ManageJobs, Admin };
