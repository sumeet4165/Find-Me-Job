import React, { useEffect, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import { api } from "./store";

export function AiUsage() {
  const [data, set] = useState(),
    [loading, wait] = useState(false),
    [error, show] = useState(false);
  async function load() {
    wait(true);
    show(false);
    try {
      set(await api("/ai/metrics"));
    } catch {
      show(true);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  return (
    <section className="panel stack">
      <div className="row spread">
        <h2>
          <Activity /> AI usage
        </h2>
        <button className="soft" disabled={loading} onClick={load}>
          <RefreshCw />
          {loading ? "Updating…" : "Refresh"}
        </button>
      </div>
      {error && (
        <p role="status">The AI service is unavailable. Refresh to retry.</p>
      )}
      {data && (
        <>
          <p>
            Today · {data.daily} of 150 generation requests in the local daily
            budget (UTC). Google may impose lower limits.
          </p>
          <progress
            aria-label="Local daily budget"
            value={data.daily}
            max="150"
          />
          <div className="stats">
            {Object.entries({
              "Tool requests": data.requests,
              "Gemini attempts": data.provider,
              "Cache hits": data.cached,
              "Average time": data.averageMs + " ms",
              Failures: data.failures,
            }).map(([label, value]) => (
              <div className="panel" key={label}>
                <p>{label}</p>
                <h2>{value}</h2>
              </div>
            ))}
          </div>
          <div className="row">
            {Object.entries(data.tasks).map(([key, value]) => (
              <span key={key} className="pill">
                {key} · {value}
              </span>
            ))}
          </div>
          <p>
            Since AI service restart · {data.tokens} reported tokens for
            non-streamed calls · {data.indexed} job indexing events ·{" "}
            {data.profiles} resume indexing events
          </p>
        </>
      )}
    </section>
  );
}
