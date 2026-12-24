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
    ? await generateWithRetry(send)
    : await send();
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) {
      sessionStorage.removeItem("token");
      location.href = "/login";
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
export const refresh = () => store.dispatch(load()).unwrap();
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
