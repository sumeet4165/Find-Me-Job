import React from "react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { usePortal, save, run } from "./store";
import { admin, roleNames, modes, Field, Fields, Form, AI } from "./shared";
import { Jobs } from "./Jobs";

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

export { Dashboard, Company, ManageJobs, Admin };
