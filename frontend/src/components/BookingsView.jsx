import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { formatEventDate, formatEventTime, rupees } from "../utils.js";
import BrandLogo from "./BrandLogo.jsx";

const TELEGRAM_CONTACT_URL = "https://t.me/exclusiveclub69";

async function getLogoPng() {
  try {
    const response = await fetch("/secret-service-mark.svg");
    if (!response.ok) return "";
    const svg = await response.text();
    const svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      const image = await new Promise((resolve, reject) => {
        const loader = new Image();
        loader.onload = () => resolve(loader);
        loader.onerror = reject;
        loader.src = svgUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 176;
      canvas.height = 176;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/png");
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  } catch {
    return "";
  }
}

export default function BookingsView({ active, user, bookings, error, onSignIn, onBrowse, onCancel, onResume, onConfirm, onNotify }) {
  const [busyId, setBusyId] = useState("");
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

      // Screen par pass ka jo size hai, wahi capture me lock karenge
      const width = passElement.offsetWidth;
      const height = passElement.offsetHeight;

      const canvas = await html2canvas(passElement, {
        scale: 3,
        useCORS: true,
        backgroundColor: null, // card ke bahar koi extra colour fill nahi hoga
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

      // PDF ka ratio canvas se lo (stretch nahi hoga), aur page ke andar fit rakho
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
          <h2>Unlock <em>your passes.</em></h2>
          <p>View your bookings and private event details.</p>
          <button className="pass-signin" type="button" onClick={onSignIn}>SIGN IN</button>
        </div>
      </section>
      </>
    );
  }

  return (
    <>
    <section className={`view${active ? " on" : ""}`} id="bookings">
      <h1>Your <em>passes.</em></h1>
      {error && <div className="notice">{error}</div>}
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
      ) : bookings.map((booking) => {
        const event = booking.eventId;
        const eventTitle = event?.title || "Event no longer available";
        const dateLine = event?.startsAt
          ? `${formatEventDate(event.startsAt, event.timeZone)} · ${formatEventTime(event.startsAt, event.endsAt, event.timeZone)}`
          : "Event details unavailable";
        return (
          <div className="ticket" key={booking._id}>
            <div className="row">
              <span className="caps" style={{ color: "var(--gold)" }}>{booking.passId}</span>
              <span className={`status status-${booking.status}`}>{booking.status}</span>
            </div>
            <h3 style={{ fontSize: 24, margin: "8px 0" }}>{eventTitle}</h3>
            <div className="meta">{event?.city || ""}{event?.area ? ` · ${event.area}` : ""}</div>
            <div className="meta" style={{ marginTop: 4 }}>{dateLine} · {booking.quantity} pass</div>
            <div className="row price">
              <span className="meta">Total · {booking.paymentStatus}</span>
              <b>{rupees(booking.totalAmount)}</b>
            </div>
            {booking.status === "confirmed" && (
              <button
                className="pass-view-button"
                type="button"
                onClick={() => setViewPass(booking)}
              >
                VIEW PASS
              </button>
            )}
            {booking.status === "pending" && booking.paymentStatus === "unpaid" && booking.lgpayOrderId && (
              <button
                className="cta small-cta"
                type="button"
                disabled={busyId === booking._id}
                onClick={() => runAction(booking._id, onResume)}
              >
                {busyId === booking._id ? "PLEASE WAIT…" : "PAY WITH LGPAY"}
              </button>
            )}
            {booking.status === "pending" && !booking.lgpayOrderId && (
              <button
                className="secondary small-cta"
                type="button"
                disabled={busyId === booking._id}
                onClick={async () => {
                  const confirmed = await onConfirm({
                    title: "Cancel request",
                    message: "Is pending booking request ko cancel karna hai?",
                    confirmLabel: "CANCEL REQUEST",
                  });
                  if (confirmed) runAction(booking._id, onCancel);
                }}
              >
                Cancel request
              </button>
            )}
          </div>
        );
      })}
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