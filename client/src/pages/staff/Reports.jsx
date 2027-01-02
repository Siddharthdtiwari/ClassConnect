import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Reports.css";

function Reports(props) {
  const { staffRole: myRole } = useAuth();
  const seesAudit = myRole === "admin"; // the audit trail is for the admin only
  const { batchEnrollment, recentFees, recentTests, stats, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  const bulkReportUrl = '/teacher/bulk_student_reports' + (typeof viewingYear !== 'undefined' ? '?year=' + viewingYear : '');
  return (
    <div className={`pg-reports text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10">
            <h1 className="dash-greeting">Reports <span style={{color: "var(--pt)"}}>Hub</span></h1>
            <p className="dash-sub">Admin area · Reports</p>
          </header>

          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
            <div className="stat-card">
              <div className="stat-value">₹{stats.totalRevenue ? stats.totalRevenue.toLocaleString('en-IN') : '0'}</div>
              <div className="stat-label">Total Revenue</div>
              <div className="stat-icon">
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{color: "var(--gt)"}}>{stats.totalStudents}</div>
              <div className="stat-label">Total Students</div>
              <div className="stat-icon">
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--gt)" strokeWidth="1.5"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{color: "var(--pt)"}}>{stats.totalTests}</div>
              <div className="stat-label">Tests Created</div>
              <div className="stat-icon">
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="1.5"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{color: "var(--lt)"}}>{stats.totalPayments}</div>
              <div className="stat-label">Fee Payments</div>
              <div className="stat-icon">
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--lt)" strokeWidth="1.5"><rect x="2" y="5" width="20" height="14" rx="2" ry="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              </div>
            </div>
          </div>

          
          <div className="report-grid">

            
            <div className="report-section">
              <div className="report-section-header">
                <div className="report-section-icon" style={{background: "rgba(124,58,237,0.1)"}}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                </div>
                <div>
                  <div className="report-section-title">Fee Reports</div>
                  <div className="report-section-sub">Revenue analytics & defaulters</div>
                </div>
              </div>

              <div className="mini-stats">
                <div className="mini-stat">
                  <div className="mini-stat-val" style={{color: "var(--gt)"}}>{stats.totalPayments}</div>
                  <div className="mini-stat-label">Paid</div>
                </div>
                <div className="mini-stat">
                  <div className="mini-stat-val" style={{color: "var(--rt)"}}>{stats.pendingFees}</div>
                  <div className="mini-stat-label">Pending</div>
                </div>
              </div>

              <Link to="/staff/fees/revenue" className="report-link">
                <div className="report-link-icon" style={{background: "rgba(124,58,237,0.08)"}}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="2"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>
                </div>
                <div className="report-link-text">
                  <div className="report-link-name">Revenue Dashboard</div>
                  <div className="report-link-desc">Monthly revenue charts & payment breakdowns</div>
                </div>
                <div className="report-link-arrow">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                </div>
              </Link>

              <Link to="/staff/fees/defaulters" className="report-link">
                <div className="report-link-icon" style={{background: "var(--rg)"}}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--rt)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                </div>
                <div className="report-link-text">
                  <div className="report-link-name">Fee Defaulters</div>
                  <div className="report-link-desc">Students with overdue or unpaid fees</div>
                </div>
                <div className="report-link-arrow">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                </div>
              </Link>
            </div>

            
            <div className="report-section">
              <div className="report-section-header">
                <div className="report-section-icon" style={{background: "var(--gg)"}}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--gt)" strokeWidth="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
                </div>
                <div>
                  <div className="report-section-title">Student Reports</div>
                  <div className="report-section-sub">Enrollment & performance data</div>
                </div>
              </div>

              <div className="mini-stats">
                <div className="mini-stat">
                  <div className="mini-stat-val">{stats.totalStudents}</div>
                  <div className="mini-stat-label">Enrolled</div>
                </div>
                <div className="mini-stat">
                  <div className="mini-stat-val" style={{color: "var(--pt)"}}>{stats.totalBatches}</div>
                  <div className="mini-stat-label">Batches</div>
                </div>
              </div>

              
              <a href={String((bulkReportUrl) ?? "")} className="report-link">
                <div className="report-link-icon" style={{background: "var(--gg)"}}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gt)" strokeWidth="2"><path d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                </div>
                <div className="report-link-text">
                  <div className="report-link-name">Bulk Student Reports</div>
                  <div className="report-link-desc">Download PDF reports for all students</div>
                </div>
                <div className="report-link-arrow">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                </div>
              </a>

              <Link to="/staff/students" className="report-link">
                <div className="report-link-icon" style={{background: "rgba(124,58,237,0.08)"}}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                </div>
                <div className="report-link-text">
                  <div className="report-link-name">Student Directory</div>
                  <div className="report-link-desc">View & manage all enrolled students</div>
                </div>
                <div className="report-link-arrow">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                </div>
              </Link>
            </div>

            
            <div className="report-section">
              <div className="report-section-header">
                <div className="report-section-icon" style={{background: "rgba(124,58,237,0.1)"}}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                </div>
                <div>
                  <div className="report-section-title">Academic Overview</div>
                  <div className="report-section-sub">Tests, scores & study material</div>
                </div>
              </div>

              <div className="mini-stats">
                <div className="mini-stat">
                  <div className="mini-stat-val" style={{color: "var(--pt)"}}>{stats.totalTests}</div>
                  <div className="mini-stat-label">Tests</div>
                </div>
                <div className="mini-stat">
                  <div className="mini-stat-val" style={{color: "var(--lt)"}}>{stats.totalMaterials}</div>
                  <div className="mini-stat-label">Resources</div>
                </div>
                <div className="mini-stat">
                  <div className="mini-stat-val" style={{color: "var(--gt)"}}>{stats.upcomingExams}</div>
                  <div className="mini-stat-label">Upcoming</div>
                </div>
              </div>

              <Link to="/staff/tests" className="report-link">
                <div className="report-link-icon" style={{background: "rgba(124,58,237,0.08)"}}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                </div>
                <div className="report-link-text">
                  <div className="report-link-name">Test Management</div>
                  <div className="report-link-desc">All tests & question papers</div>
                </div>
                <div className="report-link-arrow">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                </div>
              </Link>

              <Link to="/staff/scores" className="report-link">
                <div className="report-link-icon" style={{background: "var(--lg)"}}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--lt)" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                </div>
                <div className="report-link-text">
                  <div className="report-link-name">Marks sheet</div>
                  <div className="report-link-desc">Classwise consolidated scores</div>
                </div>
                <div className="report-link-arrow">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                </div>
              </Link>
            </div>

            
            <div className="report-section">
              <div className="report-section-header">
                <div className="report-section-icon" style={{background: "var(--lg)"}}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--lt)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <div>
                  <div className="report-section-title">Recent Activity</div>
                  <div className="report-section-sub">Latest fee payments recorded</div>
                </div>
              </div>

              {(recentFees && recentFees.length > 0) ? (<>
              <ul className="activity-list">
                {recentFees.map((fee, _i) => {  return (<Fragment key={_i}>
                <li className="activity-item">
                  <div className="activity-dot" style={{background: "var(--gt)"}}></div>
                  <div className="activity-content">
                    <div className="activity-title">
                      ₹{fee.amount.toLocaleString('en-IN')} — {fee.studentName || 'Student'}
                    </div>
                    <div className="activity-meta">
                      {fee.batch ? fee.batch.name : ''} · {fee.month} · {fee.method || 'N/A'}
                      {(fee.datePaid) ? (<> · {formatDate(fee.datePaid, { day: 'numeric', month: 'short' })}</>) : null}
                    </div>
                  </div>
                </li>
                </Fragment>); })}
              </ul>
              </>) : (<>
              <div style={{textAlign: "center", padding: "30px 0", opacity: "0.5"}}>
                <div style={{fontSize: "2rem", marginBottom: "8px", display: "flex", justifyContent: "center"}}><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
                <div style={{fontFamily: "'Space Mono', monospace", fontSize: "0.75rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--fdd)"}}>No recent activity</div>
              </div>
              </>)}
            </div>

            
            <div className="report-section">
              <div className="report-section-header">
                <div className="report-section-icon" style={{background: "rgba(124,58,237,0.1)"}}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <div>
                  <div className="report-section-title">Audit Trail</div>
                  <div className="report-section-sub">Every action, payment, and email — one timeline</div>
                </div>
              </div>

              <div className="mini-stats">
                <div className="mini-stat">
                  <div className="mini-stat-val" style={{color: "var(--pt)"}}>{stats.totalAudits}</div>
                  <div className="mini-stat-label">Logged Events</div>
                </div>
                <div className="mini-stat">
                  <div className="mini-stat-val" style={{color: "var(--pt)"}}>{stats.totalEmails}</div>
                  <div className="mini-stat-label">Emails Sent</div>
                </div>
                <div className="mini-stat">
                  {(stats.failedEmails > 0) ? (<>
                    <div className="mini-stat-val" style={{color: "var(--rt)"}}>{stats.failedEmails}</div>
                  </>) : (<>
                    <div className="mini-stat-val" style={{color: "var(--gt)"}}>{stats.failedEmails}</div>
                  </>)}
                  <div className="mini-stat-label">Emails Failed</div>
                </div>
              </div>

              {seesAudit && (<Link to="/staff/audit" className="report-link">
                <div className="report-link-icon" style={{background: "rgba(124,58,237,0.08)"}}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </div>
                <div className="report-link-text">
                  <div className="report-link-name">View Audit Trail</div>
                  <div className="report-link-desc">Search actions, payments, and emails in one place</div>
                </div>
                <div className="report-link-arrow">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                </div>
              </Link>)}
            </div>

          </div>

        </div>
      </main>
    </div>
  </div>


    </div>
  );
}

export default staffPage(Reports, "/staff/reports");
