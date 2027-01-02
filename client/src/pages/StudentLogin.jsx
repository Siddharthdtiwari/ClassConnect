import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import "./StudentLogin.css";

export default function StudentLogin() {
  const { session, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  // A message left behind by an expired session (api.js) is shown once.
  const [error, setError] = useState(() => { const n = sessionStorage.getItem("th_notice"); if (n) sessionStorage.removeItem("th_notice"); return n || undefined; });
  const [busy, setBusy] = useState(false);
  // Already logged in (or just logged in): go back to the page that was asked for, if it belongs to this account.
  const want = loc.state && loc.state.from;
  const back = (r) => (want && (r === "student" ? /^\/student(\/|\?|$)/ : /^\/staff(\/|\?|$)/).test(want) ? want : r === "student" ? "/student" : "/staff");
  if (session?.role === "student") return <Navigate to={back("student")} replace />;
  if (session?.role === "teacher") return <Navigate to={back("teacher")} replace />;
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(undefined);
    try {
      const s = await login("student", String(f.get("studentId")).trim(), String(f.get("password")), f.get("rememberMe") === "on");
      const want = loc.state && loc.state.from;
      const ok = want && (s.role === "student" ? /^\/student(\/|\?|$)/ : /^\/staff(\/|\?|$)/).test(want);
      nav(ok ? want : s.role === "student" ? "/student" : "/staff", { replace: true });
    } catch (err) { setError(err.message); setBusy(false); }
  }
  
  return (
    <div className={`pg-student-login text-theme-fg wrap min-h-screen flex flex-col items-center justify-center relative overflow-hidden`} style={{}}>

  
  <a href="/" className="absolute top-6 left-6 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-theme-fd hover:text-theme-pt transition-colors z-20 bg-theme-bgc border border-theme-b px-4 py-2 rounded-full backdrop-blur-md">
    <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
    Home
  </a>

  <main className="content-container w-full max-w-md px-4 relative z-10">
    <div className="glass-card p-8 sm:p-12 flex flex-col items-center relative overflow-hidden text-center">
      <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-theme-p to-theme-lt"></div>
      
      <img src="/images/logo.png" alt="Tuition Hub Logo" className="h-16 w-auto mb-6 drop-shadow-md" />
      
      <h1 className="text-2xl font-unbounded font-extrabold text-theme-fg mb-2 leading-tight">
        Student <span className="text-theme-pt">Portal</span>
      </h1>
      <p className="text-sm font-mono text-theme-fd uppercase tracking-wide mb-8">
        Sign in to your learning dashboard
      </p>

      <form onSubmit={submit} className="w-full flex flex-col gap-4">
        
        
        <div className="flex flex-col gap-1 text-left">
          <label htmlFor="studentId" className="font-mono text-xs text-theme-fdd uppercase tracking-widest">ID Number</label>
          <input type="text" id="studentId" name="studentId" placeholder="e.g. STU12345" required 
            className="bg-theme-bgc border border-theme-b rounded-lg px-4 py-3 text-sm text-theme-fg outline-none transition-colors focus:border-theme-p focus:bg-theme-bgch placeholder-theme-fdd" />
        </div>
        
        <div className="flex flex-col gap-1 text-left mb-2">
          <label htmlFor="student-password" className="font-mono text-xs text-theme-fdd uppercase tracking-widest">Password</label>
          <div className="relative w-full">
            <input type="password" id="student-password" name="password" placeholder="••••••••" required 
              className="w-full bg-theme-bgc border border-theme-b rounded-lg px-4 py-3 text-sm text-theme-fg outline-none transition-colors focus:border-theme-p focus:bg-theme-bgch placeholder-theme-fdd pr-12" />
            <button type="button" onClick={(event) => { const p = document.getElementById('student-password'); p.type = p.type === 'password' ? 'text' : 'password' }} aria-label="Show or hide password" className="absolute right-3 top-1/2 -translate-y-1/2 text-theme-fdd hover:text-theme-pt transition-colors focus:outline-none">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-2 mb-2 text-left">
          <input type="checkbox" id="rememberMe" name="rememberMe" className="w-4 h-4 text-theme-p bg-theme-bgc border-theme-b rounded focus:ring-theme-p focus:ring-2 cursor-pointer" />
          <label htmlFor="rememberMe" className="font-mono text-xs text-theme-fdd tracking-wide cursor-pointer">Stay logged in</label>
        </div>
        
        <button className="btn-primary w-full py-4 text-sm mt-2" type="submit" disabled={busy} style={busy ? { opacity: 0.7, cursor: "not-allowed" } : undefined}>{busy ? "Authenticating..." : "Access Dashboard"}</button>
      </form>

      {(error !== undefined) ? (<>
      <div className="mt-6 bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-mono p-3 rounded-lg w-full animate-shake">
        {error}
      </div>
      </>) : null}
    </div>
  </main>

  

    </div>
  );
}
