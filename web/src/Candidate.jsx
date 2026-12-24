import { UploadResume, Document } from "./Documents";
import React from "react";
import { useState } from "react";
import { Link, useNavigate, useParams, Navigate } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { usePortal, save, run } from "./store";
import { Fields, Form, AI } from "./shared";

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
  const [tips, showTips] = useState("");
  const cv = resumes.find((r) => r.id === data.resumeId)?.data;
  if (!cv)
    return (
      <section className="narrow stack panel">
        <h2>Choose a resume</h2>
        <UploadResume onUploaded={(r) => set({ ...data, resumeId: r.id })} />
        <Link className="btn" to="/resumes">
          Create a resume in the editor
        </Link>
      </section>
    );
  if (!job) return <Navigate to="/" />;
  return (
    <section className="narrow">
      <small>
        STEP {step + 1} OF 4 · {job.company}
      </small>
      <h2>{job.title}</h2>
      <div className="steps">
        {["Resume", "Letter", "Details", "Review"].map((name, i) => (
          <button
            type="button"
            key={name}
            disabled={i > step}
            aria-current={i === step ? "step" : undefined}
            onClick={() => next(i)}
          >
            {i < step && <Check />}
            {name}
          </button>
        ))}
      </div>
      <Form
        key={step}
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
          if (step < 3) {
            window.scrollTo({
              top: 0,
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "instant"
                : "smooth",
            });
            return next(step + 1);
          }
          await save("/applications", data);
          go("/applications");
        }}
      >
        {step === 0 && (
          <UploadResume onUploaded={(r) => set({ ...data, resumeId: r.id })} />
        )}
        {step === 0 &&
          resumes.map((r) => (
            <button
              type="button"
              aria-pressed={data.resumeId === r.id}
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
            {cv.fileName && (
              <p>
                AI will use the job description only. Your uploaded file stays
                private.
              </p>
            )}
            <AI
              task="cover"
              input={{ job, experience: cv.experience, skills: cv.skills }}
              set={(cover) => set({ ...data, cover })}
            >
              Draft letter
            </AI>
            <div className="row">
              <button
                type="button"
                className="soft"
                onClick={() =>
                  run(() => navigator.clipboard.writeText(data.cover || ""))
                }
              >
                Copy
              </button>
              <button
                type="button"
                className="quiet"
                onClick={() => set({ ...data, cover: "" })}
              >
                Clear
              </button>
            </div>
            <AI
              task="tips"
              input={{ job, skills: cv.skills, experience: cv.experience }}
              set={showTips}
            >
              Personalized writing tips
            </AI>
            {tips && <p className="insight">{tips}</p>}
          </>
        )}
        {step === 2 && (
          <Fields
            fields={{
              expectedSalary: ["Expected annual salary", "number"],
              availableFrom: ["Available from", "date"],
              additional: ["Availability and other details", "area"],
            }}
            data={data}
            set={set}
          />
        )}
        {step === 3 && (
          <>
            {cv.fileName ? (
              <Document path={"/resumes/" + data.resumeId} data={cv} />
            ) : (
              <b>{cv.name}</b>
            )}
            <p>{cv.contact}</p>
            <p>{data.cover}</p>
            <p>
              Expected salary · {data.expectedSalary || "Flexible"} · Available{" "}
              {data.availableFrom || "by arrangement"}
            </p>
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

export { Apply };
