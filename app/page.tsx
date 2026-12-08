"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Activity, ArrowDownRight, ArrowUpRight, Bitcoin, Check, ChevronDown, CircleHelp, Clock3, Flame, Gamepad2, Globe2, Search, ShieldCheck, Sparkles, Trophy, Wallet, X } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Market = {
  id: string; title: string; description: string | null; category: string;
  outcomes: string[]; closes_at: string; status: string; is_practice: boolean;
};
type Profile = { id: string; username: string | null; points: number; is_admin: boolean };

const categories = ["All markets", "Football", "Politics", "Crypto"];
const icons: Record<string, typeof Globe2> = { Football: Trophy, Politics: Globe2, Crypto: Bitcoin };

function shortAddress(value: string) { return value.slice(0, 6) + "..." + value.slice(-4); }

export default function Home() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [category, setCategory] = useState("All markets");
  const [search, setSearch] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<Market | null>(null);
  const [optionIndex, setOptionIndex] = useState(0);
  const [stake, setStake] = useState(50);
  const [predictBusy, setPredictBusy] = useState(false);

  const supabase = getSupabase();

  async function refresh() {
    if (!supabase) { setLoading(false); return; }
    const [marketResult, userResult] = await Promise.all([
      supabase.from("markets").select("id,title,description,category,outcomes,closes_at,status,is_practice").eq("status", "open").order("closes_at", { ascending: true }),
      supabase.auth.getUser(),
    ]);
    if (!marketResult.error && marketResult.data) setMarkets(marketResult.data as Market[]);
    if (userResult.data.user) {
      setUserEmail(userResult.data.user.email ?? "");
      const { data } = await supabase.from("profiles").select("id,username,points,is_admin").eq("id", userResult.data.user.id).maybeSingle();
      setProfile(data as Profile | null);
    } else { setProfile(null); setUserEmail(""); }
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange(() => { void refresh(); });
    return () => listener.subscription.unsubscribe();
  }, []);

  const visibleMarkets = useMemo(() => markets.filter((market) =>
    (category === "All markets" || market.category === category) &&
    (market.title.toLowerCase().includes(search.toLowerCase()) || (market.description ?? "").toLowerCase().includes(search.toLowerCase()))
  ), [markets, category, search]);

  async function connectWallet() {
    const ethereum = (window as Window & { ethereum?: { request: (args: { method: string }) => Promise<string[]> } }).ethereum;
    if (!ethereum) { setNotice("Install MetaMask or another EVM wallet extension first."); return; }
    try {
      const accounts = await ethereum.request({ method: "eth_requestAccounts" });
      if (accounts?.[0]) { setWalletAddress(accounts[0]); setNotice("Wallet connected. No transaction or signature was requested."); }
    } catch { setNotice("Wallet connection was cancelled."); }
  }

  async function sendMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setAuthBusy(true); setAuthMessage("");
    const { error } = authMode === "signup"
      ? await supabase.auth.signUp({ email, options: { emailRedirectTo: window.location.origin } })
      : await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    setAuthMessage(error ? error.message : "Check your inbox for the secure sign-in link.");
    setAuthBusy(false);
  }

  async function submitPrediction() {
    if (!supabase || !selected || !profile) { setAuthOpen(true); return; }
    setPredictBusy(true); setNotice("");
    const { error } = await supabase.from("predictions").insert({
      user_id: profile.id, market_id: selected.id, option_index: optionIndex, stake_points: stake,
    });
    setPredictBusy(false);
    if (error) { setNotice(error.message); return; }
    setSelected(null);
    setNotice("Prediction placed! Your practice points have been updated.");
    await refresh();
  }

  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">L</span><span>lite<span className="brand-accent">predict</span></span></a>
        <nav className="nav-links"><a className="active" href="#markets">Explore</a><a href="#how">How it works</a><a href="#responsible">Rules</a></nav>
        <div className="top-actions">
          {profile ? <div className="points-pill"><Sparkles size={15}/><b>{profile.points.toLocaleString()}</b><span>PTS</span></div> : null}
          <button className="wallet-btn" onClick={connectWallet}><Wallet size={16}/><span>{walletAddress ? shortAddress(walletAddress) : "Connect wallet"}</span></button>
          {profile?.is_admin ? <a className="account-btn" href="/admin">Admin</a> : null}{profile ? <button className="account-btn" onClick={async () => { await supabase?.auth.signOut(); await refresh(); }}>Sign out</button> : <button className="signin-btn" onClick={() => setAuthOpen(true)}>Sign in</button>}
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="live-dot"/> COMMUNITY PREDICTIONS · PRACTICE MODE</div>
          <h1>Think ahead.<br/><em>Predict together.</em></h1>
          <p>Put your instincts to the test across Football, Politics and Crypto. Make predictions, collect points and climb the leaderboard.</p>
          <div className="hero-buttons"><a className="primary-btn" href="#markets">Explore markets <ArrowUpRight size={17}/></a><a className="text-btn" href="#how">How it works <ArrowDownRight size={16}/></a></div>
          <div className="hero-note"><ShieldCheck size={15}/> Free to play. Practice points have no cash value.</div>
        </div>
        <div className="hero-visual">
          <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
          <div className="visual-glow"/>
          <div className="prediction-card">
            <div className="pc-top"><span className="pc-label"><Flame size={13}/> THE PREDICTION GAME</span><span className="pc-live">LIVE COMMUNITY</span></div>
            <div className="pc-question">What will you get right today?</div>
            <div className="pc-choice"><span className="choice-icon football">⚽</span><span><b>Football</b><small>Match outcomes & tournaments</small></span><ChevronDown size={16}/></div>
            <div className="pc-choice"><span className="choice-icon politics">◎</span><span><b>Politics</b><small>Public events & decisions</small></span><ChevronDown size={16}/></div>
            <div className="pc-choice"><span className="choice-icon crypto">₿</span><span><b>Crypto</b><small>Digital asset milestones</small></span><ChevronDown size={16}/></div>
            <div className="pc-bottom"><span><Sparkles size={14}/> Start with 1,000 free points</span><span className="pc-arrow">↗</span></div>
          </div>
          <div className="floating-chip chip-top"><span className="chip-star">✦</span> Trust your research</div>
          <div className="floating-chip chip-bottom"><Trophy size={15}/> Play. Predict. Improve.</div>
        </div>
      </section>

      <section className="stats-row">
        <div><span className="stat-icon"><Activity size={17}/></span><span><b>{markets.length}</b><small>Open markets</small></span></div>
        <div><span className="stat-icon"><Gamepad2 size={17}/></span><span><b>Free</b><small>Practice to play</small></span></div>
        <div><span className="stat-icon"><ShieldCheck size={17}/></span><span><b>0</b><small>Real-money wagers</small></span></div>
        <div><span className="stat-icon"><Trophy size={17}/></span><span><b>1,000</b><small>Starting points</small></span></div>
      </section>

      <section className="markets-section" id="markets">
        <div className="section-heading"><div><div className="eyebrow muted">FIND YOUR NEXT CALL</div><h2>Explore markets</h2><p>Choose a topic, read the question and make your call.</p></div><div className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search markets..."/></div></div>
        <div className="filter-row">{categories.map(item => <button key={item} onClick={() => setCategory(item)} className={category === item ? "filter active-filter" : "filter"}>{item}</button>)}</div>
        {!configured ? <div className="empty-state"><CircleHelp size={26}/><h3>Database connection needed</h3><p>Add the LitePredict Supabase environment variables in Vercel, then redeploy to load markets and sign in.</p></div> : loading ? <div className="empty-state"><div className="spinner"/><p>Loading markets...</p></div> : visibleMarkets.length === 0 ? <div className="empty-state"><div className="empty-icon"><Search size={24}/></div><h3>No open markets yet</h3><p>New community markets will appear here when the LitePredict admin publishes them.</p><span className="empty-hint">Markets are reviewed and settled by the community team.</span></div> : <div className="market-grid">{visibleMarkets.map(market => {
          const Icon = icons[market.category] ?? Globe2;
          return <article className="market-card" key={market.id}><div className="market-top"><span className={"category-tag " + market.category.toLowerCase()}><Icon size={14}/>{market.category}</span><span className="practice-tag">PRACTICE</span></div><h3>{market.title}</h3>{market.description && <p>{market.description}</p>}<div className="outcome-preview">{market.outcomes.map((outcome, index) => <span key={index}>{outcome}</span>)}</div><div className="market-footer"><span><Clock3 size={14}/> Closes {new Date(market.closes_at).toLocaleDateString()}</span><button onClick={() => { setSelected(market); setOptionIndex(0); }}>Predict <ArrowUpRight size={15}/></button></div></article>;
        })}</div>}
      </section>

      <section className="how-section" id="how"><div className="eyebrow muted">SIMPLE BY DESIGN</div><h2>Three steps. One good call.</h2><div className="steps"><div><span className="step-number">01</span><h3>Pick a market</h3><p>Explore community questions in the topics you follow.</p></div><div><span className="step-number">02</span><h3>Make your prediction</h3><p>Choose an outcome and use your free practice points.</p></div><div><span className="step-number">03</span><h3>Learn & climb</h3><p>See how your calls perform as markets are settled.</p></div></div></section>
      <footer id="responsible"><div className="footer-brand"><span className="brand-mark">L</span><b>lite<span className="brand-accent">predict</span></b></div><p>Built for curious minds and friendly competition.</p><div className="footer-rule"><ShieldCheck size={15}/> LitePredict is free-to-play. Points are non-transferable, have no monetary value and cannot be redeemed. No deposits, withdrawals or cash prizes.</div><span className="copyright">© 2026 LitePredict · Community powered</span></footer>

      {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice("")}><X size={15}/></button></div>}

      {authOpen && <div className="modal-backdrop" onClick={() => setAuthOpen(false)}><div className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setAuthOpen(false)}><X size={18}/></button><div className="modal-mark"><Sparkles size={21}/></div><h2>{authMode === "signin" ? "Welcome back" : "Join LitePredict"}</h2><p>Sign in with a secure email link. No password needed.</p><form onSubmit={sendMagicLink}><label>Email address</label><input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/><button className="primary-btn full-btn" disabled={authBusy}>{authBusy ? "Sending..." : "Send secure link"} <ArrowUpRight size={16}/></button></form>{authMessage && <div className="form-message">{authMessage}</div>}<div className="switch-auth">{authMode === "signin" ? "New here?" : "Already have an account?"} <button onClick={() => { setAuthMode(authMode === "signin" ? "signup" : "signin"); setAuthMessage(""); }}>{authMode === "signin" ? "Create account" : "Sign in"}</button></div></div></div>}

      {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><div className="modal predict-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)}><X size={18}/></button><div className="eyebrow muted">PRACTICE PREDICTION · {selected.category.toUpperCase()}</div><h2>{selected.title}</h2><p>{selected.description}</p><label className="form-label">Choose your outcome</label><div className="option-list">{selected.outcomes.map((outcome, index) => <button key={index} className={optionIndex === index ? "option selected-option" : "option"} onClick={() => setOptionIndex(index)}><span>{outcome}</span>{optionIndex === index && <Check size={17}/>}</button>)}</div><div className="stake-row"><label>Practice points</label><b>{stake} PTS</b></div><input className="stake-slider" type="range" min="10" max={Math.max(10, Math.min(500, profile?.points ?? 500))} step="10" value={stake} onChange={e => setStake(Number(e.target.value))}/><div className="stake-limits"><span>10 pts</span><span>500 pts max</span></div>{!profile ? <button className="primary-btn full-btn" onClick={() => { setSelected(null); setAuthOpen(true); }}>Sign in to predict <ArrowUpRight size={16}/></button> : <button className="primary-btn full-btn" disabled={predictBusy || profile.points < stake} onClick={submitPrediction}>{predictBusy ? "Submitting..." : "Confirm prediction"} <ArrowUpRight size={16}/></button>}<div className="modal-footnote">Points are for fun only and cannot be bought, sold or withdrawn.</div></div></div>}
    </main>
  );
}
