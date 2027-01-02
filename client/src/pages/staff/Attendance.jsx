import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Attendance.css";
import legacyScript from "./attendance.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Attendance(props) {
  const { attendance, students, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  const batchNames = new Set();
  students.forEach(s => { if (s.batch && s.batch.name) { batchNames.add(s.batch.name); } });
  const months = [ "January" , "February" , "March" , "April" , "May" , "June" , "July" , "August" , "September" , "October" , "November" , "December" ];
  const currentYear = new Date().getFullYear();
  return (
    <div className={`pg-attendance text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
          
          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Manage <span style={{color: "var(--pt)"}}>Attendance</span></h1>
              <p className="dash-sub">Teacher area · Daily attendance</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              <button id="send-attendance-emails-btn" className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                 Email Monthly Report
              </button>
              <button onClick={(event) => { window.__go('/teacher/detailed_attendance') }} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                Detailed view
              </button>
              <button onClick={(event) => { window.__go('/teacher/bulk_attendance') }} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                 Bulk Attendance
              </button>
            </div>
          </header>

          

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 7a4 4 0 110-8 4 4 0 010 8zm12 5H18M21 9H19m2 6H19"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{students.length}</div>
              <div className="stat-label">Total Enrolled</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{batchNames.size}</div>
              <div className="stat-label">Active Batches</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--lt)"}}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--lt)"}} id="metric-saved-days">—</div>
              <div className="stat-label">Recorded Days</div>
            </div>
          </div>

          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-10">
            
            
            <div className="lg:col-span-5 space-y-8">
              
              
              <div className="stat-card p-6 sm:p-8">
                <div className="flex items-center justify-between mb-6">
                  <button id="prev-month" className="p-2 rounded-xl border border-theme-b hover:bg-theme-bgch text-theme-fg transition-all font-bold text-sm">
                    &larr;
                  </button>
                  <h2 id="month-year" className="text-sm font-bold tracking-tight text-theme-fg uppercase font-mono" style={{fontFamily: "'Space Mono', monospace"}}></h2>
                  <button id="next-month" className="p-2 rounded-xl border border-theme-b hover:bg-theme-bgch text-theme-fg transition-all font-bold text-sm">
                    &rarr;
                  </button>
                </div>

                <div className="calendar-grid font-bold text-[12px] font-mono text-theme-fdd uppercase tracking-wider mb-4">
                  <div>Sun</div>
                  <div>Mon</div>
                  <div>Tue</div>
                  <div>Wed</div>
                  <div>Thu</div>
                  <div>Fri</div>
                  <div>Sat</div>
                </div>

                <div id="calendar-body" className="calendar-grid"></div>

                <div className="border-t border-theme-bd my-6"></div>

                
                <h3 className="text-[12px] font-bold uppercase tracking-widest font-mono text-theme-pt mb-4">Legend</h3>
                <div className="grid grid-cols-2 gap-3 text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg day-present flex items-center justify-center text-[12px] font-black">P</span>
                    <span className="text-theme-fd">Present</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg day-absent flex items-center justify-center text-[12px] font-black">A</span>
                    <span className="text-theme-fd">Absent</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg day-holiday flex items-center justify-center text-[12px] font-black">H</span>
                    <span className="text-theme-fd">Holiday</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-md border-2 border-theme-p"></span>
                    <span className="text-theme-fd">Selected Day</span>
                  </div>
                </div>
              </div>

              
              <div className="stat-card p-6 sm:p-8">
                <h3 className="text-sm font-bold uppercase tracking-wider font-mono text-theme-pt mb-6 flex items-center gap-2">
                  <span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{display: "inline-block", verticalAlign: "middle"}}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></span> Monthly Defaulter Checker
                </h3>

                <form id="defaulterForm" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="month" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Select Month</label>
                    <select id="month" name="month" className="w-full px-4 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer">
                      {(() => { const __r = []; for (let m = 1; m <= 12; m++) __r.push(m); return __r; })().map((m, _i) => { const val = m.toString().padStart(2, "0"); const name = months[m - 1]; return (<Fragment key={_i}>
                      <option value={String((val) ?? "")}>{name}</option>
                      </Fragment>); })}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="year" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Select Year</label>
                    <select id="year" name="year" className="w-full px-4 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer">
                      {(() => { const __r = []; for (let y = currentYear; y >= currentYear - 5; y--) __r.push(y); return __r; })().map((y, _i) => {  return (<Fragment key={_i}>
                      <option value={String((y) ?? "")}>{y}</option>
                      </Fragment>); })}
                    </select>
                  </div>

                  <div className="sm:col-span-2 mt-2">
                    <button type="submit" className="btn-solid-purple w-full py-3 shadow-lg">
                      Show Defaulters ✓
                    </button>
                  </div>
                </form>
              </div>

            </div>

            
            <div className="lg:col-span-7" id="attendance-table-container">
              <div className="stat-card p-6 sm:p-8 min-h-[500px] flex flex-col">
                
                
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
                  <div className="flex items-center gap-2">
                    <button id="prev-day" className="p-2 rounded-xl border border-theme-b hover:bg-theme-bgch text-theme-fg transition-all font-bold text-sm">
                      &larr;
                    </button>
                    <h3 className="text-sm font-bold tracking-tight text-theme-fg uppercase font-mono" style={{fontFamily: "'Space Mono', monospace"}}>
                      Date: <span id="current-date-display" style={{color: "var(--pt)"}}></span>
                    </h3>
                    <button id="next-day" className="p-2 rounded-xl border border-theme-b hover:bg-theme-bgch text-theme-fg transition-all font-bold text-sm">
                      &rarr;
                    </button>
                  </div>

                  
                  <div className="flex gap-2">
                    <button id="mark-all-p" className="px-3 py-1.5 text-[12px] font-bold rounded-lg bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20 hover:bg-[var(--gt)]/20 transition-all font-mono uppercase">All P</button>
                    <button id="mark-all-a" className="px-3 py-1.5 text-[12px] font-bold rounded-lg bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20 hover:bg-[var(--rt)]/20 transition-all font-mono uppercase">All A</button>
                    <button id="mark-all-h" className="px-3 py-1.5 text-[12px] font-bold rounded-lg bg-[var(--pg2)] text-brand-purple border border-[var(--pt)]/20 hover:bg-[var(--pt)]/20 transition-all font-mono uppercase">All H</button>
                  </div>
                </div>

                
                <div className="flex flex-wrap items-center gap-3 mb-5">
                  <div className="flex items-center gap-2">
                    <label className="text-[12px] font-bold text-theme-fdd uppercase tracking-widest font-mono">Batch:</label>
                    <select id="filter-batch" className="px-3 py-1.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p outline-none text-xs font-semibold font-mono cursor-pointer">
                      <option value="all">All Batches</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-[12px] font-bold text-theme-fdd uppercase tracking-widest font-mono">Session:</label>
                    <select id="filter-session" className="px-3 py-1.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p outline-none text-xs font-semibold font-mono cursor-pointer">
                      <option value="all">All Sessions</option>
                    </select>
                  </div>
                </div>

                
                <div className="flex-1 overflow-x-auto rounded-xl border border-theme-b bg-theme-bgc mb-6">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th className="text-left font-mono">Student Name</th>
                        <th className="text-left font-mono">Student ID</th>
                        <th className="text-center font-mono w-40">Status</th>
                      </tr>
                    </thead>
                    <tbody id="student-attendance-list"></tbody>
                  </table>
                </div>

                
                <div className="flex justify-end gap-3 flex-wrap">
                  <button id="copy-attendance-btn" className="btn-outline-purple flex items-center justify-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                    <span>📋 Copy Absentees (WhatsApp)</span>
                  </button>
                  <button id="save-attendance-btn" className="btn-solid-purple w-full sm:w-auto flex items-center justify-center gap-2 shadow-lg">
                    <span>Save Daily Attendance ✓</span>
                  </button>
                </div>
              </div>
            </div>

          </div>

        </div>
      </main>
    </div>
  </div>

  <div id="message-box" className="fixed bottom-10 right-10 z-[100] p-4 rounded-lg shadow-xl text-center font-bold max-w-sm transition-all duration-300 hidden"></div>

  <div id="students-data"  style={{display: "none"}}>
    <span dangerouslySetInnerHTML={{__html: safeJson(students || [])}} />
  </div>

  <div id="attendance-data"  style={{display: "none"}}>
    <span dangerouslySetInnerHTML={{__html: safeJson(attendance || {})}} />
  </div>

  

    </div>
  );
}

export default staffPage(Attendance, "/staff/attendance");
