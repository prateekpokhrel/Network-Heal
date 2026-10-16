import React, { useState } from 'react';
import {
  CheckCircle2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Activity,
  Network,
  Cpu,
  Loader2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  auth,
  configured,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from '../services/firebase';

export default function Login({ onLogin }) {
  const nav = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    setLoading(true);

    try {
      if (!configured) {
        if (!email || !password)
          throw new Error(
              'Enter operator email and password. Firebase configuration is required for production authentication.'
          );

        const demo = {
          email,
          uid: 'local-demo-operator',
        };

        localStorage.setItem('neuroheal_user', JSON.stringify(demo));

        onLogin(demo);
        nav('/dashboard');
        return;
      }

      const cred = await signInWithEmailAndPassword(auth, email, password);

      onLogin(cred.user);
      nav('/dashboard');
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.message?.replace('Firebase: ', '') || 'Unable to sign in.',
      });
    } finally {
      setLoading(false);
    }
  };

  const forgot = async () => {
    if (!email)
      return setMessage({
        type: 'error',
        text: 'Enter your email address first.',
      });

    try {
      if (!configured) {
        setMessage({
          type: 'success',
          text: 'Firebase is not configured. Add the Firebase values in .env before using password recovery.',
        });
        return;
      }

      await sendPasswordResetEmail(auth, email);

      setMessage({
        type: 'success',
        text: 'Password reset instructions have been sent if the account exists.',
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.message?.replace('Firebase: ', '') || 'Unable to send reset email.',
      });
    }
  };

  return (
      <div className="login-page">
        <style>{`
        /* ================================
           ANIMATIONS & KEYFRAMES (OPTIMIZED)
        ================================= */
        @keyframes fadeUp {
          from { 
            opacity: 0; 
            transform: translate3d(0, 16px, 0); 
          }
          to { 
            opacity: 1; 
            transform: translate3d(0, 0, 0); 
          }
        }

        @keyframes ambientGlow {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        /* ================================
           LOGIN PAGE CONTAINER
        ================================= */
        .login-page {
          min-height: 100vh;
          width: 100%;
          background: #090d16;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px 16px;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color: #0f172a;
          box-sizing: border-box;
          -webkit-font-smoothing: antialiased;
        }

        .login-shell {
          width: min(1040px, 100%);
          min-height: 640px;
          background: #ffffff;
          border-radius: 20px;
          box-shadow: 
            0 25px 50px -12px rgba(0, 0, 0, 0.5),
            0 0 0 1px rgba(255, 255, 255, 0.08);
          display: grid;
          grid-template-columns: 1fr 1.1fr;
          overflow: hidden;
          animation: fadeUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          will-change: transform, opacity;
        }

        /* ================================
           LEFT INFORMATION PANEL
        ================================= */
        .login-info {
          position: relative;
          padding: 52px 44px;
          background: linear-gradient(135deg, #0b1329, #1a233a, #0f172a);
          background-size: 200% 200%;
          animation: ambientGlow 14s ease infinite;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          overflow: hidden;
        }

        /* Ambient background glow */
        .login-info::before {
          content: "";
          position: absolute;
          width: 320px;
          height: 320px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(56, 189, 248, 0.12) 0%, transparent 70%);
          top: -80px;
          right: -80px;
          pointer-events: none;
        }

        /* CLEAN BRAND TEXT (STACKED DESIGN) */
        .brand-title {
          display: flex;
          flex-direction: column;
          font-size: 24px;
          font-weight: 800;
          line-height: 1.05;
          letter-spacing: -0.6px;
          color: #ffffff;
          user-select: none;
          position: relative;
          z-index: 2;
        }

        .brand-title .brand-accent {
          color: #38bdf8;
        }

        /* HERO HEADING & SUBTEXT */
        .login-info h1 {
          margin: 32px 0 0 0;
          max-width: 400px;
          color: #ffffff !important;
          font-size: 34px;
          line-height: 1.16;
          font-weight: 800;
          letter-spacing: -0.8px;
          position: relative;
          z-index: 2;
        }

        .login-info-desc {
          margin: 16px 0 0 0;
          max-width: 400px;
          color: #94a3b8 !important;
          font-size: 14.5px;
          line-height: 1.6;
          position: relative;
          z-index: 2;
        }

        /* FEATURE POINTS LIST */
        .login-points {
          margin-top: 32px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          position: relative;
          z-index: 2;
        }

        .login-point {
          display: flex;
          align-items: center;
          gap: 12px;
          color: #e2e8f0 !important;
          font-size: 14px;
          font-weight: 500;
        }

        .login-point-icon {
          width: 28px;
          height: 28px;
          border-radius: 8px;
          background: rgba(56, 189, 248, 0.12);
          border: 1px solid rgba(56, 189, 248, 0.25);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        /* SYSTEM SUMMARY BAR */
        .system-summary {
          margin-top: 36px;
          padding-top: 22px;
          border-top: 1px solid rgba(255, 255, 255, 0.1);
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          position: relative;
          z-index: 2;
        }

        .summary-icon {
          color: #38bdf8;
          margin-bottom: 4px;
        }

        .summary-label {
          color: #94a3b8 !important;
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.8px;
        }

        .summary-value {
          margin-top: 2px;
          color: #ffffff !important;
          font-size: 12.5px;
          font-weight: 600;
        }

        /* ================================
           RIGHT LOGIN FORM PANEL
        ================================= */
        .login-form {
          padding: 52px 48px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          background: #ffffff;
        }

        .login-brand {
          color: #2563eb;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 1px;
          text-transform: uppercase;
        }

        .login-form h2 {
          margin: 10px 0 6px;
          color: #0f172a;
          font-size: 28px;
          line-height: 1.2;
          font-weight: 800;
          letter-spacing: -0.5px;
        }

        .login-subtitle {
          color: #64748b;
          font-size: 14px;
          line-height: 1.5;
          margin-bottom: 28px;
        }

        /* FORM FIELD STYLING */
        .field {
          margin-bottom: 18px;
        }

        .field label {
          display: block;
          margin-bottom: 7px;
          color: #334155;
          font-size: 13px;
          font-weight: 600;
        }

        .input-wrapper {
          position: relative;
          width: 100%;
          height: 48px;
        }

        .input-icon {
          position: absolute;
          left: 15px;
          top: 50%;
          transform: translateY(-50%);
          color: #94a3b8;
          pointer-events: none;
          z-index: 2;
          transition: color 0.15s ease;
        }

        .login-input {
          display: block;
          width: 100%;
          height: 100%;
          box-sizing: border-box;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          background: #f8fafc;
          color: #0f172a;
          outline: none;
          padding: 0 16px 0 46px !important;
          font-family: inherit;
          font-size: 14px;
          transition: all 0.15s ease;
        }

        .login-input::placeholder {
          color: #94a3b8;
          opacity: 1;
        }

        .login-input:hover {
          background: #ffffff;
          border-color: #94a3b8;
        }

        .login-input:focus {
          background: #ffffff;
          border-color: #2563eb;
          box-shadow: 0 0 0 3.5px rgba(37, 99, 235, 0.12);
        }

        .login-input:focus + .input-icon,
        .input-wrapper:focus-within .input-icon {
          color: #2563eb;
        }

        /* FORGOT PASSWORD BUTTON */
        .forgot-row {
          display: flex;
          justify-content: flex-end;
          margin-top: -2px;
        }

        .forgot {
          border: 0;
          padding: 2px 0;
          background: transparent;
          color: #2563eb;
          cursor: pointer;
          font-family: inherit;
          font-size: 13px;
          font-weight: 600;
          transition: color 0.15s ease;
        }

        .forgot:hover {
          color: #1d4ed8;
          text-decoration: underline;
        }

        /* MESSAGE ALERT BOX */
        .message {
          border-radius: 9px;
          padding: 11px 13px;
          font-size: 13px;
          line-height: 1.45;
          margin-top: 16px;
          font-weight: 500;
          animation: fadeUp 0.25s ease forwards;
        }

        .message.error {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #b91c1c;
        }

        .message.success {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          color: #15803d;
        }

        /* PRIMARY BUTTON */
        .login-button {
          width: 100%;
          height: 48px;
          margin-top: 20px;
          border: none;
          border-radius: 10px;
          background: linear-gradient(135deg, #2563eb, #1d4ed8);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          font-family: inherit;
          font-size: 14.5px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s ease;
          box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
        }

        .login-button:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 6px 18px rgba(37, 99, 235, 0.35);
          background: linear-gradient(135deg, #1d4ed8, #1e40af);
        }

        .login-button:active:not(:disabled) {
          transform: translateY(0);
        }

        .login-button:disabled {
          cursor: not-allowed;
          opacity: 0.75;
          background: #94a3b8;
          box-shadow: none;
        }

        .spin-icon {
          animation: spin 0.8s linear infinite;
        }

        /* AUTH STATUS BADGE */
        .auth-status {
          margin-top: 24px;
          padding: 10px 12px;
          border-radius: 8px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          color: #64748b;
          text-align: center;
          font-size: 12px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }

        .auth-status svg {
          color: #2563eb;
        }

        .footer-note {
          margin: 18px auto 0;
          color: #94a3b8;
          text-align: center;
          font-size: 11.5px;
        }

        /* RESPONSIVE DESIGN */
        @media (max-width: 880px) {
          .login-shell {
            grid-template-columns: 1fr;
            max-width: 480px;
          }

          .login-info, .login-form {
            padding: 36px 28px;
          }

          .login-info h1 {
            font-size: 28px;
          }
        }

        @media (max-width: 480px) {
          .login-page {
            padding: 12px;
          }

          .login-shell {
            border-radius: 16px;
          }

          .system-summary {
            display: none;
          }
        }
      `}</style>

        <div className="login-shell">
          {/* LEFT PANEL */}
          <section className="login-info">
            <div>
              {/* BRAND TEXT ONLY (TWO LINES) */}
              <div className="brand-title">
                <span>Network</span>
                <span className="brand-accent">Heal</span>
              </div>

              <h1>
                Operate the network
                <br />
                with confidence.
              </h1>

              <p className="login-info-desc">
                A controlled operations console for monitoring, predicting, recovering,
                and reintegrating nodes in a continuously running virtual ad-hoc network.
              </p>

              <div className="login-points">
                <div className="login-point">
                  <div className="login-point-icon">
                    <CheckCircle2 size={16} color="#38bdf8" />
                  </div>
                  Continuous network visibility
                </div>

                <div className="login-point">
                  <div className="login-point-icon">
                    <CheckCircle2 size={16} color="#38bdf8" />
                  </div>
                  AI-assisted fault prediction
                </div>

                <div className="login-point">
                  <div className="login-point-icon">
                    <CheckCircle2 size={16} color="#38bdf8" />
                  </div>
                  Auditable recovery workflow
                </div>
              </div>
            </div>

            <div className="system-summary">
              <div className="summary-item">
                <Network size={18} strokeWidth={2.2} className="summary-icon" />
                <div className="summary-label">Network</div>
                <div className="summary-value">Live monitoring</div>
              </div>

              <div className="summary-item">
                <Cpu size={18} strokeWidth={2.2} className="summary-icon" />
                <div className="summary-label">AI Engine</div>
                <div className="summary-value">Prediction ready</div>
              </div>

              <div className="summary-item">
                <Activity size={18} strokeWidth={2.2} className="summary-icon" />
                <div className="summary-label">Recovery</div>
                <div className="summary-value">Self-healing</div>
              </div>
            </div>
          </section>

          {/* RIGHT FORM PANEL */}
          <section className="login-form">
            <div className="login-brand">
              Operations Console
            </div>

            <h2>Operator sign in</h2>

            <div className="login-subtitle">
              Authenticated access is required to enter the network console.
            </div>

            <form onSubmit={submit}>
              <div className="field">
                <label>Operator email</label>
                <div className="input-wrapper">
                  <input
                      className="login-input"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      type="email"
                      placeholder="operator@networkheal.com"
                      required
                      autoComplete="email"
                  />
                  <Mail className="input-icon" size={18} strokeWidth={2} />
                </div>
              </div>

              <div className="field">
                <label>Password</label>
                <div className="input-wrapper">
                  <input
                      className="login-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      type="password"
                      placeholder="Enter password"
                      required
                      autoComplete="current-password"
                  />
                  <LockKeyhole className="input-icon" size={18} strokeWidth={2} />
                </div>
              </div>

              <div className="forgot-row">
                <button type="button" className="forgot" onClick={forgot}>
                  Forgot password?
                </button>
              </div>

              {message && (
                  <div className={`message ${message.type}`}>
                    {message.text}
                  </div>
              )}

              <button
                  type="submit"
                  className="login-button"
                  disabled={loading}
              >
                {loading ? (
                    <>
                      <Loader2 size={18} className="spin-icon" />
                      Signing in…
                    </>
                ) : (
                    'Sign in securely'
                )}
              </button>
            </form>

            <div className="auth-status">
              <ShieldCheck size={15} />
              {configured
                  ? 'Firebase Authentication connected'
                  : 'Development mode: Firebase configuration not detected'}
            </div>

            <div className="footer-note">
              © 2026 Network Heal. All rights reserved.
            </div>
          </section>
        </div>
      </div>
  );
}