import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./AddTeacher.css";
import legacyScript from "./addteacher.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function AddTeacher(props) {
  const { userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-add-teacher text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
    <header className="mb-10">
      <h1 className="dash-greeting">Add <span style={{color: "var(--pt)"}}>Teacher</span></h1>
      <p className="dash-sub">Register new faculty to the system</p>
    </header>

    <div className="stat-card p-6 sm:p-10 max-w-xl mx-auto mb-10">
      <div className="mb-8 border-b border-theme-bd pb-6 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center text-theme-pt">
          <svg className="w-5 h-5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"></path></svg>
        </div>
        <h2 className="text-lg font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Teacher Details</h2>
      </div>

      <form id="add-student-form" className="space-y-6" action="/teacher/add_teacher" method="post">

        <div>
          <label htmlFor="teacherId" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Teacher ID</label>
          <input type="text" id="teacherId" name="teacherId" placeholder="e.g., THECTH0" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
        </div>
        <div>
          <label htmlFor="teacherName" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Teacher Name</label>
          <input type="text" id="teacherName" name="teacherName" placeholder="e.g., Anaya Patel" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
        </div>
        <div>
          <label htmlFor="email" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Teacher Email</label>
          <input type="email" id="email" name="email" placeholder="abc@gmail.com" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
        </div>
        <div>
          <label htmlFor="subjects" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Subjects</label>
          <input type="text" id="subjects" name="subjects" placeholder="Maths" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
        </div>
        <div>
          <label htmlFor="password" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Password</label>
          <input type="password" id="password" name="password" placeholder="Password" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
        </div>

        <div className="pt-4 flex justify-end gap-4 mt-8">
          <Link to="/staff" className="py-3 px-6 rounded-xl text-center font-bold text-theme-fdd hover:text-theme-fg hover:bg-theme-bg2 transition-colors border border-transparent">
            Cancel
          </Link>
          <button type="submit" className="btn-solid-purple py-3 px-8 shadow-md">
            Add Teacher
          </button>
        </div>
      </form>

      <div id="message-box" className="mt-6 p-4 rounded-md text-center hidden"></div>
    </div>
  </div>

  
      </main>
    </div>
  </div>

    </div>
  );
}

export default staffPage(AddTeacher, "/staff/teachers/new");
