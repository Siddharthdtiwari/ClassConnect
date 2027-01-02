import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { imp, formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Tests.css";
import legacyScript from "./tests.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Tests(props) {
  const { batches, byClass, tests, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  const { toast } = useDialogs();
  // Question-paper lock: students cannot open the paper before the chosen time. Marks stay visible.
  const [lockFor, setLockFor] = useState(null);
  const [lockDate, setLockDate] = useState('');
  const [lockTime, setLockTime] = useState('10:00');
  const [lockBusy, setLockBusy] = useState(false);
  const istDate = (d) => new Date(new Date(d).getTime() + 19800000).toISOString().slice(0, 10);
  const istTime = (d) => new Date(new Date(d).getTime() + 19800000).toISOString().slice(11, 16);
  const lockedNow = (t) => t.paperUnlockAt && new Date(t.paperUnlockAt).getTime() > Date.now();
  const lockText = (d) => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  function openLock(t) { setLockFor(t); setLockDate(lockedNow(t) ? istDate(t.paperUnlockAt) : (t.testDate ? istDate(t.testDate) : '')); setLockTime(lockedNow(t) ? istTime(t.paperUnlockAt) : '10:00'); }
  async function saveLock(unlock) {
    if (!unlock && (!lockDate || !lockTime)) { toast('Choose the date and time.', false); return; }
    setLockBusy(true);
    try {
      const unlockAt = unlock ? null : new Date(`${lockDate}T${lockTime}:00+05:30`).toISOString();
      const r = await api.post(`/staff/tests/${lockFor._id}/lock`, { unlockAt });
      toast(r.message || (unlock ? 'Paper unlocked' : 'Paper locked'), true); setLockFor(null); props.reload();
    } catch (err) { toast(err.message, false); }
    setLockBusy(false);
  }
  let totalTests = tests.length;
  let batchCount = Object.keys(byClass).length;
  let avgTests = batchCount ? Math.round(totalTests / batchCount) : 0;
  const getBatchOrderValue = (name) => { if (!name) return 999; const lowerName = name.toLowerCase(); if (lowerName.includes("pre") || lowerName.includes("kg")) return 0; const match = lowerName.match(/^(\d+)/); if (match) return parseInt(match[1]); return 100; };
  const sortedClasses = Object.keys(byClass).sort((a, b) => getBatchOrderValue(a) - getBatchOrderValue(b));
  return (
    <div className={`pg-tests text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Manage <span style={{color: "var(--pt)"}}>Tests</span></h1>
              <p className="dash-sub">Teacher area · Tests</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              <Link to="/staff/tests/bulk" className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">Bulk Tests</Link>
              <Link to="/staff/generate-paper" className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 21l5.096-.813 6.601-6.602-4.283-4.283-6.601 6.602zM21 3h-6l-2.25 2.25 4.5 4.5L21 7.5V3z"/></svg>
                AI Generator
              </Link>
              <button onClick={(event) => { openAddModal() }} className="btn-solid-purple flex items-center gap-2 shadow-lg">
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4"/></svg>
                Add Test
              </button>
            </div>
          </header>


          

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{totalTests}</div>
              <div className="stat-label">Total Tests</div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{batchCount}</div>
              <div className="stat-label">Active Batches</div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--lt)"}}>{avgTests}</div>
              <div className="stat-label">Avg Tests / Batch</div>
            </div>
          </div>

          
          <div className="stat-card p-6 mb-10 flex flex-col gap-6">
            
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-theme-fdd" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                </svg>
              </div>
              <input type="text" id="test-search" placeholder="Search by test name, subject, or topic..." className="w-full pl-12 pr-4 py-3 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm placeholder-theme-fdd" />
            </div>

            
            {(sortedClasses.length > 0) ? (<>
            <div className="flex items-center gap-2 overflow-x-auto pb-1.5 custom-scrollbar">
              <span className="text-[0.75rem] font-bold text-theme-fdd uppercase tracking-widest mr-3 font-mono">Filter by Batch:</span>
              <button onClick={(event) => { filterBatch('All') }} 
                className="batch-tab-filter py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all bg-purple-700 text-white border-purple-700 font-mono"
                data-class="All">All</button>
              {sortedClasses.map((cls, _i) => {  return (<Fragment key={_i}>
              <button onClick={(event) => { filterBatch((cls)) }} 
                className="batch-tab-filter py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all text-theme-pt border-theme-bd hover:bg-theme-bgch font-mono"
                data-class={String((cls) ?? "")}>{cls}</button>
              </Fragment>); })}
            </div>
            </>) : null}
          </div>

          
          <div id="tests-container">
            {(tests.length === 0) ? (<>
            <div className="stat-card p-16 text-center text-theme-fdd">
              <p className="text-5xl mb-4"></p>
              <p className="text-xl font-bold">No tests recorded</p>
              <p className="text-sm mt-1">Create tests and attach papers to build the records ledger.</p>
            </div>
            </>) : (<>

            {sortedClasses.map((cls, _i) => {  return (<Fragment key={_i}>
            {(byClass[cls] && byClass[cls].length > 0) ? (<>
            <div className="class-section mb-10" data-class={String((cls) ?? "")}>
              
              
              <div className="flex items-center justify-between mb-4 pl-1">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
                  <h3 className="text-xl font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Batch: <span style={{color: "var(--pt)"}}>{cls}</span></h3>
                  <span className="text-xs font-semibold bg-purple-500/10 text-theme-pt border border-purple-500/20 px-2.5 py-1 rounded-full class-count">{byClass[cls].length} test{byClass[cls].length !== 1 ? 's' : ''}</span>
                </div>
                <div className="flex-grow h-px bg-theme-bd ml-4 hidden sm:block"></div>
              </div>

              
              <div className="overflow-x-auto rounded-xl border border-theme-b bg-theme-bgc">
                <table className="data-table">
                  <thead>
                    <tr>
                      {(["admin","owner"].includes(userRole)) ? (<><th className="w-10"><input type="checkbox" className="bulk-all accent-purple-500" aria-label={`Select all tests in ${cls}`} /></th></>) : null}
                      <th className="text-left">Test Name</th>
                      <th className="text-left">Subject</th>
                      <th className="text-left">Topic</th>
                      <th className="text-left">Total Marks</th>
                      <th className="text-left">Test Date</th>
                      <th className="text-left">Question Paper</th>
                      <th className="text-center w-48">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byClass[cls].map((test, _i) => {  return (<Fragment key={_i}>
                    <tr className="test-row hover:bg-theme-bgch/50 transition-all">
                      {(["admin","owner"].includes(userRole)) ? (<><td><input type="checkbox" className="bulk-chk accent-purple-500" value={String((test._id) ?? "")} aria-label={`Select ${test.testName}`} /></td></>) : null}
                      <td>
                        <div className="font-bold text-theme-fg search-name leading-snug">{test.testName}</div>
                      </td>
                      <td>
                        <span className="inline-block bg-theme-pt/10 text-theme-pt border border-theme-pt/20 px-2 py-0.5 rounded text-xs font-mono font-bold search-sub">
                          {test.subject}
                        </span>
                      </td>
                      <td>
                        <div className="text-theme-fd search-topic text-xs font-medium">{test.topic}</div>
                      </td>
                      <td>
                        <span className="font-mono font-extrabold text-theme-fg text-sm">{test.totalMarks}</span>
                      </td>
                      <td>
                        {(test.testDate) ? (<>
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-theme-pt">
                          {formatDate(test.testDate, {day:'numeric', month:'short', year:'numeric'})}
                        </span>
                        </>) : (<>
                        <span className="text-theme-fdd italic text-xs">Not set</span>
                        </>)}
                      </td>
                      <td>
                        {(test.questionPaper) ? (<>
                        <a href={`/public/test/${test._id}/${test.sig}?s=${test.staffSig}`} target="_blank" className="text-brand-green hover:opacity-85 font-semibold text-xs flex items-center gap-1 leading-none">
                          <svg className="w-3.5 h-3.5 text-brand-green" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          View QP
                        </a>
                        {lockedNow(test) ? (<div className="text-[12px] font-mono font-bold mt-1" style={{color: "var(--rt)"}}>Locked until {lockText(test.paperUnlockAt)}</div>) : null}
                        </>) : (<>
                        <span className="text-theme-fdd text-xs italic">Not Uploaded</span>
                        </>)}
                      </td>
                      <td className="text-center">
                        <div className="flex items-center justify-center gap-3">
                          <button type="button" onClick={(event) => { openEditModal(event.currentTarget) }}
                            data-id={String((test._id) ?? "")}
                            data-name={String((test.testName) ?? "")}
                            data-subject={String((test.subject) ?? "")}
                            data-topic={String((test.topic) ?? "")}
                            data-marks={String((test.totalMarks) ?? "")}
                            data-qp-url={String((test.questionPaper || '') ?? "")}
                            data-test-date={String((test.testDate ? new Date(test.testDate).toISOString().split('T')[0] : '') ?? "")}
                            data-batch-name={String((cls) ?? "")}
                            data-batch-id={String((test.batch ? test.batch._id : '') ?? "")}
                            data-signature={String((test.sig) ?? "")}
                            className="text-theme-pt hover:text-theme-p text-xs font-bold uppercase tracking-wider font-mono">Edit</button>
                          <span className="text-theme-bd">|</span>
                          <button type="button" onClick={() => openLock(test)} className="text-theme-pt hover:text-theme-p text-xs font-bold uppercase tracking-wider font-mono">{lockedNow(test) ? 'Unlock' : 'Lock'}</button>
                          <span className="text-theme-bd">|</span>
                          <form action={`/teacher/delete_test/${test._id}`} method="POST" className="inline m-0" data-confirm={`Delete the test "${test.testName}" (${test.subject}) and every mark entered for it? This cannot be undone.`}>
                            
                            <button type="submit" className="text-brand-red hover:opacity-85 text-xs font-bold uppercase tracking-wider font-mono">Delete</button>
                          </form>
                        </div>
                      </td>
                    </tr>
                    </Fragment>); })}
                  </tbody>
                </table>
              </div>

              
              <div className="no-results-msg hidden p-10 text-center text-theme-fdd stat-card border border-t-0 rounded-b-xl animate-fade-in">
                <p className="text-3xl mb-2"></p>
                <p className="font-semibold text-sm">No tests match your search in {cls}.</p>
              </div>
            </div>
            </>) : null}
            </Fragment>); })}

            </>)}
          </div>

        </div>

        
        <div id="bulk-bar" className="bulk-bar hidden" role="region" aria-label="Bulk actions">
          <span className="bulk-bar-count text-sm font-bold text-theme-fg"><span id="bulk-count">0</span> selected</span>
          <button type="button" id="bulk-clear" className="text-xs font-bold uppercase tracking-wider font-mono text-theme-fdd hover:text-theme-fg">Clear</button>
          <button type="button" id="bulk-delete" className="text-xs font-bold uppercase tracking-wider font-mono bg-red-600 text-white rounded-lg px-4 py-2 hover:bg-red-700">Delete selected</button>
        </div>

        <dialog id="bulk-del-dialog" aria-labelledby="bulk-del-title" className="rounded-2xl p-0 border border-theme-b text-theme-fg shadow-2xl" style={{background: "var(--bg2)", maxWidth: "28rem", width: "calc(100vw - 2rem)"}}>
          <div className="p-6">
            <h2 id="bulk-del-title" className="text-lg font-extrabold mb-1" style={{color: "var(--rt)"}}></h2>
            <p className="text-sm text-theme-fdd mb-3">These tests and every mark entered for them will be deleted:</p>
            <ul id="bulk-del-list" className="text-sm rounded-xl border border-theme-b p-3 max-h-56 overflow-y-auto grid gap-1"></ul>
            <p className="text-xs mt-3 font-semibold" style={{color: "var(--rt)"}}>This cannot be undone. Student points are recalculated afterwards.</p>
            <div className="flex justify-end gap-3 mt-5">
              <button type="button" id="bulk-del-cancel" className="px-4 py-2 text-sm font-bold rounded-lg border border-theme-b hover:bg-theme-bgch/50">Cancel</button>
              <button type="button" id="bulk-del-ok" className="px-4 py-2 text-sm font-bold rounded-lg text-white bg-red-600 hover:bg-red-700">Delete</button>
            </div>
          </div>
        </dialog>

        <div className="modal-overlay" id="add-test-modal">
          <div className="modal-box max-w-md" style={{background: "var(--bgc)", border: "1px solid var(--bd)", borderRadius: "18px", padding: "24px"}}>
            
            
            <div className="flex justify-between items-start mb-6 border-b border-theme-bd pb-4">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight" style={{fontFamily: "'Unbounded', sans-serif"}} ref={imp({color: "var(--pt) !important"})}>Add <span  ref={imp({color: "var(--fg) !important"})}>Test</span></h2>
                <p className="dash-sub mt-1">Create a new test record</p>
              </div>
              <button onClick={(event) => { closeModal('add-test-modal') }} className="text-theme-fdd hover:text-theme-fg text-2xl font-bold leading-none" aria-label="Close">&times;</button>
            </div>

            
            <div>
              <form id="add-test-form" encType="multipart/form-data" className="space-y-4">
                
                
                <div>
                  <label htmlFor="add-test-name" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Test Name</label>
                  <input type="text" id="add-test-name" name="testName" placeholder="e.g., Class Test 1" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="add-batchId" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Batch</label>
                    <select id="add-batchId" name="batchId" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required onChange={(event) => { handleBatchChange(event.currentTarget, 'add-subject') }}>
                      <option value="" disabled selected>Select Batch...</option>
                      {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                      <option value={String((batch._id) ?? "")}>{batch.name}</option>
                      </Fragment>); })}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="add-subject" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Subject</label>
                    <select id="add-subject" name="subject" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required>
                      <option value="" disabled selected>Select Subject...</option>
                    </select>
                  </div>
                </div>

                {(batches.length > 1) ? (<>
                <fieldset className="border border-theme-b rounded-lg px-3 py-2.5">
                  <legend className="px-1 text-[0.75rem] font-bold text-theme-fdd font-mono uppercase tracking-widest">Also add to (optional)</legend>
                  <div id="add-extra-batches" className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-theme-fg cursor-pointer" data-batch={String((batch._id) ?? "")}>
                      <input type="checkbox" name="extraBatchIds" value={String((batch._id) ?? "")} className="accent-purple-500" /> {batch.name}
                    </label>
                    </Fragment>); })}
                  </div>
                  <p className="mt-1.5 text-[0.75rem] text-theme-fdd">Creates the same test (same name, subject, marks, date and paper) in each ticked batch.</p>
                </fieldset>
                </>) : null}

                <div>
                  <label htmlFor="add-topic" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Topic</label>
                  <input type="text" id="add-topic" name="topic" placeholder="e.g., Chemical Reactions" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="add-total-marks" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Total Marks</label>
                    <input type="number" id="add-total-marks" name="totalMarks" placeholder="e.g., 25" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required min="1" />
                  </div>
                  <div>
                    <label htmlFor="add-test-date" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Test Date</label>
                    <input type="date" id="add-test-date" data-ay="1" name="testDate" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required />
                  </div>
                </div>

                <div>
                  <label className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Question Paper (File or Link)</label>
                  <input type="url" id="add-question-paper-link" name="questionPaperLink" placeholder="Paste link to question paper (optional)" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm mb-3" />
                  
                  <div className="text-center text-[12px] font-mono font-bold text-theme-fdd uppercase tracking-wider mb-2">— OR —</div>
                  
                  <input type="file" id="add-question-paper-file" name="questionPaperFile" className="w-full text-xs text-theme-fdd file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-theme-pt/10 file:text-theme-pt hover:file:bg-theme-pt/20 border border-theme-b rounded-lg cursor-pointer focus:outline-none bg-theme-bgc/50" />
                  
                  <div className="mt-4">
                    <Link to="/staff/generate-paper" className="w-full py-2 bg-theme-lt/10 text-theme-lt border border-theme-lt/20 rounded-xl hover:bg-theme-lt/20 text-xs font-bold uppercase tracking-wider font-mono flex items-center justify-center gap-1.5 transition-all">
                      <span>Generate Paper with AI Workspace &rarr;</span>
                    </Link>
                  </div>

                </div>

                <button type="submit" className="w-full py-3.5 mt-5 btn-solid-purple flex items-center justify-center gap-2 shadow-lg">Submit Test ✓</button>
              </form>
            </div>
            
            <div id="add-message-box" className="mt-4 p-3 rounded-lg text-center hidden text-xs font-semibold"></div>
          </div>
        </div>

        
        <div className="modal-overlay" id="edit-test-modal">
          <div className="modal-box max-w-md" style={{background: "var(--bgc)", border: "1px solid var(--bd)", borderRadius: "18px", padding: "24px"}}>
            
            
            <div className="flex justify-between items-start mb-6 border-b border-theme-bd pb-4">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight" style={{fontFamily: "'Unbounded', sans-serif"}} ref={imp({color: "var(--pt) !important"})}>Edit <span  ref={imp({color: "var(--fg) !important"})}>Test</span></h2>
                <p className="dash-sub mt-1">Update test configuration</p>
              </div>
              <button onClick={(event) => { closeModal('edit-test-modal') }} className="text-theme-fdd hover:text-theme-fg text-2xl font-bold leading-none" aria-label="Close">&times;</button>
            </div>

            
            <div>
              <form id="edit-test-form" encType="multipart/form-data" className="space-y-4">
                
                
                <div>
                  <label htmlFor="edit-test-name" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Test Name</label>
                  <input type="text" id="edit-test-name" name="testName" placeholder="e.g., Class Test 1" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="edit-batchId" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Batch</label>
                    <select id="edit-batchId" name="batchId" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required onChange={(event) => { handleBatchChange(event.currentTarget, 'edit-subject') }}>
                      <option value="" disabled>Select Batch...</option>
                      {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                      <option value={String((batch._id) ?? "")}>{batch.name}</option>
                      </Fragment>); })}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="edit-subject" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Subject</label>
                    <select id="edit-subject" name="subject" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required>
                      <option value="" disabled selected>Select Subject...</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-topic" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Topic</label>
                  <input type="text" id="edit-topic" name="topic" placeholder="e.g., Chemical Reactions" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="edit-total-marks" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Total Marks</label>
                    <input type="number" id="edit-total-marks" name="totalMarks" placeholder="e.g., 25" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required min="1" />
                  </div>
                  <div>
                    <label htmlFor="edit-test-date" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Test Date</label>
                    <input type="date" id="edit-test-date" data-ay="1" name="testDate" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required />
                  </div>
                </div>

                <div>
                  <label className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest flex items-center justify-between">
                    Question Paper (File or Link)
                    <span id="edit-current-qp-link"></span>
                  </label>
                  <input type="url" id="edit-question-paper-link" name="questionPaperLink" placeholder="Paste link to question paper (optional)" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm mb-3" />
                  
                  <div className="text-center text-[12px] font-mono font-bold text-theme-fdd uppercase tracking-wider mb-2">— OR —</div>
                  
                  <input type="file" id="edit-question-paper-file" name="questionPaperFile" className="w-full text-xs text-theme-fdd file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-theme-pt/10 file:text-theme-pt hover:file:bg-theme-pt/20 border border-theme-b rounded-lg cursor-pointer focus:outline-none bg-theme-bgc/50" />
                </div>

                <button type="submit" className="w-full py-3.5 mt-5 btn-solid-purple flex items-center justify-center gap-2 shadow-lg">Save Changes ✓</button>
              </form>
            </div>
            
            <div id="edit-message-box" className="mt-4 p-3 rounded-lg text-center hidden text-xs font-semibold"></div>
          </div>
        </div>



      </main>
    </div>
  </div>

  {lockFor ? (
    <div role="dialog" aria-modal="true" aria-label="Lock question paper" onClick={(e) => { if (e.target === e.currentTarget) setLockFor(null); }} style={{position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px"}}>
      <div style={{background: "var(--bgc)", border: "1px solid var(--bd)", borderRadius: "18px", padding: "24px", width: "100%", maxWidth: "420px"}}>
        <h2 className="text-lg font-black" style={{fontFamily: "'Unbounded', sans-serif"}}>{lockedNow(lockFor) ? 'Paper is locked' : 'Lock question paper'}</h2>
        <p className="text-sm text-theme-fdd mt-1 mb-4">{lockFor.testName} ({lockFor.subject}). Students cannot open the paper until this time. They can still see their marks.</p>
        <label htmlFor="lock-date" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Opens on (date)</label>
        <input id="lock-date" type="date" value={lockDate} onChange={(e) => setLockDate(e.target.value)} className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg" />
        <label htmlFor="lock-time" className="block text-[0.75rem] font-bold text-theme-fdd mt-4 mb-1.5 font-mono uppercase tracking-widest">Opens at (time, India)</label>
        <input id="lock-time" type="time" value={lockTime} onChange={(e) => setLockTime(e.target.value)} className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg" />
        <div className="mt-6 flex justify-end gap-3 flex-wrap">
          <button type="button" onClick={() => setLockFor(null)} className="px-4 py-2 text-sm font-bold rounded-lg border border-theme-b">Cancel</button>
          {lockedNow(lockFor) ? (<button type="button" disabled={lockBusy} onClick={() => saveLock(true)} className="px-4 py-2 text-sm font-bold rounded-lg border border-theme-b text-theme-pt">Unlock now</button>) : null}
          <button type="button" disabled={lockBusy} onClick={() => saveLock(false)} className="px-4 py-2 text-sm font-bold rounded-lg text-white" style={{background: "var(--p)"}}>{lockedNow(lockFor) ? 'Change time' : 'Lock paper'}</button>
        </div>
      </div>
    </div>
  ) : null}

    </div>
  );
}

export default staffPage(Tests, "/staff/tests");
