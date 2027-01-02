import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./Solutions.css";
import { useLegacyPage } from "../../legacy";

function Solutions(props) {
  const { solutions, searchQuery, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  useLegacyPage({ script: "", data: props.data, reload: props.reload });
  
  return (
    <div className={`pg-solutions text-theme-fg m-0 p-0 overflow-hidden`} style={{background: "var(--bg)"}}>

  <div style={{display: "flex", height: "100vh", overflow: "hidden"}}>
    <TeacherSidebar />
    
    <div style={{flex: "1", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative"}}>
      <main style={{flex: "1", overflowY: "auto", overflowX: "hidden"}}>
        <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
    
    <header className="mb-10 premium-banner rounded-2xl p-6 sm:p-12 text-center relative overflow-hidden">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white opacity-10"></div>
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-48 h-48 rounded-full bg-white opacity-5"></div>
      <div className="relative z-10">
        <div className="flex justify-center sm:justify-start mb-6">
          <Link to="/staff" className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
            Dashboard
          </Link>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-unbounded font-extrabold text-white leading-tight mb-2 tracking-tight">
          Textbook <span className="text-theme-lt">Solutions</span>
        </h1>
        <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4">Verified answers and study guides</p>
      </div>
    </header>

    
    <div className="glass-card p-6 sm:p-10 mb-10">
      
      <div className="flex justify-between items-center mb-6">
        <p className="text-theme-fd text-sm">To upload or manage solutions, please visit the <a href="https://classconnect.madebygrads.me/admin" target="_blank" style={{color: "var(--pt)", textDecoration: "underline"}}>ClassConnect Admin Panel</a>.</p>
      </div>

      <form method="GET" action="/teacher/solutions" className="mb-8 flex gap-4">
        <input type="text" name="search" className="search-input" placeholder="Search for solutions by chapter or topic..." defaultValue={String((searchQuery.search || '') ?? "")} />
        <button type="submit" className="btn-primary px-6 py-2">Search</button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {(solutions && solutions.length > 0) ? (<>
          {solutions.map((sol, _i) => {  return (<Fragment key={_i}>
            <div className="content-card w-full p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span className="text-[12px] font-mono font-bold px-3 py-1 rounded-full bg-theme-p/10 text-theme-pt border border-theme-p/30 uppercase tracking-widest">{sol.subject}</span>
                  {(sol.classLevel) ? (<>
                    <span className="text-[12px] font-mono font-bold px-3 py-1 rounded-full bg-theme-lt/10 text-theme-lt border border-theme-lt/30 uppercase tracking-widest">Class {sol.classLevel}</span>
                  </>) : null}
                </div>
                <h3 className="font-unbounded font-bold text-theme-fg text-lg leading-snug mb-2">{sol.title}</h3>
                <p className="text-sm text-theme-fd mb-6">{sol.chapter || 'Comprehensive Solution'}</p>
              </div>
              
              <div className="flex gap-3">
                {(sol.formatType === 'PDF' && sol.pdfUrl) ? (<>
                  <a href={safeHref(sol.pdfUrl)} target="_blank" className="btn-primary w-full text-center py-2 shadow flex-1">View PDF</a>
                </>) : (sol.formatType === 'DriveLink' && sol.driveLink) ? (<>
                  <a href={safeHref(sol.driveLink)} target="_blank" className="btn-primary w-full text-center py-2 shadow flex-1">Open Drive</a>
                </>) : (sol.formatType === 'HTML') ? (<>
                  <a href={`/staff/solutions/${sol._id}`} target="_blank" className="btn-primary w-full text-center py-2 shadow flex-1 text-xs">View Solution</a>
                </>) : null}

                {(sol.youtubeLink) ? (<>
                  <a href={safeHref(sol.youtubeLink)} target="_blank" className="btn-outline w-12 flex justify-center items-center rounded" style={{color: "red", borderColor: "red"}} title="Watch Video">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.5 12 3.5 12 3.5s-7.505 0-9.377.55a3.015 3.015 0 0 0-2.122 2.136C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.55 9.376.55 9.376.55s7.505 0 9.377-.55a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
                  </a>
                </>) : null}
              </div>
            </div>
          </Fragment>); })}
        </>) : (<>
          <div className="col-span-full p-8 text-center text-theme-fdd border-2 border-dashed border-theme-bd rounded-2xl font-mono text-sm uppercase tracking-widest">
            No solutions found.
          </div>
        </>)}
      </div>
    </div>
        </div>
      </main>
    </div>
  </div>

    </div>
  );
}

export default staffPage(Solutions, "/staff/solutions");
