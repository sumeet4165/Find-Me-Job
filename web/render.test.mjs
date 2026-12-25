import { origin } from "./test-target.mjs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
const base = origin;
process.env.API = base + "/api";
const { employer, seeker, job, resume } = await import("../tests/domain.mjs");
const { api } = await import("../tests/auth.mjs");
const app = await api("/applications", seeker, {
  jobId: job.id,
  resumeId: resume.id,
});
const request = globalThis.fetch;
globalThis.fetch = (path, opts) => request(new URL(path, base), opts);
let token;
globalThis.sessionStorage = {
  getItem: () => token,
  get token() {
    return token;
  },
};
const vite = await createServer({
  root: fileURLToPath(new URL(".", import.meta.url)),
  resolve: { alias: { "react-router-dom": "react-router" } },
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
try {
  const load = async (name) => vite.ssrLoadModule("/src/" + name);
  const { MemoryRouter, Routes, Route } =
    await vite.ssrLoadModule("/testRouter.js");
  const { store, refresh } = await load("store.js");
  function render(component, route, expected) {
    const page = renderToStaticMarkup(
      h(
        Provider,
        { store, identityFunctionCheck: "never" },
        h(
          MemoryRouter,
          { initialEntries: [route] },
          h(
            Routes,
            null,
            h(Route, { path: "/jobs/:id", element: h(component) }),
            h(Route, { path: "/applications/:id", element: h(component) }),
            h(Route, { path: "*", element: h(component) }),
          ),
        ),
      ),
    );
    assert(page.includes(expected), route + " missing " + expected);
  }
  const { Jobs, Details } = await load("Jobs.jsx");
  const { Applications, Dashboard } = await load("Applications.jsx");
  const { Company, ManageJobs } = await load("Workspace.jsx");
  const { Resumes, Tools } = await load("Resume.jsx");
  await refresh();
  token = employer;
  await refresh();
  render(Dashboard, "/", "Employer dashboard");
  render(
    () => h(Dashboard, { screening: true }),
    "/screening",
    "50% · 1/2 listed skills",
  );
  render(
    () => h(Applications, { directory: true }),
    "/candidates",
    "Java developer",
  );
  render(Company, "/company", "Company profile");
  render(ManageJobs, "/jobs", "Java developer");
  render(Applications, "/applications/" + app.id, "Technical evidence");
  token = seeker;
  await refresh();
  render(Jobs, "/", "Java developer");
  render(Details, "/jobs/" + job.id, "AI skill gap analysis");
  render(Resumes, "/resumes", "My resumes");
  render(Tools, "/tools", "Job match recommendations");
  render(Applications, "/applications", "View status history");
  console.log("Eleven React views rendered using live gateway data");
} finally {
  await vite.close();
}
