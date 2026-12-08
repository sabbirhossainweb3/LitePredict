"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldAlert } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

export default function AdminPage() {
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Football");
  const [outcomes, setOutcomes] = useState("Yes\nNo");
  const [closesAt, setClosesAt] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const supabase = getSupabase();

  useEffect(() => {
    async function check() {
      if (!supabase) { setChecking(false); return; }
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setEmail(user.email ?? "");
        const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
        setAllowed(data?.is_admin === true);
      }
      setChecking(false);
    }
    void check();
  }, []);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const choices = outcomes.split("\n").map(value => value.trim()).filter(Boolean);
    if (choices.length < 2 || choices.length > 6) {
      setMessage("Add between 2 and 6 outcomes, one per line.");
      return;
    }
    setBusy(true); setMessage("");
    const { error } = await supabase.from("markets").insert({
      title, description: description || null, category, outcomes: choices,
      closes_at: new Date(closesAt).toISOString(), status: "open", is_practice: true,
    });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setMessage("Market published. It is now visible on the Explore page.");
    setTitle(""); setDescription(""); setOutcomes("Yes\nNo"); setClosesAt("");
  }

  return <main className="admin-shell">
    <header className="admin-header"><Link href="/" className="brand"><span className="brand-mark">L</span><span>lite<span className="brand-accent">predict</span></span></Link><Link href="/" className="admin-back"><ArrowLeft size={15}/> Back to Explore</Link></header>
    <section className="admin-panel">
      <div className="eyebrow muted">LITEPREDICT CONTROL ROOM</div>
      <h1>Market administration</h1>
      <p className="admin-intro">Publish community prediction questions. Every market uses free practice points only.</p>
      {checking ? <p>Checking account access…</p> : !allowed ? <div className="admin-denied"><ShieldAlert size={25}/><h2>Admin access required</h2><p>{email ? "This account is not an administrator yet." : "Sign in from the main page first, then return here."}</p><p>To grant the first admin, update this account’s <code>profiles.is_admin</code> value to true in the dedicated LitePredict Supabase SQL editor.</p><Link href="/" className="primary-btn">Return to LitePredict</Link></div> : <form className="admin-form" onSubmit={publish}>
        <label>Market question<input required minLength={8} maxLength={180} value={title} onChange={e => setTitle(e.target.value)} placeholder="Example: Will Team A win the final?"/></label>
        <label>Description (optional)<textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Explain how the result will be decided."/></label>
        <div className="admin-two"><label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option>Football</option><option>Politics</option><option>Crypto</option></select></label><label>Market closes at<input required type="datetime-local" value={closesAt} onChange={e => setClosesAt(e.target.value)}/></label></div>
        <label>Outcomes <small>One per line, 2–6 options</small><textarea required rows={4} value={outcomes} onChange={e => setOutcomes(e.target.value)} /></label>
        <div className="admin-safety"><CheckCircle2 size={16}/> Practice-only market · No deposits · No cash prizes</div>
        <button className="primary-btn" disabled={busy}>{busy ? "Publishing…" : "Publish market"}</button>
        {message && <p className="admin-message" role="status">{message}</p>}
      </form>}
    </section>
  </main>;
}
