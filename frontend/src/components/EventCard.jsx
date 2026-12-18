import { useState } from "react";
import { eventDateTime, rupees } from "../utils.js";
import { useBookingAvailability } from "../hooks/use-booking-availability.js";

export default function EventCard({ event, onSelect, onNotify }) {
  const [shared, setShared] = useState(false);
  const { availableCount, canBook, closeMessage, soldOut } = useBookingAvailability(event);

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

  const personPrice = event.pricePerPerson ?? (event.ticketUnit === "per_person" ? event.price : undefined);
  const couplePrice = event.pricePerCouple ?? (event.ticketUnit === "per_couple" ? event.price : undefined);
  const priceLabel = personPrice !== undefined && couplePrice !== undefined
    ? `${rupees(personPrice)} person · ${rupees(couplePrice)} couple`
    : personPrice !== undefined
      ? `${rupees(personPrice)} per person`
      : couplePrice !== undefined
        ? `${rupees(couplePrice)} per couple`
        : rupees(event.price);

  return (
    <article className="event-card">
      <button className="event-card-main" type="button" onClick={() => onSelect(event)}>
        <div className="art" style={{ "--a": event.artColorA, "--b": event.artColorB }}>
          {event.images?.[0] && (
            <img src={event.images[0]} alt="" loading="lazy" referrerPolicy="no-referrer" />
          )}
          <span className="badge">{event.category}</span>
          <span className="city-tag">{event.city}</span>
        </div>
        <div className="info">
          <h3>{event.title}</h3>
          <div className="meta">{event.city}{event.area ? ` · ${event.area}` : ""} · {eventDateTime(event)}</div>
          <div className={`event-availability${!canBook ? (soldOut ? " sold-out" : " closed") : ""}`}>
            <span>{availableCount} left out of {event.capacity}</span>
            <span>{closeMessage}</span>
          </div>
          <p className="desc-preview">{event.description}</p>
          <div className="row price">
            <div>
              <b>{priceLabel}</b>
            </div>
            <span className={`go${canBook ? "" : soldOut ? " sold-out" : " closed"}`}>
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
