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
import "./Profile.css";
import legacyScript from "./profile.legacy.js?raw";
import { useLegacyPage } from "../../legacy";
import { placeholderAvatar } from '../../utils/placeholderAvatar';

function Profile(props) {
  const { student } = props.data;
  useLegacyPage({ script: legacyScript, wrap: true, reload: props.reload, });
  
  const nav = useNavigate();
  const { logout } = useAuth();
  const doLogout = async () => { if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login"); };
  return (
    <div className={`pg-profile text-theme-fg wrap`} style={{}}>

  <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
    
    <header className="mb-10 premium-banner rounded-2xl p-6 sm:p-12 text-center relative overflow-hidden">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white opacity-10"></div>
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-48 h-48 rounded-full bg-white opacity-5"></div>

      <div className="relative z-10">
        <div className="flex justify-center sm:justify-start mb-6">
          <a href="/student/dashboard" className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
            Dashboard
          </a>
        </div>
        <div className="w-16 h-16 rounded-3xl bg-white/20 flex items-center justify-center mx-auto mb-6 backdrop-blur-sm border border-white/30 shadow-inner">
          <svg className="w-8 h-8 text-white drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-unbounded font-extrabold text-white leading-tight mb-2 tracking-tight">
          Edit <span className="text-theme-lt">Profile</span>
        </h1>
        <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4">Keep your personal information up to date</p>
      </div>
    </header>

    
    <div className="max-w-2xl mx-auto glass-card p-6 sm:p-12">
      <form id="edit-profile-form" action="/student/edit_profile" method="POST" encType="multipart/form-data">
        
        <div className="space-y-8">
          
          <div>
            <label className="block text-xs font-mono font-bold text-theme-fdd mb-3 uppercase tracking-widest">Profile Photo</label>
            <div className="avatar-zone p-8 flex flex-col sm:flex-row items-center gap-8 cursor-pointer" id="avatar-zone-click">
              <div className="relative flex-shrink-0">
                <img id="profile-preview"
                  src={String((student.profilePhoto || placeholderAvatar(student.studentName, 'f3e8ff')) ?? "")}
                  alt="Profile"
                  className="w-28 h-28 rounded-full object-cover border-4 border-theme-bg shadow-xl bg-theme-bg" />
                <div className="absolute bottom-0 right-0 w-10 h-10 bg-theme-p text-white rounded-full flex items-center justify-center shadow-lg border-2 border-theme-bg">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                </div>
              </div>
              <div className="text-center sm:text-left">
                <p className="font-unbounded font-bold text-theme-fg text-lg">Click to change photo</p>
                <p className="text-xs font-mono text-theme-fd mt-2 uppercase tracking-wide">PNG or JPG, up to 4MB</p>
                <input type="file" id="profile-picture-input" name="profilePhoto" className="hidden" accept="image/*" />
              </div>
            </div>
          </div>

          
          <div>
            <label htmlFor="studentName" className="block text-xs font-mono font-bold text-theme-fdd mb-3 uppercase tracking-widest">Full Name</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-theme-fd" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
              </div>
              <input type="text" id="studentName" className="form-input pl-12 opacity-70 cursor-not-allowed" defaultValue={String((student.studentName) ?? "")} readOnly aria-describedby="name-note" />
            </div>
            <p id="name-note" className="text-xs text-theme-fdd mt-2">Your name is set by the centre. Ask them if it needs correcting.</p>
          </div>

          
          <div>
            <label htmlFor="mobileNo" className="block text-xs font-mono font-bold text-theme-fdd mb-3 uppercase tracking-widest">Mobile Number</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-theme-fd" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg>
              </div>
              <input type="text" id="mobileNo" name="mobileNo" className="form-input pl-12 font-mono" defaultValue={String((student.mobileNo) ?? "")} placeholder="10-digit mobile number" />
            </div>
          </div>

          
          <div>
            <label htmlFor="email" className="block text-xs font-mono font-bold text-theme-fdd mb-3 uppercase tracking-widest">Email Address</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-theme-fd" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21.3 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
              </div>
              <input type="email" id="email" name="email" className="form-input pl-12" defaultValue={String((student.email || '') ?? "")} placeholder="email@example.com" />
            </div>
          </div>

          
          <fieldset className="border border-theme-b rounded-xl p-5 grid gap-4">
            <legend className="px-2 text-xs font-mono font-bold text-theme-fdd uppercase tracking-widest">Change password (optional)</legend>
            <div className="relative"><div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"><svg className="w-5 h-5 text-theme-fd" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg></div><input type="password" name="currentPassword" autoComplete="current-password" className="form-input pl-12" placeholder="Current password" aria-label="Current password" /></div>
            <div className="relative"><div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"><svg className="w-5 h-5 text-theme-fd" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg></div><input type="password" name="newPassword" autoComplete="new-password" minlength="6" className="form-input pl-12" placeholder="New password (at least 6 characters)" aria-label="New password" /></div>
            <div className="relative"><div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"><svg className="w-5 h-5 text-theme-fd" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg></div><input type="password" name="confirmPassword" autoComplete="new-password" minlength="6" className="form-input pl-12" placeholder="Repeat new password" aria-label="Repeat new password" /></div>
            <p className="text-xs text-theme-fdd">Leave these empty to keep your current password.</p>
          </fieldset>

          
          <div>
            <label htmlFor="student-id" className="flex items-center gap-3 block text-xs font-mono font-bold text-theme-fdd mb-3 uppercase tracking-widest">
              Student ID
              <span className="text-[12px] font-bold bg-theme-bd text-theme-fd px-2 py-0.5 rounded uppercase tracking-widest border border-theme-b">Read-only</span>
            </label>
            <div className="relative opacity-75">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-theme-fdd" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2"></path></svg>
              </div>
              <input type="text" id="student-id" className="form-input pl-12 font-mono" defaultValue={String((student.studentId) ?? "")} readOnly />
            </div>
          </div>

          
          <div>
            <label htmlFor="admission-date" className="flex items-center gap-3 block text-xs font-mono font-bold text-theme-fdd mb-3 uppercase tracking-widest">
              Admission Date
              <span className="text-[12px] font-bold bg-theme-bd text-theme-fd px-2 py-0.5 rounded uppercase tracking-widest border border-theme-b">Read-only</span>
            </label>
            <div className="relative opacity-75">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-theme-fdd" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
              </div>
              <input type="text" id="admission-date" className="form-input pl-12 font-mono" defaultValue={`${student.admissionDate ? new Date(student.admissionDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set'}`} readOnly />
            </div>
          </div>
        </div>

        
        <div className="mt-12 pt-8 border-t border-theme-bd flex flex-col-reverse sm:flex-row justify-end gap-4">
          <button type="button" onClick={(event) => { nav('/student') }} className="btn-outline px-8">
            Cancel
          </button>
          <button type="submit" className="btn-primary px-8 flex items-center justify-center gap-2 text-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path></svg>
            Save Changes
          </button>
        </div>
      </form>
    </div>
  </div>

  

    </div>
  );
}

export default studentPage(Profile, "/student-web/profile");
