import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Batches.css";
import legacyScript from "./batches.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Batches(props) {
  const { batches, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  const totalBatches = batches ? batches.length : 0;
  const activeBatches = batches ? batches.filter(b => b.isActive).length : 0;
  const totalStudents = batches ? batches.reduce((sum, b) => sum + (b.studentCount || 0), 0) : 0;
  return (
    <div className={`pg-batches text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">

          
          <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Batch <span style={{color: "var(--pt)"}}>Manager</span></h1>
              <p className="dash-sub">Teacher area · Batches</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              <button onClick={(event) => { openAddModal() }} className="btn-solid-purple flex items-center gap-2 shadow-lg">
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path d="M12 4v16m8-8H4"/></svg>
                Add Batch
              </button>
            </div>
          </header>

          

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
            <div className="stat-card">
              <div className="stat-value">{totalBatches}</div>
              <div className="stat-label">Total Batches</div>
              <div className="stat-icon">
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{color: "var(--gt)"}}>{activeBatches}</div>
              <div className="stat-label">Active Batches</div>
              <div className="stat-icon">
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--gt)" strokeWidth="1.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{color: "var(--pt)"}}>{totalStudents}</div>
              <div className="stat-label">Total Students Enrolled</div>
              <div className="stat-icon">
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--pt)" strokeWidth="1.5"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
              </div>
            </div>
          </div>

          
          <div className="flex flex-col sm:flex-row items-center gap-4 mb-8">
            <div className="search-wrap">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input type="text" id="batch-search" placeholder="Search batches by name or description..." />
            </div>
            <div className="flex gap-2 ml-auto">
              <button className="filter-tab active" data-filter="all" onClick={(event) => { filterBatches('all', event.currentTarget) }}>All</button>
              <button className="filter-tab" data-filter="active" onClick={(event) => { filterBatches('active', event.currentTarget) }}>Active</button>
              <button className="filter-tab" data-filter="inactive" onClick={(event) => { filterBatches('inactive', event.currentTarget) }}>Inactive</button>
            </div>
          </div>

          
          {(!batches || batches.length === 0) ? (<>
          <div className="empty-state">
            <div className="empty-state-icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{opacity: "0.4", margin: "0 auto 16px"}}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </div>
            <div className="empty-state-title">No Batches Found</div>
            <div className="empty-state-sub">Create your first batch to get started</div>
          </div>
          </>) : (<>
          <div className="batch-grid" id="batch-grid">
            {batches.map((batch, _i) => {  return (<Fragment key={_i}>
            <div className="batch-card" data-name={String((batch.name.toLowerCase()) ?? "")} data-desc={String(((batch.description || '').toLowerCase()) ?? "")} data-status={String((batch.isActive ? 'active' : 'inactive') ?? "")}>
              <div className="batch-card-header">
                <div className="batch-card-name">{batch.name}</div>
                <span className={`batch-status ${batch.isActive ? 'active' : 'inactive'}`}>
                  {batch.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="batch-card-meta">
                <div className="batch-meta-item">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
                  <span className="meta-val">{batch.studentCount}</span> students
                </div>
                <div className="batch-meta-item">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  <span className="meta-val">{batch.academicYear}</span>
                </div>
              </div>
              {(batch.description) ? (<>
              <div className="batch-card-desc">{batch.description}</div>
              </>) : (<>
              <div className="batch-card-desc" style={{opacity: "0.4", fontStyle: "italic"}}>No description added</div>
              </>)}
              <div className="batch-card-actions">
                <button className="batch-edit-btn"
                  data-id={String((batch._id) ?? "")}
                  data-name={String((batch.name) ?? "")}
                  data-description={String((batch.description || '') ?? "")}
                  data-active={String((batch.isActive) ?? "")}
                  data-year={String((batch.academicYear) ?? "")}
                  data-whatsapp={String((batch.whatsappLink || '') ?? "")}
                  onClick={(event) => { openEditModal(event.currentTarget) }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  Edit Details
                </button>
              </div>
            </div>
            </Fragment>); })}
          </div>
          </>)}

          
          <div id="no-results-msg" className="empty-state" style={{display: "none", marginTop: "20px"}}>
            <div className="empty-state-icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" style={{opacity: "0.4", margin: "0 auto 16px"}}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </div>
            <div className="empty-state-title">No Matches Found</div>
            <div className="empty-state-sub">Try refining your search terms</div>
          </div>

        </div>
      </main>
    </div>
  </div>

  
  <div className="modal-overlay" id="add-modal">
    <div className="modal-box">
      <div className="modal-header">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>
              <h2 className="text-xl font-extrabold tracking-tight">New Batch</h2>
            </div>
            <p className="text-purple-200 text-xs font-semibold">Create a new academic batch for the current session</p>
          </div>
          <button onClick={(event) => { closeModal('add-modal') }} className="text-white/60 hover:text-white text-3xl font-light leading-none" aria-label="Close">&times;</button>
        </div>
      </div>
      <div className="modal-body">
        <form id="add-batch-form" action="/teacher/add_batch" method="POST">
          

          <div className="mb-5">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Academic Year</label>
            <div className="px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl font-semibold text-xs flex items-center justify-between">
              <span className="text-theme-fdd">Current Session</span>
              <span className="text-theme-pt font-bold">{typeof viewingYear !== 'undefined' ? viewingYear : 'Current'}</span>
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Batch Name <span style={{color: "var(--rt)"}}>*</span></label>
            <input type="text" name="name" placeholder="e.g. 9th Grade Science, Math Advanced" required className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs" />
          </div>

          <div className="mb-5">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">WhatsApp Group Link</label>
            <input type="url" name="whatsappLink" placeholder="https://chat.whatsapp.com/..." className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs" />
          </div>

          <div className="mb-5">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Description</label>
            <textarea name="description" rows="3" placeholder="Optional batch details or schedule info..." className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs resize-vertical"></textarea>
          </div>

          <button type="submit" className="btn-glow" id="add-submit-btn">Create Batch ✓</button>
        </form>
      </div>
    </div>
  </div>

  
  <div className="modal-overlay" id="edit-modal">
    <div className="modal-box">
      <div className="modal-header">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 9.5-9.5z"/></svg></span>
              <h2 className="text-lg font-extrabold tracking-tight">Edit Batch</h2>
            </div>
            <p className="text-purple-200 text-xs font-semibold">Update configuration or toggle active status</p>
          </div>
          <button onClick={(event) => { closeModal('edit-modal') }} className="text-white/60 hover:text-white text-3xl font-light leading-none" aria-label="Close">&times;</button>
        </div>
      </div>
      <div className="modal-body">
        <form id="edit-batch-form" method="POST">
          
          <input type="hidden" name="isActive" id="edit-isActive" value="true" />

          <div className="mb-5">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Academic Session</label>
            <div className="px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl font-semibold text-xs flex items-center justify-between">
              <span className="text-theme-fdd">Locked Session</span>
              <span className="text-theme-pt font-bold" id="edit-year-display"></span>
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Batch Name <span style={{color: "var(--rt)"}}>*</span></label>
            <input type="text" name="name" id="edit-name" required className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs" />
          </div>

          <div className="mb-5">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Status</label>
            <div className="status-toggle">
              <div className="status-opt active-opt selected" onClick={(event) => { setEditStatus(true) }}>
                <div className="sdot green"></div>
                <span className="slabel">Active</span>
              </div>
              <div className="status-opt inactive-opt" onClick={(event) => { setEditStatus(false) }}>
                <div className="sdot red"></div>
                <span className="slabel">Inactive</span>
              </div>
            </div>
            <p className="text-[12px] text-theme-fdd mt-2 font-mono">Inactive batches are hidden from student/test creation lists.</p>
          </div>

          <div className="mb-5">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">WhatsApp Group Link</label>
            <input type="url" name="whatsappLink" id="edit-whatsappLink" placeholder="https://chat.whatsapp.com/..." className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs" />
          </div>

          <div className="mb-5">
            <label className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Description</label>
            <textarea name="description" id="edit-description" rows="3" className="w-full px-4 py-2.5 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-xs resize-vertical"></textarea>
          </div>

          <button type="submit" className="btn-glow" id="edit-submit-btn">Save Changes ✓</button>
        </form>
      </div>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(Batches, "/staff/batches");
