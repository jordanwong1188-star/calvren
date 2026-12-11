// Customer requests must finish with a confirmed JSON response or a recoverable error.
// Never automatically retry writes: a lost response does not mean the server did nothing.
export async function requestJson(url, options = {}, {timeoutMs = 20000, fetcher = fetch} = {}) {
  const controller = new AbortController();
  const mutation = !["GET", "HEAD"].includes((options.method || "GET").toUpperCase());
  const uncertain = mutation
    ? "We could not confirm the result. Your request may have reached the server. Check your account or contact Calvren before submitting again."
    : "We could not load the latest information. Refresh the page or try again shortly.";
  let timer;
  try {
    return await Promise.race([
      (async () => {
        let response;
        try {
          response = await fetcher(url, {...options, cache: "no-store", signal: controller.signal});
        } catch {
          throw Error(uncertain);
        }
        let data;
        try { data = await response.json(); }
        catch { throw Error(uncertain); }
        if (!data || typeof data !== "object" || Array.isArray(data)) throw Error(uncertain);
        if (!response.ok || data.error) {
          const message = typeof data.error === "string" && data.error.length <= 500 ? data.error : uncertain;
          throw Error(message);
        }
        return data;
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(Error("The connection timed out. " + uncertain));
        }, timeoutMs);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}
