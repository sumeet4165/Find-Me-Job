import { notify } from "./notify";
import React, { useRef, useState } from "react";
import { FileText, UploadCloud, Download } from "lucide-react";
import { refresh, run } from "./store";

async function documentRequest(path, options = {}) {
  const response = await fetch(
    (import.meta.env.VITE_API_URL || "/api") + path,
    {
      ...options,
      headers: {
        ...options.headers,
        Authorization: "Bearer " + sessionStorage.getItem("token"),
      },
    },
  );
  if (!response.ok)
    throw Error(
      {
        401: "Sign in again to access your resumes.",
        413: "Choose a file up to 5 MB.",
        415: "This file is not a valid PDF or DOCX.",
      }[response.status] || "Could not access the document. Please try again.",
    );
  return response;
}

export function UploadResume({ onUploaded }) {
  const picker = useRef(),
    [busy, setBusy] = useState(false);
  const [drag, hover] = useState(false);
  async function upload(file) {
    if (!file) return;
    if (!/\.(pdf|docx)$/i.test(file.name) || !file.size || file.size > 5242880)
      throw Error("Choose a PDF or DOCX up to 5 MB.");
    setBusy(true);
    try {
      const response = await documentRequest(
        "/resumes/upload?name=" + encodeURIComponent(file.name),
        {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: file,
        },
      );
      const item = await response.json();
      await refresh();
      onUploaded?.(item);
      notify("Resume uploaded");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className={"row uploadBox " + (drag ? "over" : "")}
      onDragOver={(e) => {
        e.preventDefault();
        hover(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) hover(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        hover(false);
        const files = e.dataTransfer.files;
        if (!busy)
          run(async () => {
            if (files.length !== 1) throw Error("Drop one resume at a time.");
            await upload(files[0]);
          });
      }}
    >
      <input
        aria-label="Choose a resume file"
        hidden
        type="file"
        ref={picker}
        accept=".pdf,.docx"
        onChange={(e) => {
          const file = e.target.files[0];
          e.target.value = "";
          run(() => upload(file));
        }}
      />
      <button
        type="button"
        className="soft"
        disabled={busy}
        onClick={() => picker.current.click()}
      >
        <UploadCloud />
        {busy ? "Uploading…" : "Upload resume"}
      </button>
      <p>
        {drag ? (
          "Drop your resume here"
        ) : (
          <>
            <span className="dropHint">or drop a file here · </span>PDF or DOCX
            · Up to 5 MB
          </>
        )}
      </p>
    </div>
  );
}

export function Document({ path, data }) {
  const [busy, loading] = useState(false);
  async function open(preview) {
    loading(true);
    try {
      const blob = await (await documentRequest(path + "/document")).blob();
      const url = URL.createObjectURL(
        preview ? new Blob([blob], { type: "application/pdf" }) : blob,
      );
      const link = document.createElement("a");
      link.href = url;
      if (preview) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      } else link.download = data.fileName;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } finally {
      loading(false);
    }
  }
  return (
    <section className="stack">
      <FileText />
      <b>{data.fileName}</b>
      <p>{Math.ceil(data.bytes / 1024)} KB · Original document</p>
      <div className="row">
        {/\.pdf$/i.test(data.fileName) && (
          <button
            type="button"
            className="soft"
            disabled={busy}
            onClick={() => run(() => open(true))}
          >
            View PDF
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => open(false))}
        >
          <Download />
          Download
        </button>
      </div>
    </section>
  );
}
