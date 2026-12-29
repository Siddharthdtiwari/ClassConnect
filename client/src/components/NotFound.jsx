import { Link } from "react-router-dom";
import { useAuth } from "../auth";

// Shown for any address that is not a page, instead of silently sending people elsewhere.
export default function NotFound() {
  const { session } = useAuth();
  const home = session?.role === "student" ? "/student" : session?.role === "teacher" ? "/staff" : "/login";
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "Inter, sans-serif" }}>
      <div style={{ maxWidth: 420, textAlign: "center" }}>
        <p style={{ fontSize: 56, fontWeight: 900, color: "#7c3aed", margin: 0 }}>404</p>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: "4px 0 8px" }}>Page not found</h1>
        <p style={{ opacity: 0.7, marginBottom: 20 }}>This address is not a page in the app. It may have moved, or the link may be mistyped.</p>
        <Link to={home} style={{ padding: "10px 18px", borderRadius: 10, background: "#7c3aed", color: "#fff", fontWeight: 700, textDecoration: "none" }}>{session ? "Go to dashboard" : "Go to login"}</Link>
      </div>
    </div>
  );
}
