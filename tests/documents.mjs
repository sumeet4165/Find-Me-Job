import { api, register } from "./auth.mjs";
import { pdf } from "../web/src/resumeData.js";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const base = process.env.API || "http://127.0.0.1:5173/api";
const seeker = (await register("ROLE_JOB_SEEKER")).jwt;
const other = (await register("ROLE_JOB_SEEKER")).jwt;
const employer = (await register("ROLE_EMPLOYER")).jwt;
const outsider = (await register("ROLE_EMPLOYER")).jwt;
async function file(path, token, bytes, status = 200) {
  const res = await fetch(base + path, {
    method: bytes ? "POST" : "GET",
    body: bytes,
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/octet-stream",
    },
  });
  assert.equal(res.status, status, path + " " + res.status);
  if (res.ok) return bytes ? res.json() : Buffer.from(await res.arrayBuffer());
}
const doc = await pdf({ name: "Document test", skills: "Java and PostgreSQL" });
const content = Buffer.from(doc.output("arraybuffer"));
const bytes = Buffer.concat([
  content.subarray(0, -6),
  Buffer.alloc(1200000, 32),
  content.subarray(-6),
]);
const upload = "/resumes/upload?name=My%20Resume.pdf";
await file(upload, employer, content, 403);
await file(upload, seeker, Buffer.from("invalid"), 415);
await file(upload, seeker, Buffer.alloc(5242881), 413);
const resume = await file(upload, seeker, bytes);
const path = "/resumes/" + resume.id;
assert.deepEqual(await file(path + "/document", seeker), bytes);
await file(path + "/document", other, null, 403);
await api(path + "/visibility/true", seeker, null, "PUT", 400);
const company = await api("/companies", employer, { name: "File test" });
const job = await api("/jobs", employer, {
  title: "QA",
  description: "Verify files",
  companyId: company.id,
});
const app = await api("/applications", seeker, {
  resumeId: resume.id,
  jobId: job.id,
});
const sent = "/applications/" + app.id + "/document";
await api(path, seeker, null, "DELETE");
await file(path + "/document", seeker, null, 404);
await file(sent, outsider, null, 403);
assert.deepEqual(await file(sent, employer), bytes);
assert.deepEqual(await file(sent, seeker), bytes);
const word = execFileSync("python3", [
  "-c",
  `import io,zipfile,sys
b=io.BytesIO()
with zipfile.ZipFile(b,'w') as z:
 z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
 z.writestr('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Document test</w:t></w:r></w:p></w:body></w:document>')
sys.stdout.buffer.write(b.getvalue())`,
]);
const docx = await file("/resumes/upload?name=cv.docx", seeker, word);
assert.deepEqual(await file("/resumes/" + docx.id + "/document", seeker), word);
console.log(
  "PDF and DOCX uploads, oversize and malformed rejection, access and snapshot retention passed",
);
