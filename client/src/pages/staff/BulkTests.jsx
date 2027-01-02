import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./BulkTests.css";
import legacyScript from "./bulktests.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function BulkTests(props) {
  const { batches, scored, tests, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-bulk-tests text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden"}}>
      <main style={{flex: "1", overflowY: "auto", paddingBottom: "100px"}}>
        <div className="container mx-auto p-4 sm:p-6 lg:p-8">
          <header className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <Link to="/staff/tests" className="text-theme-fdd hover:text-theme-pt" aria-label="Back to tests">&larr;</Link>
              <h1 className="dash-greeting m-0">Bulk <span style={{color: "var(--pt)"}}>Tests</span></h1>
            </div>
            <p className="dash-sub">Every test of the year · edit, add or delete · Academic year {viewingYear}</p>
          </header>

          <div className="flex flex-wrap gap-2 mb-4 bt-toolbar">
            <input type="search" id="filter" className="tbtn" style={{color: "var(--fg)", minWidth: "200px", textTransform: "none"}} placeholder="Filter by name, subject or batch" aria-label="Filter tests" />
            <select id="batchFilter" className="tbtn" style={{color: "var(--fg)"}} aria-label="Filter by batch"><option value="">All batches</option></select>
            <button type="button" className="tbtn solid" id="add1">+ New test</button>
            <button type="button" className="tbtn" id="add5">+ 5 new</button>
            <button type="button" className="tbtn" id="dup">Duplicate last row</button>
            <button type="button" className="tbtn" id="pasteToggle" aria-expanded="false">Paste from Excel</button>
            
          </div>

          <div id="pastePanel" className="hidden mb-4 p-4 rounded-xl border border-theme-b bg-theme-bgc">
            <p className="text-xs text-theme-fdd mb-2">Paste rows copied from a sheet. Columns in order: <strong>Test name, Batch name, Subject, Topic, Total marks, Date (YYYY-MM-DD), Paper link (optional)</strong>.</p>
            <textarea id="pasteText" rows="6" className="w-full px-3 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg font-mono text-sm"></textarea>
            <div className="mt-2 flex gap-2">
              <button type="button" className="tbtn solid" id="pasteApply">Fill the table</button>
              <button type="button" className="tbtn" id="pasteCancel">Cancel</button>
            </div>
          </div>

          <div id="msg" className="mb-4 p-3 rounded-lg text-sm font-semibold border" role="status" aria-live="polite"></div>

          <div id="rows"></div>

          <div className="mt-6 flex items-center gap-4 flex-wrap bt-savebar">
            <button type="button" className="tbtn solid" id="save">Save changes</button>
            <span className="text-sm text-theme-fdd" id="count"></span>
          </div>
        </div>
      </main>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(BulkTests, "/staff/tests/bulk");
