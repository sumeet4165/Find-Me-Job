export async function generateWithRetry(request) {
  const first = await request();
  if (![502, 503, 504].includes(first.status)) return first;
  await new Promise((resolve) => setTimeout(resolve, 800));
  return request();
}
