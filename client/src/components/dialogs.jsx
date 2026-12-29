import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

// One shared confirm dialog and toast area for the whole staff app.
const Ctx = createContext(null);
export const useDialogs = () => useContext(Ctx);

export function DialogProvider({ children }) {
  const [confirmState, setConfirm] = useState(null);
  const [toasts, setToasts] = useState([]);
  const dlg = useRef(null);

  // The website's own confirm box (from background.js), so a delete looks and reads the same as before.
  const confirm = useCallback((message, okLabel = "Confirm", danger = true) =>
    window.askConfirm ? window.askConfirm(message, okLabel) : new Promise((resolve) => setConfirm({ message, okLabel, danger, resolve })), []);
  const toast = useCallback((text, ok = true) => {
    const id = Math.random();
    setToasts((t) => [...t, { id, text, ok }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ok ? 3500 : 7000);
  }, []);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (confirmState && !d.open) d.showModal();
    if (!confirmState && d.open) d.close();
  }, [confirmState]);

  const answer = (v) => { confirmState?.resolve(v); setConfirm(null); };

  return (
    <Ctx.Provider value={{ confirm, toast }}>
      {children}
      <dialog ref={dlg} onCancel={(e) => { e.preventDefault(); answer(false); }} aria-labelledby="cf-msg"
        className="rounded-2xl p-0 border border-theme-b text-theme-fg shadow-2xl backdrop:bg-black/40" style={{ background: "var(--bgc)" }}>
        <div className="p-6 w-[min(92vw,26rem)]">
          <p id="cf-msg" className="mb-5">{confirmState?.message}</p>
          <div className="flex justify-end gap-2">
            <button className="btn" onClick={() => answer(false)}>Cancel</button>
            <button className={`btn btn-solid ${confirmState?.danger ? "!bg-[var(--rt)] !border-[var(--rt)]" : ""}`} onClick={() => answer(true)}>{confirmState?.okLabel}</button>
          </div>
        </div>
      </dialog>
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`rounded-xl px-4 py-3 text-sm font-semibold shadow-lg border ${t.ok ? "text-theme-gt" : "text-theme-rt"}`} style={{ background: "var(--bgc)", borderColor: t.ok ? "var(--gt)" : "var(--rt)" }}>{t.text}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}
      className="rounded-2xl p-0 border border-theme-b text-theme-fg shadow-2xl backdrop:bg-black/40" style={{ background: "var(--bgc)" }}>
      <div className={`p-6 ${wide ? "w-[min(94vw,44rem)]" : "w-[min(94vw,28rem)]"} max-h-[85vh] overflow-y-auto`}>
        <div className="flex items-start justify-between gap-4 mb-4">
          <h2 className="font-unbounded font-bold text-lg">{title}</h2>
          <button className="btn !min-h-[36px] !px-3" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
