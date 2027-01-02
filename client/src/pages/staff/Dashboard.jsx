import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref } from "../../ejsHelpers";
import "./Dashboard.css";

function Dashboard(props) {
  const { staffRole: myRole } = useAuth();
  const seesAudit = myRole === "admin"; // the audit trail is for the admin only
  const { teacher, metrics, upcomingTests, recentPayments, recentAudits, batchCounts, attention, viewingYear, userRole } = props.data;
  
  return (
    <div className={`pg-dashboard text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div className="flex h-screen overflow-hidden">
    <TeacherSidebar />
    
    <div className="flex-1 flex flex-col overflow-hidden relative">
      <main className="flex-1 overflow-y-auto overflow-x-hidden p-6 lg:p-10">
        
        
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="dash-greeting text-3xl sm:text-4xl lg:text-5xl leading-tight">
              Welcome back, <span style={{color: "var(--pt)"}}>{teacher.teacherName.split(' ')[0]}</span>
            </h1>
            <p className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase mt-2">
              Teacher area • Tuition Hub • Academic Year {viewingYear}
            </p>
          </div>
          
          <div className="stat-card px-4 py-3 rounded-2xl flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></div>
            <div className="text-xs font-mono-space tracking-wide text-theme-fdd">
              {formatDate(new Date(), { weekday: 'short', day: 'numeric', month: 'short' })}
            </div>
          </div>
        </header>

        
        <section className={`grid grid-cols-1 sm:grid-cols-2 ${['admin', 'owner'].includes(userRole) ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-6 mb-8`}>
          
          
          <div className="stat-card p-6 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-[140px]">
            <div className="absolute right-4 top-4 opacity-10 text-theme-pt">
              <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </div>
            <div>
              <div className="text-[0.75rem] font-mono-space tracking-widest uppercase text-theme-fdd mb-1">Active Students</div>
              <div className="font-unbounded text-3xl sm:text-4xl font-black" style={{color: "var(--pt)"}}>{metrics.totalStudents}</div>
            </div>
            <div className="flex items-center gap-2 mt-4 text-[0.75rem] text-theme-fdd">
               <span className="px-2 py-0.5 rounded-full bg-[var(--pg2)] text-brand-purple font-mono-space">Active Enrolled</span>
              <span>across all batches</span>
            </div>
            {(['admin', 'owner'].includes(userRole) && metrics.unpaidStudents > 0) ? (
              <Link to="/staff/fees/defaulters" className="mt-3 text-xs font-bold underline" style={{color: "var(--amt)"}}>{metrics.unpaidStudents} student{metrics.unpaidStudents === 1 ? '' : 's'} with fees due →</Link>
            ) : null}
          </div>

          {(['admin', 'owner'].includes(userRole)) ? (<>
          
          <div className="stat-card p-6 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-[140px]">
            <div className="absolute right-4 top-4 opacity-10 text-theme-lt">
              <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            </div>
            <div>
              <div className="text-[0.75rem] font-mono-space tracking-widest uppercase text-theme-fdd mb-1">Total Revenue</div>
              <div className="font-unbounded text-3xl sm:text-4xl font-black" style={{color: "var(--gt)"}}>₹{metrics.totalRevenue.toLocaleString('en-IN')}</div>
            </div>
            <div className="flex items-center gap-2 mt-4 text-[0.75rem] text-theme-fdd">
              <span className="px-2 py-0.5 rounded-full bg-theme-gg text-brand-green font-mono-space">Paid Invoices</span>
              <span>secured this year</span>
            </div>
          </div>
          </>) : null}

          
          <div className="stat-card p-6 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-[140px]">
            <div className="absolute right-4 top-4 opacity-10 text-theme-pt">
              <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </div>
            <div>
              <div className="text-[0.75rem] font-mono-space tracking-widest uppercase text-theme-fdd mb-1">Upcoming Assessments</div>
              <div className="font-unbounded text-3xl sm:text-4xl font-black" style={{color: "var(--pt)"}}>{metrics.upcomingTests}</div>
            </div>
            <div className="flex items-center gap-2 mt-4 text-[0.75rem] text-theme-fdd">
              <span className="px-2 py-0.5 rounded-full bg-theme-bg2 text-brand-purple font-mono-space">Active Tests</span>
              <span>awaiting score uploads</span>
            </div>
          </div>

        </section>

        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
          
          
          <div className={`lg:col-span-${['admin', 'owner'].includes(userRole) ? '7' : '12'} flex flex-col gap-8`}>
            
            
            {(typeof attention !== 'undefined' && attention.length) ? (<>
            <div className="stat-card p-6 rounded-2xl" id="attention-card">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-unbounded text-xs font-bold uppercase tracking-wider text-theme-fg">Students needing attention</h3>
                <span className="text-xs font-mono text-theme-fdd">{attention.length} student{attention.length === 1 ? '' : 's'}</span>
              </div>
              <p className="text-xs text-theme-fdd mb-4">Marks and attendance both weak or falling. Worth a quiet word before the next test.</p>
              <ul className="grid gap-3">
                {attention.slice(0, 8).map((a, _i) => {  return (<Fragment key={_i}>
                <li className="flex items-start justify-between gap-3 p-3 rounded-xl border border-theme-bd">
                  <div className="min-w-0">
                    <Link to={`/staff/students/${a.student._id}`} className="text-sm font-bold text-theme-fg hover:text-theme-pt">{a.student.studentName}</Link>
                    <span className="text-xs text-theme-fdd"> · {a.student.batch && a.student.batch.name ? a.student.batch.name : ''}</span>
                    {a.reasons.map((r, _i) => {  return (<Fragment key={_i}><div className="text-xs text-theme-fd mt-1">{r}</div></Fragment>); })}
                  </div>
                  <span className={`shrink-0 px-2.5 py-1 rounded-full text-[0.75rem] font-mono-space uppercase border ${a.level === 'at-risk' ? 'border-[var(--rt)]/40 text-brand-red' : 'border-amber-500/40 text-amber-600'}`}>{a.level === 'at-risk' ? 'At risk' : 'Watch'}</span>
                </li>
                </Fragment>); })}
              </ul>
              {(attention.length > 8) ? (<><p className="text-xs text-theme-fdd mt-3">and {attention.length - 8} more. Open a student's profile to see their numbers.</p></>) : null}
            </div>
            </>) : null}

            
            <div className="stat-card p-6 rounded-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-unbounded text-xs font-bold uppercase tracking-wider text-theme-fg flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-theme-p rounded-full"></span>
                  Upcoming Assessments Schedule
                </h3>
                <Link to="/staff/tests" className="text-[0.75rem] font-mono-space text-theme-pt hover:underline">View All →</Link>
              </div>

              {(upcomingTests && upcomingTests.length > 0) ? (<>
                <div className="flex flex-col gap-3">
                  {upcomingTests.map((test, _i) => {  return (<Fragment key={_i}>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-theme-bg2/40 border border-theme-bd/30 hover:border-theme-pt/30 transition-all">
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col items-center justify-center w-11 h-11 rounded-lg bg-theme-bg2 text-brand-purple border border-theme-bd">
                          <span className="text-xs font-black font-unbounded leading-none">{new Date(test.testDate).getDate()}</span>
                          <span className="text-[0.75rem] font-mono-space uppercase tracking-wider mt-0.5">{formatDate(test.testDate, { month: 'short' })}</span>
                        </div>
                        <div>
                          <h4 className="text-xs font-semibold text-theme-fg">{test.testName}</h4>
                          <p className="text-[0.75rem] text-theme-fdd mt-0.5">{test.subject || 'Syllabus'} • Max Marks: {test.totalMarks}</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[0.75rem] font-mono-space bg-theme-bg2 text-theme-fg border border-theme-bd">
                        {test.batch ? test.batch.name : 'All'}
                      </span>
                    </div>
                  </Fragment>); })}
                </div>
              </>) : (<>
                <div className="text-center py-8 opacity-60">
                  <div className="text-2xl mb-2"></div>
                  <p className="text-xs text-theme-fdd">No assessments scheduled for the coming weeks.</p>
                  <Link to="/staff/tests" className="inline-flex items-center gap-1.5 mt-3 text-xs text-theme-pt hover:underline">
                    Create a test paper <span className="text-xs">→</span>
                  </Link>
                </div>
              </>)}
            </div>

            
            <div className="stat-card p-6 rounded-2xl">
              <div className="flex items-center justify-between mb-5">
                <h3 className="font-unbounded text-xs font-bold uppercase tracking-wider text-theme-fg flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-theme-gt rounded-full"></span>
                  Active Batch Distribution
                </h3>
                <Link to="/staff/batches" className="text-[0.75rem] font-mono-space text-theme-pt hover:underline">Manage Batches →</Link>
              </div>

              {(batchCounts && batchCounts.length > 0) ? (<>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {batchCounts.map((b, _i) => { const maxCount = Math.max(...batchCounts.map(x => x.count), 1); const pct = Math.round((b.count / maxCount) * 100); return (<Fragment key={_i}>
                    <div className="p-3.5 rounded-xl bg-theme-bg2/40 border border-theme-bd/30 flex flex-col justify-between">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-theme-fg">{b.name}</span>
                        <span className="text-[0.75rem] font-mono-space text-theme-fdd">{b.count} {b.count === 1 ? 'Student' : 'Students'}</span>
                      </div>
                      <div className="w-full bg-theme-bg3/60 rounded-full h-1.5 overflow-hidden">
                        
                        <div className="h-1.5 rounded-full bg-gradient-to-r from-theme-p to-theme-pm" data-width={String((pct) ?? "")}></div>
                      </div>
                    </div>
                  </Fragment>); })}
                </div>
              </>) : (<>
                <p className="text-xs text-theme-fdd text-center py-6">No active batches created for {viewingYear}.</p>
              </>)}
            </div>

          </div>

          
          {(['admin', 'owner'].includes(userRole)) ? (<>
          <div className="lg:col-span-5 flex flex-col gap-8">
            
            {(userRole === 'admin') ? (<>
            
            <div className="stat-card p-6 rounded-2xl flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-unbounded text-xs font-bold uppercase tracking-wider text-theme-fg flex items-center gap-2">
                    <span className="w-1.5 h-4 bg-theme-rt rounded-full"></span>
                    Recent System Actions
                  </h3>
                  {seesAudit && <Link to="/staff/audit" className="text-[0.75rem] font-mono-space text-theme-pt hover:underline">Audit Trail →</Link>}
                </div>

                {(recentAudits && recentAudits.length > 0) ? (<>
                  <div className="flex flex-col gap-3">
                    {recentAudits.map((log, _i) => {  return (<Fragment key={_i}>
                      <div className="flex items-start gap-3 text-xs leading-relaxed">
                        <div className="mt-1 flex-shrink-0">
                          {(log.action === 'CREATE') ? (<>
                            <span className="w-2 h-2 rounded-full bg-theme-gt inline-block"></span>
                          </>) : (log.action === 'UPDATE') ? (<>
                            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block"></span>
                          </>) : (log.action === 'DELETE') ? (<>
                            <span className="w-2 h-2 rounded-full bg-theme-rt inline-block"></span>
                          </>) : (<>
                            <span className="w-2 h-2 rounded-full bg-theme-p inline-block"></span>
                          </>)}
                        </div>
                        <div className="flex-1">
                          <p className="text-theme-fg font-medium text-[0.75rem]">{log.details}</p>
                          <p className="text-[0.75rem] font-mono-space text-theme-fdd uppercase tracking-wider mt-0.5">
                            {log.entityType} • {formatDate(log.createdAt, { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    </Fragment>); })}
                  </div>
                </>) : (<>
                  <p className="text-xs text-theme-fdd text-center py-10">No recent system events logged.</p>
                </>)}
              </div>
            </div>
            </>) : null}

            
            <div className="stat-card p-6 rounded-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-unbounded text-xs font-bold uppercase tracking-wider text-theme-fg flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-theme-gt rounded-full"></span>
                  Recent Fee Payments
                </h3>
                <Link to="/staff/revenue" className="text-[0.75rem] font-mono-space text-theme-pt hover:underline">Revenue →</Link>
              </div>

              {(recentPayments && recentPayments.length > 0) ? (<>
                <div className="flex flex-col gap-3">
                  {recentPayments.map((p, _i) => {  return (<Fragment key={_i}>
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-theme-fg">{p.studentName}</p>
                        <p className="text-[0.75rem] font-mono-space text-theme-fdd mt-0.5">{p.batch ? p.batch.name : ''} • {p.month} ({p.method})</p>
                      </div>
                      <div className="text-right">
                        <span className="font-unbounded font-bold text-brand-green">₹{p.amount}</span>
                        <p className="text-[0.75rem] font-mono-space text-theme-fdd mt-0.5">{formatDate(p.datePaid, { day: 'numeric', month: 'short' })}</p>
                      </div>
                    </div>
                  </Fragment>); })}
                </div>
              </>) : (<>
                <p className="text-xs text-theme-fdd text-center py-6">No fee collections recorded recently.</p>
              </>)}
            </div>

          </div>
          </>) : null}

        </div>

        
        <section className="mt-4">
          <h2 className="font-mono-space text-[0.75rem] tracking-widest text-theme-fdd uppercase mb-4 flex items-center gap-2">
            <span className="w-12 h-px bg-theme-bd"></span>
            Admin tools
          </h2>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
            
            {(['admin', 'owner'].includes(userRole)) ? (<>
            <Link to="/staff/students" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left">
              <span className="text-theme-pt text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase">Students</div>
                <div className="text-xs font-semibold text-theme-fg mt-0.5">Directory</div>
              </div>
            </Link>
            </>) : null}

            <Link to="/staff/attendance" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left">
              <span className="text-theme-pt text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase">Attendance</div>
                <div className="text-xs font-semibold text-theme-fg mt-0.5">Record</div>
              </div>
            </Link>

            <Link to="/staff/tests" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left">
              <span className="text-theme-pt text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase">Exams</div>
                <div className="text-xs font-semibold text-theme-fg mt-0.5">Generator</div>
              </div>
            </Link>

            <Link to="/staff/scores" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left">
              <span className="text-theme-pt text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase">Marks sheet</div>
                <div className="text-xs font-semibold text-theme-fg mt-0.5">Scores</div>
              </div>
            </Link>

            {(['admin', 'owner'].includes(userRole)) ? (<>
            <Link to="/staff/fees" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left">
              <span className="text-theme-pt text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2" ry="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase">Fees</div>
                <div className="text-xs font-semibold text-theme-fg mt-0.5">Fees Hub</div>
              </div>
            </Link>
            </>) : null}

            <Link to="/staff/materials" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left">
              <span className="text-theme-pt text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase">Resources</div>
                <div className="text-xs font-semibold text-theme-fg mt-0.5">Study material</div>
              </div>
            </Link>

            {(['admin', 'owner'].includes(userRole)) ? (<>
            <Link to="/staff/batches" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left">
              <span className="text-theme-pt text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase">Settings</div>
                <div className="text-xs font-semibold text-theme-fg mt-0.5">Batches</div>
              </div>
            </Link>
            </>) : null}

            <Link to="/staff/timetable" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left">
              <span className="text-theme-pt text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase">Schedule</div>
                <div className="text-xs font-semibold text-theme-fg mt-0.5">Exams</div>
              </div>
            </Link>

            {(['admin', 'owner'].includes(userRole)) ? (<>
            <Link to="/staff/reports" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left">
              <span className="text-theme-pt text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-theme-fdd uppercase">Analytics</div>
                <div className="text-xs font-semibold text-theme-fg mt-0.5">Reports Hub</div>
              </div>
            </Link>

            <Link to="/staff/students?action=add" className="action-btn p-3 rounded-xl flex items-center gap-2.5 text-left" style={{borderColor: "rgba(52, 211, 153, 0.25)", background: "var(--gg)"}}>
              <span className="text-brand-green text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              </span>
              <div>
                <div className="font-mono-space text-[0.75rem] tracking-wider text-brand-green uppercase">Enroll</div>
                <div className="text-xs font-semibold text-brand-green mt-0.5">Add Student</div>
              </div>
            </Link>
            </>) : null}

          </div>
        </section>

      </main>
    </div>
  </div>
  

    </div>
  );
}

export default staffPage(Dashboard, "/staff/dashboard");
