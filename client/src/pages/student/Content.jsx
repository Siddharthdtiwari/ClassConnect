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
import "./Content.css";
import legacyScript from "./content.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Content(props) {
  const { error, materials, student, success, tests } = props.data;
  useLegacyPage({ script: legacyScript, wrap: true, reload: props.reload, });
  
  const nav = useNavigate();
  const { logout } = useAuth();
  const doLogout = async () => { if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login"); };
  return (
    <div className={`pg-content text-theme-fg wrap`} style={{}}>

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
          Study <span className="text-theme-lt">Materials</span>
        </h1>
        <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4">Browse textbooks, notes, and question papers</p>
      </div>
    </header>

    
    <div className="glass-card p-6 sm:p-10 mb-10">
      
      <div className="mb-10">
        <p className="text-xs font-mono font-bold uppercase tracking-widest text-theme-fdd mb-4 border-b border-theme-bd pb-2">Filter by Type</p>
        <div id="subject-tabs" className="flex flex-wrap gap-4">
          <button className="tab-btn active" data-subject="textbook"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{display: "inline", verticalAlign: "middle", marginRight: "5px"}}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>Textbooks</button>
          <button className="tab-btn" data-subject="notes"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{display: "inline", verticalAlign: "middle", marginRight: "5px"}}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>Notes</button>
          <button className="tab-btn" data-subject="questionPaper"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{display: "inline", verticalAlign: "middle", marginRight: "5px"}}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><circle cx="10" cy="14" r="2"/><path d="m20 20-1.09-1.09"/></svg>Question Papers</button>
        </div>
      </div>

      <div id="content-area"></div>
    </div>
  </div>

  <div id="materials-data" data-materials={JSON.stringify(materials || [])}></div>
  <div id="tests-data" data-tests={JSON.stringify(tests || [])}></div>

  

    </div>
  );
}

export default studentPage(Content, "/student-web/content");
