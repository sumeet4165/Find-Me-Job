import { streamText } from "./stream";
import { Suggest } from "./Suggest";
import { notify } from "./notify";
import { Eye, EyeOff } from "lucide-react";
import React from "react";
import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { api, run } from "./store";

const seeker = "ROLE_JOB_SEEKER",
  employer = "ROLE_EMPLOYER",
  admin = "ROLE_ADMIN";
const roleNames = {
  [seeker]: "Job seeker",
  [employer]: "Employer",
  [admin]: "Administrator",
};
const modes = ["Remote", "Hybrid", "On-site"];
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
  const [shown, reveal] = useState(false);
  if (["location", "city"].includes(list))
    return (
      <div className="field">
        {label}
        <Suggest
          label={label}
          required={required}
          value={value}
          onChange={onChange}
          placeholder="Start typing a city"
        />
      </div>
    );
  const props = {
    value: value ?? "",
    required,
    onChange: (e) => onChange(e.target.value),
  };
  return (
    <label>
      <span>
        {label}
        {required && (
          <span className="required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </span>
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
      ) : type === "password" ? (
        <span className="secret">
          <input
            autoComplete={
              label.includes("8+") ? "new-password" : "current-password"
            }
            type={shown ? "text" : "password"}
            {...props}
          />
          <button
            type="button"
            className="icon"
            aria-label={shown ? "Hide password" : "Show password"}
            onClick={() => reveal(!shown)}
          >
            {shown ? <EyeOff /> : <Eye />}
          </button>
        </span>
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
function Form({
  children,
  submit,
  title,
  locked = false,
  className = "",
  action = "Save changes",
}) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className={"panel stack " + className}
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || locked) return;
        setBusy(true);
        run(async () => {
          await submit();
          if (action !== "Continue")
            notify(
              {
                "Save changes": "Changes saved",
                "Submit application": "Application submitted",
                "Sign in": "Signed in",
                "Create account": "Account created",
              }[action] || "Saved successfully",
            );
        }).finally(() => setBusy(false));
      }}
    >
      {title && <h2>{title}</h2>}
      {children}
      <button disabled={busy || locked}>
        {busy ? "Working…" : action}
        <ArrowRight />
      </button>
    </form>
  );
}
function AI({ task, input, set, children, cv }) {
  const [busy, pending] = useState(false);
  return (
    <button
      className="soft"
      type="button"
      title="Send the relevant text to Google Gemini"
      disabled={busy || (cv?.fileName && !cv.parsed)}
      onClick={() => {
        pending(true);
        run(async () => {
          if (
            [
              "cover",
              "tips",
              "resume",
              "job",
              "requirements",
              "responsibilities",
              "benefits",
            ].includes(task)
          ) {
            await streamText(task, JSON.stringify(input), set);
          } else
            await set(
              (await api("/ai/" + task, { input: JSON.stringify(input) })).text,
            );
        }).finally(() => pending(false));
      }}
    >
      <Sparkles />
      {busy
        ? "Working…"
        : cv?.fileName && ["gap", "feedback"].includes(task)
          ? "Analyze with Gemini"
          : children}
    </button>
  );
}

export { seeker, employer, admin, roleNames, modes, Field, Fields, Form, AI };

export function Upload({ value, set, label }) {
  return (
    <div className="row">
      {value && <img className="mark" src={value} alt={label} />}
      <label>
        {label}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const f = e.target.files[0];
            if (!f) return;
            run(async () => {
              if (f.size > 8000000) throw Error("Select an image under 8 MB");
              const img = await createImageBitmap(f),
                canvas = document.createElement("canvas"),
                side = Math.min(img.width, img.height);
              canvas.width = canvas.height = 240;
              const ctx = canvas.getContext("2d");
              ctx.fillStyle = "white";
              ctx.fillRect(0, 0, 240, 240);
              ctx.drawImage(
                img,
                (img.width - side) / 2,
                (img.height - side) / 2,
                side,
                side,
                0,
                0,
                240,
                240,
              );
              img.close();
              set(canvas.toDataURL("image/jpeg", 0.85));
            });
          }}
        />
      </label>
      {value && (
        <button type="button" className="quiet" onClick={() => set("")}>
          Remove
        </button>
      )}
    </div>
  );
}

export function Output({ values }) {
  return (
    <ul>
      {(Array.isArray(values) ? values : []).map((v, i) => (
        <li key={i}>
          {typeof v === "string" ? v : Object.values(v || {}).join(" · ")}
        </li>
      ))}
    </ul>
  );
}
