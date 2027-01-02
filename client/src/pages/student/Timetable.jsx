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
import "./Timetable.css";
import legacyScript from "./timetable.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Timetable(props) {
  const { entries, error, student, success } = props.data;
  useLegacyPage({
    script: legacyScript, reload: props.reload,
    globals: {
      __studentBatchName: student.batch ? student.batch.name : '',
      __ttOcr: async (fd) => { try { const data = await api.post('/student-web/timetable/ocr', fd); return { ok: true, json: async () => data }; } catch (err) { return { ok: true, json: async () => ({ success: false }) }; } },
    },
  });
  
  const nav = useNavigate();
  const { logout } = useAuth();
  const doLogout = async () => { if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login"); };
  return (
    <div className={`pg-timetable text-theme-fg wrap`} style={{}}>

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
          Exam <span className="text-theme-lt">Timetable</span>
        </h1>
        <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4">Batch: <strong className="text-white">{student.batch ? student.batch.name : 'Unassigned'}</strong> — Track your upcoming exams</p>
      </div>
    </header>

    
    {(success) ? (<>
    <div id="toast-success" className="mb-8 flex items-center gap-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 rounded-2xl px-6 py-4 shadow-sm backdrop-blur-md">
      <span className="text-xl drop-shadow-sm"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span><span className="font-bold font-mono text-sm uppercase tracking-wide">{success}</span>
    </div>
    </>) : null}
    {(error) ? (<>
    <div id="toast-error" className="mb-8 flex items-center gap-4 bg-red-500/10 border border-red-500/30 text-red-600 rounded-2xl px-6 py-4 shadow-sm backdrop-blur-md">
      <span className="text-xl drop-shadow-sm"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></span><span className="font-bold font-mono text-sm uppercase tracking-wide">{error}</span>
    </div>
    </>) : null}

    
    <div className="glass-card p-6 sm:p-10 rounded-2xl mb-10">

      
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-10 border-b border-theme-bd pb-6">
        <div>
          <p className="text-xs font-mono font-bold uppercase tracking-widest text-theme-fdd mb-4">Filter by Exam Type</p>
          <div id="exam-tabs" className="flex flex-wrap gap-3">
            <button className="tab-btn active" data-type="All">All Exams</button>
            <button className="tab-btn" data-type="Unit Test 1">Unit Test 1</button>
            <button className="tab-btn" data-type="Unit Test 2">Unit Test 2</button>
            <button className="tab-btn" data-type="Semester 1">Semester 1</button>
            <button className="tab-btn" data-type="Semester 2">Semester 2</button>
            <button className="tab-btn" data-type="Class Test">Class Test</button>
          </div>
        </div>
        <button onClick={(event) => { openAddModal() }} className="btn-primary shrink-0 py-3 px-6 shadow-lg">
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4"/></svg>
          Add Exams
        </button>
      </div>

      
      {(entries.length === 0) ? (<>
      <div className="flex flex-col items-center justify-center py-20 text-center border-2 border-dashed border-theme-bd rounded-2xl">
        <div className="text-5xl mb-6 drop-shadow-md"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{opacity: "0.4"}}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
        <p className="text-xl font-unbounded font-extrabold text-theme-fg mb-2">No Exam Entries Yet</p>
        <p className="text-theme-fdd font-mono text-xs uppercase tracking-widest">Click <strong className="text-theme-fd">"+ Add Exams"</strong> to schedule your first exam.</p>
      </div>
      </>) : (<>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5" id="entries-list">
        {entries.map((entry, _i) => { const typeMap = { 'Unit Test 1':'badge-ut1','Unit Test 2':'badge-ut2','Semester 1':'badge-sem1','Semester 2':'badge-sem2','Class Test':'badge-ct' }; const badgeClass = typeMap[entry.examType] || 'badge-ct'; const formattedDate = formatDate(entry.examDate, {day:'numeric',month:'short',year:'numeric'}).toUpperCase(); const inputDate = new Date(entry.examDate).toISOString().split('T')[0]; const isPast = new Date(entry.examDate) < new Date(); return (<Fragment key={_i}>
        <div className={`content-card p-6 flex flex-col justify-between gap-5 ${isPast ? 'opacity-60 grayscale-[30%]' : 'shadow-sm'}`} data-type={String((entry.examType) ?? "")}>
          
          <div className="flex items-start justify-between gap-4">
             <div className="flex items-center gap-4 min-w-0">
               <div className="flex-shrink-0 w-14 h-14 flex items-center justify-center rounded-2xl bg-theme-p/10 shadow-inner border border-theme-p/20 text-2xl drop-shadow-sm">
                 <span dangerouslySetInnerHTML={{__html: entry.examType === 'Semester 1' || entry.examType === 'Semester 2' ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>' : entry.examType === 'Class Test' ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"/></svg>' : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>'}} />
               </div>
               <div className="min-w-0">
                 <p className="font-unbounded font-extrabold text-theme-fg text-lg leading-snug truncate mb-1">{entry.subject}</p>
                 <div className="flex items-center gap-2 flex-wrap">
                   <span className={`badge ${badgeClass}`}>{entry.examType}</span>
                   {(isPast) ? (<><span className="badge bg-theme-bg border border-theme-bd text-theme-fd">Past</span></>) : null}
                 </div>
               </div>
             </div>
             
             <div className="flex flex-col gap-2 flex-shrink-0 items-end">
               <button onClick={(event) => { openEditModal(event.currentTarget) }}
                 data-id={String((entry._id) ?? "")}
                 data-examtype={String((entry.examType) ?? "")}
                 data-subject={String((entry.subject) ?? "")}
                 data-date={String((inputDate) ?? "")}
                 data-chapters={String((entry.chapters) ?? "")}
                 className="p-2 rounded-xl bg-theme-bg border border-theme-bd text-theme-fd hover:bg-theme-p hover:text-white hover:border-theme-p transition-all shadow-sm">
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>  
               </button>
               <form method="POST" action={`/student/timetable/delete/${entry._id}`} data-confirm={`Delete "${entry.subject}" from your timetable?`}>
                 <button type="submit" className="p-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-sm">
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                 </button>
               </form>
             </div>
          </div>

          <div className="bg-theme-bg p-4 rounded-xl border border-theme-bd flex flex-col gap-2 mt-2 shadow-inner">
             <div className="flex justify-between items-center font-mono text-xs">
                <span className="text-theme-fd uppercase tracking-widest font-bold">Date</span>
                <span className="text-theme-fg font-bold bg-theme-bgc px-2 py-1 rounded border border-theme-b">{formattedDate}</span>
             </div>
             <div className="flex justify-between items-center font-mono text-xs">
                <span className="text-theme-fd uppercase tracking-widest font-bold">Chapters</span>
                <span className="text-theme-fg font-bold truncate max-w-[60%] text-right">{entry.chapters}</span>
             </div>
          </div>
          
          <div className="mt-1">
             <p className="text-[12px] font-mono uppercase tracking-widest text-theme-fdd text-right">
               ADDED BY <span className="font-bold text-theme-fd">{entry.addedByName}</span> <span dangerouslySetInnerHTML={{__html: entry.addedBy === 'teacher' ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>' : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'}} />
             </p>
          </div>
        </div>
        </Fragment>); })}
      </div>
      </>)}
    </div>
  </div>

  
  <div className="modal-overlay" id="add-modal">
    <div className="modal-box">
      
      <div className="modal-header">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="text-3xl drop-shadow-md"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></span>
              <h2 className="text-2xl font-unbounded font-extrabold tracking-tight">Schedule Exams</h2>
            </div>
            <p className="text-white/80 font-mono text-xs uppercase tracking-widest">Add multiple subjects at once</p>
          </div>
          <button onClick={(event) => { closeModal('add-modal') }} className="text-white/60 hover:text-white text-3xl font-light leading-none mt-1 transition-colors" aria-label="Close">&times;</button>
        </div>
      </div>

      
      <div className="modal-body">
        <form method="POST" action="/student/timetable/bulk" id="add-form-student" onSubmit={(event) => { if (!validateStudentForm()) event.preventDefault(); }}>
          
          <div className="mb-8">
            <p className="text-[12px] font-mono font-bold uppercase tracking-widest text-theme-fdd mb-4 border-b border-theme-bd pb-2">① Select Exam Type</p>
            <div className="flex flex-wrap gap-3" id="etype-pills">
              {[['Unit Test 1','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"/></svg>'],['Unit Test 2','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>'],['Semester 1','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>'],['Semester 2','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>'],['Class Test','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/></svg>']].map(([t,icon], _i) => {  return (<Fragment key={_i}>
              <button type="button" className="etype-pill" data-val={String((t) ?? "")} onClick={(event) => { selectEtype(event.currentTarget) }}><span dangerouslySetInnerHTML={{__html: icon}} /> {t}</button>
              </Fragment>); })}
            </div>
            <input type="hidden" name="examType" id="hidden-examType" />
          </div>

          
          <div>
            <div className="flex justify-between items-end mb-4 border-b border-theme-bd pb-2">
              <p className="text-[12px] font-mono font-bold uppercase tracking-widest text-theme-fdd m-0">② Add Subjects &amp; Dates</p>
              <div>
                <input type="file" id="ocr-image" accept="image/*" className="hidden" onChange={(event) => { processOCR(event.currentTarget) }} />
                <button type="button" id="ocr-btn" onClick={(event) => { document.getElementById('ocr-image').click() }} className="text-[12px] font-mono font-bold uppercase tracking-widest bg-[var(--p)] text-white px-3 py-1.5 rounded flex items-center gap-1 hover:bg-[var(--pm)] transition-all">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                  <span id="ocr-btn-text">Extract via AI</span>
                </button>
              </div>
            </div>
            <div id="subject-rows"></div>
            <div className="add-row-btn" onClick={(event) => { addSubjectRow() }}>
              ＋ Add another subject
            </div>
          </div>

          <button type="submit" className="btn-primary w-full py-4 text-base mt-8 shadow-xl">Save All Exams ✓</button>
        </form>
      </div>
    </div>
  </div>

  
  <div className="modal-overlay" id="edit-modal">
    <div className="modal-box">
      <div className="modal-header">
         <div className="flex justify-between items-center">
            <h2 className="text-xl font-unbounded font-extrabold flex items-center gap-2"><span className="text-2xl drop-shadow-md"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"/></svg></span> Edit Exam</h2>
            <button onClick={(event) => { closeModal('edit-modal') }} className="text-white/60 hover:text-white text-3xl font-light leading-none transition-colors" aria-label="Close">&times;</button>
         </div>
      </div>
      <div className="modal-body">
         <form method="POST" id="edit-form" className="space-y-6">
           <div>
             <label htmlFor="edit-examType">Exam Type</label>
             <select id="edit-examType" name="examType" className="w-full" required>
               <option>Unit Test 1</option><option>Unit Test 2</option>
               <option>Semester 1</option><option>Semester 2</option><option>Class Test</option>
             </select>
           </div>
           <div>
             <label htmlFor="edit-subject">Subject</label>
             <select id="edit-subject" name="subject" className="w-full" onChange={(event) => { handleEditSubjectChange(event.currentTarget) }} required>
               <option value="" disabled selected>Select Subject...</option>
             </select>
             <input type="text" id="edit-otherSubject" name="otherSubject" placeholder="Type subject name..." className="w-full hidden mt-2" />
           </div>
           <div>
             <label htmlFor="edit-examDate">Exam Date</label>
             <input id="edit-examDate" name="examDate" type="date" className="w-full" required />
           </div>
           <div>
             <label htmlFor="edit-chapters">Chapters / Portions</label>
             <textarea id="edit-chapters" name="chapters" rows="2" className="w-full" required></textarea>
           </div>
           <button type="submit" className="btn-primary w-full py-4 text-base mt-4 shadow-xl">Update Exam ✓</button>
         </form>
      </div>
    </div>
  </div>

  

    </div>
  );
}

export default studentPage(Timetable, "/student-web/timetable");
