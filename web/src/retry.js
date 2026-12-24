export async function generateWithRetry(request, method) {
  const first = await request();
  // A failed generation may already have used provider quota.
  if (method !== "GET" || ![502, 503, 504].includes(first.status)) return first;
  await new Promise((resolve) => setTimeout(resolve, 800));
  return request();
}
