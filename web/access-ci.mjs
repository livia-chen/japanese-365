// Do not follow sign-in redirects, request cookies, print bodies or record URLs with state.
import assert from "node:assert/strict";
const host = "https://japanese-365-lc.violor1989.chatgpt.site";
for (const path of ["/", "/api", "/app.js", "/private/feedback/day-011.json"]) {
  const r = await fetch(host + path, {
    redirect: "manual",
    headers: {
      Accept: path === "/" ? "text/html,application/xhtml+xml" : "*/*",
    },
    signal: AbortSignal.timeout(20000),
  });
  const redirect = [301, 302, 303, 307, 308].includes(r.status);
  const dest = redirect ? new URL(r.headers.get("location"), host) : null;
  const auth =
    redirect &&
    dest.protocol === "https:" &&
    /signin|auth|login|chatgpt\.com/.test(dest.hostname + dest.pathname);
  console.log(path, r.status, auth ? "sign-in redirect" : "");
  assert(
    auth ||
      [401, 403].includes(r.status) ||
      (path.startsWith("/private/") && r.status === 404),
    "Unexpected anonymous response",
  );
  await r.body?.cancel();
}
