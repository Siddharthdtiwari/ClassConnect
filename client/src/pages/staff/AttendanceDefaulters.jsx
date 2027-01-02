import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./AttendanceDefaulters.css";

function AttendanceDefaulters(props) {
  const { defaulters, headerUrl, month, year, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  const printMonthName = typeof month !== 'undefined' ? new Date(year, parseInt(month) - 1).toLocaleString('default', { month: 'long' }) : 'Unknown';
  return (
    <div className={`pg-attendance-defaulters text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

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
                  <h1 className="dash-greeting m-0" style={{marginBottom: "0"}}>Attendance <span style={{color: "var(--pt)"}}>Defaulters</span></h1>
        </div>
        <p className="dash-sub">
          Below 75% for {printMonthName} {year}
        </p>
      </div>

      <div className="flex gap-3 flex-wrap items-center">
        
        {(defaulters.length > 0) ? (<>
          <a href={`/teacher/defaulters/download/${year}/${month}`} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono px-4 py-2 rounded-xl">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
            Download PDF
          </a>
        </>) : null}
      </div>
    </header>

    {(defaulters.length > 0) ? (<>
      <div className="stat-card p-6 sm:p-8 mb-8">
        <div className="overflow-x-auto rounded-xl shadow-sm border border-theme-bd print-table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student Name</th>
                <th>Student ID</th>
                <th>Standard</th>
                <th>Phone No</th>
                <th className="text-center">Present</th>
                <th className="text-center">Absent</th>
                <th className="text-center">Attendance %</th>
              </tr>
            </thead>
            <tbody>
              {defaulters.map((d, _i) => { const percentage = d.total > 0 ? ((d.present / d.total) * 100).toFixed(2) : 0; const danger = percentage < 50; return (<Fragment key={_i}>
                <tr className="hover:bg-theme-bgch/40 transition-all border-b border-theme-bd">
                  <td className="font-bold text-theme-fg">{d.studentName}</td>
                  <td className="font-mono text-theme-pt text-xs">{d.studentId}</td>
                  <td className="font-bold text-theme-fdd text-xs uppercase tracking-wider">{d.standard}</td>
                  <td className="text-theme-fd text-xs font-medium">{d.mobileNo}</td>
                  <td className="text-center text-brand-green font-black font-mono">{d.present}</td>
                  <td className="text-center text-brand-red font-black font-mono">{d.absent}</td>
                  <td className={`text-center font-black font-mono ${danger ? 'text-brand-red' : 'text-brand-purple'}`}>
                    {percentage}%
                  </td>
                </tr>
              </Fragment>); })}
            </tbody>
          </table>
        </div>
      </div>
    </>) : (<>
      <div className="stat-card p-16 text-center text-theme-fdd flex flex-col items-center">
        <span className="text-5xl mb-4 block"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{opacity: "0.4", margin: "0 auto"}}><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg></span>
        <h3 className="text-xl font-bold mb-1">Excellent Attendance!</h3>
        <p className="text-sm mt-1">No students fell below the 75% attendance threshold for {printMonthName} {year}.</p>
      </div>
    </>)}
  </div>

      </main>
    </div>
  </div>

    </div>
  );
}

export default staffPage(AttendanceDefaulters, (p) => `/staff/attendance/defaulters/${p.year}/${p.month}`);
