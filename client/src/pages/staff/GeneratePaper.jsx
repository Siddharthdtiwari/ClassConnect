import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./GeneratePaper.css";
import legacyScript from "./generatepaper.legacy.js?raw";
import { useLegacyPage } from "../../legacy";

function GeneratePaper(props) {
  const { batches, editTest, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload, libs: ["https://cdn.jsdelivr.net/npm/tinymce@6/tinymce.min.js", "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"] });
  
  return (
    <div className={`pg-generate-paper text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>
  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 flex flex-col h-full justify-between">

          
          <header className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Link to="/staff/tests" className="text-theme-fdd hover:text-theme-pt transition-colors" aria-label="Back">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                </Link>
                <h1 className="dash-greeting m-0" style={{marginBottom: "0"}}>AI Paper <span style={{color: "var(--pt)"}}>Generator</span></h1>
              </div>
              <p className="dash-sub">Teacher area · Make a question paper</p>
            </div>
            <div className="flex gap-3 flex-wrap items-center">
            </div>
          </header>

          
          <div className="flex flex-col lg:flex-row gap-6 items-stretch workspace-container flex-grow mb-4">
            
            
            <div className="w-full lg:w-[65%] flex flex-col h-full canvas-card">
              <div className="flex justify-between items-center bg-theme-bgc/60 backdrop-blur-md p-3 rounded-xl border border-theme-bd mb-3 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <h3 className="text-xs font-bold uppercase tracking-widest font-mono text-theme-pt">Document Editor Canvas</h3>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-[12px] font-bold text-theme-fg cursor-pointer">
                    <input type="checkbox" id="ai-include-logo" className="form-checkbox text-theme-p rounded" checked />
                    Include Logo Watermark
                  </label>
                  <label className="flex items-center gap-1.5 text-[12px] font-bold text-theme-fg cursor-pointer">
                    <input type="checkbox" id="ai-include-slanting" className="form-checkbox text-theme-p rounded" checked />
                    Include Slanting Watermark
                  </label>
                </div>
              </div>
              
              
              <div className="editor-wrapper shadow-inner">
                <textarea id="tinymce-editor"></textarea>
              </div>
            </div>

            
            <div className="w-full lg:w-[35%] flex flex-col h-full canvas-card">
              
              <div className="flex border-b border-theme-bd mb-4 shrink-0">
                <button type="button" id="tab-bot-btn" className="flex-1 pb-3 text-[12px] font-bold uppercase tracking-wider font-mono border-b-2 border-theme-pt text-theme-pt transition-all focus:outline-none">
                  AI Assistant
                </button>
                <button type="button" id="tab-save-btn" className="flex-1 pb-3 text-[12px] font-bold uppercase tracking-wider font-mono border-b-2 border-transparent text-theme-fdd hover:text-theme-fg transition-all focus:outline-none">
                  Save & Download
                </button>
              </div>

              
              <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar flex flex-col justify-between h-full">
                
                
                <div id="panel-bot" className="flex-grow flex flex-col justify-between gap-4 h-full">
                  
                  
                  <div id="chat-messages" className="flex-grow overflow-y-auto space-y-4 pr-1 min-h-[200px] max-h-[360px] custom-scrollbar mb-2">
                    
                    <div className="flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-theme-p to-theme-pt flex items-center justify-center text-white text-xs font-bold shadow-md shrink-0">
                        </div>
                      <div className="flex flex-col w-full max-w-[280px] p-3 border border-theme-bd bg-theme-bgc/60 rounded-r-xl rounded-bl-xl shadow-sm">
                        <div className="flex items-center space-x-2">
                          <span className="text-[12px] font-bold text-theme-pt font-mono">Paper Bot</span>
                          <span className="text-[12px] font-medium text-theme-fdd font-mono">online</span>
                        </div>
                        <p className="text-xs font-normal py-1.5 text-theme-fg leading-relaxed">
                          Hello! Paste your textbook context below to generate a new question paper. Once generated, you can ask me to modify it anytime!
                        </p>
                      </div>
                    </div>
                  </div>

                  
                  <div id="chat-bot-loader" className="hidden flex items-start gap-2.5 shrink-0">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-theme-p to-theme-pt flex items-center justify-center text-white text-xs font-bold shadow-md shrink-0 animate-pulse">
                      </div>
                    <div className="flex flex-col w-full max-w-[280px] p-3 border border-theme-bd bg-theme-bgc/60 rounded-r-xl rounded-bl-xl shadow-sm">
                      <div className="flex items-center space-x-2">
                        <span className="text-[12px] font-bold text-theme-pt font-mono">Paper Bot</span>
                        <span className="text-[12px] font-medium text-theme-fdd font-mono animate-pulse">typing...</span>
                      </div>
                      <div className="py-2 flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-theme-pt animate-bounce" style={{animationDelay: "0ms"}}></div>
                        <div className="w-1.5 h-1.5 rounded-full bg-theme-pt animate-bounce" style={{animationDelay: "150ms"}}></div>
                        <div className="w-1.5 h-1.5 rounded-full bg-theme-pt animate-bounce" style={{animationDelay: "300ms"}}></div>
                        <span className="text-[12px] text-theme-fdd ml-1 animate-pulse" id="loader-text">AI is thinking...</span>
                      </div>
                    </div>
                  </div>

                  
                  <div id="bot-setup-area" className="border border-theme-bd rounded-xl p-4 bg-theme-bgc/50 shrink-0 relative overflow-hidden transition-all duration-300">
                    <h4 className="text-[12px] font-bold uppercase tracking-wider font-mono text-theme-pt mb-3 flex items-center gap-1">
                      <span></span> Setup Starting Parameters
                    </h4>
                    
                    <form id="ai-parameter-form" className="space-y-3">
                      <div>
                        <label htmlFor="ai-context" className="block text-[12px] font-bold text-theme-fdd mb-1 font-mono uppercase tracking-widest">Textbook Context / Question Dump</label>
                        <textarea id="ai-context" rows="4" className="w-full text-xs border border-theme-b rounded-lg p-2 bg-theme-bgc focus:outline-none focus:border-theme-p transition-all placeholder-theme-fdd custom-scrollbar" placeholder="Paste source chapters or sample questions here..." required></textarea>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-2">
                        <div>
                          <label htmlFor="ai-batch" className="block text-[12px] font-bold text-theme-fdd mb-1 font-mono uppercase tracking-widest">Batch</label>
                          <select id="ai-batch" className="w-full text-xs border border-theme-b rounded-lg p-2 bg-theme-bgc focus:outline-none focus:border-theme-p transition-all" required onChange={(event) => { handleAiBatchChange(event.currentTarget) }}>
                            <option value="" disabled selected>Select Batch...</option>
                            {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                            <option value={String((batch.name) ?? "")}>{batch.name}</option>
                            </Fragment>); })}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="ai-subject" className="block text-[12px] font-bold text-theme-fdd mb-1 font-mono uppercase tracking-widest">Subject</label>
                          <select id="ai-subject" className="w-full text-xs border border-theme-b rounded-lg p-2 bg-theme-bgc focus:outline-none focus:border-theme-p transition-all" required>
                            <option value="" disabled selected>Select Subject...</option>
                          </select>
                        </div>
                      </div>

                      <div className="mt-2">
                        <label htmlFor="ai-topic" className="block text-[12px] font-bold text-theme-fdd mb-1 font-mono uppercase tracking-widest">Topic / Chapter</label>
                        <input type="text" id="ai-topic" className="w-full text-xs border border-theme-b rounded-lg p-2 bg-theme-bgc focus:outline-none focus:border-theme-p transition-all" placeholder="e.g. Thermodynamics" required />
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-2">
                        <div>
                          <label htmlFor="ai-test-name" className="block text-[12px] font-bold text-theme-fdd mb-1 font-mono uppercase tracking-widest">Test Name / No.</label>
                          <input type="text" id="ai-test-name" className="w-full text-xs border border-theme-b rounded-lg p-2 bg-theme-bgc focus:outline-none focus:border-theme-p transition-all" placeholder="e.g. Class Test: 02" required />
                        </div>
                        <div>
                          <label htmlFor="ai-time" className="block text-[12px] font-bold text-theme-fdd mb-1 font-mono uppercase tracking-widest">Time (Optional)</label>
                          <input type="text" id="ai-time" className="w-full text-xs border border-theme-b rounded-lg p-2 bg-theme-bgc focus:outline-none focus:border-theme-p transition-all" placeholder="e.g. 1 Hours" />
                        </div>
                        <div>
                          <label htmlFor="ai-marks" className="block text-[12px] font-bold text-theme-fdd mb-1 font-mono uppercase tracking-widest">Marks (Optional)</label>
                          <input type="number" id="ai-marks" className="w-full text-xs border border-theme-b rounded-lg p-2 bg-theme-bgc focus:outline-none focus:border-theme-p transition-all" placeholder="50" min="1" />
                        </div>
                      </div>

                      

                      <div>
                        <label htmlFor="ai-instructions" className="block text-[12px] font-bold text-theme-fdd mb-1 font-mono uppercase tracking-widest">Instructions (Optional)</label>
                        <input type="text" id="ai-instructions" className="w-full text-xs border border-theme-b rounded-lg p-2 bg-theme-bgc focus:outline-none focus:border-theme-p transition-all placeholder-theme-fdd" placeholder="e.g. 5 MCQs, 3 short answer" />
                      </div>

                      <button type="submit" className="w-full py-2.5 btn-solid-purple flex justify-center items-center gap-1.5 shadow-md text-xs font-bold uppercase tracking-wider font-mono">
                        <span>Generate Question Paper</span>
                      </button>
                    </form>
                  </div>

                  
                  <div id="bot-refine-area" className="hidden border border-theme-bd rounded-xl p-3 bg-theme-bgc/50 shrink-0">
                    <form id="ai-refinement-form" className="flex gap-2 items-end">
                      <div className="flex-1">
                        <label htmlFor="ai-refine-input" className="block text-[12px] font-bold text-theme-fdd mb-1 font-mono uppercase tracking-widest">Modify paper with AI bot</label>
                        <textarea id="ai-refine-input" rows="2" className="w-full text-xs border border-theme-b rounded-lg p-2 bg-theme-bgc focus:outline-none focus:border-theme-p transition-all placeholder-theme-fdd custom-scrollbar" placeholder="Describe edits (e.g. 'Add 3 MCQs', 'change marks to 30')" required></textarea>
                      </div>
                      <button type="submit" className="p-2.5 btn-solid-purple rounded-lg shadow-md shrink-0 flex items-center justify-center h-10 w-10">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3"/></svg>
                      </button>
                    </form>
                  </div>

                </div>

                
                <div id="panel-save" className="hidden space-y-4 h-full flex flex-col justify-between">
                  {(typeof editTest !== 'undefined' && editTest) ? (<>
                    <div id="initial-html-content" style={{display: "none"}}><span dangerouslySetInnerHTML={{__html: editTest.htmlContent}} /></div>
                  </>) : null}
                  <form id="create-test-form" className="space-y-3" data-mode={String((typeof editTest !== 'undefined' && editTest ? 'edit' : 'create') ?? "")} data-testid={String((typeof editTest !== 'undefined' && editTest ? editTest._id : '') ?? "")}>
                    

                    <div>
                      <label htmlFor="record-test-name" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Test Name</label>
                      <input type="text" id="record-test-name" name="testName" className="w-full px-3 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:outline-none focus:border-theme-p text-sm font-semibold" defaultValue={String((typeof editTest !== 'undefined' && editTest ? editTest.testName : '') ?? "")} required />
                    </div>

                    <div>
                      <label htmlFor="record-batchId" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Select Batch</label>
                      <select id="record-batchId" name="batchId" className="w-full px-3 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:outline-none focus:border-theme-p text-sm font-semibold" required onChange={(event) => { handleBatchChange(event.currentTarget) }}>
                        <option value="" disabled selected={!(typeof editTest !== 'undefined' && editTest)}>Select Batch...</option>
                        {batches.map((batch, _i) => {  return (<Fragment key={_i}>
                        <option value={String((batch._id) ?? "")} selected={!!(typeof editTest !== 'undefined' && editTest && editTest.batch && editTest.batch._id.toString() === batch._id.toString())}>{batch.name}</option>
                        </Fragment>); })}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="record-subject" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Subject</label>
                      <select id="record-subject" name="subject" className="w-full px-3 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:outline-none focus:border-theme-p text-sm font-semibold" required data-prefill={String((typeof editTest !== 'undefined' && editTest ? editTest.subject : '') ?? "")}>
                        <option value="" disabled selected>Select Subject...</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="record-test-date" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Test Conduct Date</label>
                      <input type="date" data-ay="1" id="record-test-date" name="testDate" className="w-full px-3 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:outline-none focus:border-theme-p text-sm font-semibold" defaultValue={String((typeof editTest !== 'undefined' && editTest && editTest.testDate ? new Date(editTest.testDate).toISOString().split('T')[0] : '') ?? "")} required />
                    </div>

                    
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="record-topic" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Topic</label>
                        <input type="text" id="record-topic" name="topic" className="w-full px-3 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:outline-none focus:border-theme-p text-sm font-semibold" defaultValue={String((typeof editTest !== 'undefined' && editTest ? editTest.topic : '') ?? "")} required />
                      </div>
                      <div>
                        <label htmlFor="record-total-marks" className="block text-[0.75rem] font-bold text-theme-fdd mb-1.5 font-mono uppercase tracking-widest">Total Marks</label>
                        <input type="number" id="record-total-marks" name="totalMarks" className="w-full px-3 py-2 bg-theme-bgc text-theme-fg border border-theme-b rounded-lg focus:outline-none focus:border-theme-p text-sm font-semibold" defaultValue={String((typeof editTest !== 'undefined' && editTest ? editTest.totalMarks : '') ?? "")} required min="1" />
                      </div>
                    </div>

                    <button type="submit" id="submit-record-btn" className="w-full py-3 btn-solid-purple flex justify-center items-center gap-2 shadow-md mt-2">
                      <span>{typeof editTest !== 'undefined' && editTest ? 'Update Test Record ✓' : 'Create Test Record ✓'}</span>
                    </button>
                  </form>

                  <div className="space-y-2 shrink-0">
                    <hr className="border-theme-bd" />
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" id="preview-pdf-btn" className="py-2.5 bg-theme-pt/10 text-theme-pt border border-theme-pt/20 rounded-xl hover:bg-theme-pt/20 text-[12px] font-bold uppercase tracking-wider font-mono flex items-center justify-center gap-1 transition-all">
                        <span> Preview PDF</span>
                      </button>
                      <button type="button" id="download-pdf-btn" className="py-2.5 bg-theme-lt/10 text-theme-lt border border-theme-lt/20 rounded-xl hover:bg-theme-lt/20 text-[12px] font-bold uppercase tracking-wider font-mono flex items-center justify-center gap-1 transition-all">
                        <span> Download</span>
                      </button>
                    </div>
                    <div id="record-message-box" className="p-3 rounded-lg text-center hidden text-xs font-semibold"></div>
                  </div>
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

export default staffPage(GeneratePaper, "/staff/generate-paper");
