import { useState } from "react";

export default function AuthModal({ mode, onClose, onToggle, onSubmit }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const registering = mode === "register";

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    if (registering && !form.elements.confirmAdult.checked) {
      setMessage("You must confirm that you are 21 or older to create an account.");
      return;
    }

    setBusy(true);
    setMessage("Please wait…");
    try {
      await onSubmit({
        email: values.get("email"),
        password: values.get("password"),
        ...(registering && {
          name: values.get("name"),
          phone: values.get("phone"),
          confirmAdult: true,
        }),
      });
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sheet on" onClick={(click) => click.target === click.currentTarget && onClose()}>
      <div className="panel" role="dialog" aria-modal="true" aria-labelledby="authTitle">
        <div className="row head">
          <h2 id="authTitle">{registering ? "Create account" : "Sign in"}</h2>
          <button className="close" type="button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <p className="meta" style={{ marginTop: 10 }}>
          {registering ? "You must be 21 or older to create an account." : "Sign in to access your account."}
        </p>
        <form onSubmit={submit}>
          {registering && (
            <>
              <label className="field-label">
                Name
                <input className="field" name="name" autoComplete="name" required minLength={2} maxLength={80} />
              </label>
              <label className="field-label">
                Phone (optional)
                <input className="field" name="phone" autoComplete="tel" maxLength={30} />
              </label>
            </>
          )}
          <label className="field-label">
            Email
            <input className="field" name="email" type="email" autoComplete="email" required maxLength={254} />
          </label>
          <label className="field-label">
            Password
            <span className="password-field">
              <input
                className="field"
                name="password"
                type={passwordVisible ? "text" : "password"}
                autoComplete={registering ? "new-password" : "current-password"}
                required
                minLength={8}
                maxLength={128}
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
          {registering && (
            <label className="adult-confirm">
              <input name="confirmAdult" type="checkbox" required />
              <span>I confirm that I am 21 or older</span>
            </label>
          )}
          <button className="cta" type="submit" disabled={busy}>
            {busy ? "PLEASE WAIT…" : registering ? "CREATE ACCOUNT" : "SIGN IN"}
          </button>
        </form>
        <button className="ghost" type="button" onClick={onToggle}>
          {registering ? "Already have an account? Sign in" : "Create a new account"}
        </button>
        <p className="meta" role="status" style={{ color: message && message !== "Please wait…" ? "#ef9c91" : "var(--gold)" }}>
          {message}
        </p>
      </div>
    </div>
  );
}
