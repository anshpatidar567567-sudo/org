import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { formatEventDate, formatEventTime, rupees } from "../utils.js";
import BrandLogo from "./BrandLogo.jsx";

const TELEGRAM_CONTACT_URL = "https://t.me/exclusiveclub69";

export default function BookingsView({ active, user, bookings, error, onSignIn, onBrowse, onCancel, onResume, onConfirm, onNotify }) {
  const [busyId, setBusyId] = useState("");
  const [filter, setFilter] = useState("all");
  const [viewPass, setViewPass] = useState(null);
  const [qrImage, setQrImage] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!viewPass) {
      setQrImage("");
      return;
    }

    QRCode.toDataURL(viewPass.passId, {
      width: 360,
      margin: 1,
      color: { dark: "#111113", light: "#f7f3ea" },
    }).then(setQrImage).catch(() => setQrImage(""));
  }, [viewPass]);

  useEffect(() => {
    if (!viewPass) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setViewPass(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [viewPass]);

  async function downloadPass(pass) {
    setDownloading(true);
    try {
      const passElement = document.querySelector(".digital-pass");
      if (!passElement) throw new Error("Pass preview is not available.");
      await document.fonts?.ready;

      // Lock the on-screen pass dimensions during capture
      const width = passElement.offsetWidth;
      const height = passElement.offsetHeight;

      const canvas = await html2canvas(passElement, {
        scale: 3,
        useCORS: true,
        backgroundColor: null, // keep background transparent outside the card
        logging: false,
        onclone: (_clonedDocument, clonedPass) => {
          Object.assign(clonedPass.style, {
            boxSizing: "border-box",
            width: `${width}px`,
            minWidth: `${width}px`,
            maxWidth: `${width}px`,
            height: `${height}px`,
            maxHeight: "none",
            margin: "0",
            transform: "none",
            animation: "none",
          });
        },
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });
      pdf.setFillColor(15, 15, 17);
      pdf.rect(0, 0, 210, 297, "F");

      // Keep PDF aspect ratio from the canvas so it does not stretch
      const ratio = canvas.height / canvas.width;
      const passWidth = Math.min(170, 277 / ratio);
      const passHeight = passWidth * ratio;
      const passX = (210 - passWidth) / 2;
      const passY = (297 - passHeight) / 2;
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", passX, passY, passWidth, passHeight, undefined, "FAST");

      const safeId = pass.passId.replace(/[^a-z0-9-]/gi, "-");
      pdf.save(`${safeId}-pass.pdf`);
    } catch (error) {
      onNotify(error.message || "Could not download the pass.");
    } finally {
      setDownloading(false);
    }
  }

  async function runAction(id, action) {
    setBusyId(id);
    try {
      await action(id);
    } catch (error) {
      onNotify(error.message);
    } finally {
      setBusyId("");
    }
  }

  if (!user) {
    return (
      <>
      <section className={`view${active ? " on" : ""}`} id="bookings">
        <h1>Your <em>passes.</em></h1>
        {error && <div className="notice">{error}</div>}
        <div className="pass-empty">
          <div className="pass-empty-icon" aria-hidden="true">
            <span />
          </div>
          <p className="caps pass-empty-label">Member access</p>
          <h2>Find <em>your passes.</em></h2>
          <p>Enter your email or phone number to view your booked passes.</p>
          <button className="pass-signin" type="button" onClick={onSignIn}>FIND MY PASSES</button>
        </div>
      </section>
      </>
    );
  }

  const visibleBookings = filter === "all"
    ? bookings
    : bookings.filter((booking) => booking.status === filter);

  return (
    <>
    <section className={`view${active ? " on" : ""}`} id="bookings">
      <div className="flex items-end justify-between gap-2">
        <h1>Your <em>passes.</em></h1>
        {bookings.length > 0 && (
          <span className="shrink-0 mb-3 rounded-full border border-line bg-card px-2.5 py-1 text-[10.5px] font-bold text-gold">
            {bookings.length} {bookings.length === 1 ? "pass" : "passes"}
          </span>
        )}
      </div>
      {error && <div className="notice">{error}</div>}
      {bookings.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto mb-3 pb-0.5 [scrollbar-width:none]">
          {["all", "confirmed", "pending", "failed"].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[10.5px] font-extrabold capitalize transition-colors ${
                filter === status
                  ? "border-ink bg-ink text-black"
                  : "border-line bg-card text-mute"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      )}
      {!bookings.length ? (
        <div className="pass-empty">
          <div className="pass-empty-icon pass-empty-icon-empty" aria-hidden="true">
            <span />
          </div>
          <p className="caps pass-empty-label">No passes yet</p>
          <h2>Discover <em>your first event.</em></h2>
          <p>Explore events and request your pass.</p>
          <button className="pass-signin" type="button" onClick={onBrowse}>EXPLORE EVENTS</button>
        </div>
      ) : !visibleBookings.length ? (
        <div className="rounded-2xl border border-line bg-card py-10 px-4 text-center text-[12.5px] text-mute mt-3">
          No passes found for this filter.
        </div>
      ) : (
        <div className="space-y-3 mt-2">
          {visibleBookings.map((booking) => {
            const event = booking.eventId;
            const eventTitle = event?.title || "Event no longer available";
            const dateLine = event?.startsAt
              ? `${formatEventDate(event.startsAt, event.timeZone)} · ${formatEventTime(event.startsAt, event.endsAt, event.timeZone)}`
              : "Event details unavailable";
            const qtyLabel = `${booking.quantity} ${booking.quantity > 1 ? "passes" : "pass"}`;
            return (
              <article className="rounded-2xl border border-line bg-card p-4 space-y-2.5" key={booking._id}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold tracking-[0.04em] text-gold whitespace-nowrap">
                    {booking.passId}
                  </span>
                  <span className={`status status-${booking.status}`}>{booking.status}</span>
                </div>

                <div>
                  <h3 className="font-serif text-[21px] leading-[1.16] text-ink">
                    {eventTitle}
                  </h3>
                  {(event?.city || event?.area) && (
                    <div className="text-[12px] text-mute mt-1">
                      {event?.city || ""}{event?.area ? ` · ${event.area}` : ""}
                    </div>
                  )}
                  <div className="text-[11.5px] text-mute/90 mt-0.5">
                    {dateLine} · {qtyLabel}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-line/80">
                  <span className="text-[11.5px] text-mute">
                    Total · <span className="uppercase font-bold text-ink/80">{booking.paymentStatus}</span>
                  </span>
                  <b className="text-[16px] text-gold">{rupees(booking.totalAmount)}</b>
                </div>

                {booking.status === "confirmed" && (
                  <button
                    className="w-full h-10 rounded-xl border border-gold/45 bg-gold/12 text-gold text-[10.5px] font-extrabold tracking-[0.12em] hover:bg-gold/20 transition-colors"
                    type="button"
                    onClick={() => setViewPass(booking)}
                  >
                    VIEW QR PASS →
                  </button>
                )}
                {booking.status === "pending" && booking.paymentStatus === "unpaid" && (booking.lgpayOrderId || booking.razorpayOrderId) && (
                  <button
                    className="cta !mt-0 !py-2.5 !rounded-xl !text-[11.5px] !shadow-[3px_3px_0_var(--gold)]"
                    type="button"
                    disabled={busyId === booking._id}
                    onClick={() => runAction(booking._id, onResume)}
                  >
                    {busyId === booking._id ? "PLEASE WAIT…" : `PAY ${rupees(booking.totalAmount)} & BOOK`}
                  </button>
                )}
                {booking.status === "pending" && !booking.lgpayOrderId && !booking.razorpayOrderId && (
                  <button
                    className="w-full rounded-xl border border-[#703e3e] bg-[#2a1818] py-2 text-[11px] font-extrabold text-[#ef9c91]"
                    type="button"
                    disabled={busyId === booking._id}
                    onClick={async () => {
                      const confirmed = await onConfirm({
                        title: "Cancel request",
                        message: "Cancel this pending booking request?",
                        confirmLabel: "CANCEL REQUEST",
                      });
                      if (confirmed) runAction(booking._id, onCancel);
                    }}
                  >
                    Cancel request
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
    {viewPass && (
      <div className="pass-modal-backdrop" role="presentation" onMouseDown={(event) => {
        if (event.target === event.currentTarget) setViewPass(null);
      }}>
        <div className="pass-modal" role="dialog" aria-modal="true" aria-label="Event pass">
          <button className="pass-modal-close" type="button" aria-label="Close pass" onClick={() => setViewPass(null)}>×</button>
          <article className="digital-pass">
            <div className="digital-pass-head">
              <BrandLogo />
              <span>{viewPass.passId}</span>
            </div>
            <h2>{viewPass.eventId?.title || "Event"}</h2>
            <p className="digital-pass-type">
              {viewPass.quantity} {viewPass.quantity === 1 ? "Guest" : "Guests"}
            </p>
            <div className="digital-pass-grid">
              <div>
                <span>DATE</span>
                <b>{viewPass.eventId?.startsAt ? formatEventDate(viewPass.eventId.startsAt, viewPass.eventId.timeZone) : "Unavailable"}</b>
              </div>
              <div>
                <span>TIME</span>
                <b>{viewPass.eventId?.startsAt ? formatEventTime(viewPass.eventId.startsAt, viewPass.eventId.endsAt, viewPass.eventId.timeZone) : "Unavailable"}</b>
              </div>
            </div>
            <div className="digital-pass-location">
              <span>CITY &amp; AREA</span>
              <b>{[viewPass.eventId?.city, viewPass.eventId?.area].filter(Boolean).join(" · ") || "Location unavailable"}</b>
            </div>
            <div className="digital-pass-qr">
              {qrImage ? <img src={qrImage} alt={`QR code for ${viewPass.passId}`} /> : <div className="digital-pass-qr-loading">Generating QR…</div>}
              <span>{viewPass.passId}</span>
              <small>Present this pass at the venue entrance.</small>
            </div>
          </article>
          <p className="pass-telegram-label">Message us on Telegram to get your exact venue location.</p>
          <a
            className="pass-telegram"
            href={TELEGRAM_CONTACT_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22 2 15 22l-4-9-9-4L22 2Zm0 0L11 13" />
            </svg>
            GET EXACT VENUE ON TELEGRAM
          </a>
          <button
            className="pass-download"
            type="button"
            disabled={downloading || !qrImage}
            onClick={() => downloadPass(viewPass)}
          >
            {downloading ? "DOWNLOADING…" : "DOWNLOAD PDF"}
          </button>
        </div>
      </div>
    )}
    </>
  );
}