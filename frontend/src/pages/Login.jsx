import React, { useState } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Activity,
  Network,
  Cpu,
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

  const submit = async e => {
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

        localStorage.setItem(
          'neuroheal_user',
          JSON.stringify(demo)
        );

        onLogin(demo);
        nav('/dashboard');
        return;
      }

      const cred = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      onLogin(cred.user);
      nav('/dashboard');
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err.message?.replace('Firebase: ', '') ||
          'Unable to sign in.',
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
          text:
            'Firebase is not configured. Add the Firebase values in .env before using password recovery.',
        });
        return;
      }

      await sendPasswordResetEmail(auth, email);

      setMessage({
        type: 'success',
        text:
          'Password reset instructions have been sent if the account exists.',
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err.message?.replace('Firebase: ', '') ||
          'Unable to send reset email.',
      });
    }
  };

  return (
    <div className="login-page">

      <style>{`

        /* ================================
           LOGIN PAGE
        ================================= */

        .login-page {
          min-height: 100vh;
          width: 100%;
          background: #f5f8fc;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 32px 20px;

          font-family:
            Inter,
            -apple-system,
            BlinkMacSystemFont,
            "Segoe UI",
            sans-serif;

          color: #172033;
        }

        .login-shell {
          width: min(1060px, 100%);
          min-height: 650px;

          background: #ffffff;

          border: 1px solid #e4eaf2;
          border-radius: 22px;

          box-shadow:
            0 18px 50px rgba(31, 55, 86, 0.09),
            0 3px 10px rgba(31, 55, 86, 0.04);

          display: grid;
          grid-template-columns: 0.92fr 1.08fr;

          overflow: hidden;
        }


        /* ================================
           LEFT INFORMATION PANEL
        ================================= */

        .login-info {
          position: relative;

          padding: 54px 48px;

          background: #f8fbff;

          border-right: 1px solid #e7edf5;

          display: flex;
          flex-direction: column;
          justify-content: center;

          overflow: hidden;
        }

        .login-info::before {
          content: "";

          position: absolute;

          width: 280px;
          height: 280px;

          border-radius: 50%;

          border: 1px solid rgba(23, 105, 210, 0.07);

          right: -130px;
          top: -100px;

          pointer-events: none;
        }

        .login-info::after {
          content: "";

          position: absolute;

          width: 190px;
          height: 190px;

          border-radius: 50%;

          border: 1px solid rgba(23, 105, 210, 0.06);

          left: -95px;
          bottom: -80px;

          pointer-events: none;
        }

        .brand-mark {
          width: 52px;
          height: 52px;

          border-radius: 14px;

          background: #1769d2;
          color: #ffffff;

          display: flex;
          align-items: center;
          justify-content: center;

          font-size: 17px;
          font-weight: 800;

          letter-spacing: 0.5px;

          margin-bottom: 28px;

          box-shadow:
            0 8px 18px rgba(23, 105, 210, 0.18);

          position: relative;
          z-index: 1;
        }

        .login-info h1 {
          margin: 0;

          max-width: 430px;

          color: #132238;

          font-size: 34px;
          line-height: 1.18;

          font-weight: 750;

          letter-spacing: -0.8px;

          position: relative;
          z-index: 1;
        }

        .login-info > p {
          margin: 18px 0 0;

          max-width: 470px;

          color: #66758a;

          font-size: 15px;
          line-height: 1.75;

          position: relative;
          z-index: 1;
        }


        /* ================================
           FEATURE LIST
        ================================= */

        .login-points {
          margin-top: 34px;

          display: flex;
          flex-direction: column;

          gap: 15px;

          position: relative;
          z-index: 1;
        }

        .login-point {
          display: flex;
          align-items: center;

          gap: 11px;

          color: #34445a;

          font-size: 14px;
          font-weight: 600;
        }

        .login-point-icon {
          width: 30px;
          height: 30px;

          border-radius: 8px;

          background: #edf5ff;

          display: flex;
          align-items: center;
          justify-content: center;

          flex-shrink: 0;
        }


        /* ================================
           SYSTEM SUMMARY
        ================================= */

        .system-summary {
          margin-top: 38px;

          padding-top: 22px;

          border-top: 1px solid #e2e9f2;

          display: grid;
          grid-template-columns: repeat(3, 1fr);

          gap: 10px;

          max-width: 450px;

          position: relative;
          z-index: 1;
        }

        .summary-item {
          min-width: 0;
        }

        .summary-icon {
          color: #1769d2;

          margin-bottom: 7px;
        }

        .summary-label {
          color: #7a8798;

          font-size: 10px;

          font-weight: 700;

          text-transform: uppercase;

          letter-spacing: 0.7px;
        }

        .summary-value {
          margin-top: 3px;

          color: #25354b;

          font-size: 12px;

          font-weight: 650;
        }


        /* ================================
           RIGHT LOGIN PANEL
        ================================= */

        .login-form {
          padding: 52px 58px 42px;

          display: flex;
          flex-direction: column;
          justify-content: center;

          background: #ffffff;
        }

        .login-brand {
          display: flex;
          align-items: center;

          gap: 9px;

          color: #1769d2;

          font-size: 12px;

          font-weight: 800;

          letter-spacing: 0.8px;

          text-transform: uppercase;
        }

        .login-form h2 {
          margin: 22px 0 7px;

          color: #172033;

          font-size: 30px;

          line-height: 1.2;

          font-weight: 750;

          letter-spacing: -0.5px;
        }

        .login-subtitle {
          color: #748195;

          font-size: 14px;

          line-height: 1.6;

          margin-bottom: 29px;
        }


        /* ================================
           FORM
        ================================= */

        .field {
          margin-bottom: 17px;
        }

        .field label {
          display: block;

          margin-bottom: 8px;

          color: #344258;

          font-size: 13px;

          font-weight: 700;
        }


        /* ================================
           INPUT WRAPPER
        ================================= */

        .input-wrapper {
          position: relative;

          width: 100%;

          height: 48px;
        }


        /* ================================
           INPUT ICON
           FIXED OVERLAP BUG
        ================================= */

        .input-icon {
          position: absolute;

          left: 15px;
          top: 50%;

          transform: translateY(-50%);

          width: 17px;
          height: 17px;

          color: #8996a8;

          pointer-events: none;

          z-index: 2;

          flex-shrink: 0;
        }


        /* ================================
           INPUT
        ================================= */

        .login-input {
          display: block;

          width: 100%;

          height: 48px;

          box-sizing: border-box;

          border: 1px solid #d9e1eb;

          border-radius: 10px;

          background: #fbfcfe;

          color: #172033;

          outline: none;

          /*
             IMPORTANT:
             Explicit left padding prevents
             icon/placeholder overlap even
             if global CSS modifies inputs.
          */
          padding-top: 0 !important;
          padding-right: 14px !important;
          padding-bottom: 0 !important;
          padding-left: 46px !important;

          font-family: inherit;

          font-size: 14px;

          line-height: 48px;

          transition:
            border-color 0.18s ease,
            box-shadow 0.18s ease,
            background 0.18s ease;
        }

        .login-input::placeholder {
          color: #a4afbd;

          opacity: 1;
        }

        .login-input:hover {
          border-color: #c6d1df;

          background: #ffffff;
        }

        .login-input:focus {
          border-color: #1769d2;

          background: #ffffff;

          box-shadow:
            0 0 0 3px rgba(23, 105, 210, 0.09);
        }


        /* ================================
           FORGOT PASSWORD
        ================================= */

        .forgot-row {
          display: flex;

          justify-content: flex-end;

          margin-top: -3px;
        }

        .forgot {
          border: 0;

          padding: 4px 0;

          background: transparent;

          color: #1769d2;

          cursor: pointer;

          font-family: inherit;

          font-size: 12px;

          font-weight: 700;
        }

        .forgot:hover {
          color: #0e4f9f;

          text-decoration: underline;
        }


        /* ================================
           MESSAGE
        ================================= */

        .message {
          border-radius: 9px;

          padding: 11px 13px;

          font-size: 12px;

          line-height: 1.5;

          margin-top: 14px;
        }

        .message.error {
          background: #fff5f5;

          border: 1px solid #f3d5d5;

          color: #a63d3d;
        }

        .message.success {
          background: #f2fbf6;

          border: 1px solid #ccebd8;

          color: #28794a;
        }


        /* ================================
           SIGN IN BUTTON
        ================================= */

        .login-button {
          width: 100%;

          height: 48px;

          margin-top: 19px;

          border: none;

          border-radius: 10px;

          background: #1769d2;

          color: #ffffff;

          display: flex;

          align-items: center;

          justify-content: center;

          font-family: inherit;

          font-size: 14px;

          font-weight: 750;

          cursor: pointer;

          transition:
            background 0.18s ease,
            transform 0.18s ease,
            box-shadow 0.18s ease;

          box-shadow:
            0 7px 16px rgba(23, 105, 210, 0.17);
        }

        .login-button:hover:not(:disabled) {
          background: #125bb9;

          box-shadow:
            0 9px 20px rgba(23, 105, 210, 0.21);

          transform: translateY(-1px);
        }

        .login-button:active:not(:disabled) {
          transform: translateY(0);
        }

        .login-button:disabled {
          cursor: not-allowed;

          opacity: 0.7;
        }


        /* ================================
           AUTH STATUS
        ================================= */

        .auth-status {
          margin-top: 25px;

          padding: 10px 12px;

          border: 1px solid #e3e9f1;

          border-radius: 9px;

          background: #f8fafc;

          color: #637186;

          text-align: center;

          font-size: 11px;

          font-weight: 600;
        }

        .auth-status svg {
          color: #1769d2;
        }

        .footer-note {
          margin: 15px auto 0;

          max-width: 500px;

          color: #98a3b1;

          text-align: center;

          font-size: 10.5px;

          line-height: 1.6;
        }


        /* ================================
           TABLET
        ================================= */

        @media (max-width: 850px) {

          .login-shell {
            grid-template-columns: 1fr;

            max-width: 560px;
          }

          .login-info {
            padding: 35px 38px;

            border-right: none;

            border-bottom: 1px solid #e7edf5;
          }

          .login-info h1 {
            font-size: 28px;
          }

          .login-points {
            margin-top: 25px;
          }

          .system-summary {
            margin-top: 25px;
          }

          .login-form {
            padding: 42px 38px 38px;
          }
        }


        /* ================================
           MOBILE
        ================================= */

        @media (max-width: 520px) {

          .login-page {
            padding: 14px;

            align-items: flex-start;
          }

          .login-shell {
            margin-top: 10px;

            border-radius: 16px;
          }

          .login-info {
            padding: 30px 25px;
          }

          .login-info h1 {
            font-size: 25px;
          }

          .login-info > p {
            font-size: 13px;
          }

          .login-point {
            font-size: 13px;
          }

          .system-summary {
            display: none;
          }

          .login-form {
            padding: 34px 25px 30px;
          }

          .login-form h2 {
            font-size: 26px;
          }

          .login-input {
            padding-left: 46px !important;
          }
        }

      `}</style>


      {/* =====================================
          MAIN LOGIN SHELL
      ====================================== */}

      <div className="login-shell">


        {/* =====================================
            LEFT SIDE
        ====================================== */}

        <section className="login-info">
           <div className="brand-mark">
            NH 

          </div>
                  
          

          <h1>
            Operate the network
            <br />
            with confidence.
          </h1>

          <p>
            A controlled operations console for monitoring,
            predicting, recovering and reintegrating nodes
            in a continuously running virtual ad-hoc network.
          </p>


          <div className="login-points">

            <div className="login-point">

              <div className="login-point-icon">
                <CheckCircle2
                  size={17}
                  color="#1769d2"
                />
              </div>

              Continuous network visibility

            </div>


            <div className="login-point">

              <div className="login-point-icon">
                <CheckCircle2
                  size={17}
                  color="#1769d2"
                />
              </div>

              AI-assisted fault prediction

            </div>


            <div className="login-point">

              <div className="login-point-icon">
                <CheckCircle2
                  size={17}
                  color="#1769d2"
                />
              </div>

              Auditable recovery workflow

            </div>

          </div>


          <div className="system-summary">

            <div className="summary-item">

              <Network
                size={18}
                strokeWidth={2}
                className="summary-icon"
              />

              <div className="summary-label">
                Network
              </div>

              <div className="summary-value">
                Live monitoring
              </div>

            </div>


            <div className="summary-item">

              <Cpu
                size={18}
                strokeWidth={2}
                className="summary-icon"
              />

              <div className="summary-label">
                AI Engine
              </div>

              <div className="summary-value">
                Prediction ready
              </div>

            </div>


            <div className="summary-item">

              <Activity
                size={18}
                strokeWidth={2}
                className="summary-icon"
              />

              <div className="summary-label">
                Recovery
              </div>

              <div className="summary-value">
                Self-healing
              </div>

            </div>

          </div>

        </section>


        {/* =====================================
            RIGHT SIDE
        ====================================== */}

        <section className="login-form">


          <div className="login-brand">

            <BrainCircuit
              size={19}
              strokeWidth={2.2}
            />

            NeuroHeal Operations

          </div>


          <h2>
            Operator sign in
          </h2>


          <div className="login-subtitle">
            Authenticated access is required to enter
            the network console.
          </div>


          <form onSubmit={submit}>


            {/* EMAIL */}

            <div className="field">

              <label>
                Operator email
              </label>


              <div className="input-wrapper">

                <Mail
                  className="input-icon"
                  size={17}
                  strokeWidth={2}
                />


                <input
                  className="login-input"
                  value={email}
                  onChange={e =>
                    setEmail(e.target.value)
                  }
                  type="email"
                  placeholder="operator@networkheal.com"
                  required
                  autoComplete="email"
                />

              </div>

            </div>


            {/* PASSWORD */}

            <div className="field">

              <label>
                Password
              </label>


              <div className="input-wrapper">

                <LockKeyhole
                  className="input-icon"
                  size={17}
                  strokeWidth={2}
                />


                <input
                  className="login-input"
                  value={password}
                  onChange={e =>
                    setPassword(e.target.value)
                  }
                  type="password"
                  placeholder="Enter password"
                  required
                  autoComplete="current-password"
                />

              </div>

            </div>


            {/* FORGOT PASSWORD */}

            <div className="forgot-row">

              <button
                type="button"
                className="forgot"
                onClick={forgot}
              >
                Forgot password?
              </button>

            </div>


            {/* MESSAGE */}

            {message && (
              <div
                className={`message ${message.type}`}
              >
                {message.text}
              </div>
            )}


            {/* LOGIN BUTTON */}

            <button
              type="submit"
              className="login-button"
              disabled={loading}
            >
              {loading
                ? 'Signing in…'
                : 'Sign in securely'}
            </button>

          </form>


          {/* AUTH STATUS */}

          <div className="auth-status">

            <ShieldCheck
              size={13}
              style={{
                verticalAlign: '-2px',
                marginRight: 5,
              }}
            />

            {configured
              ? 'Firebase Authentication connected'
              : 'Development mode: Firebase configuration not detected'}

          </div>


          {/* FOOTER */}

          <div className="footer-note">

            Production deployment should set the
            VITE_FIREBASE_* values and enable the
            appropriate Firebase Authentication provider.
            Only the Operator role is exposed by this interface.

          </div>

        </section>

      </div>

    </div>
  );
}