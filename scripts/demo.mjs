// Run only against the local Docker stack. All names and organizations are fictional.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:5173/api";
const vault = ".env.demo";
const passwords = existsSync(vault)
  ? JSON.parse(readFileSync(vault, "utf8"))
  : {};
async function request(
  path,
  account,
  body,
  method = body ? "POST" : "GET",
  allowed = [],
) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(account ? { Authorization: "Bearer " + account.jwt } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (allowed.includes(res.status)) return null;
  if (!res.ok) throw Error(method + " " + path + " returned " + res.status);
  return text ? JSON.parse(text) : null;
}
async function account(alias, fullName, role) {
  const email = alias + "@demo.findmejob.test";
  if (!passwords[email]) {
    passwords[email] = randomBytes(12).toString("base64url");
    writeFileSync(vault, JSON.stringify(passwords, null, 2) + "\n", {
      mode: 0o600,
    });
  }
  const auth = { email, password: passwords[email] };
  const login = () => request("/auth/login", null, auth);
  const signed = await request(
    "/auth/signup",
    null,
    {
      ...auth,
      fullName,
      role: role === "ADMIN" ? "ROLE_JOB_SEEKER" : "ROLE_" + role,
    },
    "POST",
    [409],
  );
  let user = signed || (await login());
  if (role === "ADMIN" && user.user.role !== "ROLE_ADMIN") {
    assert.equal(alias, "admin");
    assert.equal(user.user.email, email);
    assert(Number.isSafeInteger(user.user.id));
    execFileSync("docker", [
      "compose",
      "exec",
      "-T",
      "postgres",
      "psql",
      "-U",
      "postgres",
      "portal",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      "UPDATE users SET role='ROLE_ADMIN' WHERE email='admin@demo.findmejob.test' AND id=" +
        user.user.id,
    ]);
    user = await login();
  }
  assert.equal(user.user.role, "ROLE_" + role);
  return user;
}
const organizations = [
  [
    "Aditi Kulkarni",
    "PrismForge Labs",
    "Pune",
    "Developer tools",
    "We build cloud deployment tools for engineering teams managing hundreds of Java services.",
    "#393599",
  ],
  [
    "Kabir Sen",
    "Rivermint Finance",
    "Bengaluru",
    "Fintech",
    "We help small businesses reconcile invoices, payments and cash flow from a single workspace.",
    "#067b67",
  ],
  [
    "Nisha Menon",
    "Caretrail Systems",
    "Hyderabad",
    "Health technology",
    "Our scheduling and billing products help outpatient clinics coordinate care across cities.",
    "#126fd4",
  ],
  [
    "Ananya Rao",
    "Orbitloom Commerce",
    "Mumbai",
    "E-commerce",
    "We connect independent retail brands with reliable inventory, fulfilment and returns software.",
    "#be522e",
  ],
  [
    "Rohan Kapoor",
    "Fieldstone Energy",
    "Chennai",
    "Clean energy",
    "We monitor rooftop solar installations and help field teams resolve performance issues.",
    "#39774d",
  ],
  [
    "Sara Joseph",
    "Northpeak Learning",
    "Gurugram",
    "Education",
    "Our practice platform pairs graduating engineers with mentors and interactive coding exercises.",
    "#9a4274",
  ],
];
const roles = [
  [
    0,
    "Java Backend Engineer",
    "Engineering",
    "Java, Spring Boot, PostgreSQL",
    "Junior",
    8,
    14,
    "Build deployment APIs and keep releases consistent when a worker retries a failed task.",
  ],
  [
    1,
    "Data Analyst",
    "Data",
    "SQL, Python, Power BI",
    "Entry",
    5,
    9,
    "Investigate reconciliation delays and turn payment trends into weekly dashboards for operations.",
  ],
  [
    2,
    "Frontend Engineer",
    "Engineering",
    "React, TypeScript, CSS",
    "Mid",
    12,
    20,
    "Make the appointment calendar accessible and responsive for busy clinic staff.",
  ],
  [
    3,
    "Product Designer",
    "Design",
    "Figma, Prototyping, User research",
    "Mid",
    11,
    18,
    "Interview store managers and prototype a faster return and exchange experience.",
  ],
  [
    4,
    "Cloud Reliability Engineer",
    "Infrastructure",
    "AWS, Terraform, Kubernetes",
    "Senior",
    22,
    34,
    "Improve incident response for the telemetry pipeline and design disaster recovery drills.",
  ],
  [
    5,
    "Software Engineering Intern",
    "Engineering",
    "Java, SQL, Git",
    "Entry",
    3,
    5,
    "Pair with a mentor to build coding exercises and automated evaluation tests.",
  ],
  [
    0,
    "Full Stack Developer",
    "Engineering",
    "Java, React, Spring Boot, SQL",
    "Mid",
    14,
    23,
    "Build an interactive release history and expose searchable audit events through REST endpoints.",
  ],
  [
    1,
    "Payments API Engineer",
    "Engineering",
    "Java, Kafka, PostgreSQL",
    "Senior",
    21,
    32,
    "Design reliable settlement APIs and reconcile duplicate payment events.",
  ],
  [
    2,
    "QA Automation Engineer",
    "Quality",
    "Java, Selenium, JUnit",
    "Junior",
    7,
    12,
    "Build automated regression coverage for appointments, patient intake and invoicing.",
  ],
  [
    3,
    "Supply Chain Analyst",
    "Data",
    "SQL, Excel, Python",
    "Junior",
    6,
    11,
    "Predict dispatch delays using warehouse activity and carrier performance data.",
  ],
  [
    4,
    "Machine Learning Engineer",
    "Data",
    "Python, PyTorch, SQL",
    "Mid",
    16,
    26,
    "Detect anomalous output from solar installations using weather and equipment telemetry.",
  ],
  [
    5,
    "Technical Writer",
    "Content",
    "Markdown, Git, JavaScript",
    "Junior",
    6,
    10,
    "Write interactive guides and maintain examples for the browser-based coding lab.",
  ],
  [
    0,
    "Platform Engineering Intern",
    "Infrastructure",
    "Linux, Docker, Python",
    "Entry",
    4,
    6,
    "Automate test environments and build a troubleshooting guide for container failures.",
  ],
  [
    1,
    "Mobile Developer",
    "Engineering",
    "Kotlin, Android, REST",
    "Mid",
    13,
    21,
    "Build offline transaction search and improve startup performance on entry-level devices.",
  ],
  [
    2,
    "Implementation Consultant",
    "Operations",
    "SQL, Excel, Documentation",
    "Junior",
    7,
    10,
    "Guide new clinics through onboarding, migrations and reporting setup.",
  ],
  [
    3,
    "React Developer",
    "Engineering",
    "React, Redux, TypeScript",
    "Junior",
    9,
    15,
    "Build reusable catalog controls and improve product search on mobile.",
  ],
  [
    4,
    "IoT Solutions Lead",
    "Infrastructure",
    "MQTT, Python, AWS",
    "Lead",
    28,
    42,
    "Own device provisioning and secure telemetry for a growing solar fleet.",
  ],
  [
    5,
    "Learning Experience Designer",
    "Design",
    "Figma, Storyboarding, Research",
    "Mid",
    10,
    16,
    "Develop interactive learning paths and measure retention across practice sessions.",
  ],
  [
    0,
    "Developer Advocate",
    "Content",
    "Java, Docker, Public speaking",
    "Mid",
    15,
    22,
    "Produce hands-on workshops for engineering teams adopting our deployment platform.",
  ],
];
const people = [
  [
    "Aarav Mehta",
    "Pune",
    "Backend Developer",
    "Java, Spring Boot, PostgreSQL, SQL, React, Docker, Git",
    "Built an order API with idempotent checkout and traceable retries.",
    "OrderFlow",
  ],
  [
    "Isha Shah",
    "Mumbai",
    "Frontend Developer",
    "React, TypeScript, CSS, Redux, Java, SQL",
    "Shipped a responsive stock dashboard and reduced initial bundle size by 28%.",
    "StockLens",
  ],
  [
    "Dev Nair",
    "Bengaluru",
    "Platform Engineer",
    "Linux, Docker, Python, Kubernetes, AWS, Terraform",
    "Automated preview environments and cut setup time from one hour to twelve minutes.",
    "LaunchKit",
  ],
  [
    "Meera Iyer",
    "Chennai",
    "Data Analyst",
    "SQL, Python, Power BI, Excel, Git",
    "Built a weekly retention dashboard using window functions and incremental data refresh.",
    "CohortMap",
  ],
  [
    "Arjun Das",
    "Hyderabad",
    "Java Developer",
    "Java, Spring Boot, PostgreSQL, Kafka, JUnit",
    "Introduced contract tests and transactional event publishing for a digital wallet.",
    "LedgerBridge",
  ],
  [
    "Tara Bose",
    "Gurugram",
    "Product Designer",
    "Figma, Prototyping, User research, Storyboarding",
    "Tested a new checkout journey with twelve participants and simplified address entry.",
    "CartLab",
  ],
  [
    "Neil Patil",
    "Pune",
    "Software Engineer",
    "Java, React, Spring Boot, SQL, Git, Selenium",
    "Developed a booking portal with role checks and end-to-end browser coverage.",
    "Slotwise",
  ],
  [
    "Sana Khan",
    "Mumbai",
    "Graduate Engineer",
    "Java, SQL, Linux, Git, Python",
    "Created a placement tracker with role-based dashboards and CSV exports.",
    "CampusBoard",
  ],
];
function day(offset) {
  return new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
}
const admin = await account("admin", "Reva Joshi", "ADMIN");
const employers = [],
  companies = [],
  jobs = [],
  seekers = [],
  resumes = [];
for (const [
  i,
  [name, company, location, industry, about, color],
] of organizations.entries()) {
  const owner = await account(
    i ? "recruiter" + i : "employer",
    name,
    "EMPLOYER",
  );
  employers.push(owner);
  const logo =
    "data:image/svg+xml;base64," +
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="16" fill="' +
        color +
        '"/><text x="40" y="52" font-family="Arial" text-anchor="middle" font-size="32" font-weight="bold" fill="white">' +
        company
          .split(" ")
          .map((x) => x[0])
          .join("") +
        "</text></svg>",
    ).toString("base64");
  const existing = (await request("/companies")).find(
    (c) => c.owner === owner.user.id,
  );
  companies.push(
    existing ||
      (await request("/companies", owner, {
        name: company,
        location,
        industry,
        about,
        logo,
        website: "https://" + company.split(" ")[0].toLowerCase() + ".example",
      })),
  );
}
const meta = await request("/metadata");
for (const [type, items] of Object.entries({
  category: roles.map((r) => r[2]),
  skill: roles.flatMap((r) => r[3].split(", ")),
  tag: [
    "Flexible hours",
    "Mentorship",
    "Learning budget",
    "Health insurance",
    "Campus hiring",
  ],
})) {
  for (const name of new Set(items))
    if (
      !meta.some(
        (m) =>
          m.data.type === type &&
          m.data.name.toLowerCase() === name.toLowerCase(),
      )
    )
      await request("/metadata", admin, { type, name }, "POST", [409]);
}
for (const i of [...roles.keys()].reverse()) {
  const [c, title, category, skills, level, low, high, mission] = roles[i];
  const owner = employers[c],
    company = companies[c].data;
  const existing = (await request("/jobs/mine", owner)).find(
    (j) => j.data.title === title,
  );
  const intern = title.includes("Intern");
  jobs[i] =
    existing ||
    (await request("/jobs", owner, {
      title,
      category,
      skills,
      level,
      companyId: companies[c].id,
      location: company.location,
      mode: ["Hybrid", "Remote", "On-site", "Hybrid", "Remote"][i % 5],
      type: intern
        ? "Internship"
        : i === 11
          ? "Part time"
          : i === 14
            ? "Contract"
            : "Full time",
      salaryMin: low * 100000,
      salaryMax: high * 100000,
      salary: "₹" + low + "–" + high + " LPA",
      openings: 1 + (i % 4),
      deadline: day(14 + i),
      status: i === 18 ? "Draft" : "Open",
      tags: intern
        ? "Campus hiring, Mentorship"
        : i % 2
          ? "Learning budget"
          : "Flexible hours",
      description: company.about + " " + mission,
      requirements:
        "Hands-on experience with " +
        skills +
        ". " +
        (intern
          ? "Final-year students and recent graduates are welcome."
          : "Share a project where you made a measurable difference."),
      responsibilities:
        mission +
        "\nWork with product and operations to define success criteria, review changes and track outcomes.",
      benefits: intern
        ? "Paid internship, dedicated mentor and project showcase."
        : "Medical cover for dependants, annual learning budget and paid time off.",
    }));
  if (!existing && i !== 18)
    for (let n = 0; n < 4 + ((i * 7) % 16); n++)
      await request("/jobs/" + jobs[i].id + "/view", null, {});
}
console.log("Company profiles, listings and metadata ready");
for (const [
  i,
  [name, city, headline, skills, summary, project],
] of people.entries()) {
  const candidate = await account(
    i ? "candidate" + i : "seeker",
    name,
    "JOB_SEEKER",
  );
  seekers.push(candidate);
  const mine = await request("/resumes", candidate);
  for (let variant = 0; variant < (i ? 1 : 2); variant++) {
    const label = variant
      ? "Full stack · React & Java"
      : headline + " · " + name.split(" ")[0];
    const cv =
      mine.find((r) => r.data.name === label) ||
      (await request("/resumes", candidate, {
        name: label,
        fullName: name,
        contact: candidate.user.email,
        city,
        headline: variant ? "Full Stack Developer" : headline,
        summary: variant
          ? "I build accessible React interfaces backed by Spring Boot services. " +
            summary
          : summary,
        template: ["Professional", "Modern", "Classic", "Minimal"][
          (i + variant) % 4
        ],
        experience: [
          {
            Role: headline,
            Employer: "Cedarline Studio",
            Dates: "2024 – Present",
            Achievements: summary,
          },
        ],
        education: [
          {
            Degree: "B.Tech · Computer Science",
            Institution: city + " Institute of Technology",
            Dates: "2020 – 2024",
            Grade: "8.6 / 10",
          },
        ],
        skills: skills.split(", ").map((Skill, j) => ({
          Skill,
          Proficiency: j < 3 ? "Advanced" : "Intermediate",
        })),
        projects: [{ Project: project, Description: summary }],
        certifications: [
          {
            Certificate: "Applied " + skills.split(",")[0],
            Issuer: "Skillpath Academy",
            Date: "2025",
          },
        ],
        languages: [
          { Language: "English", Fluency: "Professional" },
          { Language: "Hindi", Fluency: "Fluent" },
        ],
        awards: [
          {
            Award: "Engineering showcase finalist",
            Organization: "Campus tech club",
            Date: "2024",
          },
        ],
      }));
    if (!variant) resumes.push(cv);
  }
}
const pipeline = [
  [0, 0, "Interview"],
  [0, 2, "Reviewing"],
  [0, 5, "Shortlisted"],
  [0, 7, "Submitted"],
  [1, 0, "Submitted"],
  [4, 0, "Shortlisted"],
  [6, 0, "Reviewing"],
  [7, 0, "Submitted"],
  [2, 12, "Interview"],
  [7, 12, "Reviewing"],
  [6, 6, "Submitted"],
  [3, 1, "Interview"],
  [3, 9, "Shortlisted"],
  [4, 7, "Hired"],
  [1, 2, "Submitted"],
  [1, 15, "Interview"],
  [5, 3, "Shortlisted"],
  [2, 4, "Reviewing"],
  [7, 5, "Rejected"],
  [6, 8, "Reviewing"],
  [5, 17, "Submitted"],
];
for (const [i, k, status] of pipeline) {
  const seeker = seekers[i],
    job = jobs[k],
    owner = employers[roles[k][0]];
  if (
    (await request("/applications", seeker)).some(
      (a) => a.data.jobId === job.id,
    )
  )
    continue;
  const item = await request("/applications", seeker, {
    jobId: job.id,
    resumeId: resumes[i].id,
    expectedSalary: String(roles[k][5] * 100000 + 50000),
    availableFrom: day(25),
    cover:
      "Hello " +
      job.data.company +
      " team,\n\nI am applying for the " +
      job.data.title +
      " opening. " +
      people[i][4] +
      " I would love to walk you through " +
      people[i][5] +
      " and explain the design decisions behind it.\n\n" +
      people[i][0],
    additional: "Available for a video call after 3 pm IST.",
  });
  for (const stage of ["Reviewing", "Shortlisted", "Interview", "Hired"]) {
    if (status === "Submitted") break;
    if (status === "Rejected" && stage === "Shortlisted") {
      await request("/applications/" + item.id + "/Rejected", owner, {}, "PUT");
      break;
    }
    await request(
      "/applications/" + item.id + "/" + stage,
      owner,
      {
        note:
          stage === "Reviewing"
            ? "Discuss " +
              people[i][5] +
              " and clarify individual contributions."
            : "Updated after team review.",
        interview: stage === "Interview" ? day(3 + i) + "T10:30:00Z" : "",
      },
      "PUT",
    );
    if (stage === status) break;
  }
}
for (const k of [3, 6, 8, 12, 15]) {
  if (
    !(await request("/saved", seekers[0])).some(
      (s) => s.data.jobId === jobs[k].id,
    )
  )
    await request("/saved/" + jobs[k].id, seekers[0], {});
}
for (const user of [admin, employers[0], seekers[0]]) {
  const auth = await request("/auth/login", null, {
    email: user.user.email,
    password: passwords[user.user.email],
  });
  assert.equal(auth.user.role, user.user.role);
  console.log(auth.user.email, auth.user.role, "verified");
}
console.log(
  "Public jobs:",
  (await request("/jobs")).filter((j) => jobs.some((x) => x.id === j.id))
    .length,
  "Applications:",
  (await request("/applications", admin)).filter((a) =>
    seekers.some((s) => s.user.id === a.owner),
  ).length,
);
console.log(
  "Main employer applications:",
  (await request("/applications", employers[0])).length,
  "Main seeker applications:",
  (await request("/applications", seekers[0])).length,
);
const visibleCompanies = await request("/companies");
const saved = await request("/saved", seekers[0]);
const cvs = await Promise.all(seekers.map((user) => request("/resumes", user)));
console.log(
  "Companies:",
  visibleCompanies.filter((c) => companies.some((x) => x.id === c.id)).length,
  "Resumes:",
  cvs.flat().length,
  "Main seeker resumes:",
  cvs[0].length,
  "Saved jobs:",
  saved.length,
);
