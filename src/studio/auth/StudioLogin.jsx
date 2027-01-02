import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { login, getSession } from "./auth";
import "../../styles/studio.css";
import { studioPath } from "../studioPaths";

const startPage = (session) =>
  studioPath(session.role === "ceo" ? "dashboard" : "inventory");

const localLoginErrors = {
  403: "Open Studio on localhost to sign in.",
  404: "Start Studio with npx vercel dev --listen 3000 to enable sign-in.",
  502: "Couldn’t reach Minaal Studio to verify your account. Check your connection and try again.",
  503: "Local sign-in isn’t configured. Check the Studio login settings in .env and restart Vercel.",
};

const StudioLogin = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (session) navigate(startPage(session), { replace: true });
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session = await login(email, password);
      if (session) {
        navigate(startPage(session), { replace: true });
      } else {
        setError("Invalid credentials. Please check and try again.");
      }
    } catch (err) {
      const help =
        process.env.NODE_ENV === "development" && localLoginErrors[err.status];
      setError(help || "Sign-in is unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="st-login">
      <div className="st-login__card">
        <div className="st-login__brand">
          <span className="st-login__logo">MINAAL</span>
          <span className="st-login__badge">STUDIO</span>
        </div>
        <p className="st-login__tagline">
          {process.env.NODE_ENV === "development"
            ? "Local Studio · Sign in with your Minaal account"
            : "Internal workspace · Authorised access only"}
        </p>

        <form onSubmit={handleSubmit} className="st-login__form">
          <div className="st-field">
            <label className="st-field__label" htmlFor="st-email">
              Email
            </label>
            <input
              id="st-email"
              className="st-field__input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="st-field">
            <label className="st-field__label" htmlFor="st-pass">
              Password
            </label>
            <input
              id="st-pass"
              className="st-field__input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <p className="st-login__error">{error}</p>}
          <button
            className="st-btn st-btn--primary st-btn--full"
            type="submit"
            disabled={loading}
          >
            {loading ? "Verifying…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default StudioLogin;
