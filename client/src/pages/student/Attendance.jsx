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
import "./Attendance.css";
import legacyScript from "./attendance.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Attendance(props) {
  const { attendanceData, student } = props.data;
  useLegacyPage({ script: legacyScript, wrap: true, reload: props.reload, });
  
  const nav = useNavigate();
  const { logout } = useAuth();
  const doLogout = async () => { if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login"); };
  return (
    <div className={`pg-attendance text-theme-fg wrap`} style={{}}>

  <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

    
    <header className="mb-10 premium-banner rounded-2xl p-6 sm:p-12 text-center relative overflow-hidden">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white opacity-10"></div>
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-48 h-48 rounded-full bg-white opacity-5"></div>
      <div className="relative z-10">
        <div className="flex justify-center sm:justify-start mb-6">
          <a href="/student/dashboard" className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
            </svg>
            Dashboard
          </a>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-unbounded font-extrabold text-white leading-tight mb-2 tracking-tight">
          My <span className="text-theme-lt">Attendance</span>
        </h1>
        <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4">Track your daily attendance record</p>
      </div>
    </header>

    
    <div className="glass-card p-6 sm:p-10">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

        
        <div className="lg:col-span-1">
          <div className="glass-card bg-theme-bg/50 p-8 sticky top-8">
            
            <div className="relative w-40 h-40 mx-auto mb-4">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90 drop-shadow-md">
                <circle cx="60" cy="60" r="54" stroke="var(--b)" strokeWidth="12" fill="none"></circle>
                <circle id="attendance-progress" cx="60" cy="60" r="54" stroke="var(--lt)" strokeWidth="12" fill="none" strokeLinecap="round" style={{transition: "stroke-dashoffset 1s ease-out, stroke 0.5s"}}></circle>
              </svg>
              <div id="attendance-percentage" className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-unbounded font-extrabold text-theme-fg">0%</span>
                <span className="text-xs text-theme-fdd font-mono tracking-widest uppercase mt-1">Attended</span>
              </div>
            </div>

            
            <div className="space-y-2 mt-8 mb-8 border-y border-theme-bd py-6">
              <div className="stat-row">
                <span className="text-theme-fd text-xs font-mono uppercase tracking-widest">Total Classes</span>
                <span id="total-classes" className="font-unbounded font-bold text-theme-fg">--</span>
              </div>
              <div className="stat-row bg-theme-lt/10 border border-theme-lt/20">
                <span className="text-theme-lt text-xs font-mono uppercase tracking-widest">Present</span>
                <span id="attended-classes" className="font-unbounded font-bold text-theme-lt">--</span>
              </div>
              <div className="stat-row bg-red-500/10 border border-red-500/20">
                <span className="text-red-500 text-xs font-mono uppercase tracking-widest">Absent</span>
                <span id="absent-classes" className="font-unbounded font-bold text-red-500">--</span>
              </div>
            </div>

            
            <div>
              <p className="text-xs font-mono font-bold uppercase tracking-widest text-theme-fdd mb-4">Legend</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-3 text-sm font-semibold text-theme-fd">
                  <div className="legend-dot day-present"></div> Present
                </div>
                <div className="flex items-center gap-3 text-sm font-semibold text-theme-fd">
                  <div className="legend-dot day-absent"></div> Absent
                </div>
                <div className="flex items-center gap-3 text-sm font-semibold text-theme-fd">
                  <div className="legend-dot day-holiday"></div> Holiday
                </div>
                <div className="flex items-center gap-3 text-sm font-semibold text-theme-fd">
                  <div className="legend-dot" style={{outline: "2px solid var(--pt)", outlineOffset: "2px"}}></div> Today
                </div>
              </div>
            </div>
          </div>
        </div>

        
        <div className="lg:col-span-2">
          
          <div className="flex items-center justify-between mb-8 bg-theme-bgc border border-theme-b px-3 sm:px-6 py-4 rounded-2xl gap-2">
            <button id="prev-month" className="month-nav-btn">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path>
              </svg>
            </button>
            <h2 id="month-year" className="text-sm min-w-0 whitespace-nowrap sm:text-2xl font-unbounded font-extrabold text-theme-fg uppercase tracking-wide"></h2>
            <button id="next-month" className="month-nav-btn">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"></path>
              </svg>
            </button>
          </div>

          
          <div className="calendar-grid text-xs font-mono font-bold text-theme-fdd uppercase tracking-widest mb-4 text-center">
            <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
          </div>

          
          <div id="calendar-body" className="calendar-grid"></div>
        </div>
      </div>
    </div>
  </div>

  <div id="attendance" data-ay={(student && student.batch && student.batch.academicYear) || ""} data-attendance={`${JSON.stringify(attendanceData.overall || {})}`} hidden></div>

  

    </div>
  );
}

export default studentPage(Attendance, "/student-web/attendance");
