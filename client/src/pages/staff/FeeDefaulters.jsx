import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./FeeDefaulters.css";
import legacyScript from "./feedefaulters.legacy.js?raw";
import { useLegacyPage } from "../../legacy";
import { placeholderAvatar } from '../../utils/placeholderAvatar';

function FeeDefaulters(props) {
  const { defaulters, effectiveMonths, headerUrl, monthData, selectedYear, selectedYearStr, years, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  const byClass = {};
  defaulters.forEach(d => { if (!byClass[d.standard]) byClass[d.standard] = []; byClass[d.standard].push(d); });
  const getBatchOrderValue = (name) => { if (!name) return 999; const lowerName = name.toLowerCase(); if (lowerName.includes("pre") || lowerName.includes("kg")) return 0; const match = lowerName.match(/^(\d+)/); if (match) return parseInt(match[1]); return 100; };
  const sortedClasses = Object.keys(byClass).sort((a, b) => getBatchOrderValue(a) - getBatchOrderValue(b));
  return (
    <div className={`pg-fee-defaulters text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />

    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div id="print-container"></div>

        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Link to="/staff/fees" className="text-theme-fdd hover:text-theme-pt transition-colors" aria-label="Back">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                </Link>
                <h1 className="dash-greeting m-0" style={{marginBottom: "0"}}>Fee <span style={{color: "var(--pt)"}}>Defaulters</span></h1>
              </div>
              <p className="dash-sub">Unpaid fees up to {new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              <span className="text-[0.75rem] font-bold text-theme-fdd uppercase tracking-widest mr-2 font-mono hidden md:inline-block">Quick Navigation:</span>
              <a href="#class-section" className="py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all text-theme-pt border-theme-bd hover:bg-theme-bgch font-mono bg-theme-bgc">Batch-wise Overview</a>
              <a href="#month-section" className="py-1.5 px-4 rounded-full text-[0.75rem] font-bold uppercase tracking-wider border transition-all text-theme-pt border-theme-bd hover:bg-theme-bgch font-mono bg-theme-bgc">Month-wise Breakdown</a>
            </div>
          </header>

          {(defaulters.length === 0) ? (<>
          <div className="stat-card p-16 text-center text-theme-fdd">
            <p className="text-5xl mb-4"></p>
            <p className="text-xl font-bold">No defaulters!</p>
            <p className="text-sm mt-1">All students are up to date for this period.</p>
          </div>
          </>) : (<>

          
          <section id="class-section" className="mb-16 printable-section" data-print-title="ALL BATCHES FEE DEFAULTERS">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-theme-bd pb-4 mb-8">
              <h2 className="text-2xl font-black uppercase tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Batch-wise <span style={{color: "var(--pt)"}}>Defaults</span></h2>
              <button type="button" className="btn-outline-purple print-section-btn flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-theme-pt" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download All Batches
              </button>
            </div>
            

            {sortedClasses.map((cls, _i) => {  return (<Fragment key={_i}>
            <div className="mb-10 printable-block">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
                  <h3 className="text-lg font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}} className="class-header-marker" data-print-title={`Batch ${cls} Fee Defaulters`}>Batch: <span className="class-header" style={{color: "var(--pt)"}}>{cls}</span></h3>
                  <span className="text-xs font-semibold bg-red-500/10 text-brand-red border border-red-500/20 px-2.5 py-1 rounded-full">{byClass[cls].length} student{byClass[cls].length !== 1 ? 's' : ''}</span>
                </div>
                <button type="button" className="btn-outline-purple print-btn flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider font-mono py-1 px-2.5">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-theme-pt" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download Batch {cls}
                </button>
              </div>

              <div className="grid-container border border-theme-b bg-theme-bgc rounded-xl print-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="text-left font-mono">ID</th>
                      <th className="text-left font-mono">Name</th>
                      <th className="text-left font-mono">Mobile</th>
                      <th className="text-left font-mono">Unpaid {selectedYear}-{selectedYear+1}</th>
                      <th className="text-right font-mono">Balance Due</th>
                      <th className="text-center font-mono print-hidden">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byClass[cls].map((d, _i) => {  return (<Fragment key={_i}>
                    <tr className="hover:bg-theme-bgch/40 transition-all border-b border-theme-bd">
                      <td className="font-mono text-theme-pt text-xs">{d.studentId}</td>
                      <td className="font-bold text-theme-fg">
                        <div className="flex items-center gap-2.5">
                          <img src={String((d.profilePhoto || placeholderAvatar(d.studentName, 'ffffff')) ?? "")} alt="Profile" className="w-8 h-8 rounded-full border border-theme-bd object-cover shadow-sm flex-shrink-0 bg-theme-bg2" />
                          <span>{d.studentName}</span>
                        </div>
                      </td>
                      <td className="text-theme-fd text-xs font-medium">{d.mobileNo || '—'}</td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          {d.unpaidMonths.map((m, _i) => {  return (<Fragment key={_i}>
                          <span className="bg-red-500/10 text-brand-red border border-red-500/20 px-2 py-0.5 rounded text-[12px] font-mono font-bold tracking-wider uppercase">{m}</span>
                          </Fragment>); })}
                        </div>
                      </td>
                      <td className="text-right font-extrabold text-brand-red font-mono">₹{d.balance.toLocaleString('en-IN')}</td>
                      <td className="text-center print-hidden">
                        {(d.mobileNo) ? (<>
                          <a target="_blank" href={`https://wa.me/91${d.mobileNo}?text=${encodeURIComponent(`Hi ${d.studentName},\n\nThis is a gentle reminder that your fees for ${d.unpaidMonths.join(', ')} are currently pending.\n\nTotal Due: ₹${d.balance}\n\nYou can view and download your full fee summary here:\n${baseUrl}/public/fee-summary/${d.id}/${d.sig}\n\nPlease arrange for payment at your earliest convenience.\n\nThanks!`)}`} className="bg-[#128c4f] text-white hover:bg-[#0f7a44] text-[12px] px-3 py-1.5 rounded uppercase font-bold inline-flex items-center gap-1 transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg> WA Remind
                          </a>
                        </>) : null}
                        {(d.email) ? (<>
                          <button type="button" onClick={(event) => { sendFeeReminder(event.currentTarget, (d.id), (d.studentName.replace(/'/g, "\\'")), (d.email), (d.unpaidMonths.join(', ')), (d.balance)) }} className="bg-[#4b2d84] text-white hover:bg-purple-800 text-[12px] px-3 py-1.5 rounded uppercase font-bold inline-flex items-center gap-1 transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg> <span>Email</span>
                          </button>
                        </>) : (<>
                          <span className="text-[12px] text-theme-fdd font-mono">No Email</span>
                        </>)}
                      </td>
                    </tr>
                    </Fragment>); })}
                  </tbody>
                </table>
              </div>
            </div>
            </Fragment>); })}
          </section>

          
          <section id="month-section" className="mb-12 printable-section" data-print-title="ALL MONTHS FEE DEFAULTERS">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-theme-bd pb-4 mb-8">
              <h2 className="text-2xl font-black uppercase tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Month-wise <span style={{color: "var(--pt)"}}>Breakdown</span></h2>
              <button type="button" className="btn-outline-purple print-section-btn flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-theme-pt" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download All Months
              </button>
            </div>

            {effectiveMonths.map((month, _i) => { if (!monthData[month]) return; const rows = monthData[month]; return (<Fragment key={_i}>
            <div className="mb-10 printable-block">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
                  <h3 className="text-lg font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}} className="month-badge-marker" data-print-title={`Month: ${month} ${selectedYear}-${selectedYear+1} Defaulters`}>Month: <span className="month-badge" style={{color: "var(--pt)"}}>{month}</span></h3>
                  <span className="text-xs font-semibold bg-red-500/10 text-brand-red border border-red-500/20 px-2.5 py-1 rounded-full">{rows.length} student{rows.length !== 1 ? 's' : ''} unpaid</span>
                </div>
                <button type="button" className="btn-outline-purple print-btn flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider font-mono py-1 px-2.5">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-theme-pt" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download {month}
                </button>
              </div>

              <div className="grid-container border border-theme-b bg-theme-bgc rounded-xl print-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="text-left font-mono">Batch</th>
                      <th className="text-left font-mono">ID</th>
                      <th className="text-left font-mono">Student Name</th>
                      <th className="text-right font-mono">Amount Due</th>
                      <th className="text-center font-mono print-hidden">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, _i) => {  return (<Fragment key={_i}>
                    <tr className="hover:bg-theme-bgch/40 transition-all border-b border-theme-bd">
                      <td className="font-bold text-theme-pt">{r.standard}</td>
                      <td className="font-mono text-theme-fdd text-xs">{r.studentId}</td>
                      <td className="font-bold text-theme-fg">
                        <div className="flex items-center gap-2.5">
                          <img src={String((r.profilePhoto || placeholderAvatar(r.studentName, 'ffffff')) ?? "")} alt="Profile" className="w-8 h-8 rounded-full border border-theme-bd object-cover shadow-sm flex-shrink-0 bg-theme-bg2" />
                          <span>{r.studentName}</span>
                        </div>
                      </td>
                      <td className="text-right font-bold text-brand-red font-mono">₹{r.balance.toLocaleString('en-IN')}</td>
                      <td className="text-center print-hidden">
                        {(r.mobileNo) ? (<>
                          <a target="_blank" href={`https://wa.me/91${r.mobileNo}?text=${encodeURIComponent(`Hi ${r.studentName},\n\nThis is a gentle reminder that your fees for ${month} are currently pending.\n\nTotal Due: ₹${r.balance}\n\nYou can view and download your full fee summary here:\n${baseUrl}/public/fee-summary/${r.id}/${r.sig}\n\nPlease arrange for payment at your earliest convenience.\n\nThanks!`)}`} className="bg-[#128c4f] text-white hover:bg-[#0f7a44] text-[12px] px-3 py-1.5 rounded uppercase font-bold inline-flex items-center gap-1 transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg> WA Remind
                          </a>
                        </>) : null}
                        {(r.email) ? (<>
                          <button type="button" onClick={(event) => { sendFeeReminder(event.currentTarget, (r.id), (r.studentName.replace(/'/g, "\\'")), (r.email), (month), (r.balance)) }} className="bg-[#4b2d84] text-white hover:bg-purple-800 text-[12px] px-3 py-1.5 rounded uppercase font-bold inline-flex items-center gap-1 transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg> <span>Email</span>
                          </button>
                        </>) : (<>
                          <span className="text-[12px] text-theme-fdd font-mono">No Email</span>
                        </>)}
                      </td>
                    </tr>
                    </Fragment>); })}
                  </tbody>
                </table>
              </div>
            </div>
            </Fragment>); })}
          </section>

          </>)}
        </div>

        
      </main>
    </div>
  </div>

    </div>
  );
}

export default staffPage(FeeDefaulters, "/staff/fees/defaulters");
