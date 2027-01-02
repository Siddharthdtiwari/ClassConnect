import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { imp, formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./BulkAttendance.css";
import legacyScript from "./bulkattendance.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function BulkAttendance(props) {
  const { attendanceMap, daysArray, selectedMonth, selectedYear, students, years, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  const mNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const monthName = new Date(selectedYear, selectedMonth - 1).toLocaleString('default', { month: 'long' });
  return (
    <div className={`pg-bulk-attendance text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Link to="/staff/attendance" className="text-theme-fdd hover:text-theme-pt transition-colors" aria-label="Back">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                </Link>
                <h1 className="dash-greeting m-0" style={{marginBottom: "0"}}>Bulk <span style={{color: "var(--pt)"}}>Attendance</span></h1>
              </div>
              <p className="dash-sub">Tap a cell to cycle status: <span className="text-brand-green font-bold">P</span> &rarr; <span className="text-brand-red font-bold">A</span> &rarr; <span className="text-brand-purple font-bold">H</span></p>
            </div>

            
            <div className="stat-card p-4 flex flex-wrap gap-4 items-center w-full xl:w-auto">
              <form id="filter-form" action="/teacher/bulk_attendance" method="GET" className="flex gap-3 items-center">
                <div>
                  <select name="month" className="px-3 py-1.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer" onChange={(event) => { document.getElementById('filter-form').submit() }}>
                    
                    {mNames.map((m, index) => {  return (<Fragment key={index}>
                    <option value={String((index + 1) ?? "")} selected={!!((index + 1) === selectedMonth)}>{m}</option>
                    </Fragment>); })}
                  </select>
                </div>
                <div>
                  <select name="year" className="px-3 py-1.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer" onChange={(event) => { document.getElementById('filter-form').submit() }}>
                    {years.map((y, _i) => {  return (<Fragment key={_i}>
                    <option value={String((y) ?? "")} selected={!!(y === selectedYear)}>{y}</option>
                    </Fragment>); })}
                  </select>
                </div>
              </form>

              <div className="h-6 w-px bg-theme-bd hidden sm:block"></div>

              <button onClick={(event) => { saveAttendance() }} id="save-btn" className="btn-solid-purple w-full sm:w-auto flex items-center justify-center gap-2 shadow-lg py-2 px-6">
                Save Changes ✓
              </button>
            </div>
          </header>

          
          <div className="stat-card p-6 sm:p-8 mb-10">
            <div className="overflow-x-auto rounded-xl border border-theme-b bg-theme-bgc" style={{maxHeight: "70vh"}}>
              <table className="report-table w-full min-w-max border-collapse">
                <thead>
                  <tr className="sticky-header row-1-header month-header">
                    <th className="sticky-col-left">
                      <div className="header-content">Student Name</div>
                    </th>
                    
                    <th colSpan={daysArray.length} className="border-l border-theme-bd">
                      <div className="header-content">{monthName} {selectedYear}</div>
                    </th>
                  </tr>

                  <tr className="sticky-header row-2-header day-header">
                    <th className="sticky-col-left"  ref={imp({background: "rgba(124, 58, 237, 0.15) !important", color: "var(--pt) !important"})}>
                      <div className="header-content text-xs font-mono font-bold">ID / Name</div>
                    </th>
                    {daysArray.map((date, _i) => { const dayNum = date.split('-')[2]; return (<Fragment key={_i}>
                    <th className="min-w-[40px] text-xs font-mono font-bold">
                      <div className="header-content">{dayNum}</div>
                    </th>
                    </Fragment>); })}
                  </tr>
                </thead>
                <tbody>
                  {students.map((student, _i) => {  return (<Fragment key={_i}>
                  <tr className="hover:bg-theme-bgch/40 border-b border-theme-bd transition-all">
                    <td className="sticky-col-left font-bold text-theme-fg">
                      <div className="cell-content">
                        <div className="font-bold text-theme-fg text-sm">{student.studentName}</div>
                        <div className="text-xs text-theme-pt font-mono font-bold">{student.studentId}</div>
                      </div>
                    </td>

                    {daysArray.map((date, _i) => { const cellKey = `${student.studentId}|${student.batch ? student.batch._id : student.batch}`; const status = (attendanceMap[date] && attendanceMap[date][cellKey]) ? attendanceMap[date][cellKey] : ''; let statusClass = 'status-empty'; if(status === 'P') statusClass = 'status-P'; if(status === 'A') statusClass = 'status-A'; if(status === 'H') statusClass = 'status-H'; return (<Fragment key={_i}>
                    <td className={`status-cell ${statusClass} border-r border-theme-bd`} data-date={String((date) ?? "")} data-student={String((student.studentId) ?? "")} data-batch={String((student.batch._id || student.batch) ?? "")} data-status={String((status) ?? "")} onClick={(event) => { cycleStatus(event.currentTarget) }}>
                      {status || '-'}
                    </td>
                    </Fragment>); })}
                  </tr>
                  </Fragment>); })}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </main>
    </div>
  </div>

  <div id="toast" className="fixed bottom-10 right-10 z-[100] p-3 rounded-lg text-center text-xs font-semibold shadow-lg transform translate-y-32 transition-all duration-300">
    Saving...
  </div>

  

    </div>
  );
}

export default staffPage(BulkAttendance, "/staff/attendance/bulk");
