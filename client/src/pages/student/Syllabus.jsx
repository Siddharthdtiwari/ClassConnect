import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth";
import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { studentPage } from "../../components/ejsPage";
import { api } from "../../api";
import { copyToClipboard } from "../../ejsHelpers";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref } from "../../ejsHelpers";
import "./Syllabus.css";
import legacyScript from "./syllabus.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Syllabus(props) {
  const { batchName, syllabusMap } = props.data;
  useLegacyPage({ script: legacyScript, reload: props.reload });
  
  const nav = useNavigate();
  const { logout } = useAuth();
  const doLogout = async () => { if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login"); };
  return (
    <div className={`pg-syllabus text-theme-fg wrap`} style={{}}>

  <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
    <header className="mb-10 premium-banner rounded-2xl p-6 sm:p-12 text-center relative overflow-hidden">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white opacity-10"></div>
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-48 h-48 rounded-full bg-white opacity-5"></div>

      <div className="relative z-10">
        <div className="flex justify-center sm:justify-start mb-6">
          <a href="/student/dashboard" className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
            Dashboard
          </a>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-unbounded font-extrabold text-white leading-tight mb-2 tracking-tight">
          Syllabus <span className="text-theme-lt">Tracker</span>
        </h1>
        <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4">Chapter-by-chapter progress for your batch</p>
      </div>
    </header>

    {(!batchName) ? (<>
      <div className="stat-card flex flex-col items-center justify-center p-12 text-center">
        <div className="w-16 h-16 rounded-full bg-theme-bg2 border border-theme-bd flex items-center justify-center mb-4 text-theme-fdd">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
        </div>
        <h3 className="text-xl font-bold font-mono uppercase tracking-wider mb-2">No Batch Assigned</h3>
        <p className="text-sm text-theme-fdd">You'll see syllabus progress here once you're assigned to a batch.</p>
      </div>
    </>) : (<>

      <div className="mb-6 flex flex-wrap gap-4 text-xs font-mono font-bold text-theme-fdd uppercase">
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-theme-bg2 border border-theme-bd"></div> Not Yet</div>
        <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-emerald-500"></div> Taught / Completed</div>
        <div className="flex items-center gap-2 normal-case tracking-normal font-sans text-theme-fdd">— tap a chapter under "Your Progress" to mark it revised</div>
      </div>

      <div id="subjects-container" className="space-y-6" data-syllabus={String((JSON.stringify(syllabusMap)) ?? "")} data-batch-name={String((batchName) ?? "")}></div>

      
    </>)}
  </div>

    </div>
  );
}

export default studentPage(Syllabus, "/student-web/syllabus");
