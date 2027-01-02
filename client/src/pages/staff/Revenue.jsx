import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Revenue.css";
import legacyScript from "./revenue.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Revenue(props) {
  const { averageRevenue, methodStats, monthlyRevenue, months, paymentCount, recentPayments, selectedYear, standardStats, totalRevenue, years, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload, libs: ["https://cdn.jsdelivr.net/npm/chart.js"] });
  const transactionLimit = 10;
  const transactionsToShow = recentPayments.slice(0, transactionLimit);
  return (
    <div className={`pg-revenue text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div id="chart-data-container"
             data-standard-keys={JSON.stringify(Object.keys(standardStats))}
             data-standard-totals={JSON.stringify(Object.values(standardStats).map(s => s.total))}
             data-chart-months={JSON.stringify(months)}
             data-monthly-revenue={JSON.stringify(monthlyRevenue)}
             data-is-current-year={String(selectedYear === currentAcademicYear || viewingYear === currentAcademicYear)}
             data-method-keys={JSON.stringify(Object.keys(methodStats))}
             data-method-values={JSON.stringify(Object.values(methodStats))}
             style={{display: "none"}}>
        </div>

        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Link to="/staff/fees" className="text-theme-fdd hover:text-theme-pt transition-colors" aria-label="Back">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                </Link>
                <h1 className="dash-greeting m-0" style={{marginBottom: "0"}}>Revenue <span style={{color: "var(--pt)"}}>Dashboard</span></h1>
              </div>
              <p className="dash-sub">Teacher area · Year ({selectedYear})</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              
            </div>
          </header>

          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">

            
            <div className="lg:col-span-2 space-y-8">

              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                
                <div className="stat-card">
                  <div className="stat-icon">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><rect x="2" y="5" width="20" height="14" rx="2" ry="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                  </div>
                  <div className="stat-value" style={{color: "var(--gt)"}}>₹{totalRevenue.toLocaleString('en-IN')}</div>
                  <div className="stat-label">Total Revenue</div>
                  <p className="text-[12px] text-theme-fdd font-mono tracking-wider uppercase mt-3">Total collected in period</p>
                </div>

                
                <div className="stat-card">
                  <div className="stat-icon">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                  </div>
                  <div className="stat-value" style={{color: "var(--pt)"}}>{paymentCount.toLocaleString('en-IN')}</div>
                  <div className="stat-label">Transactions</div>
                  <p className="text-[12px] text-theme-fdd font-mono tracking-wider uppercase mt-3">Individual payments logged</p>
                </div>

                
                <div className="stat-card">
                  <div className="stat-icon">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
                  </div>
                  <div className="stat-value" style={{color: "var(--lt)"}}>₹{Number(averageRevenue).toLocaleString('en-IN')}</div>
                  <div className="stat-label">Avg. Payment</div>
                  <p className="text-[12px] text-theme-fdd font-mono tracking-wider uppercase mt-3">Mean transaction size</p>
                </div>
              </div>

              
              <div className="stat-card">
                <h2 className="text-lg font-bold uppercase tracking-tight text-theme-fg mb-4 border-b border-theme-bd pb-2" style={{fontFamily: "'Unbounded', sans-serif"}}>Monthly Revenue <span style={{color: "var(--pt)"}}>Trend</span></h2>
                <canvas id="monthlyChart" height="120"></canvas>
              </div>

              
              <div className="stat-card">
                <h2 className="text-lg font-bold uppercase tracking-tight text-theme-fg mb-4 border-b border-theme-bd pb-2" style={{fontFamily: "'Unbounded', sans-serif"}}>Revenue by <span style={{color: "var(--pt)"}}>Batch</span></h2>
                <canvas id="classRevenueChart" height="140"></canvas>
              </div>
            </div>

            
            <div className="lg:col-span-1 space-y-8">

              
              <div className="stat-card">
                <h2 className="text-lg font-bold uppercase tracking-tight text-theme-fg mb-6" style={{fontFamily: "'Unbounded', sans-serif"}}>Payment <span style={{color: "var(--pt)"}}>Methods</span></h2>
                <div className="flex flex-col items-center">
                  <div className="w-48 h-48 mb-6">
                    <canvas id="methodChart"></canvas>
                  </div>
                  <div className="text-xs w-full space-y-2">
                    {Object.keys(methodStats).map((method, _i) => { const total = Object.values(methodStats).reduce((a, b) => a + b, 0); const count = methodStats[method]; const percentage = total > 0 ? (count / total * 100).toFixed(1) : 0; return (<Fragment key={_i}>
                    <div className="flex justify-between border-b border-theme-bd pb-1">
                      <span className="font-medium text-theme-fd font-mono">{method}</span>
                      <span className="font-bold text-theme-fg">{percentage}%</span>
                    </div>
                    </Fragment>); })}
                  </div>
                </div>
              </div>

              
              <div className="stat-card">
                <h2 className="text-lg font-bold uppercase tracking-tight text-theme-fg mb-4 border-b border-theme-bd pb-2" style={{fontFamily: "'Unbounded', sans-serif"}}>Recent <span style={{color: "var(--pt)"}}>Payments</span></h2>

                <div className="recent-list-static divide-y divide-theme-bd">
                  {transactionsToShow.map((p, _i) => { const dateString = formatDate(p.datePaid, {day:'numeric',month:'short'}); const amountString = '₹' + p.amount.toLocaleString('en-IN'); return (<Fragment key={_i}>
                  <div className="flex justify-between items-center py-3">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-theme-fg">{p.studentName}</span>
                      <span className="text-xs text-theme-fdd font-mono">{p.batch ? p.batch.name : 'Unknown'} • {p.method}</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-sm font-bold text-brand-green font-mono">{amountString}</span>
                      <span className="text-[12px] text-theme-fdd font-mono">{dateString}</span>
                    </div>
                  </div>
                  </Fragment>); })}

                  {(recentPayments.length > transactionLimit) ? (<>
                  <div className="text-center pt-3 mt-2 text-xs text-theme-fdd font-mono">
                    Showing last {transactionLimit} payments.
                  </div>
                  </>) : (recentPayments.length === 0) ? (<>
                  <div className="text-center pt-3 mt-2 text-xs text-theme-fdd font-mono">
                    No transactions found for {selectedYear}.
                  </div>
                  </>) : null}

                </div>

              </div>
            </div>
          </div>
        </div>

        
      </main>
    </div>
  </div>

    </div>
  );
}

export default staffPage(Revenue, "/staff/fees/revenue");
