import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth";

// Same page the website shows a deactivated student (views/student/deactivated.ejs).
export default function Deactivated({ name }) {
  const { logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="bg-theme-bg text-theme-fg font-sans min-h-screen flex items-center justify-center relative overflow-hidden">
      <main className="relative z-10 text-center px-4 max-w-lg mx-auto py-10">
        <div className="mb-8 flex justify-center">
          <div className="w-28 h-28 flex items-center justify-center rounded-full shadow-2xl border-4 border-theme-b" style={{ background: "var(--bg2)" }}>
            <svg className="w-14 h-14 text-theme-pt" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
            </svg>
          </div>
        </div>
        <h1 className="text-2xl md:text-3xl font-unbounded font-bold text-theme-fg mb-4">Your profile is deactivated</h1>
        <p className="text-theme-fd text-base leading-relaxed mb-2">
          {name ? <>Hi <strong>{name}</strong>, y</> : <>Y</>}our profile is currently deactivated.
        </p>
        <p className="text-theme-fd text-base leading-relaxed mb-8">Please contact us to activate your profile.</p>
        <div className="rounded-2xl border border-theme-b p-5 mb-8" style={{ background: "var(--bg2)" }}>
          <p className="text-xs font-mono uppercase tracking-widest text-theme-fdd mb-3">Contact Tuition Hub</p>
          <p className="text-lg font-bold"><a className="text-theme-pt underline" href="tel:+919967466955">+91 99674 66955</a></p>
          <p className="text-lg font-bold mt-1"><a className="text-theme-pt underline" href="tel:+918451826909">+91 84518 26909</a></p>
        </div>
        <button onClick={() => { logout(); nav("/login"); }} className="inline-flex items-center justify-center bg-theme-p hover:bg-theme-pt text-white font-unbounded font-bold py-3 px-8 rounded-xl shadow-lg transition-all">Log out</button>
      </main>
    </div>
  );
}
