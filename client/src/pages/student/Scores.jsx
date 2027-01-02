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
import "./Scores.css";
import legacyScript from "./scores.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Scores(props) {
  const { scoresBySubject, studentBatchName } = props.data;
  useLegacyPage({ script: legacyScript, wrap: true, reload: props.reload, globals: { __studentBatchName: props.data.studentBatchName || "" }, });
  
  const nav = useNavigate();
  const { logout } = useAuth();
  const doLogout = async () => { if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login"); };
  return (
    <div className={`pg-scores text-theme-fg wrap`} style={{}}>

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
          Test <span className="text-theme-lt">Scores</span>
        </h1>
        <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4">Review your performance and points earned</p>
      </div>
    </header>

    
    <div className="glass-card p-6 sm:p-10 rounded-2xl mb-10">
      
      <div className="mb-10">
        <p className="text-xs font-mono font-bold uppercase tracking-widest text-theme-fdd mb-4 border-b border-theme-bd pb-2">Filter by Subject</p>
        <div id="subject-tabs" className="flex flex-wrap gap-3">
          
        </div>
      </div>

      
      <div id="scores-area">
        <div className="p-8 text-center text-theme-fdd border-2 border-dashed border-theme-bd rounded-2xl font-mono text-sm uppercase tracking-widest">Select a subject to view your scores.</div>
      </div>
    </div>
  </div>

  <div id="scores-data" data-scores={JSON.stringify(scoresBySubject)}></div>

  

    </div>
  );
}

export default studentPage(Scores, "/student-web/scores");
