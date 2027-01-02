import { useState } from "react";
import { BookOpen, AlertCircle } from "lucide-react";
import { useTheme } from "./ThemeContext";
import { ThemeSwitcher } from "./SpatialShell";

export function AuthScreen({ API_URL, authView, setAuthView, onLogin }) {
  const { theme, glass } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const endpoint = authView === "login" ? "/auth/login" : "/auth/register";
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.msg || "Authentication failed");
      }

      onLogin(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="theme-surface afu"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        minHeight: "100dvh",
        padding: 20,
        zIndex: 10,
        position: "relative",
        background: theme.bg,
        color: theme.text,
      }}
    >
      {/* Isolated ambient background orb layer */}
      <div className="spatial-orb-layer" aria-hidden="true">
        <div
          style={{
            position: "absolute",
            top: "-15%",
            left: "-6%",
            width: "56%",
            height: "56%",
            background: `radial-gradient(ellipse, ${theme.orb1} 0%, transparent 66%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-15%",
            right: "-6%",
            width: "56%",
            height: "56%",
            background: `radial-gradient(ellipse, ${theme.orb2} 0%, transparent 66%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "38%",
            left: "40%",
            width: "42%",
            height: "42%",
            background: `radial-gradient(ellipse, ${theme.orb3} 0%, transparent 62%)`,
          }}
        />
      </div>

      <div style={{ position: "fixed", top: 20, right: 20, zIndex: 50 }}>
        <ThemeSwitcher />
      </div>

      <div
        className="asi theme-surface spatial-glass-card"
        style={{
          ...glass,
          background: theme.shellBg || theme.modalBg,
          backdropFilter: theme.glassBlur || "blur(10px)",
          WebkitBackdropFilter: theme.glassBlur || "blur(10px)",
          width: "100%",
          maxWidth: 430,
          borderRadius: 28,
          padding: "40px 32px",
          boxShadow: theme.shellShadow || theme.modalShadow,
          textAlign: "center",
          border: `1px solid ${theme.shellBorder || theme.borderStrong}`,
          position: "relative",
          zIndex: 2,
        }}
      >
        {/* Spatial Brand Emblem */}
        <div
          style={{
            width: 62,
            height: 62,
            borderRadius: 20,
            margin: "0 auto 20px",
            background: theme.logoGrad,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: theme.onPrimary,
            boxShadow: `0 10px 28px rgba(${theme.primaryRgb},0.38)`,
          }}
        >
          <BookOpen size={28} />
        </div>

        <h2
          style={{
            fontSize: 27,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            margin: "0 0 8px",
            background: theme.headingGrad,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          {authView === "login" ? "Welcome back" : "Create your account"}
        </h2>
        <p
          style={{
            fontSize: 14,
            color: theme.textSubtle,
            margin: "0 0 30px",
          }}
        >
          {authView === "login"
            ? "Sign in to access your StudyFlow Spatial workspace"
            : "Get started with your AI-powered study planner"}
        </p>

        {error && (
          <div
            style={{
              padding: "12px 15px",
              borderRadius: 14,
              background: `rgba(${theme.dangerRgb}, 0.12)`,
              border: `1px solid rgba(${theme.dangerRgb}, 0.28)`,
              color: theme.dangerText,
              fontSize: 13,
              textAlign: "left",
              marginBottom: 20,
              display: "flex",
              alignItems: "center",
              gap: 10,
              animation: "fadeIn 0.25s ease",
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span className="wrap-anywhere">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ textAlign: "left" }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: theme.textMuted,
                display: "block",
                marginBottom: 8,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
              style={{
                width: "100%",
                padding: "13px 16px",
                borderRadius: 14,
                border: `1px solid ${theme.borderStrong}`,
                background: theme.surfaceSoft,
                color: theme.text,
                fontSize: 15,
              }}
            />
          </div>

          <div style={{ textAlign: "left" }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: theme.textMuted,
                display: "block",
                marginBottom: 8,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              style={{
                width: "100%",
                padding: "13px 16px",
                borderRadius: 14,
                border: `1px solid ${theme.borderStrong}`,
                background: theme.surfaceSoft,
                color: theme.text,
                fontSize: 15,
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="gb"
            style={{
              width: "100%",
              padding: 14,
              borderRadius: 999,
              border: "none",
              background: theme.btnGrad,
              color: theme.onPrimary,
              fontSize: 15.5,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: theme.btnShadow || `0 4px 15px rgba(${theme.primaryRgb},0.32)`,
              marginTop: 8,
            }}
          >
            {loading ? "Please wait..." : authView === "login" ? "Sign In" : "Register"}
          </button>
        </form>

        <div style={{ marginTop: 26, fontSize: 14, color: theme.textSubtle }}>
          {authView === "login" ? (
            <>
              Don't have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setAuthView("register");
                  setError("");
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: theme.primarySoft,
                  cursor: "pointer",
                  fontWeight: 600,
                  padding: 0,
                  textDecoration: "underline",
                }}
              >
                Sign up free
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setAuthView("login");
                  setError("");
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: theme.primarySoft,
                  cursor: "pointer",
                  fontWeight: 600,
                  padding: 0,
                  textDecoration: "underline",
                }}
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
