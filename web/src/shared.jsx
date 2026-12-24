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

export { seeker, employer, admin, roleNames, modes, Field, Fields, Form, AI };
