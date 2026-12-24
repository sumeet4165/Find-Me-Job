import { Upload } from "./shared";
import React from "react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePortal, api, save, refresh } from "./store";
import { seeker, employer, roleNames, Field, Fields, Form } from "./shared";

function Auth({ signup }) {
  const [data, set] = useState(signup ? { role: seeker } : {});
  const go = useNavigate();
  return (
    <section className="narrow auth">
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
                  aria-pressed={data.role === r}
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
        <Upload
          label="Profile photo"
          value={data.profileImage}
          set={(profileImage) => set({ ...data, profileImage })}
        />
        <Fields
          data={data}
          set={set}
          fields={{
            fullName: ["Full name", "text", true],
            phone: "Phone",
          }}
        />
      </Form>
    </section>
  );
}

export { Auth, Profile };
