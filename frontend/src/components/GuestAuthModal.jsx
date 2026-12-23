import { useState } from "react";

export default function GuestAuthModal({ mode = "booking", totalLabel = "", onClose, onSubmit }) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const isBooking = mode === "booking";

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedEmail && !trimmedPhone) {
      setMessage("Please enter either your email address or phone number.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      await onSubmit({
        ...(trimmedEmail ? { email: trimmedEmail } : {}),
        ...(trimmedPhone ? { phone: trimmedPhone } : {}),
      });
    } catch (error) {
      setMessage(error.message || "Unable to continue. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="sheet on"
      style={{ zIndex: 30 }}
      onClick={(click) => click.target === click.currentTarget && !busy && onClose()}
    >
      <div
        className="w-full max-w-[430px] bg-card rounded-t-[28px] border-t border-line px-4 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] [animation:up_0.25s_ease]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="guestAuthTitle"
      >
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-3" aria-hidden="true" />
        <div className="flex items-start justify-end gap-3">
          <button
            className="w-8 h-8 shrink-0 rounded-full border border-line bg-[#1a1a1f] text-mute flex items-center justify-center text-[19px]"
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-2.5">
          <label className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-mute">
            Email Address
            <input
              className="field !mt-1.5 text-[13px]"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
            />
          </label>

          <div className="flex items-center gap-2.5 py-0.5" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            <span className="text-[10px] font-extrabold tracking-[0.14em] text-mute">OR</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <label className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-mute">
            Phone Number
            <input
              className="field !mt-1.5 text-[13px]"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={20}
            />
          </label>

          {message && (
            <p className="text-[12px] font-semibold text-[#ef9c91] pt-1" role="status">
              {message}
            </p>
          )}

          <button
            className="cta !mt-4 !py-3.5 !rounded-xl !text-[12px] !shadow-[3px_3px_0_var(--gold)]"
            type="submit"
            disabled={busy}
          >
            {busy
              ? "PLEASE WAIT…"
              : isBooking
                ? totalLabel
                  ? `CONTINUE & PAY ${totalLabel}`
                  : "CONTINUE TO PAY"
                : "VIEW MY PASSES"}
          </button>
        </form>
      </div>
    </div>
  );
}
