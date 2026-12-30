import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { studentPage } from "../../components/ejsPage";
import "./Leaderboard.css";
import { placeholderAvatar } from '../../utils/placeholderAvatar';

function LbSection({ leaderboardData, type, currentUserObj, active }) {
  const topThree = leaderboardData.slice(0, 3); const rest = leaderboardData.slice(3);
  return (
    <>

    <div id={`content-${type}`} className={`leaderboard-content ${active === type ? '' : 'hidden'}`}>
      <div className="glass-card p-6 sm:p-10 mb-10">
        
        {(leaderboardData.length === 0) ? (<>
          <div className="text-center py-16 border-2 border-dashed border-theme-bd rounded-2xl">
            <p className="text-theme-fdd font-mono text-sm uppercase tracking-widest">No students found in this ranking.</p>
          </div>
        </>) : (<>
          
          <div className="mb-16">
            <h2 className="text-2xl font-unbounded font-extrabold text-theme-pt mb-12 text-center flex items-center justify-center gap-3">
              <span className="text-3xl drop-shadow-md"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span> Top Performers
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center mt-6">
              {topThree.map((student, index) => { let rankClass = index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : 'rank-3'; let sizeClass = index === 0 ? 'w-32 h-32' : 'w-24 h-24'; let borderColor = index === 0 ? 'border-amber-400' : index === 1 ? 'border-stone-400' : 'border-amber-700'; let textColor = index === 0 ? 'text-amber-500' : index === 1 ? 'text-stone-400' : 'text-amber-700'; let crownIcon = index === 0 ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{display: "inline"}}><path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/></svg>' : ''; return (<Fragment key={index}>
              <div className={`rank-card ${rankClass} rounded-2xl shadow-lg relative overflow-visible p-8 pt-12 flex flex-col items-center mt-4`}>
                <div className="absolute -top-7 w-full flex justify-center">
                  <div className={`bg-theme-bgc rounded-full p-2.5 shadow-md border border-theme-b ${textColor}`}>
                     <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2L9.18 8.5L2 9.27L7.5 14.14L5.82 21L12 17.27L18.18 21L16.5 14.14L22 9.27L14.82 8.5L12 2Z"></path>
                     </svg>
                  </div>
                </div>
                <img src={String((student.avatar.includes('http') ? student.avatar : placeholderAvatar(student.avatar, 'f3e8ff')) ?? "")} alt="{student.name}" className={`${sizeClass} rounded-full object-cover mb-5 border-4 ${borderColor} shadow-lg bg-theme-bg mt-2 z-10 relative`} />
                <h3 className="text-xl font-unbounded font-bold text-theme-fg mb-1 flex items-center gap-2 justify-center leading-tight">
                  {student.name} <span className="text-2xl drop-shadow-sm"><span dangerouslySetInnerHTML={{__html: crownIcon}} /></span>
                </h3>
                {student.studentId ? <span className="text-[10px] font-mono font-bold bg-theme-bd text-theme-fd px-3 py-1 rounded-full mb-4 inline-block uppercase tracking-widest">ID: {student.studentId}</span> : <span className="mb-4 inline-block" style={{height: "26px"}}></span>}

                <p className="text-theme-pt font-mono font-bold text-xs uppercase tracking-widest bg-theme-p/10 px-3 py-1 rounded border border-theme-p/20">
                  Rank {student.rank}
                </p>
                <p className="text-4xl font-unbounded font-extrabold text-theme-fg mt-4 drop-shadow-sm">
                  {Math.trunc(student.score)} <span className="text-sm font-mono font-semibold text-theme-fd uppercase tracking-widest">{(type === 'global' || type === 'batch') ? 'pts' : '%'}</span>
                </p>
                {(type !== 'global' && type !== 'batch' && student.rawScore !== undefined && student.totalMarks !== undefined) ? (<>
                  <p className="text-xs font-mono font-bold text-theme-fdd mt-2 bg-theme-bgc px-3 py-1 rounded-full border border-theme-bd">
                    {student.rawScore} / {student.totalMarks} Marks
                  </p>
                </>) : null}
              </div>
              </Fragment>); })}
            </div>
          </div>

          
          {(rest.length > 0) ? (<>
          <div>
            <h2 className="text-2xl font-unbounded font-extrabold text-theme-pt mb-6 flex items-center gap-3 border-b border-theme-bd pb-4">
              <span className="text-3xl drop-shadow-md"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></span> All Rankings
            </h2>
            <div className="bg-theme-bgc border border-theme-b shadow-sm rounded-2xl overflow-hidden">
              <div className="flex flex-col">
                {rest.map((student, _i) => { const isCurrentUser = typeof currentUserObj !== 'undefined' && currentUserObj && currentUserObj.studentId === student.studentId && String(currentUserObj.batch) === String(student.batch); return (<Fragment key={_i}>
                <div className={`student-row flex items-center gap-4 p-4 sm:p-5 ${isCurrentUser ? 'highlight-user' : ''}`}>
                  <div className={`flex-shrink-0 w-12 sm:w-16 text-center text-lg sm:text-xl font-unbounded font-extrabold ${isCurrentUser ? 'text-white drop-shadow-md' : 'text-theme-fd'}`}>
                    #{student.rank}
                  </div>
                  <img src={String((student.avatar.includes('http') ? student.avatar : placeholderAvatar(student.avatar, 'f3e8ff')) ?? "")} alt="{student.name}" className="flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 border-theme-bd object-cover shadow-sm" />
                  <div className="flex-grow min-w-0">
                    <p className={`font-unbounded font-bold text-sm sm:text-base flex items-center gap-2 flex-wrap ${isCurrentUser ? 'text-white' : 'text-theme-fg'}`}>
                      <span className="truncate">{student.name}</span>
                      <span dangerouslySetInnerHTML={{__html: isCurrentUser ? '<span className="bg-theme-lt text-theme-bgc text-[10px] font-mono px-2 py-0.5 rounded-full flex-shrink-0 uppercase tracking-widest font-bold">You</span>' : ''}} />
                    </p>
                    <p className={`text-xs font-mono tracking-widest uppercase mt-1 truncate ${isCurrentUser ? 'text-white/70' : 'text-theme-fdd'}`}>{student.studentId ? `ID: ${student.studentId}` : "\u00a0"}</p>
                  </div>
                  <div className={`flex-shrink-0 text-right font-unbounded font-extrabold text-lg sm:text-xl pl-2 ${isCurrentUser ? 'text-white' : 'text-theme-pt'}`}>
                    {Math.trunc(student.score)}<span className={`text-[10px] font-mono font-bold ml-1 uppercase tracking-widest ${isCurrentUser ? 'text-white/70' : 'text-theme-fd'}`}>{(type === 'global' || type === 'batch') ? 'pts' : '%'}</span>
                    {(type !== 'global' && type !== 'batch' && student.rawScore !== undefined && student.totalMarks !== undefined) ? (<>
                      <div className={`text-[10px] font-mono font-bold mt-1 uppercase tracking-widest ${isCurrentUser ? 'text-white/70' : 'text-theme-fdd'}`}>
                        {student.rawScore}/{student.totalMarks} Marks
                      </div>
                    </>) : null}
                  </div>
                </div>
                </Fragment>); })}
              </div>
            </div>
          </div>
          </>) : null}
        </>)}
      </div>
    </div>
    
    </>
  );
}


/* Generated by tools/ejs2jsx.py from C:/Users/Siddharth/AppData/Local/Temp/claude/1de65e0be118d3bc/c4ee4f44-52db-4aa2-94aa-e65e10519afa/scratchpad/lb/page.ejs. Finish the TODOs by hand. */
function Leaderboard(props) {
  const { batchLeaderboard, currentUser, currentUserObj, globalLeaderboard, testLeaderboards, viewingYear } = props.data;
  const [tab, setTab] = useState("global");
  const [testSel, setTestSel] = useState("overall");
  const activeId = testSel === "overall" ? tab : "test-" + testSel;
  
  return (
    <div className={`pg-leaderboard text-theme-fg wrap`} style={{}}>

  <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
    <header className="mb-10 premium-banner rounded-2xl p-6 sm:p-12 text-center relative overflow-hidden">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white opacity-10"></div>
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-48 h-48 rounded-full bg-white opacity-5"></div>
      
      <div className="relative z-10">
        <div className="flex justify-center sm:justify-start mb-6">
          <Link to="/student" className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
            Dashboard
          </Link>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-unbounded font-extrabold text-white leading-tight mb-2 tracking-tight">
          Class <span className="text-theme-lt">Leaderboard</span>
        </h1>
        <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4">See where you stand among your peers</p>
      </div>
    </header>

    
    <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-10">
      <div className="bg-theme-bgc p-1.5 rounded-full shadow-inner border border-theme-b inline-flex">
        <button id="tab-global" onClick={() => { setTab("global"); setTestSel("overall"); }} className={`tab-btn ${tab === "global" ? "active" : ""} px-8 py-3 rounded-full text-xs font-mono font-bold tracking-widest uppercase outline-none`}>Overall ({viewingYear})</button>
        <button id="tab-batch" onClick={() => { setTab("batch"); }} className={`tab-btn ${tab === "batch" ? "active" : ""} px-8 py-3 rounded-full text-xs font-mono font-bold tracking-widest uppercase outline-none`}>My Batch</button>
      </div>
      <div id="testDropdownContainer" className={`flex items-center gap-2 ${tab === "global" ? "hidden" : ""}`}>
        <label className="text-[10px] font-bold text-theme-fdd uppercase tracking-widest font-mono">Test:</label>
        <select id="testSelect" onChange={(e) => setTestSel(e.target.value)} value={testSel} className="bg-theme-bgc border border-theme-bd text-theme-fg text-sm rounded-lg focus:ring-theme-p focus:border-theme-p block p-2.5 font-unbounded font-semibold">
          <option value="overall">Overall Points</option>
          {Object.keys(testLeaderboards).map((testName, _i) => {  return (<Fragment key={_i}>
            <option value={String((testName.replace(/\s+/g, '_')) ?? "")}>{testName} (Percentage)</option>
          </Fragment>); })}
        </select>
      </div>
    </div>

    
    
    <LbSection leaderboardData={globalLeaderboard} type="global" currentUserObj={currentUserObj} active={activeId} />
<LbSection leaderboardData={batchLeaderboard} type="batch" currentUserObj={currentUserObj} active={activeId} />
{Object.keys(testLeaderboards).map((testName, _i) => {  return (<Fragment key={_i}><LbSection leaderboardData={testLeaderboards[testName]} type={`test-${testName.replace(/\s+/g, '_')}`} currentUserObj={currentUserObj} active={activeId} /></Fragment>); })}
  </div>

    </div>
  );
}

export default studentPage(Leaderboard, "/student-web/leaderboard");
