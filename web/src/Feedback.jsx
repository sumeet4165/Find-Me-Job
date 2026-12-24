import React, { useEffect, useState } from "react";
import { CircleCheck, X, TriangleAlert } from "lucide-react";
import { error } from "./store";
export function notify(message) {
  window.dispatchEvent(new CustomEvent("portal-feedback", { detail: message }));
}
export function Feedback({ message }) {
  const [notice, set] = useState(null);
  useEffect(() => {
    const receive = (e) => set({ text: e.detail });
    window.addEventListener("portal-feedback", receive);
    return () => window.removeEventListener("portal-feedback", receive);
  }, []);
  useEffect(() => {
    if (message) set(null);
    const timer = setTimeout(() => set(null), 3600);
    return () => clearTimeout(timer);
  }, [notice, message]);
  return message || notice ? (
    <div className="feedback" role={message ? "alert" : "status"}>
      {message ? <TriangleAlert /> : <CircleCheck />}
      {message || notice.text}
      <button
        aria-label="Dismiss"
        className="icon"
        onClick={() => {
          set(null);
          error("");
        }}
      >
        <X />
      </button>
    </div>
  ) : null;
}
