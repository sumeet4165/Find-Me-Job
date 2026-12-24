import { unzipSync, strFromU8 } from "fflate";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
GlobalWorkerOptions.workerSrc = worker;
async function pdf(data) {
  const task = getDocument({
    data,
    isEvalSupported: false,
    useSystemFonts: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 50) throw Error("Too many pages");
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const { items } = await page.getTextContent();
      pages.push(
        items
          .map((part) => (part.str || "") + (part.hasEOL ? "\n" : " "))
          .join(""),
      );
      page.cleanup();
    }
    return pages.join("\n");
  } finally {
    await task.destroy();
  }
}
function docx(data) {
  const name = "word/document.xml";
  const xml = unzipSync(data, {
    filter: (f) => f.name === name && f.originalSize < 10000000,
  })[name];
  const doc = new DOMParser().parseFromString(
    strFromU8(xml),
    "application/xml",
  );
  return Array.from(doc.getElementsByTagNameNS("*", "p"), (p) =>
    Array.from(p.getElementsByTagNameNS("*", "t"), (n) => n.textContent).join(
      "",
    ),
  ).join("\n");
}
export async function extract(response, name) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  const text = (/\.pdf$/i.test(name) ? await pdf(bytes) : docx(bytes))
    .normalize("NFKC")
    .replace(/[ \t]+/g, " ")
    .trim();
  if (!/[\p{L}\p{N}]{2}/u.test(text)) throw Error("No text");
  return text;
}
