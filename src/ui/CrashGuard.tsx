// When a page of the Studio breaks while drawing, React removes everything and leaves a blank screen with no reason.
// This keeps a way out on screen instead: what went wrong, Reload, and back to Projects. A build file that an update
// replaced reloads by itself (see staleChunk.ts).
import { Component, type ReactNode } from "react";
import { isStaleChunk, reloadForUpdate } from "../lib/staleChunk";

export class CrashGuard extends Component<{ children: ReactNode }, { err: unknown }> {
  state = { err: null as unknown };
  static getDerivedStateFromError(err: unknown) { return { err }; }
  componentDidCatch(err: unknown) { if (isStaleChunk(err)) reloadForUpdate(); }
  render() {
    const e = this.state.err; if (!e) return this.props.children;
    const said = String((e as any)?.message || e).slice(0, 300), at = (() => { try { return location.hash.replace(/^#/, "") || "/"; } catch { return ""; } })();
    return <main className="mx-auto max-w-xl px-4 py-16"><div className="card flex flex-col gap-3 p-6" role="alert">
      <h1 className="text-xl font-extrabold">This page stopped working</h1>
      <p className="text-sm text-ink-300">Nothing was lost: what you saved is still saved. Reload to try again, or go back to Projects.</p>
      <p className="break-words rounded-lg border border-ink-700 bg-ink-950 px-3 py-2 font-mono text-[12px] text-ink-300">{said}{at ? ` (at ${at})` : ""}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-pri" onClick={() => location.reload()}>Reload</button>
        <button type="button" className="btn" onClick={() => { location.hash = "#/"; location.reload(); }}>Back to Projects</button>
      </div>
    </div></main>;
  }
}
