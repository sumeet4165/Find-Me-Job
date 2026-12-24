import React from "react";
import { useState } from "react";
import { Link, useNavigate, useParams, Navigate } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { usePortal, save, run } from "./store";
import { Fields, Form, AI } from "./shared";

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

export { Resumes, Apply };
