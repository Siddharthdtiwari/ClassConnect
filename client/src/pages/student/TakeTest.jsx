import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth";
import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { studentPage } from "../../components/ejsPage";
import { api } from "../../api";
import { copyToClipboard } from "../../ejsHelpers";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./TakeTest.css";
import legacyScript from "./taketest.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function TakeTest(props) {
  const { tests, studentStandard, subject } = props.data;
  
  useLegacyPage({ script: legacyScript, wrap: true, data: props.data, reload: props.reload });
  const nav = useNavigate();
  const { logout } = useAuth();
  const doLogout = async () => { if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login"); };
  return (
    <div className={`pg-take-test text-theme-fg wrap`} style={{}}>

  <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
    
    <header className="mb-10 premium-banner rounded-2xl p-6 sm:p-12 text-center relative overflow-hidden">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white opacity-10"></div>
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-48 h-48 rounded-full bg-white opacity-5"></div>
      <div className="relative z-10">
        <div className="flex justify-center sm:justify-start mb-6">
          <Link to="/student" className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
            Dashboard
          </Link>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-unbounded font-extrabold text-white leading-tight mb-2 tracking-tight">
          Class <span className="text-theme-lt">Tests</span>
        </h1>
        <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4">Download test papers for Batch: <strong className="text-white">{studentStandard}</strong></p>
      </div>
    </header>

    <div className="glass-card p-6 sm:p-10 rounded-2xl mb-10">
      
      <div className="mb-10">
        <p className="text-xs font-mono font-bold uppercase tracking-widest text-theme-fdd mb-4 border-b border-theme-bd pb-2">Filter by Subject</p>
        <div className="flex flex-wrap gap-3" id="subject-filters">
           
        </div>
      </div>

      
      <div id="tests-area">
        {(tests.length===0) ? (<>
        <div className="text-center py-16 border-2 border-dashed border-theme-bd rounded-2xl">
          <div className="text-5xl mb-4 drop-shadow-md"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{opacity: "0.4"}}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></div>
          <h3 className="text-lg font-unbounded font-bold text-theme-fg">No Tests Found</h3>
          <p className="mt-2 text-theme-fdd font-mono text-xs uppercase tracking-widest">No tests available for <strong>{subject==='overall' ? ('Batch ' + studentStandard) : subject}</strong> yet.</p>
        </div>
        </>) : (<>
        <div className="space-y-5">
          {tests.map((test, _i) => {  return (<Fragment key={_i}>
          <div className="test-card p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            
            <div className="flex items-center gap-5 min-w-0">
              <div className="flex-shrink-0 w-14 h-14 flex items-center justify-center rounded-2xl icon-wrapper shadow-inner">
                <svg className="w-7 h-7 text-theme-pt drop-shadow-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
              </div>
              <div className="min-w-0">
                <h4 className="text-xl font-unbounded font-extrabold text-theme-fg truncate">{test.testName}</h4>
                <div className="flex flex-wrap items-center gap-3 mt-2">
                  <span className="text-[12px] font-mono font-bold px-3 py-1 rounded-full bg-theme-p/10 text-theme-pt border border-theme-p/30 uppercase tracking-widest">{test.subject}</span>
                  {(test.topic) ? (<><span className="text-xs font-mono text-theme-fd uppercase tracking-wide">TOPIC: <span className="font-bold text-theme-fg">{test.topic}</span></span></>) : null}
                  <span className="text-xs font-mono text-theme-fd uppercase tracking-wide">• <span className="font-bold text-theme-fg">{test.totalMarks}</span> MARKS</span>
                  {(test.testDate) ? (<>
                  <span className="text-[12px] font-mono font-bold px-3 py-1 rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/30 uppercase tracking-widest">
                    {formatDate(test.testDate, {day:'numeric', month:'short', year:'numeric'}).toUpperCase()}
                  </span>
                  </>) : null}
                </div>
              </div>
            </div>
            
            <div className="flex-shrink-0 w-full sm:w-auto mt-4 sm:mt-0">
              <div className="flex flex-col gap-2 w-full sm:w-auto">
                {test.locked ? (<div className="text-center text-xs font-mono font-bold uppercase tracking-wider text-theme-fdd border border-theme-bd rounded-xl py-3 px-6" role="status">Paper opens {new Date(test.unlocksAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}</div>) : (<>
                <a href={`/public/test/${test._id}/${test.sig}`} className="btn-primary w-full text-xs py-3 px-6 shadow-lg text-center" target="_blank">
                  <svg className="w-4 h-4 mr-2 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                  View Paper
                </a>
                <button type="button" onClick={(event) => { copyToClipboard(window.location.origin + `/public/test/${test._id}/${test.sig}`) }} className="btn-outline-purple w-full text-xs py-2 px-6 shadow-sm flex items-center justify-center gap-2" title="Copy Public Link">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"/></svg>
                  Copy Link
                </button>
                </>)}
              </div>
            </div>
          </div>
          </Fragment>); })}
        </div>
        </>)}
      </div>
    </div>
  </div>

  

    </div>
  );
}

export default studentPage(TakeTest, "/student-web/take-test");
