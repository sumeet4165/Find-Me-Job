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
