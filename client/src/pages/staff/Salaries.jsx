import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Salaries.css";
import legacyScript from "./salaries.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Salaries(props) {
  const { academicMonths, currentAcademicYear, monthlyData, teachers, totals, userRole, viewingYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-salaries text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h1 className="sal-title">Salary <span className="text-gradient-purple">Overview</span></h1>
              <p className="sal-sub">📊 Full Academic Payroll · {currentAcademicYear}</p>
            </div>
            <div className="flex gap-3 flex-wrap">
              <button onClick={(event) => { openModal('add-salary-modal') }} className="btn-solid-purple flex items-center gap-2 shadow-lg hover:scale-105 transition-transform">+ Add Salary</button>
              <Link to="/staff/finance" className="px-4 py-2.5 bg-theme-bgc border border-theme-b rounded-xl text-sm font-bold hover:border-purple-400 transition-colors">← Finance</Link>
            </div>
          </header>

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
            <div className="summary-card">
              <div style={{fontFamily: "'Space Mono',monospace", fontSize: "0.75rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--fdd)"}}>Total Fee Revenue</div>
              <div style={{fontFamily: "'Unbounded',sans-serif", fontSize: "1.8rem", fontWeight: "900", color: "var(--gt)", marginTop: "6px"}}>₹{totals.feeRevenue.toLocaleString('en-IN')}</div>
            </div>
            <div className="summary-card">
              <div style={{fontFamily: "'Space Mono',monospace", fontSize: "0.75rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--fdd)"}}>Total Salaries Paid</div>
              <div style={{fontFamily: "'Unbounded',sans-serif", fontSize: "1.8rem", fontWeight: "900", color: "#dc2626", marginTop: "6px"}}>₹{totals.totalSalary.toLocaleString('en-IN')}</div>
            </div>
            <div className="summary-card">
              <div style={{fontFamily: "'Space Mono',monospace", fontSize: "0.75rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--fdd)"}}>Net Balance (Owner)</div>
              <div style={cssObj(`font-family:'Unbounded',sans-serif;font-size:1.8rem;font-weight:900;color:${totals.balance >= 0 ? 'var(--pt)' : '#dc2626'};margin-top:6px;`)}>₹{totals.balance.toLocaleString('en-IN')}</div>
            </div>
          </div>

          
          <div className="sal-table-wrap">
            <table className="sal-table">
              <thead>
                <tr>
                  <th style={{textAlign: "left"}}>Month</th>
                  <th>Fee Revenue</th>
                  {teachers.map((t, _i) => {  return (<Fragment key={_i}>
                  <th>{t.teacherName.split(' ')[0]} Salary</th>
                  </Fragment>); })}
                  <th>Total Salaries</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {monthlyData.map((row, _i) => {  return (<Fragment key={_i}>
                <tr>
                  <td style={{fontWeight: "700"}}>{row.month}</td>
                  <td style={{textAlign: "center", color: "var(--gt)", fontWeight: "600"}}>
                    {row.feeRevenue > 0 ? '₹' + row.feeRevenue.toLocaleString('en-IN') : '—'}
                  </td>
                  {teachers.map((t, _i) => { const sal = row.teacherSalaries[t.teacherId] || 0; return (<Fragment key={_i}>
                  <td style={{textAlign: "center"}}>
                    
                    {(sal > 0) ? (<>
                      <span className="badge-green">₹{sal.toLocaleString('en-IN')}</span>
                    </>) : (<>
                      <span className="badge-gray">—</span>
                    </>)}
                  </td>
                  </Fragment>); })}
                  <td style={{textAlign: "center", fontWeight: "600", color: "#dc2626"}}>
                    {row.totalSalary > 0 ? '₹' + row.totalSalary.toLocaleString('en-IN') : '—'}
                  </td>
                  <td style={{textAlign: "center"}}>
                    {(row.feeRevenue === 0 && row.totalSalary === 0) ? (<>
                      <span className="badge-gray">—</span>
                    </>) : (row.balance >= 0) ? (<>
                      <span style={{fontWeight: "700", color: "var(--pt)"}}>+₹{row.balance.toLocaleString('en-IN')}</span>
                    </>) : (<>
                      <span className="badge-red">-₹{Math.abs(row.balance).toLocaleString('en-IN')}</span>
                    </>)}
                  </td>
                </tr>
                </Fragment>); })}
              </tbody>
              <tfoot>
                <tr className="totals-row">
                  <td>TOTAL</td>
                  <td style={{textAlign: "center", color: "var(--gt)"}}>₹{totals.feeRevenue.toLocaleString('en-IN')}</td>
                  {teachers.map((t, _i) => {  return (<Fragment key={_i}>
                  <td style={{textAlign: "center", color: "#dc2626"}}>₹{(totals.teacherSalaries[t.teacherId]||0).toLocaleString('en-IN')}</td>
                  </Fragment>); })}
                  <td style={{textAlign: "center", color: "#dc2626"}}>₹{totals.totalSalary.toLocaleString('en-IN')}</td>
                  <td style={cssObj(`text-align:center;color:${totals.balance >= 0 ? 'var(--pt)' : '#dc2626'};`)}>
                    {totals.balance >= 0 ? '+' : ''}₹{totals.balance.toLocaleString('en-IN')}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

        </div>
      </main>
    </div>
  </div>

  
  <div className="modal-overlay" id="add-salary-modal">
    <div className="modal-box">
      <div className="modal-header">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">👨‍🏫</span>
              <h2 className="text-xl font-extrabold tracking-tight">Add Salary</h2>
            </div>
            <p className="text-purple-200 text-xs font-semibold">Record a staff salary payment</p>
          </div>
          <button onClick={(event) => { closeModal('add-salary-modal') }} className="text-white/60 hover:text-white text-3xl font-light leading-none" aria-label="Close">&times;</button>
        </div>
      </div>

      <div className="modal-body">
        <form method="POST" action="/teacher/finance/add" className="space-y-4">
          
          <input type="hidden" name="type" value="EXPENSE" />
          <input type="hidden" name="category" value="Salary" />
          <input type="hidden" name="redirectTo" value="/teacher/salaries" />

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Select Staff / Teacher</label>
            <select name="staffName" required className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer">
              <option value="">Select Staff Member...</option>
              {(typeof teachers !== 'undefined' && teachers.length > 0) ? (<>
                {teachers.map((t, _i) => {  return (<Fragment key={_i}>
                  <option value={String((t.teacherName) ?? "")}>{t.teacherName} ({t.role.toUpperCase()})</option>
                </Fragment>); })}
              </>) : null}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Salary For Month</label>
              <select name="salaryMonth" required className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer">
                <option value="">Select Month...</option>
                {(typeof academicMonths !== 'undefined') ? (<>
                  {academicMonths.map((m, _i) => {  return (<Fragment key={_i}>
                    <option value={String((m) ?? "")}>{m}</option>
                  </Fragment>); })}
                </>) : null}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Amount (₹)</label>
              <input type="number" name="amount" min="1" required placeholder="5000" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs" />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Transaction Date</label>
            <input type="date" name="date" required defaultValue={String((new Date(Date.now() + 19800000).toISOString().split('T')[0]) ?? "")} className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs font-mono" />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Description / Notes</label>
            <input type="text" name="description" placeholder="Optional" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs" />
          </div>

          <button type="submit" className="btn-solid-purple w-full py-3.5 text-sm mt-4 shadow-xl">Save Salary ✓</button>
        </form>
      </div>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(Salaries, "/staff/salaries");
