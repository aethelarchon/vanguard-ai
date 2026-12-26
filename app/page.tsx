"use client";
import { useEffect, useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, Loader2, Search, Send, Sparkles, Trash2 } from "lucide-react";
import type { Audit, Lead, Status } from "@/lib/supabase";

const KEY = "vanguard-leads";
const STATUSES: Status[] = ["Drafted", "Sent", "Replied"];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const blank = { businessName: "", website: "", niche: "", email: "" };

function demoAudit(name: string, niche: string, none: boolean): Audit {
  const n = name || "Bright Smile Dental", k = niche || "dental clinic";
  return {
    businessName: n, extractedEmail: "", leadScore: none ? 94 : 84,
    auditFlags: { hasModernUI: false, hasAIChatbot: false, hasFastLeadCapture: false },
    weaknesses: none
      ? ["Searchers have no page to check services or prices", "No way to book outside opening hours", "Social profiles carry all the trust"]
      : ["Booking takes a phone call", "No instant answers after hours", "Main call to action sits below the fold on mobile"],
    emailSubject: none ? "quick idea for your bookings" : "your after-hours enquiries",
    emailBody: none
      ? `Hi ${n} team,\n\nI was looking for a ${k} and couldn't find a website for you. People comparing options may move on to whoever has one.\n\nI build simple sites with an assistant that answers questions and takes bookings. Want to see a quick mock-up?`
      : `Hi ${n} team,\n\nI had a look at your site and noticed booking means picking up the phone. After hours, that's easy to put off.\n\nI can add an assistant that answers common questions and collects bookings. Want a 2-minute demo?`,
    socialDM: `Hi ${n}, I had an idea to help you catch enquiries after hours. Want me to send a quick mock-up?`,
  };
}

async function api<T>(body: object): Promise<T> {
  const r = await fetch("/api/analyze-lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({ error: `Request failed (${r.status})` }));
  if (!r.ok) throw new Error(d.error);
  return d;
}

function Toggle({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="flex items-center gap-2 text-sm">
      <span className={`h-5 w-9 shrink-0 rounded-full p-0.5 transition ${on ? "bg-emerald-500" : "bg-zinc-700"}`}><span className={`block h-4 w-4 rounded-full bg-white transition ${on ? "translate-x-4" : ""}`} /></span>
      {label}
    </button>
  );
}

export default function Page() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [remote, setRemote] = useState(false);
  const [demo, setDemo] = useState(true);
  const [noSite, setNoSite] = useState(false);
  const [form, setForm] = useState(blank);
  const [activeId, setActiveId] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [typed, setTyped] = useState("");
  const [tab, setTab] = useState<"email" | "dm">("email");
  const [filter, setFilter] = useState<"All" | Status>("All");
  const [finder, setFinder] = useState(false);
  const [dork, setDork] = useState({ niche: "", city: "" });

  const local = (): Lead[] => { try { return JSON.parse(localStorage.getItem(KEY) || localStorage.getItem("nexus-leads") || "[]"); } catch { return []; } };
  const cache = (l: Lead[]) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { setMsg("Browser storage is full or blocked."); } };

  useEffect(() => {
    fetch("/api/leads").then(async (r) => {
      if (!r.ok) throw new Error();
      setLeads((await r.json()).leads); setRemote(true);
    }).catch(() => setLeads(local()));
  }, []);

  const active = leads.find((l) => l.id === activeId);

  async function sync(url: string, init: RequestInit) {
    if (!remote) return;
    const r = await fetch(url, init).catch(() => null);
    if (!r?.ok) setMsg("Cloud sync failed. A copy is saved in this browser.");
  }
  const save = (l: Lead) => sync("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(l) });
  function update(id: string, p: Partial<Lead>, persist = true) {
    setLeads((all) => { const next = all.map((l) => (l.id === id ? { ...l, ...p } : l)); cache(next); return next; });
    const cur = leads.find((l) => l.id === id);
    if (persist && cur) save({ ...cur, ...p });
  }
  function remove(id: string) {
    setLeads((all) => { const next = all.filter((l) => l.id !== id); cache(next); return next; });
    sync(`/api/leads?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  async function analyze(e: React.FormEvent) {
    e.preventDefault(); setMsg(""); setBusy("analyze"); setTyped("");
    try {
      let a: Audit;
      if (demo) {
        a = demoAudit(form.businessName, form.niche, noSite);
        for (let i = 1; i <= 24; i++) { await wait(50); setTyped(a.emailBody.slice(0, Math.ceil((a.emailBody.length * i) / 24))); }
      } else a = await api<Audit>({ ...form, noWebsite: noSite });
      const lead: Lead = { ...a, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, email: form.email || a.extractedEmail, website: noSite ? "" : form.website, niche: form.niche, noWebsite: noSite, demo, status: "Drafted", createdAt: new Date().toISOString() };
      setLeads((all) => { const next = [lead, ...all]; cache(next); return next; });
      setActiveId(lead.id); setFilter("All"); save(lead);
    } catch (err) { setMsg((err as Error).message); }
    setBusy("");
  }

  async function rewrite(tone: "shorter" | "casual") {
    if (!active) return;
    setBusy(tone); setMsg("");
    try {
      const { id, emailSubject, emailBody, socialDM } = active;
      if (demo) {
        await wait(600);
        const paras = emailBody.split("\n\n");
        update(id, tone === "shorter"
          ? { emailBody: paras.length > 2 ? [paras[0], ...paras.slice(2)].join("\n\n") : emailBody }
          : { emailBody: emailBody.replace(/^Hi /, "Hey "), socialDM: socialDM.replace(/^Hi /, "Hey ") });
      } else update(id, await api<Partial<Lead>>({ rewriteTone: tone, draft: { emailSubject, emailBody, socialDM } }));
    } catch (err) { setMsg((err as Error).message); }
    setBusy("");
  }

  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setMsg(`${what} copied`); } catch { setMsg("Couldn't copy. Select the text and copy it manually."); }
  }

  const kpis = [["Total audited", leads.length], ["Hot leads (80+)", leads.filter((l) => l.leadScore >= 80).length], ["Drafts ready", leads.filter((l) => l.status === "Drafted").length], ["Sent", leads.filter((l) => l.status === "Sent").length]];
  const d = `"${dork.niche}" "${dork.city}"`;
  const dorks = [["Facebook pages", `site:facebook.com ${d} -website`], ["Instagram profiles", `site:instagram.com ${d}`], ["Sites without chat", `${d} "contact us" -"live chat" -"chat with us"`]];
  const badges = active ? [active.noWebsite ? "No Website" : !active.auditFlags.hasModernUI && "Outdated UX", !active.auditFlags.hasAIChatbot && "No AI Chatbot", !active.auditFlags.hasFastLeadCapture && "Slow lead capture", active.demo && "Sample data"].filter(Boolean) : [];
  const gmail = active ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(active.email)}&su=${encodeURIComponent(active.emailSubject)}&body=${encodeURIComponent(active.emailBody)}` : "";
  const input = (k: keyof typeof blank, label: string, required = true) => (
    <input className="field" aria-label={label} placeholder={label} required={required} type={k === "email" ? "email" : "text"} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
  );
  const edit = (k: "email" | "emailSubject" | "emailBody" | "socialDM", label: string) => {
    if (!active) return null;
    const props = { id: k, className: "field", value: active[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(active.id, { [k]: e.target.value }, false), onBlur: () => save(active) };
    return <label htmlFor={k} className="block space-y-1 text-xs text-zinc-400">{label}{k === "emailBody" || k === "socialDM" ? <textarea rows={k === "emailBody" ? 10 : 4} {...props} /> : <input {...props} />}</label>;
  };

  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
        <h1 className="flex items-center gap-2 font-semibold tracking-tight"><span className={`h-2 w-2 rounded-full ${demo ? "bg-indigo-400" : "bg-emerald-400"}`} />Vanguard AI</h1>
        <Toggle on={!demo} set={(v) => setDemo(!v)} label={demo ? "Instant Demo Mode" : "Live AI Mode"} />
        {!remote && <p className="w-full text-xs text-zinc-500">Local Mode (Connect Supabase to Sync)</p>}
      </header>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-800 bg-zinc-800 md:grid-cols-4">
        {kpis.map(([k, v]) => <div key={k} className="bg-zinc-950 p-3"><div className="text-2xl font-semibold tabular-nums">{v}</div><div className="text-xs text-zinc-500">{k}</div></div>)}
      </section>
      {msg && <p role="status" className="rounded-md border border-indigo-500/40 bg-indigo-500/10 p-3 text-sm break-words">{msg}</p>}

      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <form onSubmit={analyze} className="panel space-y-3">
            <Toggle on={noSite} set={setNoSite} label="Business has NO website" />
            {input("businessName", "Business name", !demo)}
            {!noSite && input("website", "Website URL", !demo)}
            {input("niche", "Niche / industry and city", !demo)}
            {input("email", "Contact email (optional)", false)}
            <button className="btn primary w-full" disabled={!!busy}>{busy === "analyze" ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}Analyze & Generate</button>
            {busy === "analyze" && typed && <p className="whitespace-pre-wrap text-xs text-zinc-400">{typed}</p>}
          </form>
          <div className="panel space-y-3">
            <button type="button" aria-expanded={finder} onClick={() => setFinder(!finder)} className="flex w-full items-center justify-between text-sm"><span className="flex gap-2"><Search size={16} />Find leads on Google</span><ChevronDown size={16} className={finder ? "rotate-180" : ""} /></button>
            {finder && <>
              {(["niche", "city"] as const).map((k) => <input key={k} className="field" aria-label={k} placeholder={k === "niche" ? "Niche, e.g. dental clinic" : "City, e.g. Austin"} value={dork[k]} onChange={(e) => setDork({ ...dork, [k]: e.target.value })} />)}
              {dork.niche && dork.city && dorks.map(([label, q]) => <a key={label} className="btn w-full" target="_blank" rel="noreferrer" href={`https://www.google.com/search?q=${encodeURIComponent(q)}`}>{label}<ExternalLink size={14} /></a>)}
              <p className="text-xs text-zinc-500">Search operators only narrow results. Check each business before contacting it.</p>
            </>}
          </div>
        </div>

        {active ? (
          <article className="panel space-y-3">
            <h2 className="text-lg font-semibold break-words">{active.businessName}</h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded border border-emerald-500/40 px-2 py-1 text-emerald-400">Score: {active.leadScore}/100</span>
              {badges.map((b) => <span key={String(b)} className="rounded border border-zinc-700 px-2 py-1">{b}</span>)}
            </div>
            <ul className="list-disc space-y-1 pl-4 text-sm text-zinc-400">{active.weaknesses.map((w) => <li key={w}>{w}</li>)}</ul>
            <div className="grid grid-cols-2 gap-2">{(["email", "dm"] as const).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)} className={`btn ${tab === t ? "border-indigo-500 bg-indigo-500/15" : ""}`}>{t === "email" ? "Email Pitch" : "WhatsApp / LinkedIn DM"}</button>)}</div>
            {tab === "email" ? <>{edit("email", "Recipient Email")}{edit("emailSubject", "Subject Line")}{edit("emailBody", "Cold Email Body")}</> : edit("socialDM", "Direct message")}
            <div className="flex flex-wrap gap-2">
              <button className="btn" disabled={!!busy} onClick={() => rewrite("shorter")}>{busy === "shorter" && <Loader2 size={14} className="animate-spin" />}Make Shorter</button>
              <button className="btn" disabled={!!busy} onClick={() => rewrite("casual")}>{busy === "casual" && <Loader2 size={14} className="animate-spin" />}More Casual</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <a className="btn primary" href={gmail} target="_blank" rel="noreferrer"><Send size={15} />Open in Gmail Draft</a>
              <button className="btn" onClick={() => copy(`Subject: ${active.emailSubject}\n\n${active.emailBody}`, "Email")}><Copy size={15} />Copy Email</button>
              <button className="btn" onClick={() => copy(active.socialDM, "DM")}><Copy size={15} />Copy DM</button>
              <button className="btn" onClick={() => update(active.id, { status: "Sent" })}><Check size={15} />Mark as Sent</button>
            </div>
          </article>
        ) : <div className="panel grid min-h-[200px] place-items-center text-center text-sm text-zinc-500">Add a business and select Analyze & Generate to see its audit and drafts here.</div>}
      </div>

      <section className="panel space-y-3">
        <div className="flex flex-wrap gap-2">{(["All", ...STATUSES] as const).map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`btn ${filter === f ? "bg-zinc-800" : ""}`}>{f}</button>)}</div>
        <ul className="divide-y divide-zinc-800">
          {leads.filter((l) => filter === "All" || l.status === filter).map((l) => (
            <li key={l.id} className="flex items-center gap-2 py-2">
              <button onClick={() => setActiveId(l.id)} className="min-w-0 flex-1 text-left"><span className="block truncate text-sm">{l.businessName}</span><span className="text-xs text-zinc-500">{l.leadScore}/100{l.demo ? ", sample" : ""}</span></button>
              <select aria-label="Status" className="field !w-28" value={l.status} onChange={(e) => update(l.id, { status: e.target.value as Status })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
              <button aria-label={`Delete ${l.businessName}`} className="btn" onClick={() => confirm(`Delete ${l.businessName}?`) && remove(l.id)}><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
        {!leads.length && <p className="text-sm text-zinc-500">No leads yet. Your audits are saved here.</p>}
      </section>
    </main>
  );
}
