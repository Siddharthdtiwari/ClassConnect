import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./StudentEdit.css";
import { useLegacyPage } from "../../legacy";
import { placeholderAvatar } from '../../utils/placeholderAvatar';

function StudentEdit(props) {
  const { batches, student, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: "", data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-student-edit text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
          <header className="mb-10 flex items-center justify-between">
            <div>
              <h1 className="dash-greeting">Edit <span style={{color: "var(--pt)"}}>Profile</span></h1>
              <p className="dash-sub">Update {student.studentName}'s information</p>
            </div>
            <Link to={`/staff/students/${student._id}`} className="btn-outline-purple flex items-center gap-2 py-2 px-4 rounded-xl text-xs font-bold uppercase tracking-wider font-mono">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
              Back to Profile
            </Link>
          </header>
          
          <div className="stat-card p-6 sm:p-10 max-w-3xl mx-auto mb-10">
            <div className="mb-8 border-b border-theme-bd pb-6 flex items-center gap-4">
              <div className="p-1 rounded-full bg-theme-bg2 border border-theme-bd">
                <img id="current-photo" src={String((student.profilePhoto || placeholderAvatar(student.studentName, 'ffffff')) ?? "")} alt="Current Profile Picture" className="w-16 h-16 rounded-full object-cover" />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>{student.studentName}</h2>
                <p className="text-[12px] text-theme-fdd mt-1 font-mono uppercase tracking-wider font-bold">{student.studentId}</p>
              </div>
            </div>

          <form id="edit-profile-form" action={`/teacher/edit_profile/${student._id}?_csrf=${typeof csrfToken !== 'undefined' ? csrfToken : ''}`} method="POST" encType="multipart/form-data" className="space-y-6">

            
            <div className="photo-upload-area rounded-2xl p-6 text-center cursor-pointer relative group">
              <input type="file" id="profile-photo" name="profilePhoto" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20" />
              <div className="flex flex-col items-center gap-2 z-10 relative pointer-events-none">
                <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center text-theme-pt group-hover:scale-110 transition-transform">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
                </div>
                <div>
                  <span className="text-sm font-bold text-theme-pt font-mono uppercase">Click to upload new photo</span>
                  <p className="text-[12px] text-theme-fdd mt-1 font-semibold">PNG, JPG up to 5MB</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label htmlFor="student-id" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono flex justify-between items-center">
                  <span>Student ID</span>
                  <button type="button" onClick={(event) => { document.getElementById('student-id').readOnly = false; document.getElementById('student-id').focus(); event.currentTarget.style.display='none' }} className="text-theme-pt hover:underline">Edit</button>
                </label>
                <input type="text" id="student-id" name="studentId" defaultValue={String((student.studentId) ?? "")} readOnly className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm read-only:opacity-70 read-only:cursor-not-allowed" />
              </div>

              <div>
                <label htmlFor="student-name" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Student Name</label>
                <input type="text" id="student-name" name="studentName" defaultValue={String((student.studentName) ?? "")} className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
              </div>

              <div>
                <label htmlFor="email" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Email Address</label>
                <input type="email" id="email" name="email" defaultValue={String((student.email || '') ?? "")} className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
              </div>

              <div>
                <label htmlFor="batchId" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Batch</label>
                <select id="batchId" name="batchId" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" required>
                  {batches.map((b, _i) => {  return (<Fragment key={_i}>
                    <option value={String((b._id) ?? "")} selected={!!(String(student.batch) === String(b._id))}>{b.name}</option>
                  </Fragment>); })}
                </select>
              </div>

              <div>
                <label htmlFor="session" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Session</label>
                <select id="session" name="session" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm">
                  <option value="NA" selected={!!((!student.session || student.session === 'NA'))}>N/A (Single Session)</option>
                  <option value="Morning" selected={!!(student.session === 'Morning')}>Morning</option>
                  <option value="Evening" selected={!!(student.session === 'Evening')}>Evening</option>
                </select>
              </div>

              <div>
                <label htmlFor="mobile-no" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Mobile No</label>
                <input type="tel" id="mobile-no" name="mobileNo" defaultValue={String((student.mobileNo) ?? "")} className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
              </div>

              <div>
                <label htmlFor="monthlyFee" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Monthly Fee (₹)</label>
                <input type="number" id="monthlyFee" name="monthlyFee" defaultValue={String((student.monthlyFee || 0) ?? "")} min="0" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" required />
              </div>
              
              <div>
                <label htmlFor="admissionDate" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Admission Date</label>
                <input type="date" id="admissionDate" name="admissionDate" defaultValue={String((student.admissionDate ? new Date(student.admissionDate).toISOString().split('T')[0] : '') ?? "")} className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm" />
              </div>
            </div>

            <div className="pt-8 border-t border-theme-bd flex gap-4 mt-8">
              <Link to={`/staff/students/${student._id}`} className="w-full py-3 px-6 rounded-xl text-center font-bold text-theme-fdd hover:text-theme-fg hover:bg-theme-bg2 transition-colors border border-transparent">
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

export default staffPage(StudentEdit, (p) => `/staff/students/${p.id}/edit`);
