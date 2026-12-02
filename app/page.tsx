 "use client";

import { useEffect, useMemo, useState } from "react";
import katex from "katex";
import { BookOpen, Bookmark, Check, ChevronDown, CircleHelp, Database, FileText, Filter, GraduationCap, LogIn, LogOut, Maximize2, Menu, Minimize2, Moon, Plus, Search, Settings2, ShieldCheck, Star, Sun, Trash2, X } from "lucide-react";

const subjects = ["Mathematics", "IIT", "C Programming", "Digital Logic", "Physics"];
const categories = ["Question 1", "Question 2", "Important", "Very Important", "Frequently Asked", "General", "Short Notes"];
type Note = { id: string; subject: string; topic: string; question: string; answer: string; category: string; updated_at: string; user_id?: string };
type User = { id: string; email: string };
type ApiError = { error?: string };
const starter: Note[] = [];

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { ...(options?.body ? { "Content-Type": "application/json" } : {}), ...options?.headers }
  });
  let result: T & ApiError;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an unreadable response.");
  }
  if (!response.ok) throw new Error(result.error || "The request could not be completed.");
  return result;
}

function MathAnswer({ text }: { text: string }) {
  const delimiters = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+\$|\\\([\s\S]+?\\\))/g;
  const parts = text.split(delimiters);
  const renderFormula = (source: string, displayMode: boolean, key: string) => (
    <span
      key={key}
      className={displayMode ? "math-display" : "math-inline"}
      dangerouslySetInnerHTML={{ __html: katex.renderToString(source, { displayMode, throwOnError: false, strict: "ignore" }) }}
    />
  );
  const renderText = (value: string, key: string) => value.split("\n").map((line, lineIndex) => {
    const formulaCommand = /\\(?:dfrac|tfrac|frac|sqrt|alpha|beta|theta|pi|times|cdot|pm|leq|geq|neq|rightarrow|sum|int|lim)\b/g;
    const segments: React.ReactNode[] = [];
    let cursor = 0;
    let match: RegExpExecArray | null;
    while ((match = formulaCommand.exec(line))) {
      const command = match[0];
      const argumentCount = /\\(?:dfrac|tfrac|frac)\b/.test(command) ? 2 : command === "\\sqrt" ? 1 : 0;
      let end = match.index + command.length;
      let valid = true;
      for (let argument = 0; argument < argumentCount; argument++) {
        while (line[end] === " ") end++;
        if (line[end] !== "{") { valid = false; break; }
        let depth = 0;
        do {
          if (line[end] === "{") depth++;
          if (line[end] === "}") depth--;
          end++;
        } while (end < line.length && depth > 0);
        if (depth !== 0) { valid = false; break; }
      }
      if (!valid) continue;
      while (line[end] === "_" || line[end] === "^") {
        end++;
        if (line[end] === "{") {
          let depth = 0;
          do {
            if (line[end] === "{") depth++;
            if (line[end] === "}") depth--;
            end++;
          } while (end < line.length && depth > 0);
        } else if (line[end]) {
          end++;
        }
      }
      if (match.index < cursor) continue;
      if (match.index > cursor) segments.push(line.slice(cursor, match.index));
      segments.push(renderFormula(line.slice(match.index, end), false, `${key}-${lineIndex}-${match.index}`));
      cursor = end;
      formulaCommand.lastIndex = end;
    }
    if (cursor < line.length) segments.push(line.slice(cursor));
    if (lineIndex < value.split("\n").length - 1) segments.push("\n");
    return <span key={`${key}-${lineIndex}`}>{segments}</span>;
  });

  return <div className="answer-content">{parts.map((part, index) => {
    if ((part.startsWith("$$") && part.endsWith("$$")) || (part.startsWith("\\[") && part.endsWith("\\]"))) {
      return renderFormula(part.slice(2, -2), true, `display-${index}`);
    }
    if ((part.startsWith("$") && part.endsWith("$")) || (part.startsWith("\\(") && part.endsWith("\\)"))) {
      return renderFormula(part.startsWith("$") ? part.slice(1, -1) : part.slice(2, -2), false, `inline-${index}`);
    }
    return renderText(part, `text-${index}`);
  })}</div>;
}

export default function Home() {
  const [notes, setNotes] = useState<Note[]>(starter);
  const [subject, setSubject] = useState("Mathematics");
  const [category, setCategory] = useState("All");
  const [expandedAnswer, setExpandedAnswer] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<Note | null>(null);
  const [editor, setEditor] = useState(false);
  const [draft, setDraft] = useState({ subject: "Mathematics", topic: "", question: "", answer: "", category: "Important" });
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [dark, setDark] = useState(true);
  const [mobileNav, setMobileNav] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("studynest-theme");
    if (saved) setDark(saved === "dark");
    let cancelled = false;
    async function loadSession() {
      try {
        const { user: currentUser } = await apiRequest<{ user: User | null }>("/api/auth/session");
        if (cancelled) return;
        setUser(currentUser);
        if (currentUser) {
          try { await importLegacyNotes(); } catch (error) { setMessage(error instanceof Error ? error.message : "Could not import notes saved on this device."); }
          await loadNotes();
        } else {
          setNotes([]);
        }
      } catch (error) {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Could not connect to StudyNest.");
      }
    }
    void loadSession();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { localStorage.setItem("studynest-theme", dark ? "dark" : "light"); }, [dark]);

  async function loadNotes() {
    const { notes: savedNotes } = await apiRequest<{ notes: Note[] }>("/api/notes");
    setNotes(savedNotes);
  }
  async function importLegacyNotes() {
    const saved = localStorage.getItem("studynest-notes");
    if (!saved) return;
    let legacyNotes: unknown;
    try {
      legacyNotes = JSON.parse(saved);
    } catch {
      throw new Error("Notes saved on this device could not be read. They remain stored here.");
    }
    if (!Array.isArray(legacyNotes)) throw new Error("Notes saved on this device have an invalid format.");
    if (legacyNotes.length) {
      await apiRequest("/api/notes/import", { method: "POST", body: JSON.stringify(legacyNotes) });
    }
    localStorage.removeItem("studynest-notes");
  }
  const visible = useMemo(() => notes.filter(n => n.subject === subject && (category === "All" || (category === "Priority" ? n.category === "Important" || n.category === "Very Important" : n.category === category)) && `${n.topic} ${n.question} ${n.answer}`.toLowerCase().includes(query.toLowerCase())), [notes, subject, category, query]);
  const counts = (s: string) => notes.filter(n => n.subject === s).length;
  const priorityCounts = (s: string) => notes.filter(n => n.subject === s && (n.category === "Important" || n.category === "Very Important")).length;
  function selectSubject(nextSubject: string, priority = false) {
    setSubject(nextSubject);
    setActive(null);
    setCategory(priority ? "Priority" : "All");
    setMobileNav(false);
  }

  function openNew() {
    if (!user) {
      setAuthOpen(true);
      setMessage("Sign in or create an account before adding notes.");
      return;
    }
    setDraft({ subject, topic: "", question: "", answer: "", category: "Important" });
    setActive(null); setEditor(true);
  }
  function editNote(note: Note) {
    setDraft({ subject: note.subject, topic: note.topic, question: note.question, answer: note.answer, category: note.category });
    setActive(note); setEditor(true);
  }
  async function saveNote() {
    if (!draft.question.trim() || !draft.answer.trim()) { setMessage("Add both a question and its answer before saving."); return; }
    setBusy(true);
    try {
      const { note } = await apiRequest<{ note: Note }>(active ? `/api/notes/${encodeURIComponent(active.id)}` : "/api/notes", {
        method: active ? "PUT" : "POST",
        body: JSON.stringify(draft)
      });
      setNotes(old => active ? old.map(item => item.id === note.id ? note : item) : [note, ...old]);
      setEditor(false);
      setMessage("Saved to your account.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save this note.");
    } finally {
      setBusy(false);
    }
  }
  async function deleteNote(note: Note) {
    if (!confirm("Delete this note permanently?")) return;
    try {
      await apiRequest(`/api/notes/${encodeURIComponent(note.id)}`, { method: "DELETE" });
      setNotes(old => old.filter(n => n.id !== note.id));
      if (active?.id === note.id) setActive(null);
      setMessage("Note deleted.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not delete this note.");
    }
  }
  async function authenticate(endpoint: string, successMessage: string) {
    setBusy(true);
    try {
      const { user: authenticatedUser } = await apiRequest<{ user: User }>(endpoint, {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      setUser(authenticatedUser);
      setAuthOpen(false);
      let importMessage = "";
      try { await importLegacyNotes(); } catch (error) { importMessage = error instanceof Error ? error.message : "Could not import notes saved on this device."; }
      await loadNotes();
      setMessage(importMessage || successMessage);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }
  async function signIn() { await authenticate("/api/auth/signin", "Signed in. Your notes are saved locally."); }
  async function signUp() { await authenticate("/api/auth/signup", "Account created. Your notes are saved locally."); }
  async function signOut() {
    try {
      await apiRequest("/api/auth/signout", { method: "POST" });
      setUser(null);
      setNotes([]);
      setMessage("Signed out.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  return <main className={dark ? "app dark" : "app light"}>
    <aside className={`sidebar ${mobileNav ? "show" : ""}`}>
      <div className="brand"><div className="brand-icon"><GraduationCap size={22}/></div><div><b>StudyNest</b><small>BSCSIT STUDY SPACE</small></div><button className="mobile-close icon-btn" onClick={() => setMobileNav(false)}><X/></button></div>
      <div className="side-label">YOUR WORKSPACE</div>
      <button className="nav-link selected"><BookOpen size={18}/> My study notes <span className="nav-count">{notes.length}</span></button>
      <div className="side-label subjects-label">SUBJECTS <button className="tiny-icon" title="Subjects are predefined"><Settings2 size={14}/></button></div>
      <nav>{subjects.map((s, i) => <button key={s} className={`subject-link ${subject === s && category !== "Priority" ? "current" : ""}`} onClick={() => selectSubject(s)}><span className={`subject-dot dot-${i}`}></span><span>{s}</span><small>{counts(s)}</small></button>)}</nav>
      <div className="side-label important-label"><Star size={13}/> IMPORTANT QUESTIONS</div>
      <nav className="important-subjects">{subjects.map((s, i) => <button key={s} className={`subject-link important-subject-link ${subject === s && category === "Priority" ? "current" : ""}`} onClick={() => selectSubject(s, true)}><span className={`subject-dot dot-${i}`}></span><span>{s}</span><small>{priorityCounts(s)}</small></button>)}</nav>
      <div className="sidebar-bottom"><div className="sync-card"><div className="sync-icon"><Database size={17}/></div><div><b>{user ? "Local database ready" : "Account required"}</b><small>{user ? "Notes saved on this installation" : "Sign in to access your notes"}</small></div></div><button className="profile-row" onClick={() => setAuthOpen(true)}><div className="avatar">{user?.email?.[0]?.toUpperCase() || "S"}</div><div className="profile-info"><b>{user?.email || "Personal workspace"}</b><small>{user ? "Signed in" : "Sign in or create account"}</small></div><ChevronDown size={16}/></button></div>
    </aside>
    {mobileNav && <button className="scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation"/>}
    <section className="main-area">
      <header className="topbar"><div className="top-left"><button className="icon-btn mobile-menu" onClick={() => setMobileNav(true)}><Menu/></button><div className="crumb">Workspace <span>/</span> <b>{subject}</b></div></div><div className="top-actions"><div className="secure"><ShieldCheck size={15}/> Private notes</div><button className="icon-btn" onClick={() => setDark(!dark)} title="Toggle theme">{dark ? <Sun size={18}/> : <Moon size={18}/>}</button><button className="account-btn" onClick={() => setAuthOpen(true)}>{user ? <><span className="avatar mini">{user.email?.[0]?.toUpperCase()}</span> Account</> : <><LogIn size={16}/> Sign in</>}</button></div></header>
      <div className="content">
        <section className="welcome"><div><div className="eyebrow">YOUR PERSONAL REVISION LIBRARY</div><h1>Learn it. Save it. <span>Own the exam.</span></h1><p>One calm place for every question, answer and last-minute revision.</p></div><div className="welcome-mark"><GraduationCap size={42}/><span>BSCSIT</span></div></section>
        <div className="stats"><div className="stat"><div className="stat-icon purple"><FileText size={18}/></div><div><b>{notes.length}</b><small>Total notes</small></div></div><div className="stat"><div className="stat-icon blue"><BookOpen size={18}/></div><div><b>{subjects.length}</b><small>Subjects</small></div></div><div className="stat"><div className="stat-icon gold"><Star size={18}/></div><div><b>{notes.filter(n => n.category === "Very Important" || n.category === "Important").length}</b><small>Priority notes</small></div></div></div>
        <div className="section-heading"><div><div className="eyebrow">YOUR COLLECTION</div><h2>{subject}</h2><p>Keep your learning organised, one answer at a time.</p></div><button className="primary-btn" onClick={openNew}><Plus size={18}/> Add a note</button></div>
        <div className="toolbar"><div className="searchbox"><Search size={17}/><input placeholder="Search questions, topics or answers..." value={query} onChange={e => setQuery(e.target.value)}/>{query && <button onClick={() => setQuery("")}><X size={15}/></button>}</div><div className="filter-wrap"><Filter size={16}/><select value={category} onChange={e => setCategory(e.target.value)}><option value="All">All</option><option value="Priority">Important questions</option>{categories.map(c => <option key={c}>{c}</option>)}</select></div></div>
        <div className="notes-meta"><span>{visible.length} {visible.length === 1 ? "note" : "notes"} in {subject}</span><span>Sorted by recently updated</span></div>
        {visible.length ? <div className="notes-grid">{visible.map((n, i) => <article className="note-card" key={n.id} onClick={() => setActive(n)}><div className="note-top"><span className={`category-pill ${n.category === "Very Important" ? "very" : n.category === "Important" ? "important" : ""}`}>{n.category === "Very Important" && <Star size={12} fill="currentColor"/>}{n.category}</span><button className="more-btn" onClick={e => { e.stopPropagation(); editNote(n); }} title="Edit note">•••</button></div><div className="note-topic">{n.topic || "General topic"}</div><h3>{n.question}</h3><p>{n.answer}</p><div className="note-footer"><span><Bookmark size={14}/> Open note</span><span>{new Date(n.updated_at).toLocaleDateString()}</span></div></article>)}</div> : <div className="empty-state"><div className="empty-icon"><BookOpen size={27}/></div><h3>{query || category !== "All" ? "No matching notes" : `Your ${subject} notebook is ready`}</h3><p>{query || category !== "All" ? "Try another search or change the category filter." : "Start by adding a question and its answer. Your revision library grows from here."}</p>{!query && category === "All" && <button className="primary-btn" onClick={openNew}><Plus size={17}/> Create your first note</button>}</div>}
        <footer className="footer"><span>StudyNest <span className="footer-dot">•</span> Made for your BSCSIT journey</span><span>Stay curious. Keep revising.</span></footer>
      </div>
    </section>
    {editor && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setEditor(false); }}><div className="modal editor-modal"><div className="modal-head"><div><div className="eyebrow">{active ? "UPDATE YOUR KNOWLEDGE" : "ADD TO YOUR LIBRARY"}</div><h2>{active ? "Edit note" : "Create a note"}</h2></div><button className="icon-btn" onClick={() => setEditor(false)}><X/></button></div><div className="form-grid"><label>Subject<select value={draft.subject} onChange={e => setDraft({...draft, subject:e.target.value})}>{subjects.map(s=><option key={s}>{s}</option>)}</select></label><label>Category<select value={draft.category} onChange={e => setDraft({...draft, category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label className="full">Topic / chapter<input value={draft.topic} onChange={e => setDraft({...draft, topic:e.target.value})} placeholder="e.g. Matrices, Boolean algebra, Loops..."/></label><label className="full">Question <span className="required">*</span><textarea rows={3} value={draft.question} onChange={e => setDraft({...draft, question:e.target.value})} placeholder="Write the question exactly as you want to revise it..."/></label><label className="full">Answer / notes <span className="required">*</span><textarea rows={8} value={draft.answer} onChange={e => setDraft({...draft, answer:e.target.value})} placeholder="Paste your answer here. You can include definitions, steps, examples and key points..."/></label></div><div className="modal-actions"><button className="secondary-btn" onClick={() => setEditor(false)}>Cancel</button><button className="primary-btn" disabled={busy} onClick={saveNote}>{busy ? "Saving..." : <><Check size={17}/> Save note</>}</button></div></div></div>}
    {active && !editor && <div className={`modal-backdrop ${expandedAnswer ? "answer-expanded-backdrop" : ""}`} onMouseDown={e => {if(e.target===e.currentTarget){setActive(null);setExpandedAnswer(false)}}}><div className={`modal read-modal ${expandedAnswer ? "read-modal-expanded" : ""}`}><div className="modal-head"><div><span className="category-pill">{active.category}</span><div className="note-topic read-topic">{active.subject} / {active.topic || "General"}</div><h2>{active.question}</h2></div><div className="read-controls"><button className="icon-btn" onClick={() => setExpandedAnswer(!expandedAnswer)} title={expandedAnswer ? "Exit full screen" : "Show answer full screen"} aria-label={expandedAnswer ? "Exit full screen" : "Show answer full screen"}>{expandedAnswer ? <Minimize2 size={19}/> : <Maximize2 size={19}/>}</button><button className="icon-btn" onClick={() => {setActive(null);setExpandedAnswer(false)}} aria-label="Close answer"><X/></button></div></div><MathAnswer text={active.answer}/><div className="modal-actions"><button className="danger-btn" onClick={() => deleteNote(active)}><Trash2 size={16}/> Delete</button><div className="action-spacer"/><button className="secondary-btn" onClick={() => {setActive(null);setExpandedAnswer(false)}}>Close</button><button className="primary-btn" onClick={() => editNote(active)}>Edit note</button></div></div></div>}
    {authOpen && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setAuthOpen(false)}}><div className="modal auth-modal"><div className="modal-head"><div><div className="eyebrow">YOUR LOCAL NOTES</div><h2>StudyNest account</h2></div><button className="icon-btn" onClick={()=>setAuthOpen(false)}><X/></button></div><p className="auth-copy">Create an account or sign in to keep your notes private in this StudyNest installation's local database.</p><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label><div className="auth-buttons"><button className="secondary-btn" disabled={busy} onClick={signIn}>Sign in</button><button className="primary-btn" disabled={busy} onClick={signUp}>Create account</button></div>{user && <button className="logout-btn" onClick={signOut}><LogOut size={15}/> Sign out</button>}<div className="auth-hint"><CircleHelp size={15}/> Accounts and notes are stored in the local SQLite database file. No hosted database service is used.</div></div></div>}
    {message && <div className="toast" role="status">{message}<button onClick={()=>setMessage("")}><X size={15}/></button></div>}
  </main>;
}
