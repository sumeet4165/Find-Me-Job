import { Letter, letterKey, readLetter } from "./Letter";
import { UploadResume, Document } from "./Documents";
import React from "react";
import { useState } from "react";
import { Link, useNavigate, useParams, Navigate } from "react-router-dom";
import { Check } from "lucide-react";
import { usePortal, save } from "./store";
import { Fields, Form, AI } from "./shared";

function Apply() {
  const { resumes, jobs, user } = usePortal(),
    { id } = useParams(),
    go = useNavigate();
  const job = jobs.find((j) => j.id == id)?.data;
  const requested = new URLSearchParams(location.search).get("cv");
  const first = (
    resumes.find((r) => r.id == requested) ||
    resumes.find((r) => r.data.primary) ||
    resumes[0]
  )?.id;
  const keyFor = (rid) => letterKey(user.id, id, rid);
  const [writing, wait] = useState(false);
  const [step, next] = useState(0),
    [data, set] = useState({
      jobId: Number(id),
      resumeId: first,
      cover: readLetter(keyFor(first)),
    });
  const [tips, showTips] = useState("");
  React.useEffect(() => showTips(""), [data.resumeId]);
  const cv = resumes.find((r) => r.id === data.resumeId)?.data;
  if (!cv)
    return (
      <section className="narrow stack panel">
        <h2>Choose a resume</h2>
        <UploadResume
          onUploaded={(r) =>
            set({ ...data, resumeId: r.id, cover: readLetter(keyFor(r.id)) })
          }
        />
        <Link className="btn" to="/resumes">
          Create a resume in the editor
        </Link>
      </section>
    );
  if (!job) return <Navigate to="/" />;
  return (
    <section className={step === 1 ? "applyLetter" : "narrow"}>
      <small>
        STEP {step + 1} OF 4 · {job.company}
      </small>
      <h2>{job.title}</h2>
      <div className="steps">
        {["Resume", "Letter", "Details", "Review"].map((name, i) => (
          <button
            type="button"
            key={name}
            disabled={writing || i > step}
            aria-current={i === step ? "step" : undefined}
            onClick={() => next(i)}
          >
            {i < step && <Check />}
            {name}
          </button>
        ))}
      </div>
      <Form
        locked={writing}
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
          sessionStorage.removeItem(keyFor(data.resumeId));
          go("/applications");
        }}
      >
        {step === 0 && (
          <UploadResume
            onUploaded={(r) =>
              set({ ...data, resumeId: r.id, cover: readLetter(keyFor(r.id)) })
            }
          />
        )}
        {step === 0 &&
          resumes.map((r) => (
            <button
              type="button"
              aria-pressed={data.resumeId === r.id}
              key={r.id}
              className={data.resumeId === r.id ? "" : "soft"}
              onClick={() =>
                set({
                  ...data,
                  resumeId: r.id,
                  cover: readLetter(keyFor(r.id)),
                })
              }
            >
              {r.data.name} {data.resumeId === r.id && <Check />}
            </button>
          ))}
        {step === 1 && (
          <>
            <Letter
              cv={cv}
              job={job}
              initial={data.cover}
              storage={keyFor(data.resumeId)}
              onEdit={(cover) => set((d) => ({ ...d, cover }))}
              onBusy={wait}
            />
            <AI
              cv={cv}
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
            <section className="reviewLetter">
              <h3>Cover letter</h3>
              <p>{data.cover || "No letter attached"}</p>
              <button
                type="button"
                className="quiet"
                onClick={() => {
                  next(1);
                  window.scrollTo({ top: 0 });
                }}
              >
                Edit letter
              </button>
            </section>
            <p>
              Expected salary · {data.expectedSalary || "Flexible"} · Available{" "}
              {data.availableFrom || "by arrangement"}
            </p>
            <p>{data.additional}</p>
          </>
        )}
        {step > 0 && (
          <button
            className="soft"
            disabled={writing}
            type="button"
            onClick={() => next(step - 1)}
          >
            Back
          </button>
        )}
      </Form>
    </section>
  );
}

export { Apply };
