import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./BulkMarks.css";
import legacyScript from "./bulkmarks.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function BulkMarks(props) {
  const { batches, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-bulk-marks text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden"}}>
      <main style={{flex: "1", overflowY: "auto", paddingBottom: "100px"}}>
        <div className="container mx-auto p-4 sm:p-6 lg:p-8">
          <header className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <Link to="/staff/scores" className="text-theme-fdd hover:text-theme-pt" aria-label="Back to scores">&larr;</Link>
              <h1 className="dash-greeting m-0">Bulk <span style={{color: "var(--pt)"}}>Marks</span></h1>
            </div>
            <p className="dash-sub">Every student against every test · Academic year {viewingYear}</p>
          </header>

          <div className="flex flex-wrap gap-4 mb-5 items-end">
            <div><label className="lbl" htmlFor="batch">Batch</label>
              <select id="batch" className="ctl" defaultValue="all"><option value="">Select batch</option>
                <option value="all">All batches</option>
                {batches.map((b, _i) => {  return (<Fragment key={_i}><option value={String((b._id) ?? "")}>{b.name}</option></Fragment>); })}
              </select></div>
            <div><label className="lbl" htmlFor="q">Find student</label><input id="q" type="search" className="ctl" placeholder="Name or ID" /></div>
            <div className="flex gap-2 flex-wrap">
              <button type="button" className="tbtn" id="template" disabled>Download CSV</button>
              <label className="tbtn" style={{cursor: "pointer"}}>Upload CSV<input type="file" id="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" /></label>
            </div>
          </div>
          <p className="text-xs text-theme-fdd mb-4">Every student against every test. Type in any cell, or copy a block from Excel and paste it into a cell (it fills right and down). A blank mark is shown as <code>AB</code> (absent): clear a cell, or type <code>AB</code>, to mark a student absent. A changed cell is outlined.</p>

          <div id="msg" className="mb-4 p-3 rounded-lg text-sm font-semibold border" role="status" aria-live="polite"></div>
          <div id="report" className="mb-4 p-3 rounded-lg text-xs font-semibold border border-theme-b" role="status"></div>

          <div id="work" className="hidden">
            <div id="matrices"></div>
            <div className="flex items-center gap-3 flex-wrap">
              <button type="button" className="tbtn solid" id="save">Save marks</button>
              <button type="button" className="tbtn" id="notify" title="Pick the test whose marks to email">Email marks to students</button>
              <select id="notifyTest" className="ctl" style={{minWidth: "160px"}} aria-label="Test to email"></select>
              <span className="text-sm text-theme-fdd" id="summary"></span>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(BulkMarks, "/staff/scores/bulk");
