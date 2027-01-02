import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { imp, formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Fees.css";
import legacyScript from "./fees.legacy.js?raw";
import { useLegacyPage } from "../../legacy";
import { placeholderAvatar } from '../../utils/placeholderAvatar';

function Fees(props) {
  const { batches, months, naReasons, report, students, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  let totalDueSum = 0;
  let totalCollected = 0;
  let totalPending = 0;
  report.forEach(student => { totalDueSum += student.totalDue; totalCollected += student.totalPaid; totalPending += student.balance > 0 ? student.balance : 0; });
  const allMonths = ["May","June","July","August","September","October","November","December","January","February","March","April"];
  const sheetMonths = ["May","June","July","August","September","October","November","December","January","February","March","April"];
  return (
    <div className={`pg-fees text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          

          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Fees <span style={{color: "var(--pt)"}}>Directory</span></h1>
              <p className="dash-sub">Teacher area · Student fees</p>
            </div>
            <div className="fee-actions flex gap-3 items-center">
              <button onClick={(event) => { window.__go('/teacher/fee_defaulters') }} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                Fee Defaulters
              </button>
              <button onClick={(event) => { window.__go('/teacher/revenue_report') }} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
                Revenue Report
              </button>
              <button onClick={(event) => { window.__go('/teacher/bulk_fees') }} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
                Bulk Mode
              </button>
              <button onClick={(event) => { openGenerateSheetModal() }} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
                Fee Sheet
              </button>
              <button onClick={(event) => { openAddModal() }} className="btn-solid-purple flex items-center gap-2 shadow-lg">
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4"/></svg>
                Add Fee
              </button>
            </div>
          </header>

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><rect x="2" y="5" width="20" height="14" rx="2" ry="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>₹{totalDueSum.toLocaleString('en-IN')}</div>
              <div className="stat-label">Total Receivables</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--gt)"}}>₹{totalCollected.toLocaleString('en-IN')}</div>
              <div className="stat-label">Total Collected</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--rt)"}}>₹{totalPending.toLocaleString('en-IN')}</div>
              <div className="stat-label">Total Outstanding</div>
            </div>
          </div>

          
          <div className="stat-card p-6 mb-10 flex flex-col gap-6">
            
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-theme-fdd" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                </svg>
              </div>
              <input type="text" id="student-search" placeholder="Search by student name or ID..." className="w-full pl-12 pr-4 py-3 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm placeholder-theme-fdd" />
            </div>

            <div className="flex items-center gap-3">
              <button type="button" id="unpaid-toggle" aria-pressed="false" className="px-4 py-2 rounded-full border border-theme-b text-xs font-bold uppercase tracking-wider hover:border-theme-p transition-all">
                Unpaid only <span id="unpaid-count" className="font-mono"></span>
              </button>
            </div>

            {(batches.length > 0) ? (<>
            <div className="flex items-center gap-2 overflow-x-auto pb-1.5 custom-scrollbar">
              <span className="text-[0.75rem] font-bold text-theme-fdd uppercase tracking-widest mr-3 font-mono">Filter by Batch:</span>
              <button onClick={(event) => { filterBatch('All') }} 
                className="batch-tab-filter py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all bg-purple-700 text-white border-purple-700 font-mono"
                data-class="All">All</button>
              {batches.map((cls, _i) => {  return (<Fragment key={_i}>
              <button onClick={(event) => { filterBatch((cls.name)) }} 
                className="batch-tab-filter py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all text-theme-pt border-theme-bd hover:bg-theme-bgch font-mono"
                data-class={String((cls.name) ?? "")}>{cls.name}</button>
              </Fragment>); })}
            </div>
            </>) : null}
          </div>

          
          <div id="fees-container">
            {(report.length === 0) ? (<>
            <div className="stat-card p-16 text-center text-theme-fdd">
              <p className="text-5xl mb-4"></p>
              <p className="text-xl font-bold">No students or fees recorded</p>
              <p className="text-sm mt-1">Enroll students and record payments to build the grid.</p>
            </div>
            </>) : (<>

            {batches.map((batch, _i) => { const batchStudents = report.filter(s => s.standard === batch.name); return (<Fragment key={_i}>
            
            {(batchStudents.length > 0) ? (<>
            <div className="class-section mb-10" data-class={String((batch.name) ?? "")}>
              
              
              <div className="flex items-center justify-between mb-4 pl-1">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
                  <h3 className="text-xl font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Batch: <span style={{color: "var(--pt)"}}>{batch.name}</span></h3>
                  <span className="text-xs font-semibold bg-purple-500/10 text-theme-pt border border-purple-500/20 px-2.5 py-1 rounded-full class-count">{batchStudents.length} student{batchStudents.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="flex-grow h-px bg-theme-bd ml-4 hidden sm:block"></div>
              </div>

              
              <div className="grid-container border border-theme-b bg-theme-bgc rounded-xl">
                <table className="data-table" id="fees-table">
                  <thead className="sticky top-0 z-10 shadow-sm">
                    <tr>
                      <th className="col-student text-left">Student Details</th>
                      {months.map((month, _i) => {  return (<Fragment key={_i}>
                      <th className="col-month text-center">{month}</th>
                      </Fragment>); })}
                      <th className="col-summary text-right">Summary Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchStudents.map((student, _i) => {  return (<Fragment key={_i}>
                    <tr className={`student-row ${(student.balance > 0 && student.isActive !== false) ? 'has-balance' : ''} hover:bg-theme-bgch/40 transition-all border-b border-theme-bd ${student.isActive === false ? 'opacity-50 grayscale' : ''}`}>
                      <td className="col-student">
                        <div className="flex items-center gap-3">
                          <img src={placeholderAvatar(student.studentName, 'ffffff')} alt="Avatar" className="w-8 h-8 rounded-full border border-theme-bd object-cover flex-shrink-0" />
                          <div>
                            <div className="font-bold text-theme-fg search-name leading-tight">{student.studentName}</div>
                            <div className="text-[12px] text-theme-pt font-mono font-bold tracking-wider search-id mt-1 inline-block bg-theme-pt/10 px-2 py-0.5 rounded border border-theme-pt/20 leading-none">{student.studentId}</div>
                          </div>
                        </div>
                      </td>

                      {months.map((month, _i) => { const record = student.records[month]; return (<Fragment key={_i}>
                      
                      <td className="col-month text-center">
                        {(record.status === 'Paid') ? (<>
                        <div className="flex flex-col items-center justify-center leading-none">
                          <span className="paid mb-1" title={`Paid ₹${record.amount.toLocaleString('en-IN')} via ${record.method}`}>{formatDate(record.datePaid, {day:'numeric',month:'short'})}</span>
                          <span className="text-[12px] text-theme-fdd font-mono tracking-tighter block mb-1">₹{record.amount.toLocaleString('en-IN')}</span>
                          {(record.feeId) ? (<>
                            <div className="flex items-center gap-1 mt-1 justify-center">
                              {(student.mobileNo) ? (<>
                                <a target="_blank" href={`https://wa.me/91${student.mobileNo}?text=${encodeURIComponent(`Hi ${student.studentName},\n\nWe have received your fee payment of ₹${record.amount} for ${month}.\n\nView your official receipt here:\n${baseUrl}/public/receipt/${record.feeId}\n\nThank you!`)}`} className="text-[12px] bg-emerald-500/20 text-emerald-500 hover:bg-emerald-500 hover:text-white border border-emerald-500/30 p-1 rounded flex items-center justify-center transition-colors font-bold uppercase tracking-wider" title="Send Receipt">
                                  <svg xmlns="http://www.w3.org/2000/svg" width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                                </a>
                              </>) : null}
                              <form method="POST" action={`/teacher/manage_fees/delete/${record.feeId}`} className="inline fee-del-form"
                                data-student={String((student.studentName) ?? "")} data-sid={String((student.studentId) ?? "")} data-month={String((month) ?? "")} data-amount={String((record.amount.toLocaleString('en-IN')) ?? "")} data-method={String((record.method || '') ?? "")} data-date={`${formatDate(record.datePaid, {day:'numeric',month:'short',year:'numeric'})}`}>
                                
                                <button type="submit" className="btn-icon-sm text-[12px] bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white border border-rose-500/20 p-1 rounded flex items-center justify-center transition-colors font-bold uppercase" title="Delete Fee">
                                  <svg xmlns="http://www.w3.org/2000/svg" width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                                </button>
                              </form>
                            </div>
                          </>) : null}
                        </div>
                        </>) : (record.status === 'NA') ? (<>
                        <div className="flex flex-col items-center justify-center leading-none">
                          <span className="na-chip" title={`${month} not applicable for ${student.studentName}${record.reason ? ' — ' + record.reason : ''}`}>N/A</span>
                          {(record.reason) ? (<>
                          <span className="na-reason" title={String((record.reason) ?? "")}>{record.reason}</span>
                          </>) : null}
                        </div>
                        </>) : (<>
                        <span className="unpaid">-</span>
                        </>)}
                      </td>
                      </Fragment>); })}

                      <td className="col-summary text-right">
                        <div className="flex flex-col items-end gap-0.5 text-xs">
                          <div className="text-theme-fd font-medium">Due: <span className="font-mono text-theme-fg">₹{student.totalDue.toLocaleString('en-IN')}</span></div>
                          <div className="text-brand-green font-bold">Paid: <span className="font-mono">₹{student.totalPaid.toLocaleString('en-IN')}</span></div>
                          {(student.balance > 0) ? (<>
                          <div className="text-brand-red font-extrabold">Bal: <span className="font-mono">₹{student.balance.toLocaleString('en-IN')}</span></div>
                          </>) : (<>
                          <div className="text-brand-green font-extrabold">Clear ✓</div>
                          </>)}
                        </div>
                      </td>
                    </tr>
                    </Fragment>); })}
                  </tbody>
                </table>
              </div>

              
              <div className="no-results-msg hidden p-10 text-center text-theme-fdd stat-card border border-t-0 rounded-b-xl">
                <p className="text-3xl mb-2"></p>
                <p className="font-semibold text-sm">No students match your search in {batch.name}.</p>
              </div>
            </div>
            </>) : null}
            </Fragment>); })}

            </>)}
          </div>

        </div>

        
        <div className="modal-overlay" id="add-fee-modal">
          <div className="modal-box max-w-md" style={{background: "var(--bgc)", border: "1px solid var(--bd)", borderRadius: "18px", padding: "24px"}}>
            
            
            <div className="flex justify-between items-start mb-6 border-b border-theme-bd pb-4">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight" style={{fontFamily: "'Unbounded', sans-serif"}} ref={imp({color: "var(--pt) !important"})}>Add <span  ref={imp({color: "var(--fg) !important"})}>Fee Payment</span></h2>
                <p className="dash-sub mt-1">Record a student fee payment</p>
              </div>
              <button onClick={(event) => { closeModal('add-fee-modal') }} className="text-theme-fdd hover:text-theme-fg text-2xl font-bold leading-none" aria-label="Close">&times;</button>
            </div>

            
            <div>
              <form id="add-fee-form" action="/teacher/add_fees" method="POST" className="space-y-4">
                
                
                <div>
                  <label htmlFor="student-id" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Select Student</label>
                  <select id="student-id" name="studentId" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required>
                    <option value="" disabled selected>Select Student...</option>
                    {students.map((user, _i) => {  return (<Fragment key={_i}>
                    <option value={String((user._id) ?? "")} data-student-id={String((user.studentId) ?? "")} data-name={String((user.studentName) ?? "")} data-standard-id={String((user.batch ? user.batch._id : '') ?? "")} data-standard-name={String((user.batch ? user.batch.name : 'Unknown') ?? "")} data-monthly-fee={String((user.monthlyFee) ?? "")}>
                      {user.studentId} — {user.studentName}
                    </option>
                    </Fragment>); })}
                  </select>
                </div>

                <p id="fee-student-line" className="text-xs font-semibold text-theme-fdd" aria-live="polite"></p>
                <div className="grid grid-cols-2 gap-4" style={{display: "none"}}>
                  <div>
                    <label htmlFor="student-name" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Student Name</label>
                    <input type="text" id="student-name" name="studentName" readOnly className="w-full px-4 py-2 bg-theme-bgc/50 text-theme-fdd border border-theme-b rounded-lg cursor-not-allowed text-xs font-semibold" />
                  </div>
                  <div>
                    <label htmlFor="student-standard-display" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Batch</label>
                    <input type="text" id="student-standard-display" readOnly className="w-full px-4 py-2 bg-theme-bgc/50 text-theme-fdd border border-theme-b rounded-lg cursor-not-allowed text-xs font-semibold" />
                    <input type="hidden" id="student-standard" name="standard" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="month" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Month</label>
                    <select id="month" name="month" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required>
                      <option value="" disabled selected>Select Month...</option>
                      
                      {allMonths.map((m, _i) => {  return (<Fragment key={_i}>
                      <option value={String((m) ?? "")} selected={!!(new Date().toLocaleString('en-US', {month: 'long'}) === m)}>{m}</option>
                      </Fragment>); })}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="year" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Year</label>
                    <input type="number" id="year" name="year" defaultValue={String((new Date().getFullYear()) ?? "")} className="w-full px-4 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" required />
                  </div>
                </div>

                <label id="na-option" className="flex items-start gap-3 p-3 rounded-lg border border-theme-b bg-theme-bgc/50 cursor-pointer hover:border-theme-p transition-all">
                  <input type="checkbox" id="mark-na" className="mt-0.5 w-4 h-4 accent-purple-700 flex-shrink-0" />
                  <span className="leading-snug">
                    <span className="block text-[0.75rem] font-bold text-theme-fg font-mono uppercase tracking-widest">Mark as N/A instead</span>
                    <span className="block text-[12px] text-theme-fdd mt-1">Student wasn't enrolled this month — no fee is owed. Keeps it out of dues, defaulters and the fee sheet.</span>
                  </span>
                </label>

                <div id="na-reason-field" className="hidden">
                  <label htmlFor="na-reason-select" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Reason <span className="text-brand-red">*</span></label>
                  <select id="na-reason-select" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm">
                    <option value="" disabled selected>Select reason...</option>
                    {naReasons.map((r, _i) => {  return (<Fragment key={_i}>
                    <option value={String((r) ?? "")}>{r}</option>
                    </Fragment>); })}
                    <option value="__other">Other...</option>
                  </select>
                  <input type="text" id="na-reason-other" maxLength="120" placeholder="Type the reason" autoComplete="off"
                    className="hidden w-full mt-2 px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" />
                </div>

                <div id="payment-fields" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="amount" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Amount (₹)</label>
                    <input type="number" id="amount" name="amount" placeholder="e.g., 5000" className="w-full px-4 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" required />
                  </div>
                  <div>
                    <label htmlFor="method" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Payment Method</label>
                    <select id="method" name="method" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required>
                      <option value="" disabled selected>Select Method...</option>
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Razorpay">Razorpay</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="date-paid" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Date Paid</label>
                  <input type="date" id="date-paid" name="datePaid" className="w-full px-4 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" required />
                </div>
                </div>

                <button type="submit" id="add-fee-submit" className="w-full py-3.5 mt-5 btn-solid-purple flex items-center justify-center gap-2 shadow-lg">Submit Fee ✓</button>
              </form>
            </div>
            
            <div id="message-box" className="mt-4 p-3 rounded-lg text-center hidden text-xs font-semibold"></div>
          </div>
        </div>

        
        <div className="modal-overlay" id="generate-sheet-modal">
          <div className="modal-box w-full max-w-md pb-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold font-mono tracking-wider text-theme-fg uppercase">Print Fee Sheet</h2>
              <button type="button" onClick={(event) => { closeModal('generate-sheet-modal') }} className="text-theme-fdd hover:text-theme-pt transition-colors p-1 bg-theme-bg rounded-lg">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </div>
            
            <form action="/teacher/print_fee_sheet" method="GET" target="_blank" className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label htmlFor="sheet-max-pages" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Max Pages</label>
                  <select id="sheet-max-pages" name="maxPages" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm">
                    <option value="2">2 Pages (Default)</option>
                    <option value="3">3 Pages</option>
                    <option value="4">4 Pages</option>
                    <option value="0">Auto (Don't Shrink)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sheet-month" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Month</label>
                  <select id="sheet-month" name="month" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all font-medium text-sm" required>
                    <option value="" disabled>Select Month...</option>
                    
                    {sheetMonths.map((m, _i) => {  return (<Fragment key={_i}>
                    <option value={String((m) ?? "")} selected={!!(new Date().toLocaleString('en-US', {month: 'long'}) === m)}>{m}</option>
                    </Fragment>); })}
                  </select>
                </div>
                <div>
                  <label htmlFor="sheet-year" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Year</label>
                  <input type="number" id="sheet-year" name="calendarYear" defaultValue={String((new Date().getFullYear()) ?? "")} className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:border-theme-p focus:ring-2 focus:ring-theme-pm/20 transition-all text-sm font-medium" required />
                </div>
              </div>

              <button type="submit" onClick={(event) => { closeModal('generate-sheet-modal') }} className="w-full py-3.5 btn-solid-purple flex items-center justify-center gap-2 shadow-lg">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
                Generate PDF Sheet
              </button>
            </form>
          </div>
        </div>

      </main>
    </div>
  </div>


  <dialog id="fee-del-dialog" aria-labelledby="fee-del-title" className="rounded-2xl p-0 border border-theme-b text-theme-fg shadow-2xl" style={{background: "var(--bg2)", maxWidth: "26rem", width: "calc(100% - 2rem)"}}>
    <div className="p-6">
      <h2 id="fee-del-title" className="text-lg font-extrabold mb-1" style={{color: "var(--rt)"}}>Delete this fee payment?</h2>
      <p className="text-sm text-theme-fdd mb-4">You are about to permanently delete:</p>
      <dl id="fee-del-details" className="text-sm rounded-xl border border-theme-b p-4 grid gap-1.5" style={{gridTemplateColumns: "auto 1fr", columnGap: "1rem"}}></dl>
      <p className="text-xs text-theme-fdd mt-3">The receipt link for this payment will stop working. This cannot be undone.</p>
      <div className="mt-5 flex justify-end gap-3">
        <button type="button" id="fee-del-cancel" className="px-4 py-2 text-sm font-bold rounded-lg border border-theme-b hover:bg-theme-bgch/50">Cancel</button>
        <button type="button" id="fee-del-confirm" className="px-4 py-2 text-sm font-bold rounded-lg bg-red-600 text-white hover:bg-red-700">Delete</button>
      </div>
    </div>
  </dialog>
  

    </div>
  );
}

export default staffPage(Fees, "/staff/fees");
