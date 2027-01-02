import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Scores.css";
import legacyScript from "./scores.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Scores(props) {
  const { batches, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-scores text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Manage <span style={{color: "var(--pt)"}}>Scores</span></h1>
              <p className="dash-sub">Teacher area · Student marks</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              <Link to="/staff/scores/bulk" className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">Bulk Marks</Link>
            </div>
          </header>

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{batches.length}</div>
              <div className="stat-label">Active Batches</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}} id="metric-total-tests">—</div>
              <div className="stat-label">Total Graded Tests</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--lt)"}}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--lt)"}} id="metric-average-score">—</div>
              <div className="stat-label">Average Score</div>
            </div>
          </div>

          
          <div className="stat-card p-6 sm:p-8 mb-10">
            <h3 className="text-sm font-bold uppercase tracking-wider font-mono text-theme-pt mb-6 flex items-center gap-2">
              <span></span> Record / Update Test Scores
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-theme-bgc/50 p-5 rounded-2xl border border-theme-bd mb-8">
              <div>
                <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Select Batch</label>
                <select id="standard-filter" className="w-full px-4 py-3 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer">
                  <option value="">Select Batch...</option>
                  {(typeof batches !== 'undefined' && batches.length > 0) ? (<>
                    {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                      <option value={String((batch._id) ?? "")}>{batch.name}</option>
                    </Fragment>); })}
                  </>) : null}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Select Test</label>
                <select id="test-filter" className="w-full px-4 py-3 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed" disabled>
                  <option value="">Select Test...</option>
                </select>
              </div>
            </div>

            
            <div id="student-list-container" className="hidden animate-fade-in">
              
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <button type="button" id="bulk-paste-toggle" className="px-3 py-2 text-xs font-bold rounded-lg border border-theme-b text-theme-pt hover:bg-theme-bgch/50 uppercase tracking-wider font-mono" aria-expanded="false" aria-controls="bulk-paste-panel">Paste or import marks</button>
                <button type="button" id="bulk-template" className="px-3 py-2 text-xs font-bold rounded-lg border border-theme-b text-theme-fdd hover:bg-theme-bgch/50 uppercase tracking-wider font-mono">Download template (CSV)</button>
                <label className="px-3 py-2 text-xs font-bold rounded-lg border border-theme-b text-theme-fdd hover:bg-theme-bgch/50 uppercase tracking-wider font-mono cursor-pointer">Upload CSV
                  <input type="file" id="bulk-file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" />
                </label>
                <button type="button" id="bulk-clear-all" className="px-3 py-2 text-xs font-bold rounded-lg border border-theme-b text-brand-red hover:bg-theme-bgch/50 uppercase tracking-wider font-mono">Clear all marks</button>
              </div>
              <div id="bulk-paste-panel" className="hidden mb-4 p-4 rounded-xl border border-theme-b bg-theme-bgc">
                <p className="text-xs text-theme-fdd mb-2">Copy two columns from Excel or Google Sheets and paste here: <strong>Student ID (or exact name)</strong> then <strong>marks</strong>. Write <code>AB</code> for absent; a blank mark leaves the current mark unchanged. A header row is fine.</p>
                <textarea id="bulk-paste-text" rows="6" className="w-full px-3 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg font-mono text-sm" placeholder="TH001&#9;18&#10;TH002&#9;AB&#10;TH003&#9;21.5" aria-label="Pasted marks"></textarea>
                <div className="mt-2 flex gap-2">
                  <button type="button" id="bulk-apply" className="btn-solid-purple text-xs px-4 py-2">Fill the table</button>
                  <button type="button" id="bulk-cancel" className="px-3 py-2 text-xs font-bold rounded-lg border border-theme-b text-theme-fdd uppercase tracking-wider font-mono">Cancel</button>
                </div>
              </div>
              <div id="bulk-report" className="hidden mb-4 p-3 rounded-lg text-xs font-semibold border border-theme-b" role="status" aria-live="polite"></div>

              <div className="overflow-x-auto rounded-xl border border-theme-b bg-theme-bgc mb-6">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="text-left font-mono">Student ID</th>
                      <th className="text-left font-mono">Student Name</th>
                      <th className="text-center font-mono w-44">Score Obtained</th>
                    </tr>
                  </thead>
                  <tbody id="student-score-list"></tbody>
                </table>
              </div>
              
              <div className="flex flex-col sm:flex-row justify-end gap-3">
                <button id="notify-scores-btn" type="button" className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-theme-b text-theme-fg font-bold text-sm hover:bg-theme-bgch/50" title="Emails each student their mark. Save first.">
                  <span>Email marks to students</span>
                </button>
                <button id="save-scores-btn" className="btn-solid-purple w-full sm:w-auto flex items-center justify-center gap-2 shadow-lg">
                  <span>Save Test Scores ✓</span>
                </button>
              </div>
            </div>

            <div id="message-box" className="mt-4 p-3 rounded-lg text-center hidden text-xs font-semibold"></div>
          </div>

          
          <div id="all-scores-container" className="stat-card p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-2 gap-4">
              <h2 className="text-lg font-bold uppercase tracking-tight font-unbounded text-theme-pt">All marks together</h2>
              <button onClick={(event) => { window.__web('/teacher/scores/print') }} className="btn-solid-purple flex items-center gap-2 text-xs py-2 px-4 whitespace-nowrap">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                Print Report
              </button>
            </div>
            <p className="text-xs text-theme-fdd mb-8">Consolidated matrix of all tests and student percentages for this academic session.</p>
            <div id="classwise-tables" className="space-y-12"></div>
          </div>

        </div>
      </main>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(Scores, "/staff/scores");
