import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { staffPage } from "../../components/ejsPage";
import { api } from "../../api";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";
import "./ViewSolution.css";

function ViewSolution(props) {
  const { solution, userRole, viewingYear, currentAcademicYear, availableYears } = props.data;
  let embedUrl = solution.driveLink || '';
  embedUrl = embedUrl.replace(/\/view.*/, '/preview');
  return (
    <div className={`pg-view-solution `} style={{}}>

  
  <div className="print-btn-container">
    <button className="print-btn" onClick={(event) => { window.print() }} title="Print Solution">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="6 9 6 2 18 2 18 9"></polyline>
        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
        <rect x="6" y="14" width="12" height="8"></rect>
      </svg>
    </button>
  </div>

  <div className="paper-wrapper">
    <img src="/images/logo.png" className="watermark-img" alt="Tuition Hub Watermark" />
    
    <div style={{textAlign: "center", marginBottom: "30px", borderBottom: "2px solid #ccc", paddingBottom: "20px"}}>
        <h1 style={{margin: "0", color: "#333"}}>{solution.title}</h1>
        <p style={{margin: "10px 0 0 0", color: "#666", fontFamily: "Arial, sans-serif", fontSize: "14px"}}>
            {solution.subject} {solution.classLevel ? '| Class ' + solution.classLevel : ''} {solution.board ? '| ' + solution.board : ''}
        </p>
    </div>

    <div style={{lineHeight: "1.6", fontSize: "12pt", color: "#000", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "200px"}}>
        {(solution.formatType === 'HTML') ? (<>
            <div style={{width: "100%"}}>
                <span dangerouslySetInnerHTML={{__html: solution.htmlContent}} />
            </div>
        </>) : (solution.formatType === 'DriveLink') ? (<>
            {(embedUrl.includes('drive.google.com/file/d/')) ? (<></>) : null}
            <iframe src={String((embedUrl) ?? "")} width="100%" height="600px" allow="autoplay" style={{border: "1px solid #ccc", borderRadius: "8px", marginBottom: "20px"}}></iframe>
            <a href={safeHref(solution.driveLink)} target="_blank" style={{display: "inline-block", padding: "12px 24px", background: "#4b2d84", color: "white", textDecoration: "none", borderRadius: "8px", fontWeight: "bold", fontFamily: "Arial, sans-serif"}}>
                <svg style={{width: "18px", height: "18px", verticalAlign: "middle", marginRight: "8px"}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                Open in Google Drive
            </a>
        </>) : (solution.formatType === 'PDF') ? (<>
            <iframe src={String((solution.pdfUrl) ?? "")} width="100%" height="600px" style={{border: "1px solid #ccc", borderRadius: "8px", marginBottom: "20px"}}></iframe>
            <a href={safeHref(solution.pdfUrl)} target="_blank" style={{display: "inline-block", padding: "12px 24px", background: "#4b2d84", color: "white", textDecoration: "none", borderRadius: "8px", fontWeight: "bold", fontFamily: "Arial, sans-serif"}}>
                <svg style={{width: "18px", height: "18px", verticalAlign: "middle", marginRight: "8px"}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                Download / View PDF in New Tab
            </a>
        </>) : null}

        {(solution.youtubeLink) ? (<>
            <hr style={{width: "100%", margin: "30px 0", border: "none", borderTop: "1px dashed #ccc"}}/>
            <p style={{textAlign: "center", color: "#555", marginBottom: "20px", fontFamily: "Arial, sans-serif"}}>A video explanation is also available for this solution.</p>
            <a href={safeHref(solution.youtubeLink)} target="_blank" style={{display: "inline-block", padding: "12px 24px", background: "#ff0000", color: "white", textDecoration: "none", borderRadius: "8px", fontWeight: "bold", fontFamily: "Arial, sans-serif"}}>
                <svg style={{width: "18px", height: "18px", verticalAlign: "middle", marginRight: "8px"}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.42a2.78 2.78 0 0 0-1.94 2C1 8.18 1 12 1 12s0 3.82.46 5.58a2.78 2.78 0 0 0 1.94 2C5.12 20 12 20 12 20s6.88 0 8.6-.42a2.78 2.78 0 0 0 1.94-2C23 15.82 23 12 23 12s0-3.82-.46-5.58z"></path><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02"></polygon></svg>
                Watch on YouTube
            </a>
        </>) : null}
    </div>
    
    <div style={{textAlign: "right", marginTop: "40px", borderTop: "1px solid #eee", paddingTop: "10px", fontFamily: "Arial, sans-serif", fontSize: "10px", color: "#777"}}>
      Powered by <strong style={{color: "#4b2d84"}}>ClassConnect</strong>
    </div>
  </div>


    </div>
  );
}

export default staffPage(ViewSolution, (p) => `/staff/solutions/${p.id}`);
