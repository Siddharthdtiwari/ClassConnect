import { createContext, useContext, useEffect, useState } from "react";
import { api, loadSession, saveSession, clearSession } from "./api";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession);

  useEffect(() => {
    const out = () => setSession(null);
    window.addEventListener("th-logout", out);
    return () => window.removeEventListener("th-logout", out);
  }, []);

  async function login(role, id, password, remember = false) {
    const path = role === "student" ? "/auth/student/login" : "/auth/teacher/login";
    const body = role === "student" ? { studentId: id, password } : { teacherId: id, password };
    const data = await api.post(path, body);
    let s = { token: data.token, user: data.user, role };
    saveSession(s, remember);
    if (role === "teacher") {
      // Staff accounts are teacher / admin / owner; the real role decides what they may see.
      const me = await api.get("/staff/me");
      s = { ...s, me, staffRole: me.role };
      if (!localStorage.getItem("th_year")) localStorage.setItem("th_year", me.currentYear);
      saveSession(s, remember);
    }
    setSession(s);
    return s;
  }
  function logout() {
    // Printing and downloads open the website through a hand-over link; end that website session too.
    ["/teacher/logout", "/student/logout"].forEach((u) => fetch(u, { credentials: "same-origin", redirect: "manual" }).catch(() => {}));
    clearSession(); localStorage.removeItem("th_year"); setSession(null);
  }

  return <Ctx.Provider value={{ session, user: session?.user, role: session?.role, staffRole: session?.staffRole, me: session?.me, login, logout }}>{children}</Ctx.Provider>;
}
