import { useState } from "react";
import { eventDateTime } from "../utils.js";
import { useBookingAvailability } from "../hooks/use-booking-availability.js";

export default function EventCard({ event, onSelect, onNotify }) {
  const [shared, setShared] = useState(false);
  const { displayAvailableCount, canBook, closeMessage, soldOut } = useBookingAvailability(event);

  async function shareEvent() {
    const url = new URL(window.location.href);
    url.searchParams.set("event", event._id);

    const shareData = {
      title: event.title,
      text: `${event.title} — Secret Service`,
      url: url.toString(),
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(url.toString());
        setShared(true);
        onNotify?.("Event link copied.");
        window.setTimeout(() => setShared(false), 1800);
      }
    } catch (error) {
      if (error?.name !== "AbortError") onNotify?.("Could not share this event.");
    }
  }

  const countTextColor = !canBook
    ? soldOut
      ? "text-[#f2d78f]"
      : "text-[#ff9c94]"
    : "text-gold";

  const closeLineColor = !canBook
    ? soldOut
      ? "text-[#e7cfa0]"
      : "text-[#ffc4be]"
    : "text-white";

  return (
    <article className="event-card mb-4">
      <button
        className="event-card-main active:opacity-95"
        type="button"
        onClick={() => onSelect(event)}
      >
        <div className="art !h-auto aspect-[16/9]" style={{ "--a": event.artColorA, "--b": event.artColorB }}>
          {event.images?.[0] && (
            <img
              src={event.images[0]}
              alt={event.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="!opacity-100 !object-cover !object-center"
            />
          )}
          <span className="badge">{event.category}</span>
          <span className="city-tag">{event.city}</span>

          <div
            className="absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3.5 pt-10 pb-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[12px] font-extrabold leading-tight tracking-[0.01em] whitespace-nowrap ${countTextColor}`}>
                {displayAvailableCount} left out of {event.capacity}
              </span>
              <span className={`text-[11px] font-semibold leading-tight text-right whitespace-nowrap ${closeLineColor}`}>
                {closeMessage}
              </span>
            </div>
          </div>
        </div>

        <div className="px-4 py-3.5 text-left">
          <h3 className="font-serif text-[20px] leading-[1.18] tracking-[-0.01em] text-ink mb-1">
            {event.title}
          </h3>
          <p className="text-[12px] leading-snug text-mute">
            {event.city}{event.area ? ` · ${event.area}` : ""} · {eventDateTime(event)}
          </p>

          <div className="mt-3 pt-2.5 border-t border-[#2c2c32] flex items-center justify-end">
            <span
              className={`font-extrabold tracking-[0.09em] whitespace-nowrap ${
                canBook
                  ? "text-[11px] text-gold"
                  : soldOut
                    ? "px-2.5 py-1 rounded-full border border-[#74603a] bg-[#29251a] text-[#e4c87f] text-[10px]"
                    : "px-2.5 py-1 rounded-full border border-[#71383a] bg-[#2b1718] text-[#ff9188] text-[10px]"
              }`}
            >
              {canBook ? "VIEW & BOOK →" : soldOut ? "SOLD OUT" : "BOOKING CLOSED"}
            </span>
          </div>
        </div>
      </button>

      <button
        className="event-share-icon"
        type="button"
        aria-label={`Share ${event.title}`}
        title={shared ? "Link copied" : "Share event"}
        onClick={shareEvent}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="18" cy="5" r="2.2" />
          <circle cx="6" cy="12" r="2.2" />
          <circle cx="18" cy="19" r="2.2" />
          <path d="M8 10.9l7.8-4.7M8 13.1l7.8 4.7" />
        </svg>
      </button>
    </article>
  );
}
