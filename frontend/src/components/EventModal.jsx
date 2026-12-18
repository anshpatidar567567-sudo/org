import { formatEventDate, formatEventTime, rupees } from "../utils.js";
import { useBookingAvailability } from "../hooks/use-booking-availability.js";

const TELEGRAM_CONTACT_URL = "https://t.me/exclusiveclub69";

export default function EventModal({ event, quantity, user, busy, onClose, onQuantityChange, ticketUnit, onTicketUnitChange, onBook }) {
  const { availableCount, canBook, closeMessage, soldOut } = useBookingAvailability(event);
  if (!event) return null;

  const personPrice = event.pricePerPerson ?? (event.ticketUnit === "per_person" ? event.price : undefined);
  const couplePrice = event.pricePerCouple ?? (event.ticketUnit === "per_couple" ? event.price : undefined);
  const selectedPrice = ticketUnit === "per_couple" ? couplePrice : personPrice;
  const hasPersonPrice = personPrice !== undefined && personPrice !== null;
  const hasCouplePrice = couplePrice !== undefined && couplePrice !== null;
  const maxQuantity = Math.min(event.maxPerBooking, availableCount);
  const subtotal = (selectedPrice || 0) * quantity;
  const fee = Math.round(subtotal * 0.05);
  const quantityLabel = ticketUnit === "per_couple"
    ? (quantity > 1 ? "couples" : "couple")
    : (quantity > 1 ? "passes" : "pass");

  return (
    <div className="sheet on" onClick={(click) => click.target === click.currentTarget && onClose()}>
      <div className="panel" role="dialog" aria-modal="true" aria-labelledby="eName">
        <div className="row head">
          <h2 id="eName">{event.title}</h2>
          <button className="close" type="button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <p className="meta" style={{ color: "var(--gold)", marginTop: 4 }}>
          {event.category} · {event.city}{event.area ? ` · ${event.area}` : ""}
        </p>
        {event.images?.length > 0 && (
          <div className="event-gallery">
            {event.images.map((image, index) => (
              <img
                key={`${image}-${index}`}
                src={image}
                alt={`${event.title} image ${index + 1}`}
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ))}
          </div>
        )}
        <div className="detail-grid">
          <div className="detail-item">
            <span className="caps">Date</span>
            <b>{formatEventDate(event.startsAt, event.timeZone)}</b>
          </div>
          <div className="detail-item">
            <span className="caps">Time</span>
            <b>{formatEventTime(event.startsAt, event.endsAt, event.timeZone)}</b>
          </div>
        </div>
        <div className={`event-booking-details${!canBook ? (soldOut ? " sold-out" : " closed") : ""}`}>
          <b>{availableCount} left out of {event.capacity}</b>
          <span>{closeMessage}</span>
        </div>
        <div className="caps label">About This Gathering</div>
        <div className="desc-box">{event.description}</div>
        {hasPersonPrice && hasCouplePrice && (
          <div className="caps label">Choose ticket type</div>
        )}
        {hasPersonPrice && hasCouplePrice && (
          <div className="two">
            <button className={ticketUnit === "per_person" ? "cta small-cta" : "secondary small-cta"} type="button" onClick={() => onTicketUnitChange("per_person")}>
              Per person · {rupees(personPrice)}
            </button>
            <button className={ticketUnit === "per_couple" ? "cta small-cta" : "secondary small-cta"} type="button" onClick={() => onTicketUnitChange("per_couple")}>
              Per couple · {rupees(couplePrice)}
            </button>
          </div>
        )}
        <div className="caps label">
          {ticketUnit === "per_couple" ? "Number of Couples" : "Number of Passes"}
        </div>
        <div className="row step">
          <button
            type="button"
            aria-label="Kam passes"
            disabled={!canBook || quantity <= 1}
            onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
          >
            −
          </button>
          <b>{quantity} {quantityLabel}</b>
          <button
            type="button"
            aria-label="Zyada passes"
            disabled={!canBook || quantity >= maxQuantity}
            onClick={() => onQuantityChange(Math.min(maxQuantity, quantity + 1))}
          >
            +
          </button>
        </div>
        <div className="bill label">
          <div><span>{ticketUnit === "per_couple" ? "Couple pass" : "Pass"} ({quantity} × {rupees(selectedPrice || 0)})</span><span>{rupees(subtotal)}</span></div>
          <div><span>Vetting &amp; platform fee (5%)</span><span>{rupees(fee)}</span></div>
          <div className="total">
            <span>Total · LGPay online payment</span><span>{rupees(subtotal + fee)}</span>
          </div>
        </div>
        <button
          className={`cta${canBook ? "" : " cta-unavailable"}`}
          type="button"
          onClick={onBook}
          disabled={busy || !canBook}
        >
          {!canBook ? (soldOut ? "SOLD OUT" : "BOOKING CLOSED") : user ? "PAY WITH LGPAY" : "SIGN IN TO PAY"}
        </button>
        <p className="meta" style={{ textAlign: "center", marginTop: 14 }}>
          Booking confirm karne ke liye LGPay se online payment zaroori hai.
        </p>
        <div className="venue-info-contact">
          <p className="venue-info-note">
            After your booking is confirmed, message us on Telegram to get the exact venue location.
          </p>
          <a
            className="venue-info-telegram"
            href={TELEGRAM_CONTACT_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Contact us on Telegram"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22 2 15 22l-4-9-9-4L22 2Zm0 0L11 13" />
            </svg>
            TELEGRAM
          </a>
        </div>
      </div>
    </div>
  );
}
