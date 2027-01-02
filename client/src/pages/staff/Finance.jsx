import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Finance.css";
import legacyScript from "./finance.legacy.js?raw";
import { useLegacyPage } from "../../legacy";
import MonthNav from "../../components/MonthNav";
import { academicMonthList } from "../../utils/academicMonths";

function Finance(props) {
  const { academicMonths, currentAcademicYear, grossProfit, manualIncome, monthlyBreakdown, selectedMonth, studentFeeRevenue, teachers, totalExpense, totalIncome, transactions, userRole, viewingYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  let totFees = 0, totOther = 0, totInc = 0, totExp = 0, totNet = 0;
  return (
    <div className={`pg-finance text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
          
          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Finance & <span className="text-gradient-purple">Salaries</span></h1>
              <p className="dash-sub">Executive P&L Dashboard · Revenue, Payroll & Net Margin ({currentAcademicYear})</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              
              {(() => {
                const list = typeof academicMonths !== 'undefined' ? academicMonths : [];
                const idx = selectedMonth ? list.indexOf(selectedMonth) : -1;
                const to = (m) => `/staff/finance?month=${encodeURIComponent(m)}`;
                return (
                  <div className="flex items-center gap-3 flex-wrap">
                    <Link to="/staff/finance" className={`px-4 py-2.5 rounded-xl border text-xs font-bold ${idx < 0 ? 'border-theme-p bg-theme-pm/10 text-theme-pt' : 'border-theme-b bg-theme-bgc text-theme-fg'}`}>Whole year</Link>
                    <MonthNav label={idx < 0 ? 'Pick a month' : `${selectedMonth} ${(academicMonthList(viewingYear)[idx] || {}).year || ''}`}
                      prevTo={idx > 0 ? to(list[idx - 1]) : null}
                      nextTo={idx < 0 ? (list.length ? to(list[0]) : null) : (idx < list.length - 1 ? to(list[idx + 1]) : null)} />
                  </div>
                );
              })()}

              <Link to="/staff/salaries" className="flex items-center gap-2 px-4 py-2.5 bg-theme-bgc border border-theme-b rounded-xl text-sm font-bold hover:border-purple-400 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>
                Salary Sheet
              </Link>
              <button onClick={(event) => { openModal('add-transaction-modal') }} className="btn-solid-purple flex items-center gap-2 shadow-lg hover:scale-105 transition-transform">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4"/></svg>
                Add Transaction
              </button>
            </div>
          </header>

          
          {(typeof success !== 'undefined' && success) ? (<>
          <div id="toast-success" className="mb-6 flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-2xl px-5 py-3.5 shadow-md text-xs font-bold">
            <span className="text-base">✓</span> {success}
          </div>
          </>) : null}
          {(typeof error !== 'undefined' && error) ? (<>
          <div id="toast-error" className="mb-6 flex items-center gap-3 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-2xl px-5 py-3.5 shadow-md text-xs font-bold">
            <span className="text-base">✗</span> {error}
          </div>
          </>) : null}

          
          <div className="mb-3 flex justify-between items-center">
            <span className="text-xs font-mono uppercase tracking-widest text-theme-fdd font-bold">
              📊 {selectedMonth ? selectedMonth + ' Summary' : 'Full Academic Year Overview'}
            </span>
            {(selectedMonth) ? (<>
              <Link to="/staff/finance" className="text-xs font-mono font-bold text-purple-600 hover:underline">Reset to Full Year</Link>
            </>) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
            
            <div className="fin-card">
              <div className="flex justify-between items-center mb-2">
                <span className="fin-card-title">Total Revenue</span>
                <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-700">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                </span>
              </div>
              <div className="fin-card-value text-emerald-700 dark:text-emerald-400">₹{totalIncome.toLocaleString('en-IN')}</div>
              <div className="text-[12px] font-medium text-theme-fdd mt-2 flex items-center justify-between">
                <span>Fees: ₹{studentFeeRevenue.toLocaleString('en-IN')}</span>
                <span>Manual: ₹{manualIncome.toLocaleString('en-IN')}</span>
              </div>
            </div>

            
            <div className="fin-card">
              <div className="flex justify-between items-center mb-2">
                <span className="fin-card-title">Total Expenses</span>
                <span className="p-2 rounded-xl bg-rose-500/10 text-rose-700">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
                </span>
              </div>
              <div className="fin-card-value text-rose-700 dark:text-rose-400">₹{totalExpense.toLocaleString('en-IN')}</div>
              <div className="text-[12px] font-medium text-theme-fdd mt-2">Salaries, Rent & Operations</div>
            </div>

            
            <div className="fin-card">
              <div className="flex justify-between items-center mb-2">
                <span className="fin-card-title">Net Profit / Loss</span>
                <span className={`p-2 rounded-xl ${grossProfit >= 0 ? 'bg-purple-500/10 text-purple-600' : 'bg-rose-500/10 text-rose-700'}`}>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>
                </span>
              </div>
              <div className={`fin-card-value ${grossProfit >= 0 ? 'text-purple-600 dark:text-purple-400' : 'text-rose-700 dark:text-rose-400'}`}>
                {grossProfit >= 0 ? '+' : ''}₹{grossProfit.toLocaleString('en-IN')}
              </div>
              <div className="text-[12px] font-medium text-theme-fdd mt-2">
                {grossProfit >= 0 ? '🎉 Positive Net Surplus' : '⚠️ Net Deficit'}
              </div>
            </div>

            
            <div className="fin-card">
              <div className="flex justify-between items-center mb-2">
                <span className="fin-card-title">Fees Collected</span>
                <span className="p-2 rounded-xl bg-sky-500/10 text-sky-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/></svg>
                </span>
              </div>
              <div className="fin-card-value text-sky-600 dark:text-sky-400">₹{studentFeeRevenue.toLocaleString('en-IN')}</div>
              <div className="text-[12px] font-medium text-theme-fdd mt-2">Direct Fee Receipts</div>
            </div>
          </div>

          
          <div className="fin-table-container mb-12">
            <div className="p-6 border-b border-theme-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-purple-500/5">
              <div>
                <h2 className="text-base font-extrabold text-theme-fg flex items-center gap-2" style={{fontFamily: "'Unbounded', sans-serif"}}>
                  <span>🗓️</span> Monthly Financial Performance
                </h2>
                <p className="dash-sub">12-Month Academic Breakdown & Net Profit Tracker</p>
                <p className="dash-sub" style={{opacity: 0.8}}>Student fees are shown under the month they are for; other income and expenses under the month of their date. So a month is not a cash figure; the year total is.</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th className="text-right">Student Fees</th>
                    <th className="text-right">Other Income</th>
                    <th className="text-right">Total Revenue</th>
                    <th className="text-right">Expenses</th>
                    <th className="text-right">Net Profit / Loss</th>
                    <th className="text-center w-28">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(typeof monthlyBreakdown !== 'undefined' && monthlyBreakdown.length > 0) ? (<>{monthlyBreakdown.map((m, _i) => { totFees += m.feeRevenue; totOther += m.manualIncome; totInc += m.totalIncome; totExp += m.totalExpense; totNet += m.netProfit; const isSelected = selectedMonth === m.month; return (<Fragment key={_i}>
                  <tr className={String((isSelected ? 'bg-purple-500/10 font-bold' : '') ?? "")}>
                    <td className="font-bold text-sm text-theme-fg">
                      <div className="flex items-center gap-2">
                        <span>{m.month}</span>
                        {(isSelected) ? (<>
                          <span className="px-2 py-0.5 rounded-full text-[12px] font-mono font-extrabold bg-purple-600 text-white">ACTIVE</span>
                        </>) : null}
                      </div>
                    </td>
                    <td className="text-right font-semibold text-sm">₹{m.feeRevenue.toLocaleString('en-IN')}</td>
                    <td className="text-right font-semibold text-sm text-theme-fdd">₹{m.manualIncome.toLocaleString('en-IN')}</td>
                    <td className="text-right font-extrabold text-sm text-emerald-700 dark:text-emerald-400">₹{m.totalIncome.toLocaleString('en-IN')}</td>
                    <td className="text-right font-extrabold text-sm text-rose-700 dark:text-rose-400">₹{m.totalExpense.toLocaleString('en-IN')}</td>
                    <td className="text-right">
                      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black whitespace-nowrap ${m.netProfit >= 0 ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20'}`}>
                        {m.netProfit >= 0 ? '↑ +' : '↓ '}₹{m.netProfit.toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="text-center">
                      <Link to={`/staff/finance${isSelected ? '' : '?month=' + m.month}`} 
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all inline-block ${isSelected ? 'bg-purple-600 text-white shadow-md' : 'bg-purple-500/10 text-purple-600 hover:bg-purple-600 hover:text-white'}`}>
                        {isSelected ? 'Show All' : 'Filter'}
                      </Link>
                    </td>
                  </tr>
                  </Fragment>); })}</>) : null}
                </tbody>
                <tfoot>
                  <tr className="bg-purple-500/10 font-bold border-t-2 border-purple-500/30">
                    <td className="font-extrabold text-sm uppercase tracking-wider text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Annual Total</td>
                    <td className="text-right font-extrabold text-sm">₹{totFees.toLocaleString('en-IN')}</td>
                    <td className="text-right font-extrabold text-sm text-theme-fdd">₹{totOther.toLocaleString('en-IN')}</td>
                    <td className="text-right font-black text-base text-emerald-700 dark:text-emerald-400">₹{totInc.toLocaleString('en-IN')}</td>
                    <td className="text-right font-black text-base text-rose-700 dark:text-rose-400">₹{totExp.toLocaleString('en-IN')}</td>
                    <td className="text-right">
                      <span className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-black whitespace-nowrap ${totNet >= 0 ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-500/30'}`}>
                        {totNet >= 0 ? '↑ +' : '↓ '}₹{totNet.toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="text-center">
                      {(selectedMonth) ? (<>
                        <Link to="/staff/finance" className="text-xs font-mono font-bold text-purple-600 underline">Reset</Link>
                      </>) : null}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          
          <div className="fin-table-container mb-10">
            <div className="p-6 border-b border-theme-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-purple-500/5">
              <div>
                <h2 className="text-base font-extrabold text-theme-fg flex items-center gap-2" style={{fontFamily: "'Unbounded', sans-serif"}}>
                  <span>🧾</span> All payments
                </h2>
                <p className="dash-sub">{selectedMonth ? 'Entries for ' + selectedMonth : 'All manual income & expense entries'}</p>
              </div>
              <div className="relative w-full sm:w-72">
                <input type="text" id="transaction-search" placeholder="Search category or description..." 
                  className="w-full pl-10 pr-4 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none font-semibold text-xs shadow-sm" />
                <svg className="w-4 h-4 text-theme-fdd absolute left-3.5 top-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
              </div>
            </div>

            {(!transactions || transactions.length === 0) ? (<>
            <div className="p-12 text-center text-theme-fdd">
              <p className="text-4xl mb-3">💸</p>
              <p className="font-bold text-base text-theme-fg">No Transactions Recorded</p>
              <p className="text-xs mt-1 text-theme-fdd">{selectedMonth ? 'No entries found for ' + selectedMonth + '.' : 'Click "+ Add Transaction" to record staff salaries, rent, or expenses.'}</p>
            </div>
            </>) : (<>
            <div className="overflow-x-auto">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>Description / Details</th>
                    <th className="text-right">Amount</th>
                    <th className="text-center w-20">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t, _i) => { const formattedDate = new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); const isIncome = t.type === 'INCOME'; const catIcons = { 'Salary':'👨‍🏫','Rent':'🏢','Utilities':'⚡','Marketing':'📢','Software/IT':'💻','Supplies':'✏️','Other':'📦' }; const icon = catIcons[t.category] || '💸'; return (<Fragment key={_i}>
                  <tr className="transaction-row">
                    <td className="font-bold text-xs text-purple-600 dark:text-purple-400 font-mono">{formattedDate}</td>
                    <td>
                      <span className={`cat-badge ${isIncome ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20'}`}>
                        {isIncome ? '↑ INCOME' : '↓ EXPENSE'}
                      </span>
                    </td>
                    <td className="font-extrabold text-sm text-theme-fg search-category">
                      <span className="mr-1.5">{icon}</span>{t.category}
                    </td>
                    <td className="text-theme-fdd text-xs font-semibold search-desc">{t.description || '—'}</td>
                    <td className={`text-right font-black text-sm ${isIncome ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                      {isIncome ? '+' : '-'}₹{t.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="text-center">
                      <form method="POST" action={`/teacher/finance/delete/${t._id}`} data-confirm={`Delete this ${isIncome ? "income" : "expense"} entry: ${t.category}${t.description ? " - " + t.description : ""}, ${isIncome ? "+" : "-"}₹${t.amount.toLocaleString("en-IN")}? This cannot be undone.`}>
                        
                        <button type="submit" className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors" title="Delete Transaction">
                          <svg className="w-4 h-4 mx-auto" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                      </form>
                    </td>
                  </tr>
                  </Fragment>); })}
                </tbody>
              </table>
            </div>
            <div id="no-results-msg" className="hidden p-6 text-center text-theme-fdd bg-theme-bgc/20 border-t border-theme-b italic text-xs font-semibold">No transactions match your search.</div>
            </>)}

          </div>

        </div>
      </main>
    </div>
  </div>

  
  <div className="modal-overlay" id="add-transaction-modal">
    <div className="modal-box">
      
      <div className="modal-header">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">💳</span>
              <h2 className="text-xl font-extrabold tracking-tight">Add Transaction</h2>
            </div>
            <p className="text-purple-200 text-xs font-semibold">Record expenses or manual income for accounting</p>
          </div>
          <button onClick={(event) => { closeModal('add-transaction-modal') }} className="text-white/60 hover:text-white text-3xl font-light leading-none" aria-label="Close">&times;</button>
        </div>
      </div>

      
      <div className="modal-body">
        <form method="POST" action="/teacher/finance/add" className="space-y-4">
          
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Transaction Type</label>
              <select name="type" required className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer">
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income (Manual)</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Amount (₹)</label>
              <input type="number" name="amount" min="1" required placeholder="5000" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs" />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Category</label>
            <select name="category" id="transaction-category" required onChange={(event) => { handleCategoryChange(event.currentTarget) }} className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer">
              <option value="Salary" selected>👨‍🏫 Teacher / Staff Salary</option>
              <option value="Rent">🏢 Premises Rent</option>
              <option value="Utilities">⚡ Electricity & Internet</option>
              <option value="Marketing">📢 Marketing & Banners</option>
              <option value="Software/IT">💻 Software & Cloud Subscriptions</option>
              <option value="Supplies">✏️ Print & Stationery</option>
              <option value="Other">📦 Other Expenses</option>
            </select>
          </div>

          <div id="staff-select-container">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Select Staff / Teacher</label>
            <select name="staffName" id="staffName-select" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer">
              <option value="">Select Staff Member...</option>
              {(typeof teachers !== 'undefined' && teachers.length > 0) ? (<>
                {teachers.map((t, _i) => {  return (<Fragment key={_i}>
                  <option value={String((t.teacherName) ?? "")}>{t.teacherName} ({t.role.toUpperCase()})</option>
                </Fragment>); })}
              </>) : null}
            </select>
          </div>

          <div id="salary-month-container">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Salary For Month</label>
            <select name="salaryMonth" id="salary-month-select" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs cursor-pointer">
              <option value="">Select Month...</option>
              {(typeof academicMonths !== 'undefined') ? (<>
                {academicMonths.map((m, _i) => {  return (<Fragment key={_i}>
                  <option value={String((m) ?? "")}>{m}</option>
                </Fragment>); })}
              </>) : null}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Transaction Date</label>
            <input type="date" name="date" required defaultValue={String((new Date(Date.now() + 19800000).toISOString().split('T')[0]) ?? "")} className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs font-mono" />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-1.5 font-mono">Description / Notes</label>
            <input type="text" name="description" placeholder="e.g., June Salary for Mr. Sharma" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs" />
          </div>

          <button type="submit" className="btn-primary w-full py-3.5 text-sm mt-4 shadow-xl">Save Transaction ✓</button>
        </form>
      </div>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(Finance, "/staff/finance");
