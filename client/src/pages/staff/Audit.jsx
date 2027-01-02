import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Audit.css";
import { useLegacyPage } from "../../legacy";

function Audit(props) {
  const { currentAcademicYear, logs, queryQ, queryStatus, queryType, viewingYear, userRole, availableYears } = props.data;
  useLegacyPage({ script: "", data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-audit text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />

    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden"}}>
      <main style={{flex: "1", overflowY: "auto"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          <header className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Link to="/staff/reports" className="text-theme-fdd hover:text-theme-pt transition-colors" aria-label="Back">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                </Link>
                <h1 className="dash-greeting">Audit <span style={{color: "var(--pt)"}}>Trail</span></h1>
              </div>
              <p className="dash-sub">Every administrative action, payment, and email — one timeline</p>
            </div>

            <form action="/teacher/reports/audit" method="GET" className="flex flex-wrap gap-3">
              <input type="text" name="q" defaultValue={String((queryQ) ?? "")} placeholder="Search actor, details, recipient..." className="bg-theme-bgc text-theme-fg border border-theme-b rounded-xl px-4 py-2 text-sm font-semibold focus:outline-none focus:border-theme-p w-64" />
              <select name="type" className="bg-theme-bgc text-theme-fg border border-theme-b rounded-xl px-4 py-2 text-sm font-semibold focus:outline-none focus:border-theme-p">
                <option value="">All Types</option>
                <option value="Audit" selected={!!(queryType === 'Audit')}>Audit (actions & payments)</option>
                <option value="Email" selected={!!(queryType === 'Email')}>Email</option>
              </select>
              <select name="status" className="bg-theme-bgc text-theme-fg border border-theme-b rounded-xl px-4 py-2 text-sm font-semibold focus:outline-none focus:border-theme-p">
                <option value="">All Statuses</option>
                <option value="Success" selected={!!(queryStatus === 'Success')}>Success</option>
                <option value="Failed" selected={!!(queryStatus === 'Failed')}>Failed</option>
              </select>
              <button type="submit" className="btn-solid-purple px-4 py-2">Filter</button>
              {(queryQ || queryType || queryStatus) ? (<>
                <Link to="/staff/audit" className="px-4 py-2 text-sm font-semibold text-theme-fdd hover:text-theme-fg transition-colors">Clear</Link>
              </>) : null}
            </form>
          </header>

          <div className="stat-card p-0 overflow-hidden border border-theme-bd">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-theme-bg2 border-b border-theme-bd text-[12px] uppercase font-mono tracking-widest text-theme-fdd">
                    <th className="p-4 font-bold">Date & Time</th>
                    <th className="p-4 font-bold">Type</th>
                    <th className="p-4 font-bold">Actor</th>
                    <th className="p-4 font-bold">Action / Entity</th>
                    <th className="p-4 font-bold">Details</th>
                    <th className="p-4 font-bold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="text-sm font-semibold divide-y divide-theme-bd">
                  {(logs.length === 0) ? (<>
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-theme-fdd">No activity found for this period.</td>
                    </tr>
                  </>) : (<>
                    {logs.map((log, _i) => { const cls = log.status === 'Failed' ? 'status-failed' : (log.status === 'Sent' ? 'status-sent' : 'status-success'); const icon = log.status === 'Failed' ? '✗' : '✓'; return (<Fragment key={_i}>
                      <tr className="hover:bg-theme-bgch transition-colors group">
                        <td className="p-4">
                          <div className="flex flex-col">
                            <span className="text-theme-fg">{formatDate(log.date, {day:'numeric', month:'short', year:'numeric'})}</span>
                            <span className="text-xs text-theme-fdd font-mono">{formatTime(log.date)}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className={`badge ${log.type === 'Audit' ? 'type-audit' : 'type-email'}`}>{log.type}</span>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-col">
                            <span className="text-theme-fg">{log.actor}</span>
                            <span className="text-xs text-theme-fdd font-mono">{log.actorRole}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="text-xs px-2 py-1 bg-theme-bg2 border border-theme-bd rounded text-theme-pt font-bold uppercase tracking-wider font-mono">
                            {log.label}{(log.entity && log.entity !== log.label) ? (<> · {log.entity}</>) : null}
                          </span>
                        </td>
                        <td className="p-4 text-theme-fg truncate max-w-[320px]" title={String((log.note || log.details) ?? "")}>
                          {log.details}
                        </td>
                        <td className="p-4 text-center">
                          
                          
                          <span className={`badge ${cls}`} title={String((log.note || '') ?? "")}>
                            {icon} {log.status}
                          </span>
                        </td>
                      </tr>
                    </Fragment>); })}
                  </>)}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>

    </div>
  );
}

export default staffPage(Audit, "/staff/audit");
