import { parsed } from "./uploaded";
import { notify } from "./notify";
import { generateWithRetry } from "./retry";
import {
  configureStore,
  createSlice,
  createAsyncThunk,
} from "@reduxjs/toolkit";
import { useSelector } from "react-redux";

export async function api(path, body, method = body ? "POST" : "GET") {
  const token = sessionStorage.getItem("token");
  const send = () =>
    fetch((import.meta.env.VITE_API_URL || "/api") + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const res = path.startsWith("/ai/")
    ? await generateWithRetry(send, method)
    : await send();
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) {
      sessionStorage.removeItem("token");
      location.href = "/login";
    }
    if (path.startsWith("/ai/") && [502, 503, 504].includes(res.status)) {
      throw Error(
        res.status === 504
          ? "The AI request timed out. Try again later or use local matches."
          : "The AI service couldn't complete the request. Try again later or use local matches.",
      );
    }
    throw Error(
      data?.message ||
        data?.detail ||
        {
          401: "Check your email and password.",
          403: "This action is restricted.",
          409: "Already registered or submitted.",
          429: "Request limit reached. Try again later.",
        }[res.status] ||
        "Request failed (" + res.status + ")",
    );
  }
  return data;
}
const load = createAsyncThunk("portal/load", async () => {
  const user = sessionStorage.token ? await api("/users/me") : null;
  const paths = ["jobs", "companies", "metadata", "applications/counts"];
  if (user) paths.push("applications", "applications/alerts");
  if (user?.role === "ROLE_EMPLOYER")
    paths.push("jobs/mine", "applications/reviews");
  if (user?.role === "ROLE_JOB_SEEKER") paths.push("resumes", "saved");
  if (user?.role === "ROLE_ADMIN") paths.push("admin/users");
  return {
    user,
    ...Object.fromEntries(
      await Promise.all(
        paths.map(async (p) => [p.split("/").pop(), await api("/" + p)]),
      ),
    ),
  };
});
const portal = createSlice({
  name: "portal",
  initialState: { ready: false, error: "" },
  reducers: {
    extracted: (state, { payload: { key, id, fields, userId } }) => {
      if (state.user?.id !== userId) return;
      const record = state[key]?.find((x) => x.id === id);
      if (!record) return;
      const cv = key === "resumes" ? record.data : record.data.resume;
      if (cv?.fileName) Object.assign(cv, fields);
    },
    error: (s, a) => {
      s.error = a.payload;
    },
  },
  extraReducers: (b) =>
    b
      .addCase(load.fulfilled, (s, a) => ({
        ...a.payload,
        ready: true,
        error: "",
      }))
      .addCase(load.rejected, (s, a) => {
        s.error = a.error.message;
      }),
});
export const store = configureStore({ reducer: portal.reducer });
export const usePortal = () => useSelector((s) => s);
// Immutable uploaded files and submitted snapshots have separate authorized endpoints.
const cache = new Map();
async function readUploads(state) {
  const key = state.user?.role === "ROLE_EMPLOYER" ? "applications" : "resumes";
  const files = (state[key] || []).filter(
    (x) => (key === "resumes" ? x.data : x.data.resume)?.fileName,
  );
  const ids = new Set(files.map((x) => state.user.id + "/" + key + "/" + x.id));
  for (const k of cache.keys()) if (!ids.has(k)) cache.delete(k);
  if (!files.length) return;
  const skills = [...state.jobs, ...(state.mine || [])].flatMap((j) =>
    String(j.data.skills || "").split(/[,;\n]/),
  );
  for (const { id, data } of files) {
    const cv = key === "resumes" ? data : data.resume;
    const k = state.user.id + "/" + key + "/" + id;
    const firstRead = !cache.has(k);
    let fields;
    try {
      if (!cache.has(k))
        cache.set(
          k,
          (async () => {
            const { extract } = await import("./parseResume");
            const response = await fetch(
              (import.meta.env.VITE_API_URL || "/api") +
                "/" +
                key +
                "/" +
                id +
                "/document",
              {
                headers: {
                  Authorization: "Bearer " + sessionStorage.getItem("token"),
                },
              },
            );
            if (!response.ok) throw Error("Document unavailable");
            return extract(response, cv.fileName);
          })(),
        );
      fields = parsed(await cache.get(k), skills);
      if (firstRead && key === "resumes" && fields.skills)
        void api("/ai/index/" + id, { skills: fields.skills }).catch(() => {});
    } catch {
      cache.delete(k);
      fields = { parseError: true };
    }
    store.dispatch(
      portal.actions.extracted({ key, id, fields, userId: state.user.id }),
    );
  }
}
export async function refresh() {
  const state = await store.dispatch(load()).unwrap();
  void readUploads(state);
  return state;
}
export const error = (message) => store.dispatch(portal.actions.error(message));
export async function run(action) {
  try {
    error("");
    await action();
  } catch (e) {
    error(e.message);
  }
}
export async function save(path, data, method) {
  const item = await api(path, data, method);
  await refresh();
  if (path.endsWith("/default")) notify("Default resume updated");
  else if (path.endsWith("/Withdrawn")) notify("Application withdrawn");
  else if (path.startsWith("/admin/users/")) notify("Account status updated");
  else if (path.endsWith("/alerts/read"))
    notify("Notifications marked as read");
  else if (method === "DELETE" && !path.startsWith("/saved/"))
    notify(path.startsWith("/resumes/") ? "Resume deleted" : "Entry deleted");
  return item;
}
run(refresh);
