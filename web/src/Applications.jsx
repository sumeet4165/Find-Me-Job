import React from "react";
import { useState, useEffect } from "react";
import { usePortal, api, save, run } from "./store";
import { employer, Field, AI } from "./shared";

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

export { Applications };
