import { mentions } from "./uploaded.js";
export const statuses = [
  "Submitted",
  "Reviewing",
  "Shortlisted",
  "Interview",
  "Hired",
  "Rejected",
  "Withdrawn",
];
export const terminal = (s) => ["Rejected", "Withdrawn", "Hired"].includes(s);
export function metrics(apps, reviews = [], now = new Date()) {
  const active = apps.filter((a) => !terminal(a.data.status));
  const reviewed = new Set(reviews.map((x) => x.owner));
  const queue = active.filter((a) => !reviewed.has(a.id));
  const today = (v) => new Date(v).toDateString() === now.toDateString();
  const screened = active.length - queue.length;
  return {
    active,
    queue,
    screened,
    coverage: active.length ? Math.round((100 * screened) / active.length) : 0,
    today: apps.filter((a) => today(a.created)).length,
    reviewedToday: reviews.filter((r) => today(r.created)).length,
    counts: Object.fromEntries(
      statuses.map((s) => [s, apps.filter((x) => x.data.status === s).length]),
    ),
  };
}

// Only compare explicitly listed skills. Ignore free-text biographies and personal fields.
function tokens(value) {
  const entries = Array.isArray(value) ? value : [value];
  return [
    ...new Set(
      entries
        .flatMap((v) =>
          String(typeof v === "string" ? v : v?.Skill || v?.name || "").split(
            /[,;\n]/,
          ),
        )
        .map((v) => v.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}
export function skillCoverage(application, postings) {
  const posting = postings.find((j) => j.id === application.data.jobId);
  const needed = tokens(posting?.data.skills);
  if (!needed.length) return null;
  const cv = application.data.resume;
  if (cv?.fileName && !cv.parsed) return null;
  const stated = new Set(tokens(application.data.resume?.skills));
  const matched = needed.filter(
    (skill) =>
      stated.has(skill) || (cv?.fileName && mentions(cv.experience, skill)),
  );
  const databases = ["MySQL", "PostgreSQL", "SQLite", "MariaDB"].filter((db) =>
    stated.has(db.toLowerCase()),
  );
  return {
    ...(needed.includes("sql") && !matched.includes("sql") && databases.length
      ? { related: "SQL · " + databases.join(", ") }
      : {}),
    matched,
    missing: needed.filter((skill) => !matched.includes(skill)),
    percent: Math.floor((100 * matched.length) / needed.length),
  };
}
export function fullMatchQueue(applications, postings) {
  return applications.filter(
    (a) =>
      ["Submitted", "Reviewing"].includes(a.data.status) &&
      skillCoverage(a, postings)?.percent === 100,
  );
}
