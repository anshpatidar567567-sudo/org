import { useEffect, useState } from "react";
import { formatEventDate, formatEventTime, rupees } from "../utils.js";
import { useBookingAvailability } from "../hooks/use-booking-availability.js";

const TELEGRAM_CONTACT_URL = "https://t.me/exclusiveclub69";

export default function EventModal({
  event,
  quantity,
  user,
  busy,
  onClose,
  onQuantityChange,
  ticketUnit,
  onTicketUnitChange,
  onBook,
  onOpenPrivacy,
}) {
  const [descExpanded, setDescExpanded] = useState(false);
  const {
    availableCount,
    displayAvailableCount,
    canBook,
    closeMessage,
    soldOut,
  } = useBookingAvailability(event);

  useEffect(() => {
    setDescExpanded(false);
  }, [event?._id]);

  if (!event) return null;

  const isLongDescription =
    (event.description?.length || 0) > 140 ||
    (event.description?.split("\n").length || 0) > 3;

  const personPrice =
    event.pricePerPerson ??
    (event.ticketUnit === "per_person" ? event.price : undefined);
  const couplePrice =
    event.pricePerCouple ??
    (event.ticketUnit === "per_couple" ? event.price : undefined);
  const selectedPrice = ticketUnit === "per_couple" ? couplePrice : personPrice;
  const hasPersonPrice = personPrice !== undefined && personPrice !== null;
  const hasCouplePrice = couplePrice !== undefined && couplePrice !== null;
  const maxQuantity = Math.min(event.maxPerBooking, availableCount);
  const subtotal = (selectedPrice || 0) * quantity;
  const fee = Math.round(subtotal * 0.05);
  const quantityLabel =
    ticketUnit === "per_couple"
      ? quantity > 1
        ? "couples"
        : "couple"
      : quantity > 1
        ? "passes"
        : "pass";

  const availabilityBoxClasses = !canBook
    ? soldOut
      ? "bg-gradient-to-br from-[#29251a] to-[#171613] border-[#74603a] text-[#d9c89f]"
      : "bg-gradient-to-br from-[#2b1718] to-[#171316] border-[#71383a] text-[#e5b0aa]"
    : "bg-[#0c0c0e] border-line text-mute";

  const availabilityTitleColor = !canBook
    ? soldOut
      ? "text-[#e4c87f]"
      : "text-[#ff9188]"
    : "text-gold";

  return (
    <div
      className="sheet on"
      onClick={(click) => click.target === click.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-[430px] max-h-[92dvh] flex flex-col overflow-hidden bg-card rounded-t-[28px] border-t border-line [animation:up_0.3s_ease]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="eName"
      >
        <div className="shrink-0 px-4 pt-2.5 pb-2.5 bg-card/95 backdrop-blur-md border-b border-line/70">
          <div
            className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-2.5"
            aria-hidden="true"
          />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="eName"
                className="font-serif text-[22px] leading-[1.15] text-ink tracking-[-0.01em] break-words"
              >
                {event.title}
              </h2>
              <p className="text-[11.5px] font-semibold text-gold mt-0.5 leading-snug">
                {event.category} · {event.city}
                {event.area ? ` · ${event.area}` : ""}
              </p>
            </div>
            <button
              className="w-8 h-8 shrink-0 rounded-full border border-line bg-[#1a1a1f] text-mute hover:text-ink flex items-center justify-center text-[19px] leading-none"
              type="button"
              onClick={onClose}
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
          {event.images?.[0] && (
            <div className="mb-3">
              <img
                src={event.images[0]}
                alt={event.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/9] object-cover object-center rounded-2xl border border-line/70 block"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="bg-[#0c0c0e] border border-line rounded-xl px-3 py-2.5">
              <span className="caps block text-[9px]">Date</span>
              <b className="block text-[12.5px] leading-snug mt-0.5 text-ink">
                {formatEventDate(event.startsAt, event.timeZone)}
              </b>
            </div>
            <div className="bg-[#0c0c0e] border border-line rounded-xl px-3 py-2.5">
              <span className="caps block text-[9px]">Time</span>
              <b className="block text-[12.5px] leading-snug mt-0.5 text-ink">
                {formatEventTime(event.startsAt, event.endsAt, event.timeZone)}
              </b>
            </div>
          </div>

          <div
            className={`mt-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11.5px] ${availabilityBoxClasses}`}
          >
            <b
              className={`font-extrabold leading-tight whitespace-nowrap ${availabilityTitleColor}`}
            >
              {displayAvailableCount} left out of {event.capacity}
            </b>
            <span
              className={`text-[10.5px] font-semibold leading-tight text-right whitespace-nowrap ${!canBook ? (soldOut ? "text-[#e7cfa0]" : "text-[#ffc4be]") : "text-white"}`}
            >
              {closeMessage}
            </span>
          </div>

          <div className="caps mt-3 mb-1.5 text-[9px]">
            About This Gathering
          </div>
          <div className="bg-[#0c0c0e] border border-line rounded-xl px-3 py-2.5 text-[12.5px] leading-[1.55] text-[#e2dfd7]">
            <p
              className={`whitespace-pre-line ${!descExpanded && isLongDescription ? "line-clamp-3" : ""}`}
            >
              {event.description}
            </p>
            {isLongDescription && (
              <button
                type="button"
                className="mt-1.5 text-[11px] font-bold text-gold tracking-[0.03em] hover:underline"
                onClick={() => setDescExpanded((expanded) => !expanded)}
              >
                {descExpanded ? "Show less" : "Show more"}
              </button>
            )}
          </div>

          {hasPersonPrice && hasCouplePrice && (
            <>
              <div className="caps mt-3 mb-1.5 text-[9px]">
                Choose ticket type
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  className={
                    ticketUnit === "per_person"
                      ? "rounded-xl px-2 py-2 bg-ink text-black font-extrabold text-[11px] tracking-[0.03em] border border-ink shadow-[2px_2px_0_var(--gold)] transition-transform active:translate-x-[1px] active:translate-y-[1px]"
                      : "rounded-xl px-2 py-2 bg-[#0c0c0e] text-gold font-extrabold text-[11px] tracking-[0.03em] border border-line"
                  }
                  type="button"
                  onClick={() => onTicketUnitChange("per_person")}
                >
                  Per person · {rupees(personPrice)}
                </button>
                <button
                  className={
                    ticketUnit === "per_couple"
                      ? "rounded-xl px-2 py-2 bg-ink text-black font-extrabold text-[11px] tracking-[0.03em] border border-ink shadow-[2px_2px_0_var(--gold)] transition-transform active:translate-x-[1px] active:translate-y-[1px]"
                      : "rounded-xl px-2 py-2 bg-[#0c0c0e] text-gold font-extrabold text-[11px] tracking-[0.03em] border border-line"
                  }
                  type="button"
                  onClick={() => onTicketUnitChange("per_couple")}
                >
                  Per couple · {rupees(couplePrice)}
                </button>
              </div>
            </>
          )}

          <div className="caps mt-3 mb-1.5 text-[9px]">
            {ticketUnit === "per_couple"
              ? "Number of Couples"
              : "Number of Passes"}
          </div>
          <div className="bg-[#0c0c0e] border border-line rounded-xl p-1.5 flex items-center justify-between gap-2">
            <button
              className="w-9 h-9 rounded-lg bg-[#222228] text-[18px] font-semibold flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed"
              type="button"
              aria-label="Decrease passes"
              disabled={!canBook || quantity <= 1}
              onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
            >
              −
            </button>
            <b className="text-[13px] text-ink">
              {quantity} {quantityLabel}
            </b>
            <button
              className="w-9 h-9 rounded-lg bg-[#222228] text-[18px] font-semibold flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed"
              type="button"
              aria-label="Increase passes"
              disabled={!canBook || quantity >= maxQuantity}
              onClick={() =>
                onQuantityChange(Math.min(maxQuantity, quantity + 1))
              }
            >
              +
            </button>
          </div>

          <div className="mt-2.5 bg-[#0c0c0e] border border-line rounded-xl px-3 py-2 space-y-1 text-[11px]">
            <div className="flex items-center justify-between gap-2 text-mute">
              <span>
                {ticketUnit === "per_couple" ? "Couple pass" : "Pass"} (
                {quantity} × {rupees(selectedPrice || 0)})
              </span>
              <span className="text-ink/90 font-semibold">
                {rupees(subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-mute">
              <span>Vetting &amp; platform fee (5%)</span>
              <span className="text-ink/90 font-semibold">{rupees(fee)}</span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1.5 mt-1 border-t border-dashed border-line text-ink text-[13.5px] font-extrabold">
              <span>Total</span>
              <span className="text-gold">{rupees(subtotal + fee)}</span>
            </div>
            <div className="text-[9.5px] text-mute text-right">
              LGPay online payment
            </div>
          </div>

          <button
            className={`cta !mt-3 !py-3 !rounded-xl !text-[12px] !shadow-[3px_3px_0_var(--gold)]${canBook ? "" : " cta-unavailable"}`}
            type="button"
            onClick={onBook}
            disabled={busy || !canBook}
          >
            {!canBook
              ? soldOut
                ? "SOLD OUT"
                : "BOOKING CLOSED"
              : `PAY ${rupees(subtotal + fee)} & BOOK`}
          </button>

          <p className="text-[10px] text-mute text-center mt-2 leading-snug">
            All payments are non-refundable.{" "}
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-gold underline underline-offset-2 font-semibold"
              >
                Terms &amp; Privacy
              </button>
            )}
          </p>

          <div className="mt-3 pb-[env(safe-area-inset-bottom)] flex items-center justify-between gap-2.5 rounded-xl border border-[#d9b77a35] bg-[#d9b77a0b] px-3 py-2">
            <p className="text-[10px] leading-snug text-[#c9c5bd] flex-1">
              Message us on Telegram for the
              exact venue location.
            </p>
            <a
              className="venue-info-telegram shrink-0 !min-h-[30px] !px-2.5 !py-1 !text-[9.5px]"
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
    </div>
  );
}
