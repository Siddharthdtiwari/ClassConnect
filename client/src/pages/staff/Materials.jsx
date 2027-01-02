import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Materials.css";
import legacyScript from "./materials.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function Materials(props) {
  const { batches, materials, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload });
  const grouped = {};
  materials.forEach(mat => { const key = mat.standard || 'Other'; if (!grouped[key]) grouped[key] = []; grouped[key].push(mat); });
  const getBatchOrderValue = (name) => { if (!name) return 999; const lowerName = name.toLowerCase(); if (lowerName.includes("pre") || lowerName.includes("kg")) return 0; const match = lowerName.match(/^(\d+)/); if (match) return parseInt(match[1]); return 100; };
  const sortedStandards = Object.keys(grouped).sort((a, b) => getBatchOrderValue(a) - getBatchOrderValue(b));
  let latestUploadDate = "—";
  const sortedByDate = [...materials].sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate));
  if (sortedByDate.length && sortedByDate[0].uploadDate) latestUploadDate = formatDate(sortedByDate[0].uploadDate, { day: 'numeric', month: 'short' });
  return (
    <div className={`pg-materials text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
          
          
          <header className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h1 className="dash-greeting">Study <span style={{color: "var(--pt)"}}>Material</span></h1>
              <p className="dash-sub">Teacher area · Notes and study material</p>
            </div>
            {(viewingYear === currentAcademicYear) ? (<>
            <div className="p-3 bg-purple-500/10 text-theme-pt border border-purple-500/20 rounded-xl text-xs max-w-sm">
              <strong>Reposting Tip:</strong> Switch to a previous academic year using the sidebar selector, then click the repost button on any batch or material to clone it here.
            </div>
            </>) : (<>
             <div className="p-3 bg-[var(--lg)] text-brand-lime border border-[var(--lt)]/20 rounded-xl text-xs max-w-md">
               <strong>Viewing Previous Year ({viewingYear}):</strong> You can repost individual materials or entire batches to the current active year (<strong>{currentAcademicYear}</strong>) using the buttons below.
             </div>
            </>)}
          </header>

          {(materials && materials.length > 0) ? (<>{(sortedByDate[0].uploadDate) ? (<></>) : null}</>) : null}

          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M4 19.5A2.5 2.5 0 016.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{materials.length}</div>
              <div className="stat-label">Total Resources</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--pt)"}}><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--pt)"}}>{sortedStandards.length}</div>
              <div className="stat-label">Batches Reached</div>
            </div>

            
            <div className="stat-card">
              <div className="stat-icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{color: "var(--lt)"}}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
              <div className="stat-value" style={{color: "var(--lt)"}}>{latestUploadDate}</div>
              <div className="stat-label">Latest Upload</div>
            </div>
          </div>

          
          <div className="stat-card p-6 sm:p-10 mb-12">
            <div className="mb-8 border-b border-theme-bd pb-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center text-theme-pt">
                  <svg className="w-5 h-5 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
                </div>
                <h2 id="form-title" className="text-lg font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Upload New Resource</h2>
              </div>
               <button type="button" id="cancel-edit-btn" className="hidden text-xs font-bold font-mono text-brand-red hover:opacity-85 uppercase transition-all">Cancel Edit</button>
            </div>

            <form id="upload-form" className="space-y-8">
              <input type="hidden" id="edit-id" name="editId" value="" />
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                <div>
                  <label htmlFor="batchId" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Batch</label>
                  <select id="batchId" name="batchId" className="w-full px-4 py-3 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer" required onChange={(event) => { handleBatchChange(event.currentTarget) }}>
                    <option value="" disabled selected>Select Batch...</option>
                    {(typeof batches !== 'undefined' && batches.length > 0) ? (<>
                      {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                        <option value={String((batch._id) ?? "")}>{batch.name} ({batch.academicYear})</option>
                      </Fragment>); })}
                    </>) : (<>
                      <option value="" disabled>No active batches found</option>
                    </>)}
                  </select>
                </div>

                <div>
                  <label htmlFor="subject-select" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Subject</label>
                  <select id="subject-select" name="subject" className="w-full px-4 py-3 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer">
                    <option value="">Choose a Subject...</option>
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-1">
                  <label htmlFor="material-type" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Material Type</label>
                  <select id="material-type" name="materialType" className="w-full px-4 py-3 bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p outline-none font-semibold text-sm cursor-pointer">
                    <option value="">Select Material Type...</option>
                    <option value="textbook">Textbook</option>
                    <option value="questionPaper">Question Paper</option>
                    <option value="notes">Study Material</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="material-description" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-2 font-mono">Description <span className="text-theme-fdd/60 font-normal normal-case">(Optional)</span></label>
                <textarea id="material-description" name="description" rows="2" placeholder="Briefly describe the content of the material..." className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-3 px-4 font-semibold text-sm"></textarea>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div className="photo-upload-area rounded-2xl p-8 text-center cursor-pointer relative group h-48 flex flex-col justify-center items-center">
                  <input type="file" id="file-upload" name="file" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20" />
                  <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center text-theme-pt mb-3 group-hover:scale-110 transition-transform">
                    <svg className="w-6 h-6 text-theme-pt" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path></svg>
                  </div>
                  <span className="text-sm font-bold text-theme-pt font-mono uppercase">Click or drag file to upload</span>
                  <p className="text-[12px] text-theme-fdd mt-1 font-semibold">PDF, DOCX, or Images up to 4MB</p>
                </div>

                <div className="h-48 flex flex-col justify-center relative">
                  <div className="absolute left-[-15px] md:left-[-1.5rem] top-1/2 -translate-y-1/2 bg-theme-bg2 border border-theme-bd rounded-md px-2 py-0.5 text-[12px] font-bold text-theme-fdd z-10 hidden md:block w-9 text-center">OR</div>
                  <div className="absolute bottom-[100%] left-1/2 -translate-x-1/2 bg-theme-bg2 border border-theme-bd rounded-md px-2 py-0.5 text-[12px] font-bold text-theme-fdd z-10 md:hidden mb-2 text-center h-5 w-9">OR</div>
                  
                  <div className="p-6 bg-theme-bgc/50 border border-theme-b rounded-2xl h-full flex flex-col justify-center">
                    <label htmlFor="link-input" className="block text-[12px] font-bold text-theme-fdd uppercase tracking-widest mb-3 flex items-center gap-2 font-mono">
                      <svg className="w-4 h-4 text-theme-fdd" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"></path></svg>
                      External Link
                    </label>
                    <input type="url" id="link-input" name="link" placeholder="https://example.com/resource.pdf" className="w-full bg-theme-bgc text-theme-fg border border-theme-b rounded-xl focus:border-theme-p focus:outline-none py-2.5 px-4 font-semibold text-sm" />
                    <p className="text-[12px] text-theme-fdd mt-2">Paste a direct link to a Google Drive or external file.</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button type="submit" id="submit-btn" className="btn-solid-purple w-full sm:w-auto flex items-center justify-center gap-2 shadow-lg">
                  <span>Publish Material ✓</span>
                </button>
              </div>
            </form>

            <div id="message-box" className="mt-4 p-3 rounded-lg text-center hidden text-xs font-semibold"></div>
          </div>

          
          <div className="mb-8 pl-2">
            <h2 className="text-xl font-bold tracking-tight text-theme-fg uppercase font-mono" style={{fontFamily: "'Space Mono', monospace"}}>Previous Uploads</h2>
            <p className="text-xs text-theme-fdd mt-1">Review and manage currently uploaded study materials.</p>
          </div>

          
          {(sortedStandards.length === 0) ? (<>
            <div className="p-12 text-center text-theme-fdd border border-theme-b rounded-xl bg-theme-bgc/20">
              <p className="text-3xl mb-2"></p>
              <p className="font-semibold text-sm">No materials uploaded yet.</p>
              <p className="text-xs mt-1 text-theme-fdd/70">Use the form above to add your first resource.</p>
            </div>
          </>) : null}

          {sortedStandards.map((std, _i) => {  return (<Fragment key={_i}>
            <div className="mb-10" data-standard-section={String((std) ?? "")}>
              <div className="flex items-center gap-3 mb-6 pl-1">
                <div className="w-2.5 h-6 bg-[var(--p)] rounded-full shadow-sm"></div>
                <h3 className="text-md font-bold tracking-tight text-theme-fg" style={{fontFamily: "'Unbounded', sans-serif"}}>Batch: <span style={{color: "var(--pt)"}}>{std}</span></h3>
                <span className="text-xs font-semibold bg-purple-500/10 text-theme-pt border border-purple-500/20 px-2 py-0.5 rounded-full">{grouped[std].length} material{grouped[std].length !== 1 ? 's' : ''}</span>
                {(viewingYear !== currentAcademicYear && grouped[std].length > 0) ? (<>
                <button type="button" data-batch-name={String((std) ?? "")} onClick={(event) => { repostBatch(event.currentTarget) }} className="ml-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[12px] font-mono font-bold uppercase text-purple-600 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/20 transition-all">
                  Repost Batch to {currentAcademicYear}
                </button>
                </>) : null}
                <div className="flex-1 h-px bg-theme-bd ml-2"></div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {grouped[std].map((mat, _i) => { const typeLabels = { textbook: 'Textbook', questionPaper: 'Question Paper', notes: 'Study Material' }; const typeClass = { textbook: 'badge-textbook', questionPaper: 'badge-questionpaper', notes: 'badge-notes' }[mat.materialType] || 'badge-default'; const typeLabel = typeLabels[mat.materialType] || mat.materialType; return (<Fragment key={_i}>
                <div className="stat-card p-5 flex items-start justify-between gap-4 group hover:shadow-md transition-shadow">
                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[12px] font-extrabold uppercase tracking-wider ${typeClass}`}>
                          {typeLabels[mat.materialType] || mat.materialType}
                        </span>
                        <span className="text-sm font-black text-theme-fg truncate" title={String((mat.subject) ?? "")}>{mat.subject}</span>
                      </div>
                      <p className="text-xs text-theme-fdd line-clamp-2 whitespace-pre-line mt-1">
                        {mat.description || 'No description provided.'}
                      </p>
                      <p className="text-[12px] text-theme-fdd/60 mt-3 font-semibold font-mono">
                        {formatDate(mat.uploadDate || new Date(), {day:'numeric', month:'short', year:'numeric'})}
                      </p>
                    </div>
                    
                    <div className="flex flex-col gap-2 shrink-0">
                      {(mat.filePath) ? (<>
                      <a href={String((mat.filePath) ?? "")} target="_blank" className="download-btn">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                        View
                      </a>
                      </>) : (mat.link) ? (<>
                      <a href={safeHref(mat.link)} target="_blank" className="download-btn">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
                        Link
                      </a>
                      </>) : null}
                      
                      
                      <button type="button" 
                        data-action="edit"
                        data-id={String((mat._id) ?? "")}
                        data-standard={String((mat.batch ? mat.batch._id : '') ?? "")}
                        data-batchname={String((std) ?? "")}
                        data-subject={String((mat.subject) ?? "")}
                        data-type={String((mat.materialType) ?? "")}
                        data-description={String((mat.description || '') ?? "")}
                        data-link={String((mat.filePath || mat.link || '') ?? "")}
                        className="btn-outline-purple flex items-center justify-center gap-1.5 py-1 px-3 text-[12px] font-bold uppercase tracking-wider font-mono">
                         Edit
                      </button>

                      
                       <button type="button" data-material-id={String((mat._id) ?? "")} data-title={`${mat.subject || ""} ${mat.materialType || "material"}${mat.description ? " - " + mat.description : ""}`.trim()} onClick={(event) => { deleteMaterial(event.currentTarget) }} className="flex-shrink-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[12px] font-bold font-mono uppercase text-brand-red bg-[var(--rg)] border border-[var(--rt)]/20 hover:bg-[var(--rt)]/20 transition-all">
                         Delete
                      </button>

                      
                      {(viewingYear !== currentAcademicYear) ? (<>
                      <button type="button" data-material-id={String((mat._id) ?? "")} data-subject={String((mat.subject) ?? "")} onClick={(event) => { repostSingle(event.currentTarget) }} className="flex-shrink-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[12px] font-bold font-mono uppercase text-theme-pt bg-purple-500/10 hover:bg-purple-500/20 transition-all border border-purple-500/20">
                        Repost
                      </button>
                      </>) : null}
                    </div>
                  </div>
                </Fragment>); })}
              </div>
            </div>
          </Fragment>); })}
        </div>
      </main>
    </div>
  </div>

  

    </div>
  );
}

export default staffPage(Materials, "/staff/materials");
