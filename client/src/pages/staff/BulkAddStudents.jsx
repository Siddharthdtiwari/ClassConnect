import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./BulkAddStudents.css";
import legacyScript from "./bulkaddstudents.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function BulkAddStudents(props) {
  const { batches, students, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-bulk-add-students text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Link to="/staff/students" className="text-theme-fdd hover:text-theme-pt transition-colors" aria-label="Back">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                </Link>
                <h1 className="dash-greeting m-0" style={{marginBottom: "0"}}>Bulk <span style={{color: "var(--pt)"}}>Import</span></h1>
              </div>
              <p className="dash-sub">Teacher area · Add many students at once</p>
            </div>
            <div className="flex gap-3 items-center">
            </div>
          </header>

          
          <div className="stat-card p-6 mb-10">
            <div className="flex items-center gap-3 mb-4 pl-1">
              <div className="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
              <h2 className="text-lg font-bold text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Option A: CSV Upload</h2>
            </div>
            <p className="text-xs font-medium text-theme-fd mb-4">Upload a spreadsheet (CSV) file of students. The headers must match the format exactly as listed below. Password fields will default to the student's mobile number.</p>
            
            <div className="bg-theme-bgc/40 rounded-xl p-4 font-mono text-[12px] text-theme-fdd overflow-x-auto mb-5 border border-theme-b">
              studentName,studentId,batchId,mobileNo,monthlyFee,email,admissionDate,session,isActive<br />
              Aarav Shah,1001,INSERT_BATCH_ID,9876543210,1200,aarav@example.com,2026-08-01,Morning,true<br />
              Priya Patel,1002,INSERT_BATCH_ID,8765432109,1200,priya@example.com,,NA,true
            </div>
            <p className="text-[12px] text-theme-fdd mb-4 -mt-2">admissionDate is optional (YYYY-MM-DD) &mdash; past months auto-marked N/A and past tests auto-marked Absent. session is Morning/Evening/NA (defaults to NA). isActive is true/false (defaults to true).</p>

            <div className="flex flex-col sm:flex-row gap-4 mb-4">
              <a href="data:text/csv;charset=utf-8,studentName,studentId,batchId,mobileNo,monthlyFee,email,admissionDate,session,isActive%0A" download="students_template.csv" className="btn-outline-purple text-xs font-bold uppercase tracking-wider font-mono text-center flex items-center justify-center gap-2">
                <svg className="w-4 h-4 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                Download Template
              </a>
              <input type="file" id="csv-file" accept=".csv" className="block flex-grow text-xs text-theme-fd file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-[12px] file:font-bold file:uppercase file:tracking-wider file:bg-purple-500/10 file:text-theme-pt hover:file:bg-purple-500/20 border border-theme-b rounded-xl cursor-pointer bg-theme-bgc focus:outline-none" />
              <button id="preview-btn" className="btn-solid-purple whitespace-nowrap text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                Preview CSV
              </button>
            </div>

            
            <div id="preview-section" className="hidden mt-6 border-t border-theme-bd pt-6">
              <h3 className="text-md font-bold text-theme-fg mb-4" style={{fontFamily: "'Unbounded', sans-serif"}}>CSV Preview</h3>
              <div className="overflow-x-auto rounded-xl border border-theme-b bg-theme-bgc mb-4 max-h-64">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="w-16">Row</th>
                      <th>Name</th>
                      <th>Student ID</th>
                      <th>Batch ID</th>
                      <th>Mobile</th>
                      <th>Monthly Fee</th>
                      <th>Email</th>
                      <th>Admission Date</th>
                      <th>Session</th>
                      <th>Active</th>
                    </tr>
                  </thead>
                  <tbody id="preview-body"></tbody>
                </table>
              </div>
              <div className="flex items-center gap-4">
                <button id="save-csv-btn" className="btn-solid-purple text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  Import CSV Students
                </button>
                <span id="csv-save-status" className="text-xs font-bold font-mono uppercase tracking-wider ml-2 hidden"></span>
              </div>
            </div>
          </div>

          
          <div className="stat-card p-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4 border-b border-theme-bd pb-4">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <div className="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
                  <h2 className="text-lg font-bold text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Option B: Grid Mass Edit</h2>
                </div>
                <p className="text-xs text-theme-fd">Perform quick edits to students directly. Password fields can be left blank to keep their current passwords.</p>
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button type="button" id="add-row-btn" className="btn-outline-purple text-[12px] font-bold uppercase tracking-wider font-mono flex items-center gap-1.5 py-2 px-4">
                  <svg className="w-3.5 h-3.5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4"/></svg>
                  Add Row
                </button>
                <button type="button" id="save-grid-btn" className="btn-solid-purple text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 py-2.5 px-5 shadow-md">
                  <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"/></svg>
                  Save Changes
                </button>
              </div>
            </div>

            
            <div className="grid-container border border-theme-b bg-theme-bgc rounded-xl">
              <table className="data-table" id="mass-edit-table">
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr>
                    <th className="w-16">Profile</th>
                    <th>Batch</th>
                    <th>Student ID</th>
                    <th>Student Name</th>
                    <th>Email Address</th>
                    <th>Password</th>
                    <th>Monthly Fee</th>
                    <th>Mobile No</th>
                    <th>Admission Date</th>
                    <th>Session</th>
                    <th>Active</th>
                  </tr>
                </thead>
                <tbody id="grid-body">
                  {students.map((s, _i) => {  return (<Fragment key={_i}>
                    <tr className="student-grid-row hover:bg-theme-bgch/40 transition-all border-b border-theme-bd" data-id={String((s._id) ?? "")}>
                      <td className="text-center p-2.5">
                        {(s.profilePhoto) ? (<>
                          <img src={String((s.profilePhoto) ?? "")} alt="Profile" className="w-8 h-8 rounded-full mx-auto object-cover border border-theme-bd" />
                        </>) : (<>
                          <div className="w-8 h-8 rounded-full bg-purple-500/10 text-theme-pt mx-auto flex items-center justify-center text-xs font-bold border border-theme-pt/20">
                            {s.studentName.charAt(0).toUpperCase()}
                          </div>
                        </>)}
                      </td>
                      <td className="editable-cell">
                        <select className="grid-batch">
                          <option value="" disabled selected={!!(!s.batch)}>Select Batch</option>
                          {(typeof batches !== 'undefined' && batches.length > 0) ? (<>
                            {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                              <option value={String((batch._id) ?? "")} selected={!!(String(s.batch && s.batch._id || s.batch) === String(batch._id))}>{batch.name} ({batch.academicYear})</option>
                            </Fragment>); })}
                          </>) : null}
                        </select>
                      </td>
                      <td className="editable-cell"><input type="text" className="grid-id font-mono text-xs text-theme-pt font-bold" defaultValue={String((s.studentId) ?? "")} /></td>
                      <td className="editable-cell"><input type="text" className="grid-name font-bold text-sm" defaultValue={String((s.studentName) ?? "")} /></td>
                      <td className="editable-cell"><input type="email" className="grid-email" placeholder="student@example.com" defaultValue={String((s.email || '') ?? "")} /></td>
                      <td className="editable-cell"><input type="text" className="grid-pass" placeholder="(Leave blank to keep)" /></td>
                      <td className="editable-cell"><input type="number" className="grid-fee font-semibold" defaultValue={String((s.monthlyFee || 0) ?? "")} /></td>
                      <td className="editable-cell"><input type="text" className="grid-mobile" defaultValue={String((s.mobileNo || '') ?? "")} /></td>
                      <td className="editable-cell"><input type="date" className="grid-admission-date" defaultValue={String((s.admissionDate ? new Date(s.admissionDate).toISOString().split('T')[0] : '') ?? "")} /></td>
                      <td className="editable-cell">
                        <select className="grid-session">
                          <option value="NA" selected={!!((!s.session || s.session === 'NA'))}>N/A</option>
                          <option value="Morning" selected={!!(s.session === 'Morning')}>Morning</option>
                          <option value="Evening" selected={!!(s.session === 'Evening')}>Evening</option>
                        </select>
                      </td>
                      <td className="editable-cell text-center">
                        <input type="checkbox" className="grid-active-toggle" defaultChecked={!(s.isActive === false)} />
                      </td>
                    </tr>
                  </Fragment>); })}
                </tbody>
              </table>
            </div>
            
            <div className="mt-4 flex items-center gap-3">
              <span id="grid-save-status" className="text-xs font-bold font-mono uppercase tracking-wider ml-2 hidden"></span>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(BulkAddStudents, "/staff/students/bulk-add");
