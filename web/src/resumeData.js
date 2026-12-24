export const sections = {
  experience: ["Role", "Employer", "Dates", "Achievements"],
  education: ["Degree", "Institution", "Dates", "Grade"],
  skills: ["Skill", "Proficiency"],
  projects: ["Project", "Link", "Description"],
  certifications: ["Certificate", "Issuer", "Date"],
  awards: ["Award", "Organization", "Date"],
  languages: ["Language", "Fluency"],
};
export const templates = ["Professional", "Classic", "Modern", "Minimal"];
export const rows = (data, key) =>
  Array.isArray(data[key])
    ? data[key]
    : data[key]
      ? [{ [sections[key][0]]: data[key] }]
      : [];
export const lines = (data, key) =>
  rows(data, key)
    .map((row) => Object.values(row).filter(Boolean).join(" · "))
    .filter(Boolean);
export const contact = (d) =>
  [d.contact, d.phone, d.city, d.website].filter(Boolean).join(" · ");
export const evidence = (d) => ({
  headline: d.headline,
  summary: d.summary,
  ...Object.fromEntries(Object.keys(sections).map((k) => [k, lines(d, k)])),
});
export async function pdf(d) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  const font = d.template === "Classic" ? "times" : "helvetica";
  let y = 21;
  const color =
    { Modern: "#275da6", Classic: "#342920", Minimal: "#101010" }[d.template] ||
    "#191a48";
  function write(text, size = 11, bold = false) {
    if (!text) return;
    doc.setTextColor(bold ? color : "#334155");
    doc.setFont(font, bold ? "bold" : "normal");
    doc.setFontSize(size);
    for (const line of doc.splitTextToSize(text, 171)) {
      if (y > 277) {
        doc.addPage();
        y = 21;
      }
      doc.text(line, 20, y);
      y += size * 0.47;
    }
    y += 2;
  }
  write(d.fullName || d.name, 23, true);
  write(d.headline, 13, true);
  write(contact(d), 10);
  write(d.summary);
  for (const key of Object.keys(sections)) {
    const list = lines(d, key);
    if (list.length) {
      y += 4;
      write(key.toUpperCase(), 12, true);
      list.forEach((x) => write(x));
    }
  }
  return doc;
}
