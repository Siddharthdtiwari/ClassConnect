import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth";
import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { studentPage } from "../../components/ejsPage";
import { api } from "../../api";
import { copyToClipboard } from "../../ejsHelpers";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref } from "../../ejsHelpers";
import "./Dashboard.css";
import legacyScript from "./dashboard.legacy.js?raw";
import { useLegacyPage } from "../../legacy";
import NoticesCard from '../../components/NoticesCard';
import { placeholderAvatar } from '../../utils/placeholderAvatar';

function Dashboard(props) {
  const { feeDue, absentDays, attendancePercentage, presentDays, recentFees, recentScores, scoreData, scoreLabels, student, studentRank, totalDays } = props.data;
  useLegacyPage({ script: legacyScript, wrap: true, reload: props.reload, libs: ["https://cdn.jsdelivr.net/npm/chart.js"], });
  
  const nav = useNavigate();
  const { logout } = useAuth();
  const doLogout = async () => { if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login"); };
  return (
    <div className={`pg-dashboard text-theme-fg wrap`} style={{}}>

  <div id="chart-data-wrapper" style={{display: "none"}} data-chart-data={`${JSON.stringify({
      labels: scoreLabels,
      data: scoreData
    })}`}></div>

  <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
    <header className="mb-8 premium-banner rounded-2xl p-6 sm:p-10 flex flex-col lg:flex-row lg:justify-between lg:items-center relative overflow-hidden">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white opacity-10"></div>
      <div className="absolute bottom-0 right-32 -mb-20 w-48 h-48 rounded-full bg-white opacity-5"></div>

      <div className="relative z-10">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-unbounded font-extrabold text-white leading-tight break-words">
          Welcome Back,<br className="sm:hidden" />
          <span className="text-theme-lt"> {student.studentName}! </span>
        </h1>
        <p className="text-sm font-mono tracking-widest mt-3 text-white/80 uppercase">
          Your central hub for success.
        </p>
      </div>

      <div className="relative z-10 dash-actions flex flex-wrap items-center justify-center lg:justify-end gap-2.5 mt-6 lg:mt-0 w-full lg:w-auto">
        <button onClick={(event) => { window.open(`/public/report/${student._id}/${props.data.sig}?dl=1`, '_blank') }} className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg> Print Report
        </button>
        <button onClick={(event) => { copyToClipboard(window.location.origin + `/public/report/${student._id}/${props.data.sig}`) }} className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt flex items-center gap-2" title="Copy Shareable Link">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"/></svg> Copy Link
        </button>
        <button onClick={(event) => { nav('/student/profile') }} className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> Edit Profile
        </button>
        <button onClick={(event) => { doLogout() }} className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt">
          Logout
        </button>
      </div>
    </header>

    <NoticesCard />

    {(feeDue && feeDue.amount > 0) ? (
      <a href="/student/fees" className="glass-card flex items-center justify-between gap-4 p-5 mb-6" style={{ borderLeft: "4px solid var(--amt)", textDecoration: "none" }}>
        <div>
          <div className="text-xs font-mono font-bold uppercase tracking-widest" style={{ color: "var(--amt)" }}>Fee due</div>
          <div className="text-xl font-extrabold text-theme-fg">₹{Number(feeDue.amount).toLocaleString('en-IN')}</div>
          <div className="text-xs text-theme-fdd mt-1">{feeDue.months.length === 1 ? feeDue.months[0] : `${feeDue.months.length} months (${feeDue.months[0]} to ${feeDue.months[feeDue.months.length - 1]})`}</div>
        </div>
        <span className="btn-solid-purple text-xs font-bold uppercase tracking-wider px-4 py-2 rounded">Pay now →</span>
      </a>
    ) : null}

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-1 space-y-6">
        <div className="glass-card p-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-24 premium-banner opacity-90"></div>
          <div className="relative flex flex-col items-center text-center mt-6">
            <img src={String((student.profilePhoto || placeholderAvatar(student.studentName, 'ffffff')) ?? "")} alt="Profile Picture" className="w-28 h-28 rounded-full border-4 border-theme-bg object-cover mb-4 shadow-xl bg-theme-bg" />
            <p className="text-xl sm:text-2xl font-unbounded font-extrabold text-theme-fg break-words w-full px-2">
              {student.studentName}
            </p>
            <span className="mt-2 inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-theme-bgch text-theme-pt border border-theme-p/20">
              Batch: {student.batch ? student.batch.name : 'Unassigned'}
            </span>
            <p className="text-sm text-theme-fdd mt-2 font-mono">
              ID: {student.studentId}
            </p>
            <p className="text-xs text-theme-fd mt-1 font-mono w-full max-w-[220px] truncate text-center" title={String((student.email || 'No email registered') ?? "")}>
              {student.email || 'No email registered'}
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-theme-bd space-y-4">
            <div className="flex justify-between items-center stat-box p-3 rounded-lg">
              <span className="text-theme-fd font-mono text-xs uppercase tracking-widest">Monthly Fee</span>
              <span className="font-unbounded font-extrabold text-theme-pt">₹{student.monthlyFee.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between items-center stat-box p-3 rounded-lg border-theme-lt/30 bg-theme-lt/10 hover:border-theme-lt">
              <span className="text-theme-fd font-mono text-xs uppercase tracking-widest">Points</span>
              <span className="font-unbounded font-extrabold text-theme-lt flex items-center gap-1">
                {Math.trunc(student.points)}
                <svg className="w-4 h-4 text-theme-lt" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
                </svg>
              </span>
            </div>
            <div className="flex justify-between items-center stat-box p-3 rounded-lg">
              <span className="text-theme-fd font-mono text-xs uppercase tracking-widest">Rank</span>
              <span className="font-unbounded font-extrabold text-theme-pt flex items-center gap-1">
                <span className="text-sm text-theme-fdd font-normal">#</span>{studentRank} <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none" className="text-theme-lt"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" fill="currentColor"/></svg></span>
            </div>
            <div className="flex justify-between items-center stat-box p-3 rounded-lg">
              <span className="text-theme-fd font-mono text-xs uppercase tracking-widest">Admission</span>
              <span className="font-bold text-theme-fg font-mono text-xs">
                {student.admissionDate ? new Date(student.admissionDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set'}
              </span>
            </div>
            </div>
            {(student.batch && student.batch.whatsappLink) ? (<>
            <div className="mt-4">
              <a href={safeHref(student.batch.whatsappLink)} target="_blank" className="w-full flex justify-center items-center gap-2 bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366] hover:text-white border border-[#25D366]/20 font-unbounded font-extrabold text-xs uppercase tracking-widest p-3 rounded-lg transition-colors shadow-sm">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                Join Class Group
              </a>
            </div>
            </>) : null}
          </div>

        <div className="glass-card p-6 border-t-4 border-theme-lt">
          <h3 className="text-sm font-mono font-bold tracking-widest mb-4 border-b border-theme-bd pb-2 text-theme-fg uppercase">
            Attendance
          </h3>

          <div className="grid grid-cols-2 gap-4 items-center w-full">
            <div className="min-w-0">
              <p className="text-2xl sm:text-3xl font-unbounded font-extrabold text-theme-pt leading-none drop-shadow-md break-words">
                {attendancePercentage}%
              </p>
              <p className="text-[12px] sm:text-xs font-mono text-theme-fd mt-2 uppercase tracking-widest">Overall</p>
            </div>
            <div className="text-xs sm:text-sm space-y-1.5 text-right min-w-0">
              <div className="flex justify-between text-theme-fd gap-2">
                <span>Present:</span>
                <span className="font-bold text-theme-lt drop-shadow-sm">
                  {presentDays}
                </span>
              </div>
              <div className="flex justify-between text-theme-fd gap-2">
                <span>Absent:</span>
                <span className="font-bold text-red-500">
                  {absentDays}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-theme-bd text-theme-fd gap-2">
                <span>Total:</span>
                <span className="font-bold text-theme-fg"> {presentDays+absentDays} </span>
              </div>
            </div>
          </div>
          <a href="/student/attendance" className="mt-6 w-full btn-outline">
            View History →
          </a>
        </div>

        <div className="glass-card p-6 border-t-4 border-theme-pt">
          <h3 className="text-sm font-mono font-bold tracking-widest mb-4 border-b border-theme-bd pb-2 text-theme-fg uppercase">
            Fee Payments
          </h3>
          <div className="divide-y divide-theme-bd max-h-48 overflow-y-auto pr-3">
            {(recentFees.length > 0) ? (<> {recentFees.map((fee, _i) => {  return (<Fragment key={_i}>
            <div className="flex items-center py-3 gap-2 hover:bg-theme-bgc transition-colors rounded-lg px-2 -mx-2">
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-sm font-semibold text-theme-fg truncate">Fee for {fee.month}, {fee.year}</span>
                <span className="text-xs text-theme-fd truncate font-mono mt-1">{fee.method} | {new Date(fee.datePaid).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </div>
              <span className="text-sm font-bold text-theme-lt flex-shrink-0 font-unbounded">₹{fee.amount.toLocaleString('en-IN')}</span>
            </div>
            </Fragment>); })} </>) : (<>
            <p className="py-3 text-theme-fdd text-sm italic">
              No recent fee payments recorded.
            </p>
            </>)}
          </div>
          <a href="/student/fee_payment" className="mt-6 w-full btn-outline">
            View Fee History →
          </a>
        </div>
      </div>

      <div className="lg:col-span-2 space-y-6">
        <div className="glass-card p-6">
          <h3 className="text-lg font-unbounded font-bold mb-4 border-b border-theme-bd pb-2 text-theme-fg">
            Performance Trend
          </h3>

          <div className="main-chart-area" style={scoreLabels.length === 0 ? { display: "none" } : undefined}>
            <canvas id="scoreChart"></canvas>
          </div>

          {(scoreLabels.length === 0) ? (<>
          <p className="text-center text-theme-fdd py-4 italic">
            No test scores available to show a trend.
          </p>
          </>) : null}
        </div>

        <div className="glass-card p-6">
          <h3 className="text-lg font-unbounded font-bold mb-4 border-b border-theme-bd pb-2 text-theme-fg">
            Recent Test Results
          </h3>
          <div className="divide-y divide-theme-bd max-h-60 overflow-y-auto pr-2">
            {(recentScores.length > 0) ? (<> {recentScores.map((score, _i) => {  return (<Fragment key={_i}>
            <div className="flex items-center py-3 gap-2 hover:bg-theme-bgc transition-colors rounded-lg px-2 -mx-2">
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-base font-semibold text-theme-pt truncate">{score.testName}</span>
                <span className="text-xs font-mono text-theme-fd truncate mt-1">
                  DATE: {formatDate(score.testId?.testDate || score.createdAt, {day:'numeric', month:'short', year:'numeric'})}
                </span>
              </div>
              <div className="flex flex-col items-end flex-shrink-0">
                <span className={`text-sm font-unbounded font-bold ${score.score === null ? 'text-red-500' : (score.percentage > 70 ? 'text-theme-lt' : 'text-orange-500')}`}>
                  <span dangerouslySetInnerHTML={{__html: score.score === null ? 'Absent' : `Score: ${score.score}/${score.testId?.totalMarks || '?'}`}} />
                </span>
                <span className="text-xs font-mono text-theme-fdd mt-1">{score.score === null ? '—' : score.percentage + '%'}</span>
              </div>
            </div>
            </Fragment>); })} </>) : (<>
            <p className="py-2 text-theme-fdd text-sm italic">
              No test results recorded yet.
            </p>
            </>)}
          </div>
          <a href="/student/test_score" className="mt-6 w-full btn-outline">
            View All Scores →
          </a>
        </div>

        <div className="glass-card p-8">
          <h3 className="text-lg font-unbounded font-bold mb-6 text-theme-pt border-b border-theme-bd pb-2">
            Quick Actions
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <a href="/student/leader_board" className="action-card bg-theme-bgc border border-theme-b flex flex-col items-center p-4 rounded-xl text-theme-pt shadow-sm">
              <div className="text-2xl mb-2 drop-shadow-md"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg></div>
              <span className="font-bold text-xs text-center uppercase tracking-wide">Rankings</span>
            </a>
            <a href="/student/content" className="action-card bg-theme-bgc border border-theme-b flex flex-col items-center p-4 rounded-xl text-theme-pt shadow-sm">
              <div className="text-2xl mb-2 drop-shadow-md"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg></div>
              <span className="font-bold text-xs text-center uppercase tracking-wide">Materials</span>
            </a>
            <a href="/student/take_test" className="action-card bg-theme-bgc border border-theme-b flex flex-col items-center p-4 rounded-xl text-theme-pt shadow-sm">
              <div className="text-2xl mb-2 drop-shadow-md"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></div>
              <span className="font-bold text-xs text-center uppercase tracking-wide">Tests</span>
            </a>
            <a href="/student/timetable" className="action-card bg-theme-bgc border border-theme-b flex flex-col items-center p-4 rounded-xl text-theme-pt shadow-sm">
              <div className="text-2xl mb-2 drop-shadow-md"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="16" r="4"/><polyline points="12 14 12 16 14 16"/></svg></div>
              <span className="font-bold text-xs text-center uppercase tracking-wide">Timetable</span>
            </a>
            <a href="/student/syllabus" className="action-card bg-theme-bgc border border-theme-b flex flex-col items-center p-4 rounded-xl text-theme-pt shadow-sm">
              <div className="text-2xl mb-2 drop-shadow-md"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><polyline points="9 11 11 13 15 9"/></svg></div>
              <span className="font-bold text-[12px] sm:text-xs text-center uppercase tracking-normal sm:tracking-wide whitespace-nowrap">Syllabus Tracker</span>
            </a>
            <a href="/student/solutions" className="action-card bg-theme-bgc border border-theme-b flex flex-col items-center p-4 rounded-xl text-theme-pt shadow-sm">
              <div className="text-2xl mb-2 drop-shadow-md"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><polyline points="9 15 11 17 15 13"></polyline></svg></div>
              <span className="font-bold text-xs text-center uppercase tracking-wide">Solutions</span>
            </a>
          </div>
        </div>

      </div>
    </div>
  </div>

  

    </div>
  );
}

export default studentPage(Dashboard, "/student-web/dashboard");
