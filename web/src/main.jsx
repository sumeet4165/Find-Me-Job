import { Feedback } from "./Feedback";
import {
  Search,
  Sparkles,
  Bookmark,
  BriefcaseBusiness,
  Files,
  LayoutDashboard,
  Building2,
  Users,
  Tags,
  ClipboardList,
} from "lucide-react";
import "@fontsource-variable/plus-jakarta-sans";
import { Resumes, Tools, PublicResume } from "./Resume";
import React from "react";
import { useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  Navigate,
} from "react-router-dom";
import { ArrowUpRight, Layers, LogOut, X } from "lucide-react";
import { store, usePortal, error, run, refresh } from "./store";
import { seeker, employer, admin } from "./shared";
import { Auth, Profile } from "./Account";
import { Jobs, Details } from "./Jobs";
import { Apply } from "./Candidate";
import { Applications, Dashboard, Alerts } from "./Applications";
import { Company, ManageJobs, Admin } from "./Workspace";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import "./style.css";

const links = {
  [seeker]: {
    "/": "Find jobs",
    "/tools": "AI tools",
    "/saved": "Saved jobs",
    "/applications": "Applications",
    "/resumes": "Resumes",
  },
  [employer]: {
    "/": "Overview",
    "/company": "Company",
    "/jobs": "My jobs",
    "/applications": "Applicants",
    "/candidates": "Candidates",
    "/screening": "AI screening",
  },
  [admin]: {
    "/": "Overview",
    "/users": "Users",
    "/companies": "Companies",
    "/metadata": "Job metadata",
  },
};
const icons = {
  "Find jobs": Search,
  "AI tools": Sparkles,
  "Saved jobs": Bookmark,
  Applications: ClipboardList,
  Resumes: Files,
  Overview: LayoutDashboard,
  Company: Building2,
  "My jobs": BriefcaseBusiness,
  Applicants: ClipboardList,
  Candidates: Users,
  "AI screening": Sparkles,
  Users,
  Companies: Building2,
  "Job metadata": Tags,
};
const shortLabels = {
  "Find jobs": "Jobs",
  "Saved jobs": "Saved",
  Applications: "Tracking",
  Overview: "Home",
  "AI screening": "AI",
  "Job metadata": "Metadata",
  Candidates: "Talent",
  Applicants: "Inbox",
};
function App() {
  const { ready, user, error: message } = usePortal();
  const { pathname: path, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    error("");
  }, [path, search]);
  const role = user?.role;
  useEffect(() => {
    const title =
      links[role]?.[path] ||
      {
        "/": "Find jobs",
        "/profile": "My profile",
        "/signup": "Create account",
        "/login": "Sign in",
      }[path] ||
      document.querySelector("main h1,main h2")?.textContent ||
      "Careers";
    document.title = title + " · FindMeJob";
  }, [path, role, ready]);
  return (
    <>
      <header className={role === employer || role === admin ? "side" : ""}>
        <nav>
          <Link className="logo" to="/">
            <Layers />
            <span>
              FindMe<strong>Job</strong>
            </span>
          </Link>
          <div className="links">
            {Object.entries(links[role] || { "/": "Find jobs" }).map(
              ([p, l]) => (
                <NavLink key={p} to={p} aria-label={l}>
                  {React.createElement(icons[l])}
                  <span>{l}</span>
                  <span className="short">{shortLabels[l] || l}</span>
                </NavLink>
              ),
            )}
          </div>
          {user ? (
            <>
              <span className="identity">{user.fullName}</span>
              <Alerts />
              <Link
                className="avatar"
                aria-label="My profile"
                to="/profile"
                title={user.fullName}
              >
                {user.profileImage ? (
                  <img src={user.profileImage} alt={user.fullName} />
                ) : (
                  user.fullName[0]
                )}
              </Link>
              <button
                className="icon"
                aria-label="Log out"
                onClick={() => {
                  Object.keys(sessionStorage)
                    .filter((k) => k.startsWith("letter:"))
                    .forEach((k) => sessionStorage.removeItem(k));
                  sessionStorage.removeItem("token");
                  location.href = "/";
                }}
              >
                <LogOut />
              </button>
            </>
          ) : (
            <>
              <Link to="/login">Sign in</Link>
              <Link className="btn" to="/signup">
                Join now <ArrowUpRight />
              </Link>
            </>
          )}
        </nav>
      </header>
      <Feedback message={message} />
      <main key={path}>
        {!ready ? (
          message ? (
            <button onClick={() => run(refresh)}>Retry connection</button>
          ) : (
            <div className="loading" role="status" aria-label="Loading portal">
              <i />
              <i />
              <i />
            </div>
          )
        ) : (
          <Routes>
            <Route
              path="/"
              element={
                role === admin || role === employer ? <Dashboard /> : <Jobs />
              }
            />
            <Route path="/login" element={<Auth key="login" />} />
            <Route path="/signup" element={<Auth signup key="new" />} />
            <Route path="/cv/:token" element={<PublicResume />} />
            <Route path="/jobs/:id" element={<Details />} />
            {user && (
              <>
                <Route path="/profile" element={<Profile />} />
                <Route path="/applications" element={<Applications />} />
              </>
            )}
            {role === seeker && (
              <>
                <Route path="/saved" element={<Jobs savedOnly />} />
                <Route path="/resumes" element={<Resumes />} />
                <Route path="/tools" element={<Tools />} />
                <Route path="/apply/:id" element={<Apply />} />
              </>
            )}
            {role === employer && (
              <>
                <Route path="/company" element={<Company />} />
                <Route path="/applications/:id" element={<Applications />} />
                <Route
                  path="/candidates"
                  element={<Applications directory />}
                />
                <Route path="/screening" element={<Dashboard screening />} />
                <Route path="/jobs" element={<ManageJobs />} />
              </>
            )}
            {role === admin &&
              ["users", "companies", "metadata"].map((k) => (
                <Route
                  key={k}
                  path={"/" + k}
                  element={<Admin key={k} kind={k} />}
                />
              ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
      {(!user || role === seeker) && (
        <footer>
          <b>FindMeJob</b>
          <Link to="/">Browse jobs</Link>
          <Link to={user ? "/resumes" : "/signup"}>
            {user ? "My resumes" : "Create account"}
          </Link>
          <Link to={user ? "/tools" : "/login"}>
            {user ? "AI tools" : "Sign in"}
          </Link>
        </footer>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Provider>,
);
