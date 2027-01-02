import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./StudentProfile.css";
import legacyScript from "./studentprofile.legacy.js?raw";
import { useLegacyPage } from "../../legacy";
import { placeholderAvatar } from '../../utils/placeholderAvatar';

function StudentProfile(props) {
  const { absentDays, attendancePercentage, insight, presentDays, recentFees, recentScores, scoreData, scoreLabels, student, studentRank, syllabusProgress, totalDays, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload, libs: ["https://cdn.jsdelivr.net/npm/chart.js"] });
  const { toast: waToast } = useDialogs();
  // Opens WhatsApp with a ready message (fee due / absent / latest marks) for this student's parent.
  const sendWa = async (type) => {
    const w = window.open("", "_blank");
    try {
      const r = await api.get(`/staff/students/${student._id}/whatsapp?type=${type}`);
      if (w) w.location.href = r.url; else window.location.href = r.url;
    } catch (err) { if (w) w.close(); waToast(err.message || "Could not prepare the message.", false); }
  };
  
  return (
    <div className={`pg-student-profile text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div id="chart-data-wrapper" style={{display: "none"}} data-chart-data={`${JSON.stringify({
            labels: scoreLabels,
            data: scoreData
        })}`}></div>

        <div className={`content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen ${student.isActive === false ? 'opacity-75 grayscale' : ''}`}>
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Link to="/staff/students" className="text-theme-fdd hover:text-theme-pt transition-colors" aria-label="Back">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                </Link>
                <h1 className="dash-greeting m-0 flex items-center gap-3 flex-wrap" style={{marginBottom: "0"}}>
                  <span style={{color: "var(--pt)"}}>{student.studentName}</span>
                  {(student.isActive === false) ? (<>
                    <span className="text-xs font-mono font-bold bg-red-500/10 text-red-500 border border-red-500/20 px-2.5 py-1 rounded-md align-middle uppercase tracking-wider">Inactive</span>
                  </>) : null}
                </h1>
              </div>
              <p className="dash-sub">
                ID: {student.studentId} &middot; Grade {student.batch ? student.batch.name : 'Unassigned'}{(student.session && student.session !== 'NA') ? ' &middot; ' + student.session + ' Session' : ''}
              </p>
            </div>

            <div className="flex gap-3 flex-wrap items-center">
              
              <a href={`/public/report/${student._id}/${student.sig}?dl=1`} target="_blank" className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono py-2 px-4 rounded-xl shadow-sm">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                Download Report
              </a>
              <button type="button" onClick={(event) => { copyToClipboard(window.location.origin + `/public/report/${student._id}/${student.sig}`, event.currentTarget) }} className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono py-2 px-4 rounded-xl shadow-sm" title="Copy Public Link">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"/></svg>
                Copy Link
              </button>
              <a href={`/teacher/fee_summary/${student._id}`} target="_blank" className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono py-2 px-4 rounded-xl shadow-sm">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Fee Summary
              </a>
              <Link to="/staff/attendance/detailed?student={student.studentId}{student.batch ? '&batch=' + student.batch._id : ''}" target="_blank" className="btn-outline-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono py-2 px-4 rounded-xl shadow-sm">
                <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                Detailed Attendance
              </Link>
              {(['admin', 'owner'].includes(userRole)) ? (<>
              <Link to={`/staff/students/${student._id}/edit`} className="btn-solid-purple flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono py-2 px-4 rounded-xl shadow-sm">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>
                Edit Profile
              </Link>
              </>) : null}
              {(student.mobileNo) ? (<>
                <a target="_blank" href={`https://wa.me/91${student.mobileNo}`} className="bg-[#25D366] text-white hover:bg-[#128C7E] flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider font-mono py-2 px-4 rounded-xl shadow-sm transition-colors">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                  WhatsApp
                </a>
                {(['admin', 'owner'].includes(userRole)) ? <button type="button" onClick={() => sendWa('fee')} className="btn-outline-purple text-[12px] font-bold uppercase tracking-wider font-mono py-2 px-4 rounded-xl">Fee reminder</button> : null}
                <button type="button" onClick={() => sendWa('absent')} className="btn-outline-purple text-[12px] font-bold uppercase tracking-wider font-mono py-2 px-4 rounded-xl">Absence message</button>
                <button type="button" onClick={() => sendWa('marks')} className="btn-outline-purple text-[12px] font-bold uppercase tracking-wider font-mono py-2 px-4 rounded-xl">Marks message</button>
              </>) : null}
            </div>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-6">
              
              <div className="stat-card border-t-4 border-[var(--p)]">
                <div className="flex flex-col items-center text-center pb-4 border-b border-theme-bd">
                  <img src={String((student.profilePhoto || placeholderAvatar(student.studentName, 'ffffff')) ?? "")} alt="Profile Picture" className="w-24 h-24 rounded-full border-4 border-theme-pt object-cover mb-3 shadow-md" />
                  <p className="text-xl font-bold text-theme-fg font-sans break-words w-full px-2">{student.studentName}</p>
                  <p className="text-xs text-theme-fdd mt-1 font-mono uppercase tracking-wider font-bold">Student Account</p>
                </div>

                <div className="space-y-4 pt-4 text-xs">
                  <div className="flex justify-between items-center pb-2 border-b border-dashed border-theme-bd">
                    <span className="text-theme-fdd font-medium font-mono uppercase tracking-wider">Mobile No</span>
                    <span className="font-bold text-theme-fg font-mono">{student.mobileNo || '—'}</span>
                  </div>
                  <div className="flex justify-between items-center pb-2 border-b border-dashed border-theme-bd">
                    <span className="text-theme-fdd font-medium font-mono uppercase tracking-wider">Account Status</span>
                    {(['admin', 'owner'].includes(userRole)) ? (<>
                    <label className="relative inline-flex items-center cursor-pointer" title="Toggle active status (inactive students will not receive emails)">
                      <input type="checkbox" id="activeToggle" className="sr-only peer" defaultChecked={!!(student.isActive !== false)} />
                      <div className="w-9 h-5 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-green-500"></div>
                    </label>
                    </>) : (<>
                    <span className="font-bold text-theme-fg font-mono uppercase text-[12px]">{student.isActive !== false ? 'Active' : 'Inactive'}</span>
                    </>)}
                  </div>
                  {(student.email) ? (<>
                  <div className="flex justify-between items-center pb-2 border-b border-dashed border-theme-bd">
                    <span className="text-theme-fdd font-medium font-mono uppercase tracking-wider">Email</span>
                    <span className="font-bold text-theme-fg font-mono text-[12px]">{student.email}</span>
                  </div>
                  </>) : null}
                  {(['admin', 'owner'].includes(userRole)) ? (<>
                  <div className="flex justify-between items-center pb-2 border-b border-dashed border-theme-bd">
                    <span className="text-theme-fdd font-medium font-mono uppercase tracking-wider">Monthly Fee</span>
                    <span className="font-black text-theme-pt font-mono text-sm">₹{(student.monthlyFee || 0).toLocaleString('en-IN')}</span>
                  </div>
                  </>) : null}
                  <div className="flex justify-between items-center pb-2 border-b border-dashed border-theme-bd">
                    <span className="text-theme-fdd font-medium font-mono uppercase tracking-wider">Reward Points</span>
                    <span className="font-black text-brand-green font-mono text-sm">
                      {Math.trunc(student.points || 0)} </span>
                  </div>
                  <div className="flex justify-between items-center pb-2 border-b border-dashed border-theme-bd">
                    <span className="text-theme-fdd font-medium font-mono uppercase tracking-wider">Leaderboard Rank</span>
                    <span className="font-black text-brand-purple font-mono text-sm">
                      #{studentRank} </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-theme-fdd font-medium font-mono uppercase tracking-wider">Admission Date</span>
                    <span className="font-bold text-theme-fg font-mono text-xs">
                      {student.admissionDate ? new Date(student.admissionDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set'} </span>
                  </div>
                </div>
              </div>

              
              <div className="stat-card border-t-4 border-[var(--lt)]" id="remark-card">
                <h3 className="text-xs font-bold mb-3 border-b border-theme-bd pb-2 text-theme-fg font-mono uppercase tracking-wider">Report-card remark</h3>
                {(typeof insight !== 'undefined' && insight && insight.level !== 'ok') ? (<>
                <div className={`mb-3 p-3 rounded-lg text-xs font-semibold border ${insight.level === 'at-risk' ? 'border-[var(--rt)]/40 bg-[var(--rg)] text-brand-red' : 'border-amber-500/40 bg-amber-500/10 text-amber-600'}`}>
                  <div className="uppercase tracking-wider font-mono mb-1">{insight.level === 'at-risk' ? 'Needs attention' : 'Keep an eye on'}</div>
                  {insight.reasons.map((r, _i) => {  return (<Fragment key={_i}><div>{r}</div></Fragment>); })}
                </div>
                </>) : null}
                <label htmlFor="remark-text" className="sr-only">Remark printed on the report card</label>
                <textarea id="remark-text" rows="3" maxLength="320" className="w-full px-3 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg text-sm" placeholder="Two short lines for the parent. Draft one, edit it, then save.">{student.reportRemark || ''}</textarea>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <button type="button" id="remark-draft" className="btn-outline-purple text-[12px] font-bold uppercase tracking-wider px-3 py-2">Draft for me</button>
                  <button type="button" id="remark-save" className="btn-solid-purple text-[12px] font-bold uppercase tracking-wider px-3 py-2">Save remark</button>
                  <span id="remark-status" className="text-xs text-theme-fdd" role="status"></span>
                </div>
                <p className="text-xs text-theme-fdd mt-3">The draft uses only test percentages and attendance, never the student's name or contact details. It is printed on the report card only after you save it.</p>
              </div>
              

              
              <div className="stat-card border-t-4 border-[var(--gt)]">
                <h3 className="text-xs font-bold mb-4 border-b border-theme-bd pb-2 text-theme-fg font-mono uppercase tracking-wider">
                  Syllabus Progress
                </h3>
                <div className="space-y-3">
                  {(syllabusProgress && syllabusProgress.length > 0) ? (<>
                    {syllabusProgress.map((sp, _i) => { const pct = sp.total > 0 ? Math.round((sp.completed / sp.total) * 100) : 0; return (<Fragment key={_i}>
                      <div>
                        <div className="flex justify-between items-baseline mb-1">
                          <span className="text-xs font-bold text-theme-fg font-sans">{sp.subject}</span>
                          <span className="text-[12px] font-mono font-bold text-theme-fdd">{sp.completed}/{sp.total} ({pct}%)</span>
                        </div>
                        <div style={{height: "8px", borderRadius: "4px", background: "var(--bg2)", overflow: "hidden"}}>
                          <div style={cssObj(`height:100%;border-radius:4px;background:#10B981;width:${pct}%;`)}></div>
                        </div>
                      </div>
                    </Fragment>); })}
                  </>) : (<>
                    <p className="py-4 text-theme-fdd text-center text-xs font-mono">No syllabus tracked for this batch yet.</p>
                  </>)}
                </div>
              </div>

              
              {(['admin', 'owner'].includes(userRole)) ? (<>
              <div className="stat-card border-t-4 border-[var(--gt)]">
                <h3 className="text-xs font-bold mb-4 border-b border-theme-bd pb-2 text-theme-fg font-mono uppercase tracking-wider">
                  Fee Payments Log
                </h3>
                <div className="divide-y divide-theme-bd max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                  {(recentFees.length > 0) ? (<> 
                    {recentFees.map((fee, _i) => {  return (<Fragment key={_i}>
                      <div className="flex justify-between items-center py-3">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-theme-fg font-sans">Fee for {fee.month}, {fee.year}</span>
                          <span className="text-[12px] text-theme-fdd font-mono mt-1">{fee.method} &middot; {formatDate(fee.datePaid)}</span>
                        </div>
                        <span className="text-sm font-black text-brand-green font-mono">₹{fee.amount.toLocaleString('en-IN')}</span>
                      </div>
                    </Fragment>); })} 
                  </>) : (<>
                    <p className="py-4 text-theme-fdd text-center text-xs font-mono">No fee payments recorded.</p>
                  </>)}
                </div>
              </div>
              </>) : null}
            </div>

            <div className="lg:col-span-2 space-y-6">
              
              <div className="stat-card border-t-4 border-theme-pt">
                <h3 className="text-xs font-bold mb-4 border-b border-theme-bd pb-2 text-theme-pt font-mono uppercase tracking-wider">
                  Attendance Summary
                </h3>

                <div className="grid grid-cols-2 gap-4 items-center">
                  <div>
                    <p className="text-4xl font-black text-theme-fg leading-none font-mono">
                      {attendancePercentage}%
                    </p>
                    <p className="text-[12px] text-theme-fdd mt-2 font-mono uppercase tracking-wider">Overall Attendance</p>
                  </div>
                  <div className="text-xs space-y-1 text-right font-mono">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-theme-fdd">Present:</span>
                       <span className="font-bold text-brand-green">{presentDays}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-theme-fdd">Absent:</span>
                       <span className="font-bold text-brand-red">{absentDays}</span>
                    </div>
                    <div className="flex justify-between gap-2 pt-1 border-t border-theme-bd">
                      <span className="font-semibold text-theme-fg">Total Days:</span>
                      <span className="font-bold text-theme-fg">{presentDays + absentDays}</span>
                    </div>
                  </div>
                </div>
              </div>

              
              <div className="stat-card border-t-4 border-[var(--p)]">
                <h3 className="text-xs font-bold mb-4 border-b border-theme-bd pb-2 text-theme-fg font-mono uppercase tracking-wider">
                  Performance Trend (Score History)
                </h3>

                <div className="main-chart-area h-64 relative">
                  <canvas id="scoreChart"></canvas>
                </div>

                {(scoreLabels.length === 0) ? (<>
                  <p className="text-center text-theme-fdd py-6 text-xs font-mono">No test scores available for chart history.</p>
                </>) : null}
              </div>

              
              <div className="stat-card border-t-4 border-theme-pt">
                <h3 className="text-xs font-bold mb-4 border-b border-theme-bd pb-2 text-theme-fg font-mono uppercase tracking-wider flex justify-between items-center">
                  <span>All Test Results Log</span>
                  <span className="text-[12px] font-bold text-theme-pt bg-theme-bgch px-2.5 py-1 rounded-full font-mono">{recentScores.length} Records</span>
                </h3>
                <div className="divide-y divide-theme-bd max-h-80 overflow-y-auto pr-2 custom-scrollbar">
                  {(recentScores.length > 0) ? (<> 
                    {recentScores.map((score, _i) => {  return (<Fragment key={_i}>
                      <div className="flex justify-between items-center py-3">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-theme-fg">{score.testName}</span>
                          <span className="text-[12px] text-theme-fdd font-mono mt-1">
                            {score.subject} &middot; {formatDate(score.testId && score.testId.testDate ? score.testId.testDate : score.createdAt)}
                          </span>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className={`text-xs font-black font-mono ${score.score === null ? 'text-red-500' : (score.percentage > 70 ? 'text-brand-green' : 'text-brand-purple')}`}>
                            <span dangerouslySetInnerHTML={{__html: score.score === null ? 'Absent' : score.percentage + '%'}} />
                          </span>
                          <span className="text-[12px] text-theme-fdd font-mono mt-1">
                            <span dangerouslySetInnerHTML={{__html: score.score === null ? '&mdash;' : `Score: ${score.score}/${score.testId?.totalMarks || '?'}`}} />
                          </span>
                        </div>
                      </div>
                    </Fragment>); })} 
                  </>) : (<>
                    <p className="py-4 text-theme-fdd text-center text-xs font-mono">No test results recorded yet.</p>
                  </>)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(StudentProfile, (p) => `/staff/students/${p.id}`);
