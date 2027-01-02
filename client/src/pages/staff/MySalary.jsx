import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./MySalary.css";

function MySalary(props) {
  const { currentAcademicYear, monthlyData, monthsPaid, teacher, totalPaid, userRole, viewingYear, availableYears } = props.data;
  
  return (
    <div className={`pg-my-salary text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-8">
            <h1 className="sal-title">My <span className="text-gradient-purple">Salary</span></h1>
            <p className="sal-sub">💰 Personal Salary Tracker · {currentAcademicYear}</p>
          </header>

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
            <div className="sal-card flex items-center gap-4 sm:col-span-1">
              <div style={{width: "52px", height: "52px", borderRadius: "50%", background: "linear-gradient(135deg,#4b2d84,#7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0"}}>
                <span style={{color: "white", fontSize: "1.4rem", fontWeight: "900", fontFamily: "'Unbounded',sans-serif"}}>{teacher.teacherName.charAt(0).toUpperCase()}</span>
              </div>
              <div>
                <div style={{fontWeight: "800", fontSize: "1rem"}}>{teacher.teacherName}</div>
                <div style={{fontFamily: "'Space Mono',monospace", fontSize: "0.75rem", textTransform: "uppercase", color: "var(--fdd)", letterSpacing: "1px", marginTop: "2px"}}>{teacher.role} · {teacher.teacherId}</div>
              </div>
            </div>
            <div className="sal-card">
              <div style={{fontFamily: "'Space Mono',monospace", fontSize: "0.75rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--fdd)"}}>Total Received This Year</div>
              <div style={{fontFamily: "'Unbounded',sans-serif", fontSize: "1.8rem", fontWeight: "900", color: "#4b2d84", marginTop: "6px"}}>₹{totalPaid.toLocaleString('en-IN')}</div>
            </div>
            <div className="sal-card">
              <div style={{fontFamily: "'Space Mono',monospace", fontSize: "0.75rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--fdd)"}}>Months Credited</div>
              <div style={{fontFamily: "'Unbounded',sans-serif", fontSize: "1.8rem", fontWeight: "900", color: "#059669", marginTop: "6px"}}>{monthsPaid} <span style={{fontSize: "0.9rem", color: "var(--fdd)"}}>/ 12</span></div>
            </div>
          </div>

          
          <div className="sal-card" style={{padding: "0", overflow: "hidden"}}>
            <div style={{padding: "18px 20px", borderBottom: "1px solid var(--bd)", background: "rgba(124,58,237,0.04)"}}>
              <span style={{fontFamily: "'Space Mono',monospace", fontSize: "0.75rem", fontWeight: "800", textTransform: "uppercase", letterSpacing: "0.12em"}}>📅 Month-wise Breakdown</span>
            </div>
            {monthlyData.map((row, _i) => {  return (<Fragment key={_i}>
            <div className="month-row">
              <div style={{fontWeight: "700", fontSize: "0.92rem", minWidth: "100px"}}>{row.month}</div>
              <div style={{flex: "1", display: "flex", alignItems: "center", gap: "12px", justifyContent: "flex-end"}}>
                {(row.paid) ? (<>
                  <span style={{fontSize: "1rem", fontWeight: "800", color: "#4b2d84"}}>₹{row.salary.toLocaleString('en-IN')}</span>
                  <span className="badge-paid">✓ CREDITED</span>
                  <a href={`/teacher/download-salary-slip?month=${row.month}&year=${currentAcademicYear.split('-')[0]}`} className="download-btn" title="Download Salary Slip">
                    <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    Slip
                  </a>
                </>) : (<>
                  <span className="badge-pending">PENDING</span>
                </>)}
              </div>
            </div>
            </Fragment>); })}
          </div>

        </div>
      </main>
    </div>
  </div>

    </div>
  );
}

export default staffPage(MySalary, "/staff/my-salary");
