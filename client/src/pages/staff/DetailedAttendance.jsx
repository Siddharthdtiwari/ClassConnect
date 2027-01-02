import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { imp, formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./DetailedAttendance.css";
import legacyScript from "./detailedattendance.legacy.js?raw";
import { useLegacyPage } from "../../legacy";
import MonthNav from "../../components/MonthNav";
import { academicMonthList, currentMonthIndex } from "../../utils/academicMonths";

function DetailedAttendance(props) {
  const { allDates, report, monthNav, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  const ayMonths = academicMonthList(viewingYear);
  const dateKeys = {};
  allDates.forEach(date => { const monthYear = date.substring(0, 7); if (!dateKeys[monthYear]) { dateKeys[monthYear] = []; } dateKeys[monthYear].push(date); });
  const sortedMonthYears = Object.keys(dateKeys).sort();
  let totalDateAndPercentageColumns = 0;
  sortedMonthYears.forEach(monthYear => { totalDateAndPercentageColumns += dateKeys[monthYear].length + 1; });
  return (
    <div className={`pg-detailed-attendance text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
          
          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Link to="/staff/attendance" className="text-theme-fdd hover:text-theme-pt transition-colors" aria-label="Back">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                </Link>
                <h1 className="dash-greeting m-0" style={{marginBottom: "0"}}>Detailed <span style={{color: "var(--pt)"}}>Attendance</span></h1>
              </div>
              <p className="dash-sub">Teacher area · Full attendance sheet</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              <MonthNav label={monthNav.label} prevTo={monthNav.prev ? `/staff/attendance/detailed?month=${monthNav.prev}` : null} nextTo={monthNav.next ? `/staff/attendance/detailed?month=${monthNav.next}` : null} />
              <button onClick={(event) => { openModal('download-ledger-modal') }} className="btn-solid-purple flex items-center gap-2 shadow-lg hover:scale-105 transition-transform text-[12px] font-bold uppercase tracking-wider font-mono">
                ⬇ Download PDF
              </button>
            </div>
          </header>

          
          <div className="stat-card p-6 sm:p-8 mb-10">
            <div className="overflow-x-auto rounded-xl border border-theme-b bg-theme-bgc custom-scrollbar">
              <table className="report-table w-full border-collapse min-w-max">
                <thead>
                  

                  <tr className="sticky-header row-1-header month-group-header">
                    <th className="sticky-col-left" rowSpan="2">
                      <div className="header-content">Student Name / ID</div>
                    </th>

                    {sortedMonthYears.map((monthYear, _i) => { const monthName = new Date(monthYear + '-01').toLocaleString('default', { month: 'long' }); return (<Fragment key={_i}>
                    <th colSpan={dateKeys[monthYear].length + 1} className="border-l border-r border-theme-b">
                      <div className="header-content">{monthName} {monthYear.substring(0, 4)}</div>
                    </th>
                    </Fragment>); })}

                    <th className="sticky-col-right-overall overall-final-col text-sm" rowSpan="2">
                      <div className="header-content">OVERALL</div>
                    </th>
                  </tr>

                  <tr className="sticky-header row-2-header day-header-row">
                    {sortedMonthYears.map((monthYear, _i) => {  return (<Fragment key={_i}>
                    {dateKeys[monthYear].map((date, _i) => { const dayNumber = new Date(date).getDate().toString().padStart(2, '0'); return (<Fragment key={_i}>
                    <th  ref={imp({background: "rgba(124, 58, 237, 0.15) !important", color: "var(--pt) !important"})}>
                      <div className="header-content">{dayNumber}</div>
                    </th>
                    </Fragment>); })}
                    <th className="monthly-percentage-col border-r-2 border-theme-b font-bold"  ref={imp({background: "rgba(124, 58, 237, 0.25) !important", color: "var(--pt) !important"})}>
                      <div className="header-content">%</div>
                    </th>
                    </Fragment>); })}
                  </tr>
                </thead>
                <tbody>
                  {(report && report.length > 0) ? (<>
                  {report.map((student, _i) => { const overallPercentage = student.totalRecordedDays > 0 ? ((student.presentCount / student.totalRecordedDays) * 100).toFixed(1) : 'N/A'; return (<Fragment key={_i}>
                  <tr id={`student-row-${student.studentId}`} className={`hover:bg-theme-bgch/40 border-b border-theme-bd transition-all ${student.isActive === false ? 'opacity-50 grayscale' : ''}`}>
                    <td className="sticky-col-left font-bold text-theme-fg">
                      <div className="cell-content">
                        <div className="font-bold text-theme-fg text-sm">{student.studentName}</div>
                        <span className="text-xs text-theme-pt font-mono font-bold">({student.studentId})</span>
                      </div>
                    </td>

                    {sortedMonthYears.map((monthYear, _i) => { let monthlyPresent = 0; let monthlyRecorded = 0; dateKeys[monthYear].forEach((d) => { const st = student.records[d]; if (st === 'P') monthlyPresent++; if (st === 'P' || st === 'A') monthlyRecorded++; }); const monthlyPercentage = monthlyRecorded > 0 ? ((monthlyPresent / monthlyRecorded) * 100).toFixed(1) : 'N/A'; return (<Fragment key={_i}>
                    {dateKeys[monthYear].map((date, _i) => { const status = student.records[date] || '-'; return (<Fragment key={_i}>
                     <td className={String(((status === 'P') ? 'text-xs font-bold border-r border-theme-bd status-P' : (status === 'A') ? 'text-xs font-bold border-r border-theme-bd status-A' : (status === 'H') ? 'text-xs font-bold border-r border-theme-bd status-H' : 'text-xs font-bold border-r border-theme-bd status-N') ?? "")}>
                       <div className="cell-content">{status}</div>
                     </td>
                    </Fragment>); })}

                    
                    <td className={String(((monthlyRecorded > 0) ? ((parseFloat(monthlyPercentage) >= 75) ? 'monthly-percentage-col text-xs font-bold border-r border-theme-b font-mono pct-good' : 'monthly-percentage-col text-xs font-bold border-r border-theme-b font-mono pct-poor') : 'monthly-percentage-col text-xs font-bold border-r border-theme-b font-mono pct-na') ?? "")}>
                      <div className="cell-content">{monthlyPercentage}{monthlyRecorded > 0 ? '%' : ''}</div>
                    </td>
                    </Fragment>); })}

                    
                    <td className="sticky-col-right-overall font-black text-xs font-mono">
                      <div className="cell-content">
                        <span className={String(((student.totalRecordedDays > 0) ? ((parseFloat(overallPercentage) >= 75) ? 'inline-block px-2.5 py-1 rounded-md overall-good' : 'inline-block px-2.5 py-1 rounded-md overall-poor') : 'inline-block px-2.5 py-1 rounded-md overall-na') ?? "")}>
                          {overallPercentage}{student.totalRecordedDays > 0 ? '%' : ''}
                        </span>
                      </div>
                    </td>
                  </tr>
                  </Fragment>); })}
                  </>) : (<>
                  <tr>
                    <td colSpan={totalDateAndPercentageColumns + 2} className="text-center py-12 text-theme-fdd font-semibold text-sm">
                      <div className="cell-content" style={{justifyContent: "center"}}>No student or attendance records found.</div>
                    </td>
                  </tr>
                  </>)}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </main>
    </div>
  </div>

  
  <div className="modal-overlay" id="download-ledger-modal">
    <div className="modal-box">
      <div className="modal-header">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">📄</span>
              <h2 className="text-xl font-extrabold tracking-tight">Download Attendance PDF</h2>
            </div>
            <p className="text-purple-200 text-xs font-semibold">Export a printable attendance ledger</p>
          </div>
          <button onClick={(event) => { closeModal('download-ledger-modal') }} className="text-white/60 hover:text-white text-3xl font-light leading-none" aria-label="Close">&times;</button>
        </div>
      </div>

      <div className="modal-body">
        <form id="download-ledger-form" className="space-y-4">
          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Range Type</label>
            <select id="ledger-mode" aria-label="Report type" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer">
              <option value="month">Particular Month</option>
              <option value="range">Custom Date Range</option>
            </select>
          </div>

          <div id="ledger-month-fields" className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Month</label>
              <select id="ledger-month" aria-label="Month" defaultValue={ayMonths[currentMonthIndex(ayMonths)] ? ayMonths[currentMonthIndex(ayMonths)].month : undefined} className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer">
                {ayMonths.map((m) => <option key={m.month} value={m.month} data-year={m.year}>{m.name} {m.year}</option>)}
              </select>
              <input type="hidden" id="ledger-year" value={(ayMonths[0] || {}).year || ""} readOnly />
            </div>
          </div>

          <div id="ledger-range-fields" className="grid grid-cols-2 gap-4 hidden">
            <div>
              <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Start Date</label>
              <input type="date" id="ledger-start" data-ay="1" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs font-mono" />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">End Date</label>
              <input type="date" id="ledger-end" data-ay="1" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs font-mono" />
            </div>
          </div>

          <div id="ledger-student-toggle" className="hidden flex items-center gap-2 bg-theme-bgc border border-theme-b rounded-xl px-4 py-3">
            <input type="checkbox" id="ledger-student-only" checked className="w-4 h-4 cursor-pointer" />
            <label htmlFor="ledger-student-only" className="text-xs font-semibold text-theme-fg cursor-pointer">
              Only for <span id="ledger-student-name" className="font-bold text-theme-pt"></span> (uncheck for all students)
            </label>
          </div>

          <button type="submit" className="btn-solid-purple w-full py-3.5 text-sm mt-4 shadow-xl">Download PDF ✓</button>
        </form>
      </div>
    </div>
  </div>

  <div id="ledger-dates-data"  style={{display: "none"}}><span dangerouslySetInnerHTML={{__html: JSON.stringify(allDates || [])}} /></div>

  

  

    </div>
  );
}

export default staffPage(DetailedAttendance, "/staff/attendance/detailed");
