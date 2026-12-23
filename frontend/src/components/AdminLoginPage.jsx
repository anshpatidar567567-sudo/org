import { useState } from "react";
import BrandLogo from "./BrandLogo.jsx";

export default function AdminLoginPage({ onSubmit, onBack }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await onSubmit({ email: email.trim(), password });
    } catch (error) {
      setMessage(error.message || "Unable to sign in. Please check your credentials.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-[100dvh] w-full bg-bg flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-[390px] rounded-3xl border border-[#3a3530] bg-gradient-to-br from-[#19181d] to-[#101012] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        <div className="flex justify-center mb-5">
          <BrandLogo />
        </div>

        <div className="text-center mb-5">
          <span className="caps text-[9px] text-gold">Restricted Access</span>
          <h1 className="font-serif text-[28px] leading-[1.15] text-ink mt-1">
            Admin <em className="text-gold font-normal italic">login.</em>
          </h1>
          <p className="text-[12px] text-mute mt-1.5">
            Sign in with your administrator credentials.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-mute">
            Email
            <input
              className="field !mt-1.5 text-[13px]"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-mute">
            Password
            <span className="password-field">
              <input
                className="field !mt-1.5 text-[13px]"
                type={passwordVisible ? "text" : "password"}
                autoComplete="current-password"
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                className="password-toggle"
                type="button"
                aria-label={passwordVisible ? "Hide password" : "Show password"}
                onClick={() => setPasswordVisible((visible) => !visible)}
              >
                {passwordVisible ? "HIDE" : "SHOW"}
              </button>
            </span>
          </label>

          {message && (
            <p className="text-[12px] font-semibold text-[#ef9c91]" role="status">
              {message}
            </p>
          )}

          <button
            className="cta !mt-4 !py-3.5 !rounded-xl !text-[12px] !shadow-[3px_3px_0_var(--gold)]"
            type="submit"
            disabled={busy}
          >
            {busy ? "SIGNING IN…" : "SIGN IN TO ADMIN"}
          </button>
        </form>

        <button
          type="button"
          onClick={onBack}
          className="w-full mt-4 py-2 text-[12px] font-semibold text-mute hover:text-gold transition-colors"
        >
          ← Back to events
        </button>
      </div>
    </main>
  );
}
