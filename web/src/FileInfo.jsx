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
    <div className="fileInfo">
      <p>
        Choosing a Gemini action sends detected skills and extracted text to
        Google Gemini. The file stays private.
      </p>
      <details>
        <summary>Preview text and detected skills</summary>
        <div className="row">
          {cv.skills
            ? cv.skills.split(", ").map((skill) => (
                <span className="pill" key={skill}>
                  {skill}
                </span>
              ))
            : "No known skills found"}
        </div>
        <p className="extract">{cv.experience}</p>
      </details>
    </div>
  );
}
