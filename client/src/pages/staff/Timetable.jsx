import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Timetable.css";
import legacyScript from "./timetable.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Timetable(props) {
  const { batches, error, groupedByStudent, groupedEntriesByStandard, selectedBatch, success, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  const getBatchOrderValue = (name) => { if (!name) return 999; const lowerName = name.toLowerCase(); if (lowerName.includes("pre") || lowerName.includes("kg")) return 0; const match = lowerName.match(/^(\d+)/); if (match) return parseInt(match[1]); return 100; };
  const standards = Object.keys(groupedEntriesByStandard).sort((a, b) => getBatchOrderValue(a) - getBatchOrderValue(b));
  let totalExams = 0;
  let upcomingExams = 0;
  let todayDate = new Date();
  standards.forEach(std => { groupedEntriesByStandard[std].forEach(group => { totalExams += group.ids.length; if (new Date(group.examDate) >= todayDate) { upcomingExams += group.ids.length; } }); });
  const studentBatches = Object.keys(groupedByStudent);
  return (
    <div className={`pg-timetable text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
          
          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Exam <span style={{color: "var(--pt)"}}>Timetable</span></h1>
              <p className="dash-sub">Teacher area · Test timetable</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              
              <form method="GET" action="/teacher/timetable" id="filter-form-select" className="max-w-full min-w-0">
                <select name="batchId" style={{ width: "min(22rem, calc(100vw - 3rem))", textOverflow: "ellipsis" }} onChange={(event) => { document.getElementById('filter-form-select').submit() }} className="px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer">
                  <option value="" disabled selected>Filter Batch</option>
                  {(typeof batches !== 'undefined' && batches.length > 0) ? (<>
                    {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                      <option value={String((batch._id) ?? "")} selected={!!(typeof selectedBatch !== 'undefined' && selectedBatch == batch._id.toString())}>{batch.name} ({batch.academicYear})</option>
                    </Fragment>); })}
                  </>) : null}
                </select>
              </form>
              
              <button onClick={(event) => { openAddModal() }} className="btn-solid-purple flex items-center gap-2 shadow-lg">
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4"/></svg>
                Add Exams
              </button>
            </div>
          </header>

          
          {(success) ? (<>
          <div id="toast-success" className="mb-6 flex items-center gap-3 bg-[var(--gg)] border border-[var(--gt)]/20 text-brand-green rounded-xl px-5 py-3 shadow-md text-xs font-semibold">
            <span>✓</span> {success}
          </div>
          </>) : null}
          {(error) ? (<>
          <div id="toast-error" className="mb-6 flex items-center gap-3 bg-[var(--rg)] border border-[var(--rt)]/20 text-brand-red rounded-xl px-5 py-3 shadow-md text-xs font-semibold">
            <span>✗</span> {error}
          </div>
          </>) : null}

          

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{totalExams}</div>
              <div className="stat-label">Total Scheduled</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{upcomingExams}</div>
              <div className="stat-label">Upcoming Exams</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--lt)"}}><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--lt)"}}>{standards.length}</div>
              <div className="stat-label">Active Batches</div>
            </div>
          </div>

          
          <div className="stat-card p-1.5 mb-8 flex gap-2 items-center w-fit">
            <button id="tab-schedule-btn" onClick={(event) => { switchMainTab('schedule') }}
              className="main-tab-btn active px-6 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 transition-all">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              Schedule View
            </button>
            <button id="tab-student-btn" onClick={(event) => { switchMainTab('student') }}
              className="main-tab-btn px-6 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-2 transition-all">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
              By Student
            </button>
          </div>

          
          <div id="tab-schedule">

          
          <div className="stat-card p-4 mb-8 flex flex-wrap gap-2 items-center">
            {['All','Unit Test 1','Unit Test 2','Semester 1','Semester 2','Class Test'].map((t, i) => {  return (<Fragment key={i}>
            <button onClick={(event) => { filterExams((t)) }} 
              className={`tab-filter border transition-all ${i===0 ? 'bg-purple-500/10 text-theme-pt border-purple-500/20' : 'bg-transparent text-theme-fdd border-theme-b hover:bg-theme-bgch hover:text-theme-fg'}`}
              data-type={String((t) ?? "")}>{t === 'All' ? 'All Exams' : t}</button>
            </Fragment>); })}
          </div>

          
          <div className="stat-card p-6 sm:p-8 mb-10">
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
              <h2 className="text-md font-bold tracking-tight text-theme-fg uppercase font-mono" style={{fontFamily: "'Space Mono', monospace"}}>Exam Schedule</h2>
              <div className="relative w-full sm:w-72">
                <input type="text" id="exam-search" placeholder="Search subject or batch..." className="w-full pl-10 pr-4 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none font-semibold text-xs" />
                <svg className="w-4 h-4 text-theme-fdd absolute left-3.5 top-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
              </div>
            </div>

            {(standards.length === 0) ? (<>
            <div className="p-12 text-center text-theme-fdd border border-theme-b rounded-xl bg-theme-bgc/20">
              <p className="text-3xl mb-2"></p>
              <p className="font-semibold text-sm">No Exam Entries Yet</p>
              <p className="text-xs mt-1 text-theme-fdd/70">Click "+ Add Exams" in the header to schedule portions.</p>
            </div>
            </>) : (<>
            {standards.map((std, _i) => {  return (<Fragment key={_i}>
              <div className="mb-10 last:mb-0" data-standard-section={String((std) ?? "")}>
                
                <div className="flex items-center gap-3 mb-4 pl-1">
                  <div className="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
                  <h3 className="text-md font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Batch: <span style={{color: "var(--pt)"}}>{std}</span></h3>
                  <div className="flex-grow h-px bg-theme-bd ml-2"></div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-theme-b bg-theme-bgc mb-6">
                  <table className="data-table" id={`timetable-table-${std.replace(/\s+/g, '-')}`}>
                    <thead>
                      <tr>
                        <th className="text-left font-mono">Subject</th>
                        <th className="text-left font-mono">Exam Type</th>
                        <th className="text-left font-mono">Date</th>
                        <th className="text-left font-mono">Chapters / Portions</th>
                        <th className="text-left font-mono">Added By</th>
                        <th className="text-center font-mono w-28">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupedEntriesByStandard[std].map((group, _i) => { const typeMap = { 'Unit Test 1':'badge-ut1','Unit Test 2':'badge-ut2','Semester 1':'badge-sem1','Semester 2':'badge-sem2','Class Test':'badge-ct' }; const badgeClass = typeMap[group.examType] || 'badge-ct'; const formattedDate = formatDate(group.examDate, {day:'numeric',month:'short',year:'numeric'}); const inputDate = new Date(group.examDate).toISOString().split('T')[0]; const isPast = new Date(group.examDate) < new Date(); return (<Fragment key={_i}>
                      <tr className={`exam-row ${isPast ? 'opacity-50' : ''} hover:bg-theme-bgch/40 border-b border-theme-bd transition-all`} data-type={String((group.examType) ?? "")}>
                        <td className="px-4 py-3 font-black text-theme-fg search-subject">{group.subject}</td>
                        <td className="px-4 py-3"><span className={`inline-block px-2 py-0.5 rounded text-[12px] font-extrabold uppercase tracking-wider ${badgeClass}`}>{group.examType}</span></td>
                        <td className={`px-4 py-3 font-semibold ${isPast ? 'text-theme-fdd' : 'text-theme-pt'}`}>
                          {formattedDate}{(isPast) ? (<> <span className="text-[12px] font-normal opacity-75">(Past)</span></>) : null}
                        </td>
                        <td className="px-4 py-3 text-theme-fdd text-xs font-semibold">{group.chapters}</td>
                        <td className="px-4 py-3">
                          <span className={`text-[12px] font-bold uppercase tracking-wider ${group.isTeacherAdded ? 'text-brand-purple' : 'text-brand-lime'}`}>
                            {group.isTeacherAdded ? 'Teacher' : '' + group.studentNames.join(', ')}
                          </span>
                          {(group.ids.length > 1) ? (<>
                          <div className="mt-1"><span className="text-[12px] bg-theme-bg2 text-theme-fdd px-1.5 py-0.5 rounded-md font-bold font-mono">{group.ids.length} students</span></div>
                          </>) : null}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={(event) => { openEditModal(event.currentTarget) }}
                              data-id={String((group.ids.join(',')) ?? "")}
                              data-standard={String((group.batchId) ?? "")}
                              data-examtype={String((group.examType) ?? "")}
                              data-subject={String((group.subject) ?? "")}
                              data-date={String((inputDate) ?? "")}
                              data-chapters={String((group.chapters) ?? "")}
                              className="btn-outline-purple py-1 px-2.5 text-[12px] font-bold uppercase tracking-wider font-mono flex items-center gap-1">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"/></svg> Edit
                            </button>
                            <form method="POST" action={`/teacher/timetable/delete/${group.ids.join(',')}`} data-confirm={`Delete the ${group.subject} exam layout? This cannot be undone.`}>
                              
                              <button type="submit" className="flex-shrink-0 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[12px] font-bold font-mono uppercase text-brand-red bg-[var(--rg)] border border-[var(--rt)]/20 hover:bg-[var(--rt)]/20 transition-all">
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                              </button>
                            </form>
                          </div>
                        </td>
                      </tr>
                      </Fragment>); })}
                    </tbody>
                  </table>
                </div>
              </div>
            </Fragment>); })}
            <div id="no-results-msg" className="hidden p-6 text-center text-theme-fdd bg-theme-bgc/20 border border-theme-b rounded-xl italic text-xs font-semibold">No entries found for this search.</div>
            </>)}
          </div>

          </div>

          
          <div id="tab-student" className="hidden">
            
            {(studentBatches.length === 0) ? (<>
            <div className="stat-card p-12 text-center text-theme-fdd">
              <svg className="w-12 h-12 mx-auto mb-4 opacity-30" fill="none" stroke="currentColor" strokeWidth="1.2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
              <p className="font-semibold text-sm">No Student-Added Exams Yet</p>
              <p className="text-xs mt-1 opacity-70">Once students add exams, they will appear here grouped by batch and student.</p>
            </div>
            </>) : (<>
            {studentBatches.map((bName, _i) => {  return (<Fragment key={_i}>
              <div className="stat-card p-6 mb-6">
                
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-2.5 h-7 bg-[var(--p)] rounded-full shadow-sm"></div>
                  <h3 className="text-base font-extrabold" style={{fontFamily: "'Unbounded',sans-serif", color: "var(--pt)"}}>
                    {bName}
                  </h3>
                  <div className="flex-grow h-px bg-theme-bd ml-1"></div>
                  <span className="text-[12px] font-mono font-bold uppercase tracking-widest text-theme-fdd bg-theme-bgc border border-theme-b px-3 py-1 rounded-full">
                    {Object.keys(groupedByStudent[bName]).length} student{Object.keys(groupedByStudent[bName]).length !== 1 ? 's' : ''}
                  </span>
                </div>

                
                <div className="space-y-3">
                {Object.keys(groupedByStudent[bName]).map((sName, sIdx) => { const sExams = groupedByStudent[bName][sName]; const cardId = 'student-card-' + bName.replace(/\s+/g,'-') + '-' + sIdx; return (<Fragment key={sIdx}>
                  <div className="border border-theme-b rounded-xl overflow-hidden bg-theme-bg hover:border-[var(--p)]/40 transition-all">
                    
                    <button type="button" onClick={(event) => { toggleStudentCard((cardId)) }}
                      className="w-full flex items-center justify-between px-5 py-4 text-left gap-4 transition-all hover:bg-theme-bgch/50">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[var(--p)]/10 border border-[var(--p)]/20 flex items-center justify-center flex-shrink-0">
                          <svg className="w-4 h-4" style={{color: "var(--pt)"}} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                        </div>
                        <div>
                          <p className="font-bold text-sm text-theme-fg">{sName}</p>
                          <p className="text-[12px] font-mono text-theme-fdd uppercase tracking-wider">{sExams.length} exam{sExams.length !== 1 ? 's' : ''} scheduled</p>
                        </div>
                      </div>
                      <svg id={`${cardId}-icon`} className="w-4 h-4 text-theme-fdd transition-transform duration-200 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
                    </button>

                    
                    <div id={String((cardId) ?? "")} className="hidden border-t border-theme-b">
                      <div className="p-4 space-y-2">
                        {sExams.map((exam, _i) => { const typeMap2 = { 'Unit Test 1':'badge-ut1','Unit Test 2':'badge-ut2','Semester 1':'badge-sem1','Semester 2':'badge-sem2','Class Test':'badge-ct' }; const bClass = typeMap2[exam.examType] || 'badge-ct'; const fDate = formatDate(exam.examDate, {day:'numeric',month:'short',year:'numeric'}); const isPast2 = new Date(exam.examDate) < new Date(); return (<Fragment key={_i}>
                        <div className={`flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl bg-theme-bgc border border-theme-bd ${isPast2 ? 'opacity-50' : ''} hover:border-[var(--p)]/30 transition-all`}>
                          <span className={`inline-block px-2 py-0.5 rounded text-[12px] font-extrabold uppercase tracking-wider ${bClass}`}>{exam.examType}</span>
                          <span className="font-black text-sm text-theme-fg flex-1">{exam.subject}</span>
                          <span className={`text-xs font-semibold ${isPast2 ? 'text-theme-fdd' : 'text-theme-pt'}`}>
                            📅 {fDate}{isPast2 ? ' (Past)' : ''}
                          </span>
                          {(exam.chapters && exam.chapters !== 'All') ? (<>
                          <span className="text-[12px] text-theme-fdd font-mono w-full mt-1 pl-1">📖 {exam.chapters}</span>
                          </>) : null}
                        </div>
                        </Fragment>); })}
                      </div>
                    </div>
                  </div>
                </Fragment>); })}
                </div>
              </div>
            </Fragment>); })}
            </>)}
          </div>

        </div>
      </main>
    </div>
  </div>


  
  <div className="modal-overlay" id="add-modal">
    <div className="modal-box">
      
      <div className="modal-header">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></span>
              <h2 className="text-xl font-extrabold tracking-tight">Schedule Exams</h2>
            </div>
            <p className="text-purple-200 text-xs font-semibold">Add multiple subjects at once for any batch &amp; exam type</p>
          </div>
          <button onClick={(event) => { closeModal('add-modal') }} className="text-white/60 hover:text-white text-3xl font-light leading-none" aria-label="Close">&times;</button>
        </div>
      </div>
      
      <div className="modal-body">
        <form method="POST" action="/teacher/timetable/bulk" id="add-form-teacher" onSubmit={(event) => { if (!(validateTeacherForm())) event.preventDefault() }}>
          
          
          <div className="mb-5">
            <label htmlFor="add-standard" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">① Select Batch</label>
            <select id="add-standard" name="standard" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer" required onChange={(event) => { handleAddBatchChange(event.currentTarget) }}>
              <option value="" disabled selected>Select Batch...</option>
              {(typeof batches !== 'undefined' && batches.length > 0) ? (<>
                {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                  <option value={String((batch._id) ?? "")}>{batch.name} ({batch.academicYear})</option>
                </Fragment>); })}
              </>) : null}
            </select>
          </div>

          
          <div className="mb-6">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-3 font-mono">② Exam Type</label>
            <div className="flex flex-wrap gap-2" id="etype-pills">
              {[['Unit Test 1','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"/></svg>'],['Unit Test 2','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>'],['Semester 1','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>'],['Semester 2','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>'],['Class Test','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/></svg>']].map(([t,icon], _i) => {  return (<Fragment key={_i}>
              <button type="button" className="etype-pill" data-val={String((t) ?? "")} onClick={(event) => { selectEtype(event.currentTarget) }}><span dangerouslySetInnerHTML={{__html: icon}} /> {t}</button>
              </Fragment>); })}
            </div>
            <input type="hidden" name="examType" id="hidden-examType" />
          </div>

          
          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-3 font-mono">③ Subjects &amp; Dates</label>
            <div id="subject-rows" className="space-y-2.5"></div>
            <div className="add-row-btn mt-3" onClick={(event) => { addSubjectRow() }}>＋ Add another subject</div>
          </div>

          <button type="submit" className="btn-glow mt-7">Save All Exams ✓</button>
        </form>
      </div>
    </div>
  </div>

  
  <div className="modal-overlay" id="edit-modal">
    <div className="modal-box">
      
      <div className="modal-header">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"/></svg></span>
              <h2 className="text-lg font-extrabold tracking-tight">Edit Exam Entry</h2>
            </div>
            <p className="text-purple-200 text-xs font-semibold">Modify portions or exam details</p>
          </div>
          <button onClick={(event) => { closeModal('edit-modal') }} className="text-white/60 hover:text-white text-3xl font-light leading-none" aria-label="Close">&times;</button>
        </div>
      </div>

      <div className="modal-body space-y-5">
        <form method="POST" id="edit-form" className="space-y-5">
          
          
          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Batch</label>
            <select name="standard" id="edit-standard" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer" required onChange={(event) => { handleEditBatchChange(event.currentTarget) }}>
              <option value="" disabled selected>Select Batch...</option>
              {(typeof batches !== 'undefined' && batches.length > 0) ? (<>
                {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                  <option value={String((batch._id) ?? "")}>{batch.name} ({batch.academicYear})</option>
                </Fragment>); })}
              </>) : null}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Exam Type</label>
            <select name="examType" id="edit-examType" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer" required>
              <option value="" disabled selected>Select Exam Type...</option>
              <option value="Unit Test 1">Unit Test 1</option>
              <option value="Unit Test 2">Unit Test 2</option>
              <option value="Semester 1">Semester 1</option>
              <option value="Semester 2">Semester 2</option>
              <option value="Class Test">Class Test</option>
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Subject</label>
            <select name="subject" id="edit-subject" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer" required>
              <option value="" disabled selected>Select Subject...</option>
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Exam Date</label>
            <input type="date" data-ay="1" name="examDate" id="edit-examDate" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none font-semibold text-sm" required />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Chapters / Portions</label>
            <textarea id="edit-chapters" name="chapters" rows="2" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none font-semibold text-sm" required></textarea>
          </div>

          <button type="submit" className="btn-glow mt-4">Update Exam ✓</button>
        </form>
      </div>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(Timetable, "/staff/timetable");
