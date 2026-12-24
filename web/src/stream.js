export async function streamText(task, input, update, signal) {
  const r = await fetch(
    (import.meta.env.VITE_API_URL || "/api") + "/ai/stream/" + task,
    {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + sessionStorage.token,
      },
      body: JSON.stringify({ input }),
    },
  );
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Free quota reached. Try again later or use local matches."
        : "Could not start generation. Try again later.",
    );
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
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
        if (event.error) throw Error(event.error);
        if (event.delta) {
          text += event.delta;
          update(text);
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
