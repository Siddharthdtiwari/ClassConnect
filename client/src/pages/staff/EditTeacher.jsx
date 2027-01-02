import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./EditTeacher.css";
import legacyScript from "./editteacher.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function EditTeacher(props) {
  const { teacher, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-edit-teacher text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
          <header className="mb-10 flex items-center justify-between">
            <div>
              <h1 className="dash-greeting">Edit <span style={{color: "var(--pt)"}}>Teacher</span></h1>
              <p className="dash-sub">Update {teacher.teacherName}'s credentials</p>
            </div>
            <Link to="/staff" className="btn-outline-purple flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold uppercase tracking-wider font-mono">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
              Back to Dashboard
            </Link>
          </header>
          
          <div className="stat-card p-6 sm:p-10 max-w-3xl mx-auto mb-10">
            <div className="mb-8 border-b border-theme-bd pb-6 flex items-center gap-4">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full text-2xl font-black object-cover" style={{background: "var(--bgch)", color: "var(--pt)", border: "2px solid var(--p)"}}>
                {teacher.teacherName.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>{teacher.teacherName}</h2>
                <p className="text-[12px] text-theme-fdd mt-1 font-mono uppercase tracking-wider font-bold">{teacher.teacherId}</p>
              </div>
            </div>

          <form id="edit-teacher-form" action={`/teacher/edit_teacher/${teacher._id}`} method="POST" className="space-y-6">
            
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label htmlFor="teacherId" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Teacher ID</label>
                <input type="text" id="teacherId" defaultValue={String((teacher.teacherId) ?? "")} disabled className="w-full bg-theme-bgc text-theme-fdd border border-theme-b rounded-xl focus:outline-none py-3 px-4 font-semibold text-sm cursor-not-allowed opacity-70" />
              </div>

              <div>
                <label htmlFor="teacherName" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Teacher Name</label>
                <input type="text" id="teacherName" name="teacherName" defaultValue={String((teacher.teacherName) ?? "")} className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" required />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="email" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Email Address</label>
                <input type="email" id="email" name="email" defaultValue={String((teacher.email) ?? "")} className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" required />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="subjects" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Subjects</label>
                <input type="text" id="subjects" name="subjects" defaultValue={String((teacher.subjects) ?? "")} className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="password" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">New Password <span className="text-theme-fdd/60 normal-case font-normal">(leave blank to keep current)</span></label>
                <input type="password" id="password" name="password" placeholder="••••••••" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
              </div>
            </div>

            <div className="pt-8 border-t border-theme-bd flex gap-4 mt-8">
              <Link to="/staff" className="w-full py-3 px-6 rounded-xl text-center font-bold text-theme-fdd hover:text-theme-fg hover:bg-theme-bg2 transition-colors border border-transparent">
                Cancel
              </Link>
              <button type="submit" className="w-full py-3 px-8 btn-solid-purple text-lg shadow-md">
                Save Changes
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

export default staffPage(EditTeacher, (p) => `/staff/teachers/${p.id}`);
