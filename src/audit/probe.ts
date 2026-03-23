export async function probeUrl(
  url: string,
  timeoutMs = 8000,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
    });
    clearTimeout(t);
    if (!res.ok) {
      return {
        ok: false,
        message: `HTTP ${res.status} ${res.statusText} for ${url}`,
      };
    }
    return { ok: true };
  } catch (e) {
    clearTimeout(t);
    const msg = e instanceof Error ? e.message : String(e);
    return {
      ok: false,
      message: `Cannot reach ${url}: ${msg}. Is the dev server running?`,
    };
  }
}
