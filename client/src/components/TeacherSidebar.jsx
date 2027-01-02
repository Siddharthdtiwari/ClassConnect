import StudentSearch from "./StudentSearch";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { NAV_ITEMS } from "./sidebarItems";
import "./sidebar.css";

// Same markup, classes and behaviour as views/partials/teacher_sidebar.ejs.
const isMobile = () => window.matchMedia("(max-width: 768px)").matches;

export default function TeacherSidebar() {
  const { user, staffRole, me, logout } = useAuth();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const role = staffRole || "teacher";
  const year = localStorage.getItem("th_year") || me?.currentYear || "";
  const [pinned, setPinned] = useState(() => localStorage.getItem("sbPinned") === "true");
  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const timer = useRef(null);
  const open = (pinned || hovered) && !isMobile();

  useEffect(() => { if (!open) setMenuOpen(false); }, [open]);
  useEffect(() => { setMobileOpen(false); }, [pathname]);
  useEffect(() => {
    const esc = (e) => { if (e.key === "Escape") setMobileOpen(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, []);

  const flipTheme = (e) => {
    e.stopPropagation();
    const next = (document.documentElement.getAttribute("data-theme") || "light") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.body.style.background = next === "dark" ? "#05050a" : "#F5F1FC";
    document.body.style.color = next === "dark" ? "#F0EBE0" : "#0C0C0C";
    try { localStorage.setItem("classconnect_theme", next); } catch { /* private mode */ }
  };
  const switchYear = (y) => { localStorage.setItem("th_year", y); window.location.reload(); };
  const togglePin = (e) => { e.stopPropagation(); const v = !pinned; setPinned(v); localStorage.setItem("sbPinned", v); if (!v) setHovered(false); };
  const items = NAV_ITEMS.filter((i) => i.roles.includes(role));
  const active = (to) => (to === "/staff" ? pathname === "/staff" || pathname === "/staff/" : pathname === to || pathname.startsWith(to + "/"));
  const years = me?.availableYears?.length ? me.availableYears : [year];
  const initial = (user?.name || "T")[0];

  return (
    <>
      <div className="sb-mobile-topbar">
        <button id="sb-hamburger" className="sb-hamburger-btn" title="Menu" aria-label="Open menu" aria-expanded={mobileOpen} onClick={(e) => { e.stopPropagation(); setMobileOpen(!mobileOpen); }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
        </button>
        <Link to="/staff" className="sb-mobile-brand"><img src="/images/logo.png" alt="Logo" /><span className="sb-mobile-brand-name">Tuition<span>Hub</span></span></Link>
        <button type="button" className="sb-year-chip" aria-label={`Academic year ${year}. Tap to change.`} onClick={(e) => { e.stopPropagation(); setMobileOpen(true); setTimeout(() => setMenuOpen(true), 200); }}>{year || "Year"}</button>
        <button type="button" className="sb-hamburger-btn sb-topbar-theme" title="Switch light / dark" aria-label="Switch light or dark theme" onClick={flipTheme}>
          <svg className="tt-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></svg>
          <svg className="tt-moon" width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
        </button>
        <Link to="/staff" className="sb-mobile-home-btn" title="Home" aria-label="Home">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
        </Link>
      </div>
      <div id="sb-backdrop" className={`sb-backdrop ${mobileOpen ? "show" : ""}`} onClick={() => { setMobileOpen(false); setMenuOpen(false); }} />

      <aside id="sb" className={`sb ${open ? "open" : ""} ${mobileOpen ? "mobile-open" : ""}`}
        onMouseEnter={() => { if (isMobile()) return; clearTimeout(timer.current); setHovered(true); }}
        onMouseLeave={() => { if (isMobile()) return; timer.current = setTimeout(() => setHovered(false), 180); }}>
        <div className="sb-logo">
          <div className="sb-logo-mark"><img src="/images/logo.png" alt="Logo" /></div>
          <div className="sb-logo-text"><div className="sb-logo-name">Tuition<span>Hub</span></div><div className="sb-logo-sub">Faculty Portal</div></div>
          <button id="sb-pin" className={`sb-pin ${pinned ? "pinned" : ""}`} title="Pin sidebar" onClick={togglePin}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transition: "transform 0.3s", transform: pinned ? "rotate(180deg)" : "" }}><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>
          </button>
          <button className="sb-mobile-close" title="Close menu" aria-label="Close menu" onClick={(e) => { e.stopPropagation(); setMobileOpen(false); setMenuOpen(false); }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {(open || mobileOpen) ? <StudentSearch onPick={() => setMobileOpen(false)} /> : null}
        <nav className="sb-nav">
          {items.map((it) => (
            <Link key={it.to} to={it.to} className={`sb-link ${active(it.to) ? "active" : ""}`} title={it.label}>
              <span className="sb-link-icon" dangerouslySetInnerHTML={{ __html: it.icon }} />
              <span className="sb-link-label">{it.label}</span>
            </Link>
          ))}
        </nav>

        <div className="sb-theme-row">
          <button className="sb-theme-btn" title="Toggle theme" id="sb-theme-toggle" onClick={flipTheme}>
            <svg className="sb-theme-icon theme-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></svg>
            <svg className="sb-theme-icon theme-icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
            <span className="sb-theme-label"><span className="theme-label-light">Dark Mode</span><span className="theme-label-dark">Light Mode</span></span>
          </button>
        </div>

        <div className="sb-footer">
          <div id="sb-user" className="sb-user" title="Profile & Settings" onClick={() => { if (!isMobile() && !pinned && !hovered) return; setMenuOpen(!menuOpen); }}>
            <div className="sb-avatar">{initial}</div>
            <div className="sb-user-info"><div className="sb-user-name">{user?.name || "Teacher"}</div><div className="sb-user-email">{me?.email || "Faculty"}</div></div>
          </div>
          <div id="sb-menu" className={`sb-menu ${menuOpen ? "show" : ""}`}>
            <div className="sb-year-section">
              <label className="sb-year-label" htmlFor="sb-year">Academic Year</label>
              <select id="sb-year" className="sb-year-select" value={year} onChange={(e) => switchYear(e.target.value)}>
                {years.map((y) => <option key={y} value={y}>{y} {me?.currentYear === y ? "(Current)" : ""}</option>)}
              </select>
            </div>
            <div className="sb-menu-divider" />
            <a href="/teacher/dashboard" className="sb-menu-item" onClick={(e) => { e.preventDefault(); nav("/staff"); }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
              Dashboard
            </a>
            <a href="/login/staff" className="sb-menu-item danger" onClick={async (e) => { e.preventDefault(); if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login/staff"); }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
              Logout
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}
