import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Syllabus.css";
import legacyScript from "./syllabus.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Syllabus(props) {
  const { batches, selectedBatchId, selectedBatchName, studentProgressMap, syllabusMap, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-syllabus text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Syllabus <span style={{color: "var(--pt)"}}>Tracker</span></h1>
              <p className="dash-sub">Master Chapter Completion</p>
            </div>
            
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-theme-bgc p-4 rounded-2xl border border-theme-bd shadow-sm flex-1">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
                <span className="text-xs font-mono font-bold uppercase text-theme-fdd px-2">Select Batch:</span>
                <select className="px-4 py-3 rounded-xl text-sm font-bold font-mono bg-theme-bg2 text-theme-fg border border-theme-bd outline-none cursor-pointer w-full" onChange={(event) => { window.__go('?batchId=' + event.currentTarget.value) }}>
                  <option value="all" selected={!!(selectedBatchId === 'all')}>All Batches</option>
                  {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                    <option value={String((batch._id) ?? "")} selected={!!(selectedBatchId === batch._id.toString())}>{batch.name}</option>
                  </Fragment>); })}
                </select>
              </div>
              
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
                <span className="text-xs font-mono font-bold uppercase text-theme-fdd px-2">Select Subject:</span>
                <select id="subjectFilter" className="px-4 py-3 rounded-xl text-sm font-bold font-mono bg-theme-bg2 text-theme-fg border border-theme-bd outline-none cursor-pointer w-full" onChange={(event) => { filterSubjects(event.currentTarget.value) }}>
                  <option value="all">All Subjects</option>
                </select>
              </div>
            </div>
          </header>

          {(batches.length === 0) ? (<>
            <div className="stat-card flex flex-col items-center justify-center p-12 text-center">
              <div className="w-16 h-16 rounded-full bg-theme-bg2 border border-theme-bd flex items-center justify-center mb-4 text-theme-fdd">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
              </div>
              <h3 className="text-xl font-bold font-mono uppercase tracking-wider mb-2">No Active Batches</h3>
              <p className="text-sm text-theme-fdd">Create a batch first to start tracking syllabus.</p>
            </div>
          </>) : (selectedBatchId) ? (<>
            
            <div className="mb-6 flex gap-4 text-xs font-mono font-bold text-theme-fdd uppercase">
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-theme-bg2 border border-theme-bd"></div> Incomplete (Default)</div>
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-emerald-500"></div> Completed (double-click, or tap on a phone)</div>
            </div>

            
            <div id="subjects-container" className="space-y-10" data-syllabus={String((JSON.stringify(syllabusMap)) ?? "")} data-student-progress={String((JSON.stringify(studentProgressMap)) ?? "")} data-batch-name={String((selectedBatchName) ?? "")} data-batch-id={String((selectedBatchId) ?? "")} data-batches={`${JSON.stringify(batches.map(b => ({ id: b._id, name: b.name })))}`}></div>

            
          </>) : null}
          
        </div>
      </main>
    </div>
  </div>

    </div>
  );
}

export default staffPage(Syllabus, "/staff/syllabus");
