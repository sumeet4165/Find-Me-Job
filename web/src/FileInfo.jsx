import React from "react";
export function FileInfo({ cv }) {
  if (!cv.fileName) return null;
  if (!cv.parsed)
    return (
      <p role="status">
        {cv.parseError
          ? "Could not read this file. Try a searchable PDF or DOCX, or enter your skills in the resume builder."
          : "Reading resume text…"}
      </p>
    );
  return (
    <details>
      <summary>
        Detected skills · {cv.skills || "No known skills found"}
      </summary>
      <p>
        AI actions share extracted text with Google Gemini. Review the text
        below before continuing.
      </p>
      <p className="extract">{cv.experience}</p>
    </details>
  );
}
