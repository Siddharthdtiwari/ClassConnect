import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth";
import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import { studentPage } from "../../components/ejsPage";
import { api } from "../../api";
import { copyToClipboard } from "../../ejsHelpers";
import { useDialogs } from "../../components/dialogs";
import { formatDate, formatTime, formatDateTime, safeHref, loadRazorpay } from "../../ejsHelpers";
import "./Fees.css";

function Fees(props) {
  const nav = useNavigate();
  const { aheadMonthsCount, dueMonthsCount, feesByMonth, monthlyFee, razorpayKeyId, student, totalDue } = props.data;
  const payableCount = dueMonthsCount + aheadMonthsCount;
  const [amount, setAmount] = useState(dueMonthsCount > 0 ? totalDue : monthlyFee);
  const [paying, setPaying] = useState(false);
  const dlg = useDialogs();
  // Messages as toasts (no browser pop-ups); falls back to alert only if the toast area is missing.
  const say = (m, ok = true) => { if (dlg && dlg.toast) dlg.toast(m, ok); else alert(m); };
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  // forAmount: pay exactly this many rupees (the Pay now button on a month card); otherwise the amount chosen in the box on the left.
  async function pay(e, forAmount) {
    e.preventDefault();
    const amt = forAmount != null ? forAmount : amount;
    setPaying(true);
    const done = () => setPaying(false);
    try {
      await loadRazorpay();
      let order;
      try { order = await api.post('/student-web/fees/create-order', { amount: String(amt) }); }
      catch (err) { say(err.message || 'Failed to create payment order. Please try again.', false); return done(); }
      const rzp = new window.Razorpay({
        key: razorpayKeyId, amount: order.amount, currency: order.currency, name: 'TUITION HUB Education Center',
        description: 'Monthly Fee Payment', image: '/images/logo.png', order_id: order.id,
        handler: async (r) => {
          // The money has already left the account here, so a slow or dropped connection must not look like a failure:
          // ask again a few times, and if it still is not confirmed say so clearly.
          const body = { razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature, amount: String(amt) };
          say('Payment received. Updating your fees...');
          let result = null;
          for (let i = 0; i < 4 && !result; i++) {
            try { result = await api.post('/student-web/fees/verify-payment', body); }
            catch (err) { if (i < 3) await wait(1500 * (i + 1)); }
          }
          if (result && result.status === 'success') { say('Payment successful!'); nav('/student'); return; }
          if (result && result.status !== 'pending') { say('Payment could not be verified. If money was deducted, please contact the centre with your payment ID.', false); done(); return; }
          say((result && result.message) || 'Your payment was received. Your fees will update shortly. If they do not, contact the centre.');
          props.reload(); done();
        },
        prefill: { name: student.studentName, email: student.email || '', contact: student.mobileNo },
        notes: {}, theme: { color: '#5d3a9b' }, modal: { ondismiss: done },
      });
      rzp.on('payment.failed', (r) => { say('Payment failed: ' + r.error.description, false); done(); });
      rzp.open();
    } catch (err) { say('Something went wrong. Please try again.', false); done(); }
  }
  const { logout } = useAuth();
  const doLogout = async () => { if (window.askConfirm && !(await window.askConfirm("Log out of your account?", "Log out"))) return; logout(); nav("/login"); };
  return (
    <div className={`pg-fees text-theme-fg wrap`} style={{}}>

  <div className="content-container container mx-auto p-4 sm:p-6 lg:p-8 min-h-screen">
    
    <header className="mb-10 premium-banner rounded-2xl p-6 sm:p-12 text-center relative overflow-hidden">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-white opacity-10"></div>
      <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-48 h-48 rounded-full bg-white opacity-5"></div>
      <div className="relative z-10">
        <div className="flex flex-col sm:flex-row justify-between items-center sm:items-start w-full">
          <div>
            <div className="flex items-center justify-center sm:justify-start gap-4 mb-2">
              <a href="/student/dashboard" className="text-white/70 hover:text-white transition-colors drop-shadow-sm" title="Back to Dashboard">
                <svg className="w-8 h-8 md:w-10 md:h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
              </a>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-unbounded font-extrabold text-white leading-tight tracking-tight m-0 break-words">
                Fee <span className="text-theme-lt">Payment</span>
              </h1>
            </div>
            <p className="text-white/80 font-mono tracking-widest text-xs uppercase mt-4 text-center sm:text-left">Manage your tuition fees and view payment history</p>
          </div>
          <div className="mt-6 sm:mt-0">
            <a href="/student/fee_summary" target="_blank" className="btn-outline bg-white/10 border-white/20 text-white hover:bg-white hover:text-theme-pt backdrop-blur-md shadow-sm">
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
              </svg>
              Fee Summary
            </a>
          </div>
        </div>
      </div>
    </header>

    
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      
      <div className="lg:col-span-1">
        <div className="glass-card p-6 sm:p-8 rounded-2xl h-full flex flex-col gap-8">
          
          <div className={`${totalDue > 0 ? 'due-card' : 'cleared-card'} rounded-2xl p-8 text-center shadow-sm`}>
            <p className={`text-xs font-mono font-bold uppercase tracking-widest mb-4 ${totalDue > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
              <span dangerouslySetInnerHTML={{__html: totalDue > 0 ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> Amount Due' : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:4px"><polyline points="20 6 9 17 4 12"/></svg> All Cleared'}} />
            </p>
            <p className={`text-5xl font-unbounded font-extrabold ${totalDue > 0 ? 'text-amber-600' : 'text-emerald-600'} my-3 tracking-tight drop-shadow-sm`}>
              ₹{totalDue.toLocaleString('en-IN')}
            </p>
            {(totalDue > 0) ? (<>
            <p className="text-xs font-mono tracking-wide text-red-500 font-bold mt-4 bg-red-500/10 inline-block px-3 py-1 rounded border border-red-500/20">
              {new Date().getDate() > 10 ? 'OVERDUE · WAS DUE ON 10 ' : 'DUE BY: 10 '}{new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric" }).toUpperCase()}
            </p>
            </>) : (<>
            <p className="text-xs font-mono tracking-wide text-emerald-600 font-bold mt-4 bg-emerald-500/10 inline-block px-3 py-1 rounded border border-emerald-500/20 uppercase">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{display: "inline", verticalAlign: "middle", marginRight: "4px"}}><polyline points="20 6 9 17 4 12"/></svg>No outstanding dues </p>
            </>)}
          </div>

          
          
          {(payableCount > 0 && monthlyFee > 0) ? (<>
          <div className="mb-4">
            <label htmlFor="pay-months" className="block text-xs font-mono font-bold uppercase tracking-widest mb-2 opacity-70">Months to pay</label>
            <select id="pay-months" className="form-input w-full" value={amount} onChange={(e) => setAmount(Number(e.target.value))}>
              {Array.from({length: Math.max(0, (payableCount) - 1 + 1)}, (_, k) => k + 1).map((n, _i) => {  return (<Fragment key={_i}>
              <option value={String((n * monthlyFee) ?? "")}>
                {n} month{n === 1 ? '' : 's'} · ₹{(n * monthlyFee).toLocaleString('en-IN')}{n > dueMonthsCount ? (dueMonthsCount > 0 ? ' (includes ' + (n - dueMonthsCount) + ' in advance)' : ' (in advance)') : ''}
              </option>
              </Fragment>); })}
            </select>
          </div>
          </>) : null}
          {(payableCount > 0 && monthlyFee > 0) ? (<>
          <button id="pay-button" className="btn-primary w-full py-4 text-base flex justify-center shadow-xl" onClick={pay} disabled={paying}>
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path>
            </svg>
            {paying ? "Processing..." : <span id="pay-label">Pay ₹{Number(amount).toLocaleString("en-IN")} Now</span>}
          </button>
          </>) : (<>
          <button className="btn-outline w-full py-4 text-base flex justify-center cursor-not-allowed opacity-50" disabled>
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            All Fees Cleared
          </button>
          </>)}

          <p className="text-[12px] font-mono tracking-widest uppercase text-theme-fdd text-center -mt-4 flex items-center justify-center gap-1">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>Secured via Razorpay gateway
          </p>

          
          <div className="bg-theme-bgc rounded-2xl p-6 border border-theme-b shadow-inner">
            <p className="text-xs font-mono font-bold uppercase tracking-widest text-theme-fdd mb-5 border-b border-theme-bd pb-3">Summary</p>
            <div className="space-y-4 font-mono text-sm">
              <div className="flex justify-between items-center">
                <span className="text-theme-fd uppercase tracking-wide">Monthly Fee</span>
                <span className="font-bold text-theme-fg">₹{student.monthlyFee.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-theme-fd uppercase tracking-wide">Months Paid</span>
                <span className="font-bold text-emerald-600">{feesByMonth.filter(f => f.status === 'Paid').length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-theme-fd uppercase tracking-wide">Total Paid</span>
                <span className="font-bold text-theme-pt text-base">₹{feesByMonth.filter(f => f.status === 'Paid').reduce((sum, f) => sum + (f.amount || 0), 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between items-center pt-4 border-t border-theme-bd mt-2">
                <span className="text-theme-fd uppercase tracking-wide">Outstanding</span>
                <span className={`font-bold text-lg ${totalDue > 0 ? 'text-red-500' : 'text-emerald-600'}`}>₹{totalDue.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      
      <div className="lg:col-span-2">
        <div className="glass-card p-6 sm:p-10 rounded-2xl h-full">
          <h2 className="text-2xl font-unbounded font-extrabold text-theme-pt mb-8 flex items-center gap-3 border-b border-theme-bd pb-4">
            <span className="text-3xl drop-shadow-md"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></span> Payment History
          </h2>
          <div className="space-y-4">
            {feesByMonth.map((f, _i) => {  return (<Fragment key={_i}>
            <div className="fee-row p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              
              <div className="flex items-center gap-5 min-w-0">
                <div className={`flex-shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner border border-white/20 ${f.status === 'Paid' ? 'bg-emerald-500/10' : f.status === 'Due' ? 'bg-red-500/10' : 'bg-blue-500/10'}`}>
                  <svg className={`w-6 h-6 ${f.status === 'Paid' ? 'text-emerald-500' : f.status === 'Due' ? 'text-red-500' : 'text-blue-500'} drop-shadow-sm`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path>
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="font-unbounded font-bold text-theme-fg text-lg">Tuition Fee — <span className="text-theme-pt">{f.month}</span></p>
                  {(f.status === "Paid") ? (<>
                  <p className="text-xs font-mono uppercase tracking-widest text-theme-fdd mt-2">Paid on: <span className="font-bold text-theme-fd">{formatDate(f.datePaid, {day:'numeric', month:'short', year:'numeric'}).toUpperCase()}</span></p>
                  <div className="flex flex-wrap gap-3 mt-4">
                    <a href={`/public/receipt/${f._id}`} target="_blank" className="receipt-btn receipt-btn-outline">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
                      </svg>
                      View
                    </a>
                    <button type="button" onClick={(event) => { copyToClipboard(window.location.origin + `/public/receipt/${f._id}`) }} className="receipt-btn receipt-btn-outline" title="Copy Public Link">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"/></svg>
                      Copy Link
                    </button>
                    <a href={`/public/receipt/${f._id}`} target="_blank" rel="noopener" className="receipt-btn" title="Opens the receipt and the print box, where you can choose Save as PDF" onClick={(e) => { e.preventDefault(); const w = window.open(`/public/receipt/${f._id}`, '_blank'); if (w) w.addEventListener('load', () => { try { w.print(); } catch (x) {} }); }}>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                      </svg>
                      Save PDF
                    </a>
                  </div>
                  </>) : (f.status === "Due") ? (<>
                  <p className="text-xs font-mono uppercase tracking-widest text-red-500 font-bold mt-2">Payment pending</p>
                  </>) : (f.status === "N/A") ? (<>
                  <p className="text-xs font-mono uppercase tracking-widest text-theme-fdd mt-2">Not applicable{f.reason ? " — " + f.reason : ""}</p>
                  </>) : (<>
                  <p className="text-xs font-mono uppercase tracking-widest text-theme-fdd mt-2">Not yet due</p>
                  </>)}
                </div>
              </div>

              
              <div className="w-full sm:w-auto flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-end gap-3 sm:gap-2 pt-4 sm:pt-0 border-t sm:border-t-0 border-theme-bd">
                <p className={`font-unbounded font-extrabold text-2xl text-theme-fg drop-shadow-sm ${f.status === 'N/A' ? 'opacity-40' : ''}`}>
                  {(f.status === "N/A") ? (<>—</>) : (<>₹{f.status === "Paid" ? f.amount.toLocaleString('en-IN') : student.monthlyFee.toLocaleString('en-IN')}</>)}
                </p>
                <span className={`px-3 py-1 text-[12px] font-mono uppercase tracking-widest font-bold rounded-full ${f.status === 'Paid' ? 'status-paid' : f.status === 'Due' ? 'status-due' : 'status-upcoming'}`}>
                  {f.status}
                </span>
                {((f.status === "Due" || f.status === "Not Yet Due") && monthlyFee > 0) ? (() => {
                  // The centre records months earliest-first, so paying this card also settles the unpaid months before it.
                  const k = feesByMonth.slice(0, _i + 1).filter((x) => x.status === "Due" || x.status === "Not Yet Due").length;
                  const total = k * monthlyFee;
                  return (
                    <div className="flex flex-col items-end gap-1">
                      <button type="button" className="receipt-btn" disabled={paying} onClick={(e) => pay(e, total)} aria-label={`Pay ₹${total} now for ${f.month}`}>
                        {paying ? "Processing..." : `Pay ₹${total.toLocaleString("en-IN")} now`}
                      </button>
                      {k > 1 ? <span className="text-[12px] font-mono uppercase tracking-widest text-theme-fdd text-right">Covers {k} months, up to {f.month}</span> : null}
                    </div>
                  );
                })() : null}
              </div>
            </div>
            </Fragment>); })}
          </div>
        </div>
      </div>
    </div>
  </div>

  
  


    </div>
  );
}

export default studentPage(Fees, "/student-web/fees");
