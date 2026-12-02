// A page left open across a Studio update still points at the old build's files, which the update replaced.
// Loading one of them then fails ("Failed to fetch dynamically imported module"), and asking again fails the same way,
// so the page reloads itself (once a minute at most, to never loop) and picks up the new files.
const KEY = "studio:chunk-reload";

/** True for the browsers' messages for a build file that couldn't be loaded. */
export function isStaleChunk(e: unknown): boolean {
  const m = String((e as any)?.message || e || "");
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(m);
}

/** Reloads the page with the newest files; false when it already did so a moment ago (the problem is then something else). */
export function reloadForUpdate(force = false): boolean {
  try {
    const last = +(sessionStorage.getItem(KEY) || 0);
    if (!force && Date.now() - last < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch { /* private mode: reload anyway, once */ }
  location.reload();
  return true;
}

/** Any lazily loaded part of the app that can't be fetched after an update reloads the page. */
export function watchStaleChunks() {
  addEventListener("vite:preloadError", (ev) => { if (reloadForUpdate()) ev.preventDefault(); });
}
