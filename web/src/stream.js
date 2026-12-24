export async function streamText(task, input, update, signal, options = {}) {
  const r = await fetch(
    (import.meta.env?.VITE_API_URL || "/api") + "/ai/stream/" + task,
    {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + sessionStorage.token,
      },
      body: JSON.stringify({ input, localOnly: options.localOnly }),
    },
  );
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Request limit reached. Try again later or use local matches."
        : "Could not start generation. Try again later.",
    );
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  // Network layers can coalesce several frames. Reveal long bursts over a
  // bounded interval while honoring reduced motion and keeping the final text exact.
  const animate = !window.matchMedia("(prefers-reduced-motion: reduce)")
    .matches;
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  let frames = 0;
  let buf = "",
    text = "",
    done = false;
  try {
    while (!done) {
      const part = await reader.read();
      if (part.done) break;
      buf += part.value;
      const rows = buf.split("\n");
      buf = rows.pop();
      for (const row of rows) {
        if (!row.trim()) continue;
        const event = JSON.parse(row);
        if (event.source) options.source?.(event.source);
        if (event.error) throw Error(event.error);
        if (event.delta) {
          const points =
            animate && frames < 36 && event.delta.length > 80
              ? Array.from(segmenter.segment(event.delta), (x) => x.segment)
              : [event.delta];
          const step = Math.max(64, Math.ceil(points.length / 12));
          for (let i = 0; i < points.length; i += step) {
            text += points.slice(i, i + step).join("");
            update(text);
            if (
              animate &&
              frames < 36 &&
              !document.hidden &&
              points.length > 1
            ) {
              frames++;
              await new Promise((resolve) => setTimeout(resolve, 24));
            }
          }
        }
        if (event.state === "done") done = true;
      }
    }
  } finally {
    reader.releaseLock();
  }
  if (!done) throw Error("Response interrupted. Try again.");
  return text;
}
