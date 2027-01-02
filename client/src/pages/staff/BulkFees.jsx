import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./BulkFees.css";
import legacyScript from "./bulkfees.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function BulkFees(props) {
  const { feeMap, months, naReasons, selectedYear, users, years, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-bulk-fees text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden", paddingBottom: "100px"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Link to="/staff/fees" className="text-theme-fdd hover:text-theme-pt transition-colors" aria-label="Back">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                </Link>
                <h1 className="dash-greeting m-0" style={{marginBottom: "0"}}>Bulk Fee <span style={{color: "var(--pt)"}}>Entry</span></h1>
              </div>
              <p className="dash-sub">Teacher area · Fees for the whole batch ({selectedYear})</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              
              <div className="flex gap-3 flex-wrap items-center bg-theme-bgc/60 backdrop-blur-md p-3.5 rounded-xl border border-theme-bd">
                <div className="flex flex-col sm:flex-none">
                  <label className="ctrl-label">Default Date</label>
                  <input type="date" id="global-date" className="ctrl-input" defaultValue={String((new Date(Date.now() + 19800000).toISOString().split('T')[0]) ?? "")} />
                </div>

                <div className="flex flex-col sm:flex-none">
                  <label className="ctrl-label">Default Method</label>
                  <select id="global-method" className="ctrl-input">
                    <option value="Cash">Cash</option>
                    <option value="UPI" selected>UPI</option>
                    <option value="Razorpay">Razorpay</option>
                  </select>
                </div>

                <div className="flex flex-col sm:flex-none">
                  <label className="ctrl-label">N/A Reason</label>
                  <select id="global-na-reason" className="ctrl-input">
                    {naReasons.map((r, i) => {  return (<Fragment key={i}>
                    <option value={String((r) ?? "")} selected={!!(i === 0)}>{r}</option>
                    </Fragment>); })}
                    <option value="__other">Other...</option>
                  </select>
                  <input type="text" id="global-na-reason-other" maxLength="120" placeholder="Type the reason" autoComplete="off" className="ctrl-input hidden" style={{marginTop: "6px"}} />
                </div>
              </div>
            </div>
          </header>

          
          <div className="glass-table-wrapper">
            <div className="overflow-x-auto" style={{maxHeight: "70vh"}}>
              <table className="premium-table min-w-max">
                <thead>
                  <tr>
                    <th className="sticky-col-left">
                      <div className="flex items-center gap-2">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
                        Student Roster
                      </div>
                    </th>
                    {months.map((month, _i) => {  return (<Fragment key={_i}>
                    <th className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <svg className="w-3.5 h-3.5 opacity-60" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                        {month}
                      </div>
                    </th>
                    </Fragment>); })}
                  </tr>
                </thead>
                <tbody>
                  {users.map((user, index) => {  return (<Fragment key={index}>
                  <tr className="border-b border-theme-bd hover:bg-theme-bgch/40 transition-all">
                    <td className="sticky-col-left">
                      <div className="student-cell">
                        <div className="student-name" title={String((user.studentName) ?? "")}>{user.studentName}</div>
                        <div className="student-id">
                          {user.studentId}
                        </div>
                      </div>
                    </td>

                    {months.map((month, _i) => { const studentFees = feeMap[user.studentId + '|' + user.standard] || {}; const record = studentFees[month] || null; const isNa = !!record && record.status === 'NA'; const isPaid = !!record && !isNa; const isNextYear = ["January", "February", "March", "April"].includes(month); const cellYear = isNextYear ? selectedYear + 1 : selectedYear; return (<Fragment key={_i}>
                    <td id={`cell-${user.studentId}-${month}`} className={`fee-cell ${isNa ? 'na-cell' : ''} ${isPaid ? 'paid-existing' : ''}`}
                      data-user-id={String((user._id) ?? "")} data-month={String((month) ?? "")}>
                      <button type="button" className="na-cell-label" onClick={(event) => { setMonthNa(event.currentTarget, false) }}
                        title={`${month} is not applicable${isNa && record.naReason ? ' — ' + record.naReason : ''}. Click to make it payable again.`}>N/A<span className="na-reason-text">{isNa && record.naReason ? record.naReason : ''}</span></button>
                      <div className="fee-cell-wrapper">
                        <button type="button" className="na-toggle" onClick={(event) => { setMonthNa(event.currentTarget, true) }}
                          title={`Not applicable — student wasn't enrolled in ${month}`}>N/A</button>
                        <input type="hidden" className="data-student-id" defaultValue={String((user.studentId) ?? "")} />
                        <input type="hidden" className="data-student-name" defaultValue={String((user.studentName) ?? "")} />
                        <input type="hidden" className="data-standard" defaultValue={String((user.standard) ?? "")} />
                        <input type="hidden" className="data-month" defaultValue={String((month) ?? "")} />
                        <input type="hidden" className="data-year" defaultValue={String((cellYear) ?? "")} />

                        <div className="amount-input-wrapper">
                          <span className="currency-symbol">₹</span>
                          <input type="number" className="amount-input data-amount" placeholder={String((user.monthlyFee) ?? "")} defaultValue={String((isPaid ? record.amount : '') ?? "")} onInput={(event) => { markDirty(event.currentTarget) }} />
                        </div>

                        <div className="meta-inputs">
                          <select className="meta-select data-method" onChange={(event) => { markDirty(event.currentTarget) }}>
                            <option value="" disabled selected={!!(!isPaid)}>Method</option>
                            <option value="Cash" selected={!!((isPaid && record.method === 'Cash'))}>Cash</option>
                            <option value="UPI" selected={!!((isPaid && record.method === 'UPI'))}>UPI</option>
                            <option value="Razorpay" selected={!!((isPaid && record.method === 'Razorpay'))}>Net</option>
                          </select>
                          <input type="date" className="meta-date data-date" value={String((isPaid && record.datePaid ? new Date(record.datePaid).toISOString().split('T')[0] : '') ?? "")} onChange={(event) => { markDirty(event.currentTarget) }} />
                        </div>
                      </div>
                    </td>
                    </Fragment>); })}
                  </tr>
                  </Fragment>); })}
                </tbody>
              </table>
            </div>
          </div>
          
        </div>
      </main>
      
      
      <div id="floating-save-bar" className="floating-save-bar">
        <div className="text-theme-fg font-medium flex flex-col">
          <span className="text-theme-fdd text-[0.75rem] uppercase tracking-wider font-bold mb-0.5">Unsaved Changes</span>
          <div className="flex items-center gap-2">
            <span id="unsaved-badge" className="unsaved-count">
              <span id="unsaved-text">0 Modified</span>
            </span>
          </div>
        </div>
        <button onClick={(event) => { saveAllChanges() }} id="save-btn" className="btn-save-glow flex items-center gap-1.5 shadow-lg">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"></path></svg>
          Commit ✓
        </button>
      </div>
      
    </div>
  </div>

  <div id="toast" className="fixed top-6 right-6 bg-gray-900 text-white px-4 py-3 rounded-xl shadow-2xl transform -translate-y-32 opacity-0 transition-all duration-300 z-[200] font-medium flex items-center gap-2 border border-gray-700 text-sm">
    <div id="toast-icon"></div>
    <span id="toast-msg">Saving...</span>
  </div>

  

    </div>
  );
}

export default staffPage(BulkFees, "/staff/fees/bulk");
