export const levels = ["Entry", "Junior", "Mid", "Senior", "Lead", "Executive"];
export const types = [
  "Full time",
  "Part time",
  "Contract",
  "Internship",
  "Freelance",
];
export const pay = (d) =>
  d.salary ||
  [d.salaryMin, d.salaryMax]
    .filter(Boolean)
    .map((n) => Number(n).toLocaleString("en-IN"))
    .join(" – ") ||
  "Salary undisclosed";
export function openJobs(jobs, companies) {
  return jobs.filter(
    ({ data: d }) =>
      !["Draft", "Closed"].includes(d.status) &&
      companies.some((c) => c.id == d.companyId && c.data.active) &&
      (!d.deadline || new Date(d.deadline + "T23:59:59") >= new Date()),
  );
}
export function search(jobs, f, sort) {
  const has = (v, q) =>
    !q ||
    String(v || "")
      .toLowerCase()
      .includes(String(q).toLowerCase());
  const result = jobs.filter(
    ({ data: d }) =>
      has(
        [d.title, d.skills, d.company, d.description, d.tags, d.category].join(
          " ",
        ),
        f.q,
      ) &&
      has(d.location, f.location) &&
      ["type", "level", "category", "mode"].every(
        (k) => !f[k] || [].concat(f[k]).some((v) => has(d[k], v)),
      ) &&
      (!+f.min || +d.salaryMax >= +f.min) &&
      (!+f.max || (+d.salaryMin > 0 && +d.salaryMin <= +f.max)),
  );
  return result.sort((a, b) =>
    sort === "Highest salary"
      ? +b.data.salaryMax - +a.data.salaryMax
      : sort === "Most viewed"
        ? (b.data.views || 0) - (a.data.views || 0)
        : sort === "Oldest first"
          ? a.id - b.id
          : b.id - a.id,
  );
}
