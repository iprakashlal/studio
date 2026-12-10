// Role Management: who can sign in and with which role, and what each role may do. For a Studio (Settings) and for a
// site's admin page. Only an Administrator can change anything here; everything is kept in the Cloudflare database.
import { useEffect, useState } from "react";
import { cfCall } from "../lib/cfdb";
import { loadMyRole } from "../lib/myrole";
import { NEVER, PRIVS, ROLES, customRoleId, roleLabel, type CustomRole, type Privs } from "../lib/roles";
import { Field, Skel, useConfirm, useToast } from "./kit";

type Member = { /** The Studio's own access to a site: only the Studio's people see this row, never the site's own people. */ studio?: boolean; email: string; role: string; /** Their name (an older database has none). */ name?: string };
type Data = { me: { email: string; role: string; label?: string; privs: Privs }; custom?: CustomRole[]; ready: boolean; roles?: Record<string, Privs>; members?: Member[]; owners?: { project: string; email: string }[] };

/** A person's name before their email, with Save once it changes (saved in the database, for this Studio or site). */
function NameField({ m, can, api, q, named, onSaved }: { m: Member; can: boolean; api: string; q: string; /** The database keeps names (it has been updated). */ named: boolean; onSaved: (name: string) => void }) {
  const toast = useToast(), [v, setV] = useState(m.name || ""), [busy, setBusy] = useState(false);
  useEffect(() => { setV(m.name || ""); }, [m.name]);
  const dirty = v.trim() !== (m.name || "");
  const save = async () => { setBusy(true); try { const r = await cfCall<{ name: string }>(api, "/m/name?" + q, { method: "POST", body: JSON.stringify({ email: m.email, name: v }) }); onSaved(r.name); setV(r.name); toast(r.name ? `Saved: ${r.name}` : "Name removed"); } catch (e: any) { toast(e?.message || "Couldn't save the name.", "bad"); } setBusy(false); };
  if (!can || !named) return <span className={`w-40 flex-none truncate ${m.name ? "font-semibold text-ink-100" : "text-ink-500"}`} title={!named ? "Names need the database updated once: Settings → Hostings → Update the database." : undefined}>{m.name || "—"}</span>;
  return (
    <form className="flex flex-none items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); if (dirty && !busy) save(); }}>
      <input className="input w-40 py-1" aria-label={`Name of ${m.email}`} placeholder="Name" maxLength={80} value={v} disabled={busy} onChange={(e) => setV(e.target.value)} />
      <button type="submit" className={`btn btn-sm ${dirty ? "btn-pri" : ""}`} disabled={!dirty || busy}>{busy ? "Saving…" : "Save"}</button>
    </form>
  );
}

type RoleRow = { id: string; label: string; hint: string; /** One this Studio or site added. */ mine?: boolean; /** A Studio role somebody on a site still has; not offered there any more. */ old?: boolean };
/** The roles a site's admin page starts with. `member` is the role people get when they are added without one. */
const SITE_ROLES: RoleRow[] = [
  { id: "owner", label: "Administrator", hint: "Everything on this site, including Role Management." },
  { id: "member", label: "Team member", hint: "Works on this site; does only what its ticks below allow." },
];

export function RoleManagement({ api, scopeName, where, onView }: { api: string; scopeName: string; where: "studio" | "site"; /** Studio: open a person's projects (Administrators). */ onView?: (email: string) => void }) {
  const toast = useToast(), confirm = useConfirm();
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [add, setAdd] = useState(""), [addRole, setAddRole] = useState("member");
  const q = "scope=" + encodeURIComponent(scopeName), what = where === "studio" ? "this Studio" : "this site's admin page";
  const load = async () => {
    setErr("");
    try { setD(await cfCall<Data>(api, "/roles?" + q)); }
    catch (e: any) { setErr(e?.status === 401 ? "Sign in to this database on this device first." : /not found|404/i.test(String(e?.message)) ? "Role Management needs the database updated once: Settings → Hostings → Update the database." : e?.message || "Couldn't load the roles."); }
  };
  useEffect(() => { load(); }, [api, scopeName]);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); await load(); } catch (e: any) { toast(e?.message || "That didn't work.", "bad"); } setBusy(false); };
  if (err) return <section className="card p-5 text-sm text-amber-200" aria-label="Role Management">{err} <button type="button" className="text-brand-300 underline" onClick={load}>Try again</button></section>;
  if (!d) return <Skel className="h-40 w-full" />;
  if (!d.ready) return <section className="card p-5 text-sm text-amber-200" aria-label="Role Management">Role Management needs the database updated once: Settings → Hostings → Update the database.</section>;
  // An Administrator, or a role allowed Role Management: the second never makes or changes Administrators, nor its own role (the database checks this too).
  const realAdmin = d.me.role === "owner", admin = realAdmin || (where === "studio" && !!d.me.privs?.roles);
  if (!d.members || !d.roles) return (
    <section className="card flex flex-col gap-2 p-5" aria-label="Your role">
      <h3 className="text-[15px] font-extrabold">Your role: {(where === "site" && SITE_ROLES.find((r) => r.id === d.me.role)?.label) || d.me.label || roleLabel(d.me.role)}</h3>
      <p className="text-sm text-ink-300">An Administrator sets what each role can do. Yours can:</p>
      <ul className="list-disc pl-5 text-sm text-ink-100">{PRIVS.filter((p) => (p.where === where || p.where === "both") && d.me.privs[p.key]).map((p) => <li key={p.key}>{p.label}</li>)}</ul>
    </section>
  );
  // A site's admin page has its own roles, not the Studio's: Administrator, one plain Team member, and the ones its
  // Administrators add. The Studio's Developer, Tester and Demo are about projects and publishing in the Studio, so they
  // are not offered here; one is still listed while somebody has it, so that person can be moved.
  const custom = d.custom || [], members = d.members, site = where === "site";
  const all: RoleRow[] = site
    ? [...SITE_ROLES, ...ROLES.filter((r) => !SITE_ROLES.some((s) => s.id === r.id) && members.some((m) => m.role === r.id)).map((r) => ({ id: r.id as string, label: r.label, hint: "A Studio role, no longer offered on a site: give its people one of this site's roles.", old: true })), ...custom.map((c) => ({ ...c, mine: true }))]
    : [...ROLES, ...custom.map((c) => ({ ...c, mine: true }))];
  const label = (r: string) => all.find((x) => x.id === r)?.label || roleLabel(r, custom);
  const roles = d.roles, admins = members.filter((m) => m.role === "owner").length;
  const setRole = (m: Member, role: string) => run(async () => { await cfCall(api, "/m/add?" + q, { method: "POST", body: JSON.stringify({ email: m.email, role }) }); toast(`${m.email} is now ${label(role)}.`); });
  const remove = async (m: Member) => {
    if (m.role === "owner" && admins <= 1) { toast("This is the only Administrator. Make someone else an Administrator first.", "bad"); return; }
    if (!(await confirm(`Remove ${m.email}?`, `They can no longer sign in to ${what}.${where === "studio" ? " Their projects stay in the Studio; an Administrator can still open them." : ""}`, "Remove", true))) return;
    run(async () => { await cfCall(api, "/m/remove?" + q, { method: "POST", body: JSON.stringify({ email: m.email }) }); toast(`${m.email} removed.`); });
  };
  const doAdd = () => run(async () => {
    const mails = [...new Set(add.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
    const bad = mails.find((m) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)); if (bad) throw new Error(`${bad} isn't an email address.`);
    for (const email of mails.slice(0, 10)) await cfCall(api, "/m/add?" + q, { method: "POST", body: JSON.stringify({ email, role: addRole }) });
    setAdd(""); if (mails.length) toast(`${mails.length === 1 ? mails[0] : mails.length + " people"} added as ${label(addRole)}.`);
  });
  const toggle = (role: string, key: string, on: boolean) => run(async () => { await cfCall(api, "/roles?" + q, { method: "POST", body: JSON.stringify({ role, privs: { ...roles[role], [key]: on } }) }); });
  const cols = all.filter((r) => r.id !== "owner"), rows = PRIVS.filter((p) => p.where === where || p.where === "both");
  const groups = [...new Set(rows.map((p) => p.group))];
  const count = (email: string) => (d.owners || []).filter((o) => o.email === email).length;

  return (
    <div className="flex flex-col gap-4">
      {!admin && <p className="rounded-lg border border-ink-700 bg-ink-850 px-3 py-2.5 text-[13px] text-ink-300">Only an Administrator can change roles. You can see them here.</p>}
      <section className="card flex flex-col gap-3 p-5" aria-label="People and their roles">
        <h3 className="text-[15px] font-extrabold">People and their roles</h3>
        <p className="text-sm text-ink-300">Only these email addresses can sign in to {what}.{where === "studio" ? " Everyone has their own projects and their own choices; an Administrator sees everyone's." : ""}</p>
        <ul className="divide-y divide-ink-700/70 rounded-lg border border-ink-700/70 text-sm">
          {members.map((m) => (
            <li key={m.email} className="flex flex-wrap items-center gap-2 px-3 py-2">
              <NameField m={m} can={admin || m.email === d.me.email} api={api} q={q} named={"name" in m} onSaved={(name) => { setD((o) => o && { ...o, members: (o.members || []).map((x) => (x.email === m.email ? { ...x, name } : x)) }); if (where === "studio" && m.email === d.me.email) loadMyRole().catch(() => {}); }} />
              <span className="min-w-[12rem] flex-1 truncate" title={m.email}>{m.email}{m.email === d.me.email && <span className="ml-2 text-xs text-ink-400">you</span>}{m.studio && <span className="ml-2 rounded-full border border-ink-600 px-2 py-0.5 text-[11px] text-ink-300" title="The Studio's access to this website. The website's own people never see this address.">Studio access · hidden from this site's people</span>}{where === "studio" && count(m.email) > 0 && <span className="ml-2 text-xs text-ink-400">{count(m.email)} {count(m.email) === 1 ? "project" : "projects"}</span>}</span>
              {m.role === "partner" || !admin || (!realAdmin && (m.role === "owner" || m.email === d.me.email)) ? <span className="chip border-ink-600 text-ink-300">{label(m.role)}</span>
                : <select className="input w-auto py-1" aria-label={`Role of ${m.email}`} disabled={busy} value={all.some((r) => r.id === m.role) ? m.role : "member"} onChange={(e) => setRole(m, e.target.value)}>{all.filter((r) => (realAdmin || r.id !== "owner") && (!r.old || r.id === m.role)).map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>}
              {admin && onView && m.role !== "owner" && m.role !== "partner" && <button type="button" className="btn btn-sm" onClick={() => onView(m.email)} title={`Open the Projects page showing ${m.email}'s projects`}>View projects</button>}
              {admin && m.role !== "partner" && (realAdmin || m.role !== "owner") && m.email !== d.me.email && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => remove(m)} aria-label={`Remove ${m.email}`}>Remove</button>}
            </li>
          ))}
        </ul>
        {admin && <>
          <Field label="Add people" htmlFor="rm-add"><input id="rm-add" className="input" type="email" placeholder="name@example.com (several: separate with commas)" value={add} onChange={(e) => setAdd(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && add.trim() && !busy) doAdd(); }} /></Field>
          <div className="flex flex-wrap items-center gap-2">
            <select className="input w-auto py-1" aria-label="Role for the people added" value={addRole} onChange={(e) => setAddRole(e.target.value)}>{all.filter((r) => (realAdmin || r.id !== "owner") && !r.old).map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
            <button type="button" className="btn btn-pri btn-sm" disabled={busy || !add.trim()} onClick={doAdd}>{busy ? "Saving…" : "Add"}</button>
            <span className="hint">{all.find((r) => r.id === addRole)?.hint}</span>
          </div>
        </>}
      </section>
      <RolesCard custom={custom} all={all} members={members} admin={admin} busy={busy} what={what} site={site} roles={roles} run={run} api={api} q={q} />
      <section className="card flex flex-col gap-3 p-5" aria-label="What each role can do">
        <h3 className="text-[15px] font-extrabold">What each role can do</h3>
        <p className="text-sm text-ink-300">Tick what a role is allowed. A change applies at once to everyone with that role (they see it the next time they open {what}). Administrators can always do everything.</p>
        <div className="overflow-x-auto rounded-lg border border-ink-700/70">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="bg-ink-850 text-left text-[12.5px] text-ink-300"><th className="px-3 py-2 font-semibold">Privilege</th><th className="px-2 py-2 text-center font-semibold">Administrator</th>{cols.map((r) => <th key={r.id} className="px-2 py-2 text-center font-semibold" title={r.hint}>{r.label}</th>)}</tr></thead>
            <tbody>
              {groups.map((g) => [
                <tr key={"g" + g}><td colSpan={cols.length + 2} className="border-t border-ink-700/70 bg-ink-900 px-3 py-1.5 text-[11.5px] font-bold uppercase tracking-wider text-ink-400">{g}</td></tr>,
                ...rows.filter((p) => p.group === g).map((p) => (
                  <tr key={p.key} className="border-t border-ink-700/40">
                    <td className="px-3 py-2"><span className="text-ink-100">{p.label}</span>{p.hint && <span className="block text-[12px] text-ink-400">{p.hint}</span>}</td>
                    <td className="px-2 py-2 text-center"><input type="checkbox" checked disabled aria-label={`Administrator: ${p.label}`} /></td>
                    {cols.map((r) => { const never = (NEVER[r.id] || []).includes(p.key); return <td key={r.id} className="px-2 py-2 text-center"><input type="checkbox" aria-label={`${r.label}: ${p.label}`} title={never ? `The ${r.label} role can never do this.` : undefined} disabled={!admin || busy || never || (!realAdmin && r.id === d.me.role)} checked={!never && !!roles[r.id]?.[p.key]} onChange={(e) => toggle(r.id, p.key, e.target.checked)} /></td>; })}
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/** The roles an Administrator added: add one (starting from another role's ticks), rename it, change its note, or remove it
 *  (its people get another role first). The built-in roles are listed too, for what each is for. */
function RolesCard({ custom, all, members, admin, busy, what, site, roles, run, api, q }: { custom: CustomRole[]; all: RoleRow[]; members: Member[]; admin: boolean; busy: boolean; what: string; site: boolean; roles: Record<string, Privs>; run: (f: () => Promise<void>) => void; api: string; q: string }) {
  const toast = useToast();
  const [name, setName] = useState(""), [hint, setHint] = useState(""), [from, setFrom] = useState(site ? "" : "member");
  const [edit, setEdit] = useState<{ id: string; label: string; hint: string } | null>(null), [del, setDel] = useState<{ id: string; to: string } | null>(null);
  const id = customRoleId(name), taken = all.some((r) => r.label.toLowerCase() === name.trim().toLowerCase() || r.id === id);
  const people = (r: string) => members.filter((m) => m.role === r).length;
  const create = () => run(async () => {
    if (!id) throw new Error("Give the role a name with letters or numbers.");
    await cfCall(api, "/roles?" + q, { method: "POST", body: JSON.stringify({ role: id, create: true, label: name.trim(), hint: hint.trim(), privs: roles[from] || {} }) });
    toast(`${name.trim()} added. Tick what it can do below, then give it to people.`); setName(""); setHint("");
  });
  const save = () => edit && run(async () => { await cfCall(api, "/roles?" + q, { method: "POST", body: JSON.stringify({ role: edit.id, label: edit.label.trim(), hint: edit.hint.trim() }) }); toast("Role saved."); setEdit(null); });
  const remove = () => del && run(async () => { await cfCall(api, "/roles/delete?" + q, { method: "POST", body: JSON.stringify({ role: del.id, to: del.to }) }); toast("Role removed."); setDel(null); });
  return (
    <section className="card flex flex-col gap-3 p-5" aria-label="Roles">
      <h3 className="text-[15px] font-extrabold">Roles</h3>
      <p className="text-sm text-ink-300">{site ? "This site's own roles. They belong to this site only: not to the Studio, and not to any other site. Add the ones your team needs; a role can do only what its ticks below allow." : `The built-in roles, and the ones you add for ${what}. A role you add works like Manager, Developer and the others: each person's own work, and only what its ticks below allow.`}</p>
      <ul className="divide-y divide-ink-700/70 rounded-lg border border-ink-700/70 text-sm">
        {all.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 px-3 py-2.5">
            {edit?.id === r.id ? <div className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-[12rem] flex-1 flex-col gap-1"><span className="label">Name</span><input className="input py-1.5" maxLength={40} value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} autoFocus /></label>
              <label className="flex min-w-[14rem] flex-[2] flex-col gap-1"><span className="label">What it's for (optional)</span><input className="input py-1.5" maxLength={160} value={edit.hint} onChange={(e) => setEdit({ ...edit, hint: e.target.value })} /></label>
              <button type="button" className="btn btn-pri btn-sm" disabled={busy || !edit.label.trim()} onClick={save}>Save</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(null)}>Cancel</button>
            </div> : <div className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1"><b className="text-ink-100">{r.label}</b>{!r.mine && <span className="ml-2 text-[11.5px] text-ink-500">{r.old ? "from the Studio" : "built in"}</span>}{people(r.id) > 0 && <span className="ml-2 text-[12px] text-ink-400">{people(r.id)} {people(r.id) === 1 ? "person" : "people"}</span>}{r.hint && <span className="block text-[12.5px] text-ink-400">{r.hint}</span>}</span>
              {admin && r.mine && <><button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { setDel(null); setEdit({ id: r.id, label: r.label, hint: r.hint }); }}>Rename</button><button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { setEdit(null); setDel({ id: r.id, to: "member" }); }} aria-label={`Remove the ${r.label} role`}>Remove</button></>}
            </div>}
            {del?.id === r.id && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-400/30 bg-red-400/5 px-3 py-2 text-[13px]">
              <span className="text-ink-200">{people(r.id) ? `Its ${people(r.id) === 1 ? "person gets" : people(r.id) + " people get"}` : "Nobody has it. If someone did, they'd get"}</span>
              <select className="input w-auto py-1" aria-label="Their new role" value={del.to} onChange={(e) => setDel({ ...del, to: e.target.value })}>{all.filter((x) => x.id !== r.id && x.id !== "owner" && !x.old).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
              <button type="button" className="btn btn-sm border-red-400/50 text-red-200" disabled={busy} onClick={remove}>Remove the role</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setDel(null)}>Cancel</button>
            </div>}
          </li>
        ))}
      </ul>
      {admin && <div className="flex flex-col gap-2 rounded-lg border border-dashed border-ink-600 p-3">
        <b className="text-[13.5px]">Add a role</b>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-[12rem] flex-1 flex-col gap-1"><span className="label">Name</span><input className="input py-1.5" maxLength={40} placeholder="e.g. Content editor, Accounts, Client" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && id && !taken && !busy) create(); }} /></label>
          <label className="flex min-w-[14rem] flex-[2] flex-col gap-1"><span className="label">What it's for (optional)</span><input className="input py-1.5" maxLength={160} placeholder="Shown when choosing a role" value={hint} onChange={(e) => setHint(e.target.value)} /></label>
          <label className="flex flex-col gap-1"><span className="label">Start with the ticks of</span><select className="input w-auto py-1.5" value={from} onChange={(e) => setFrom(e.target.value)}>{site && <option value="">Nothing ticked</option>}{all.filter((x) => x.id !== "owner" && !x.old).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
          <button type="button" className="btn btn-pri btn-sm" disabled={busy || !id || taken} onClick={create}>Add role</button>
        </div>
        {name.trim() && taken && <p className="text-[12.5px] text-amber-200">There is already a role with that name.</p>}
      </div>}
    </section>
  );
}
