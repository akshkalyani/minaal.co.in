import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { login, getSession } from "./auth";
import "../../styles/studio.css";
import { studioPath } from "../studioPaths";

const StudioLogin = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (getSession()) navigate(studioPath("/ppt"), { replace: true });
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const session = await login(email, password);
      if (session) {
        navigate(studioPath("/ppt"), { replace: true });
      } else {
        setError("Invalid credentials. Please check and try again.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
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
          Internal workspace · Authorised access only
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
