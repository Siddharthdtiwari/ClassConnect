import { Component } from "react";

// Without this a render error anywhere leaves a blank white page. Show a short message and a way back instead.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error("page crashed", error, info && info.componentStack); }
  componentDidUpdate(prev) { if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", fontFamily: "Inter, sans-serif", background: "var(--bg, transparent)", color: "var(--fg, inherit)" }}>
        <div style={{ maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>This page could not be shown</h1>
          <p style={{ opacity: 0.7, marginBottom: 20 }}>Something went wrong while opening it. Your data is safe. Try again, or go back to the dashboard.</p>
          <button onClick={() => window.location.reload()} style={{ padding: "10px 18px", marginRight: 8, borderRadius: 10, background: "#7c3aed", color: "#fff", border: 0, fontWeight: 700 }}>Reload</button>
          <a href="/" style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #7c3aed", color: "#7c3aed", fontWeight: 700, textDecoration: "none" }}>Dashboard</a>
        </div>
      </div>
    );
  }
}
