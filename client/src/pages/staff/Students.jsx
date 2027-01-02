import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { imp, formatDate, formatTime, formatDateTime, safeHref } from "../../ejsHelpers";
import "./Students.css";
import { placeholderAvatar } from '../../utils/placeholderAvatar';

// The tick-boxes on the student rows (bulk activate / deactivate) are switched off; set to true to bring them back.
const SHOW_BULK_SELECT = false;

function Students(props) {
  const { students, batches, userRole, viewingYear } = props.data;
  const bulkReportUrl = '/teacher/bulk_student_reports' + (typeof viewingYear !== 'undefined' ? '?year=' + viewingYear : '');
   const byBatch = {}; students.forEach(s => { const batchName = s.batch ? s.batch.name : 'Unassigned'; if (!byBatch[batchName]) byBatch[batchName] = []; byBatch[batchName].push(s); }); const getBatchOrderValue = (name) => { if (!name) return 999; const lowerName = name.toLowerCase(); if (lowerName.includes("pre") || lowerName.includes("kg")) return 0; const match = lowerName.match(/^(\d+)/); if (match) return parseInt(match[1]); return 100; }; const sortedBatches = Object.keys(byBatch).sort((a,b) => getBatchOrderValue(a) - getBatchOrderValue(b)); const totalStudents = students.length;
  const { confirm, toast } = useDialogs();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [activeCls, setActiveCls] = useState('All');
  const [modalOpen, setModalOpen] = useState(params.get('action') === 'add');
  const [sel, setSel] = useState(() => new Set());
  const [mode, setMode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState(null);
  const dlgRef = useRef(null);
  useEffect(() => { if (params.get('action') === 'add') { setParams({}, { replace: true }); } }, []);
  const ql = q.toLowerCase().trim();
  const matches = (st) => !ql || [st.studentName, st.studentId, st.email].some((v) => String(v || '').toLowerCase().includes(ql));
  const isStaffBulk = ['admin', 'owner'].includes(userRole);
  const shownIds = new Set(students.filter((st) => matches(st) && (activeCls === 'All' || (st.batch ? st.batch.name : 'Unassigned') === activeCls)).map((st) => String(st._id)));
  const picked = students.filter((st) => sel.has(String(st._id)) && shownIds.has(String(st._id)));
  const toggleOne = (id) => setSel((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleMany = (ids, on) => setSel((o) => { const n = new Set(o); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });
  function ask(active) { if (!picked.length) return; setMode(active); setTimeout(() => dlgRef.current && dlgRef.current.showModal(), 0); }
  async function confirmBulk() {
    setBusy(true);
    try {
      await api.post('/staff/students/bulk-status', { ids: picked.map((st) => String(st._id)), isActive: mode });
      dlgRef.current.close(); setSel(new Set()); props.reload();
    } catch (err) { toast('Could not update: ' + err.message, false); dlgRef.current.close(); }
    setBusy(false);
  }
  async function submitAdd(e) {
    e.preventDefault();
    const form = e.currentTarget; // React clears currentTarget after the first await
    const fd = new FormData(form);
    try {
      const r = await api.post('/staff/students', fd);
      toast(r.message || 'Student added', true); setModalOpen(false); setPhoto(null); form.reset(); props.reload();
    } catch (err) { toast(err.message, false); }
  }
  function copyToClipboard(t) { navigator.clipboard.writeText(t).then(() => toast('Link copied', true), () => toast('Could not copy. Select the link and copy it by hand.', false)); }
  return (
    <div className={`pg-students text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Student <span style={{color: "var(--pt)"}}>Directory</span></h1>
              <p className="dash-sub">Teacher area · Students</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              {(['admin', 'owner'].includes(userRole)) ? (<>
              
              <button onClick={() => window.__web('/teacher/print_student_directory')} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-theme-pt" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                Print Directory
              </button>
              <button onClick={() => window.__web(bulkReportUrl)} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                Export Reports
              </button>
              <button onClick={() => nav('/staff/students/bulk-add')} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>
                Bulk Import
              </button>
              <button onClick={() => setModalOpen(true)} className="btn-solid-purple flex items-center gap-2 shadow-lg">
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4"/></svg>
                Add Student
              </button>
              </>) : null}
            </div>
          </header>

          

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 7a4 4 0 110-8 4 4 0 010 8zm12 5H18M21 9H19m2 6H19"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{totalStudents}</div>
              <div className="stat-label">Total Enrolled</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{sortedBatches.length}</div>
              <div className="stat-label">Academic Batches</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--lt)"}}>{sortedBatches.length ? Math.round(totalStudents / sortedBatches.length) : 0}</div>
              <div className="stat-label">Avg Strength</div>
            </div>
          </div>

          
          <div className="stat-card p-6 mb-10 flex flex-col gap-6">
            
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-theme-fdd" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                </svg>
              </div>
              <input type="text" id="student-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by student name or ID..." className="w-full pl-12 pr-4 py-3 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm placeholder-theme-fdd" />
            </div>

            
            {(sortedBatches.length > 0) ? (<>
            <div className="flex items-center gap-2 overflow-x-auto pb-1.5 custom-scrollbar">
              <span className="text-[0.75rem] font-bold text-theme-fdd uppercase tracking-widest mr-3 font-mono">Filter by Batch:</span>
              <button onClick={() => setActiveCls('All')}
                className={`batch-tab-filter py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all font-mono ${activeCls === 'All' ? 'bg-purple-700 text-white border-purple-700' : 'text-theme-pt border-theme-bd hover:bg-theme-bgch'}`}
                data-class="All">All</button>
              {sortedBatches.map((cls, _i) => {  return (<Fragment key={_i}>
              <button onClick={() => setActiveCls(cls)}
                className={`batch-tab-filter py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all font-mono ${activeCls === cls ? 'bg-purple-700 text-white border-purple-700' : 'text-theme-pt border-theme-bd hover:bg-theme-bgch'}`}
                data-class={String((cls) ?? "")}>{cls}</button>
              </Fragment>); })}
            </div>
            </>) : null}
          </div>

          
          <div id="students-container">
            {(students.length === 0) ? (<>
            <div className="stat-card p-16 text-center text-theme-fdd">
              <p className="text-5xl mb-4"></p>
              <p className="text-xl font-bold">No students found</p>
              <p className="text-sm mt-1">Add a new student or use bulk import to get started.</p>
            </div>
            </>) : (<>

            {sortedBatches.map((cls, _i) => { const vis = byBatch[cls].filter(matches); return (<Fragment key={_i}>
            <div className="class-section mb-10" data-class={String((cls) ?? "")} style={{display: (activeCls === 'All' || activeCls === cls) ? '' : 'none'}}>
              
              
              <div className="flex items-center justify-between mb-4 pl-1">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
                  <h3 className="text-xl font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Batch: <span style={{color: "var(--pt)"}}>{cls}</span></h3>
                  <span className="text-xs font-semibold bg-purple-500/10 text-theme-pt border border-purple-500/20 px-2.5 py-1 rounded-full class-count">{ql ? vis.length + (vis.length === 1 ? ' match' : ' matches') : byBatch[cls].length + ' student' + (byBatch[cls].length !== 1 ? 's' : '')}</span>
                </div>
                <div className="flex-grow h-px bg-theme-bd ml-4 hidden sm:block"></div>
              </div>

              
              <div className={`overflow-x-auto rounded-xl border border-theme-b bg-theme-bgc ${vis.length === 0 ? 'hidden' : ''}`}>
                <table className="data-table">
                  <thead>
                    <tr>
                      {(SHOW_BULK_SELECT && ["admin","owner"].includes(userRole)) ? (<><th className="w-10"><input type="checkbox" className="bulk-all accent-purple-500" checked={vis.length > 0 && vis.every((x) => sel.has(String(x._id)))} ref={(el) => { if (el) el.indeterminate = !(vis.length > 0 && vis.every((x) => sel.has(String(x._id)))) && vis.some((x) => sel.has(String(x._id))); }} onChange={(e) => toggleMany(vis.map((x) => String(x._id)), e.target.checked)} aria-label={`Select all students in ${cls}`} /></th></>) : null}
                      <th className="text-left">Student Details</th>
                      <th className="text-left">Contact Information</th>
                      <th className="text-left">Monthly Fee</th>
                      <th className="text-center w-48">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byBatch[cls].map((student, _i) => {  return (<Fragment key={_i}>
                    <tr style={matches(student) ? undefined : { display: 'none' }} className={`student-row hover:bg-theme-bgch/50 transition-all ${student.isActive === false ? 'opacity-50 grayscale' : ''}`}>
                      {(SHOW_BULK_SELECT && ["admin","owner"].includes(userRole)) ? (<><td><input type="checkbox" className="bulk-chk accent-purple-500" checked={sel.has(String(student._id))} onChange={() => toggleOne(String(student._id))} value={String((student._id) ?? "")} data-name={String((student.studentName) ?? "")} data-sid={String((student.studentId) ?? "")} aria-label={`Select ${student.studentName}`} /></td></>) : null}
                      <td>
                        <div className="flex items-center gap-3.5">
                          <img src={String((student.profilePhoto || placeholderAvatar(student.studentName, 'ffffff')) ?? "")} alt="Profile" className="w-10 h-10 rounded-full border border-theme-bd object-cover shadow-sm flex-shrink-0" />
                          <div>
                            <div className="font-bold text-theme-fg search-name leading-snug">{student.studentName}</div>
                            <div className="flex items-center gap-1.5 mt-1.5">
                              <span className="text-[12px] text-theme-pt font-mono font-bold tracking-wider search-id inline-block bg-theme-pt/10 px-2 py-0.5 rounded border border-theme-pt/20 leading-none">{student.studentId}</span>
                              {(student.session && student.session !== 'NA') ? (<>
                              <span className={`text-[12px] font-mono font-bold tracking-wider inline-block px-2 py-0.5 rounded leading-none ${student.session === 'Morning' ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20' : 'bg-indigo-500/10 text-indigo-600 border border-indigo-500/20'}`}>{student.session}</span>
                              </>) : null}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-col gap-1 text-xs text-theme-fd">
                          <div className="flex items-center gap-1.5">
                            <svg className="w-3.5 h-3.5 text-theme-pt flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.94.725l.548 2.2a1 1 0 01-.321.988l-1.305.98a10.582 10.582 0 004.872 4.872l.98-1.305a1 1 0 01.988-.321l2.2.548a1 1 0 01.725.94V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/></svg>
                            <span className="font-medium">{student.mobileNo || '—'}</span>
                          </div>
                          {(student.email) ? (<>
                          <div className="flex items-center gap-1.5">
                            <svg className="w-3.5 h-3.5 text-theme-pt flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
                            <span className="truncate max-w-[155px] font-medium search-email" title={String((student.email) ?? "")}>{student.email}</span>
                          </div>
                          </>) : (<>
                            <span className="search-email hidden"></span>
                          </>)}
                        </div>
                      </td>
                      <td>
                        <div className="font-bold text-theme-fg text-sm">₹{(student.monthlyFee || 0).toLocaleString('en-IN')}</div>
                        <div className="text-[12px] text-theme-fdd font-medium">per month</div>
                      </td>
                      <td>
                        <div className="flex items-center justify-center gap-2">
                          <Link to={`/staff/students/${student._id}`} className="btn-outline-purple py-1.5 px-3 text-[12px] uppercase tracking-wider flex items-center gap-1.5 font-bold rounded-lg shadow-sm border border-theme-b font-mono">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
                            Profile
                          </Link>
                          <a href={`/public/report/${student._id}/${student.sig}`} target="_blank" className="py-1.5 px-3 text-[12px] uppercase tracking-wider flex items-center gap-1.5 font-bold rounded-lg bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20 hover:bg-[var(--gt)]/20 transition-all shadow-sm font-mono">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                            Report
                          </a>
                          <button type="button" onClick={() => copyToClipboard(window.location.origin + `/public/report/${student._id}/${student.sig}`)} className="py-1.5 px-2 text-[12px] uppercase tracking-wider flex items-center font-bold rounded-lg bg-[var(--bgch)] text-theme-pt border border-theme-b hover:bg-theme-b transition-all shadow-sm font-mono" title="Copy Public Link">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"/></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                    </Fragment>); })}
                  </tbody>
                </table>
              </div>

              
              <div className={`no-results-msg ${vis.length === 0 ? '' : 'hidden'} p-10 text-center text-theme-fdd stat-card border border-t-0 rounded-b-xl`}>
                <p className="text-3xl mb-2"></p>
                <p className="font-semibold text-sm">No students match your search in {cls}.</p>
              </div>
            </div>
            </Fragment>); })}

            </>)}
          </div>

        </div>

        
        <div className={`modal-overlay ${modalOpen ? 'open' : ''}`} id="add-student-modal" onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className="modal-box max-w-md w-full" style={{background: "var(--bgc)", border: "1px solid var(--bd)", borderRadius: "18px", padding: "24px", maxHeight: "90vh", overflowY: "auto"}}>
            
            <div className="flex justify-between items-start mb-6 border-b border-theme-bd pb-4">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight" style={{fontFamily: "'Unbounded', sans-serif"}} ref={imp({color: "var(--pt) !important"})}>Add <span  ref={imp({color: "var(--fg) !important"})}>Student</span></h2>
                <p className="dash-sub mt-1">Enroll a new student into a batch</p>
              </div>
              <button onClick={() => setModalOpen(false)} className="text-theme-fdd hover:text-theme-fg text-2xl font-bold leading-none" aria-label="Close">&times;</button>
            </div>
            
            <div>
              <form id="add-student-form" className="space-y-4" onSubmit={submitAdd}>
                <input type="hidden" name="_csrf" defaultValue={String((typeof csrfToken !== 'undefined' ? csrfToken : '') ?? "")} />
                
                <div className="text-center mb-6">
                  <div className="relative inline-block group cursor-pointer" onClick={() => document.getElementById('profilePhoto').click()}>
                    <img id="current-photo" src={photo || placeholderAvatar('U', 'ffffff')} alt="Profile Picture Placeholder" className="w-24 h-24 rounded-full border-4 border-[var(--p)] mx-auto object-cover group-hover:opacity-85 transition-opacity" />
                    <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
                      </svg>
                    </div>
                  </div>
                  <input type="file" id="profilePhoto" name="profilePhoto" className="hidden" onChange={(e) => { const f = e.currentTarget.files && e.currentTarget.files[0]; if (f) setPhoto(URL.createObjectURL(f)); }} />
                  <p className="text-[12px] text-theme-fdd font-mono uppercase tracking-widest mt-2">Click photo to upload</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="batchId" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Batch</label>
                    <select id="batchId" name="batchId" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required>
                      <option value="" disabled selected>Select Batch...</option>
                      {(typeof batches !== 'undefined' && batches.length > 0) ? (<>
                        {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                          <option value={String((batch._id) ?? "")}>{batch.name} ({batch.academicYear})</option>
                        </Fragment>); })}
                      </>) : (<>
                        <option value="" disabled>No active batches found</option>
                      </>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="studentId" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Student ID</label>
                    <input type="text" id="studentId" name="studentId" placeholder="e.g., THEC001" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" required />
                  </div>
                </div>

                <div>
                  <label htmlFor="session" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Session</label>
                  <select id="session" name="session" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm">
                    <option value="NA" selected>N/A (Single Session)</option>
                    <option value="Morning">Morning</option>
                    <option value="Evening">Evening</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="studentName" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Student Name</label>
                  <input type="text" id="studentName" name="studentName" placeholder="e.g., Anaya Patel" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" required />
                </div>

                <div>
                  <label htmlFor="email" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Email Address</label>
                  <input type="email" id="email" name="email" placeholder="e.g., student@example.com" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" />
                </div>

                <div>
                  <label htmlFor="password" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Password</label>
                  <input type="password" id="password" name="password" placeholder="password" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" required />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="monthlyFee" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Monthly Fee (₹)</label>
                    <input type="number" id="monthlyFee" name="monthlyFee" placeholder="e.g., 5000" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" required />
                  </div>
                  <div>
                    <label htmlFor="mobileNo" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Mobile No</label>
                    <input type="tel" id="mobileNo" name="mobileNo" placeholder="e.g., 9967..." className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" required />
                  </div>
                </div>

                <div>
                  <label htmlFor="admissionDate" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Admission Date</label>
                  <input type="date" id="admissionDate" name="admissionDate" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" />
                </div>

                <button type="submit" className="w-full py-3.5 mt-5 btn-solid-purple flex items-center justify-center gap-2 shadow-lg">Add Student ✓</button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>

  <div id="bulk-bar" className={`bulk-bar ${picked.length ? '' : 'hidden'}`} role="region" aria-label="Bulk actions">
    <span className="bulk-bar-count text-sm font-bold text-theme-fg"><span id="bulk-count">{picked.length}</span> selected</span>
    <button type="button" id="bulk-clear" onClick={() => setSel(new Set())} className="text-xs font-bold uppercase tracking-wider font-mono text-theme-fdd hover:text-theme-fg">Clear</button>
    <button type="button" id="bulk-activate" onClick={() => ask(true)} className="text-xs font-bold uppercase tracking-wider font-mono border border-theme-b rounded-lg px-4 py-2 text-theme-pt hover:bg-theme-bgch/50">Activate</button>
    <button type="button" id="bulk-deactivate" onClick={() => ask(false)} className="text-xs font-bold uppercase tracking-wider font-mono bg-red-600 text-white rounded-lg px-4 py-2 hover:bg-red-700">Deactivate</button>
  </div>

  <dialog ref={dlgRef} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }} id="bulk-dialog" aria-labelledby="bulk-dialog-title" className="rounded-2xl p-0 border border-theme-b text-theme-fg shadow-2xl" style={{background: "var(--bg2)", maxWidth: "28rem", width: "calc(100% - 2rem)"}}>
    <div className="p-6">
      <h2 id="bulk-dialog-title" className="text-lg font-extrabold mb-1" style={{color: mode ? 'var(--pt)' : 'var(--rt)'}}>{(mode ? 'Activate ' : 'Deactivate ') + picked.length + ' student' + (picked.length === 1 ? '' : 's') + '?'}</h2>
      <p id="bulk-dialog-lead" className="text-sm text-theme-fdd mb-3">{mode ? 'These students will get full access to their portal again:' : 'These students will be marked inactive. When they log in they will only see a message to contact the centre to activate their profile:'}</p>
      <ul id="bulk-dialog-list" className="text-sm rounded-xl border border-theme-b p-3 max-h-56 overflow-y-auto grid gap-1">{picked.map((st) => <li key={st._id} className="font-semibold">{st.studentName + (st.studentId ? ' (' + st.studentId + ')' : '')}</li>)}</ul>
      <p id="bulk-dialog-note" className="text-xs text-theme-fdd mt-3">{mode ? 'You can deactivate them again at any time.' : 'Nothing is deleted: fees, marks and attendance stay. They are also hidden from leaderboards and get no emails. You can activate them again at any time.'}</p>
      <div className="mt-5 flex justify-end gap-3">
        <button type="button" id="bulk-dialog-cancel" onClick={() => dlgRef.current.close()} className="px-4 py-2 text-sm font-bold rounded-lg border border-theme-b hover:bg-theme-bgch/50">Cancel</button>
        <button type="button" id="bulk-dialog-ok" onClick={confirmBulk} disabled={busy} className="px-4 py-2 text-sm font-bold rounded-lg text-white" style={{background: mode ? 'var(--p)' : '#dc2626'}}>{mode ? 'Activate' : 'Deactivate'}</button>
      </div>
    </div>
  </dialog>

  

    </div>
  );
}

export default staffPage(Students, "/staff/students");
