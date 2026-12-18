import { useEffect, useState } from "react";

function getDeadlineLabel(bookingClosesAt, timeZone) {
  const date = new Date(bookingClosesAt);
  if (Number.isNaN(date.getTime())) return "Booking deadline unavailable";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }
}

function formatTimeRemaining(milliseconds) {
  const totalMinutes = Math.max(0, Math.ceil(milliseconds / 60_000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function useBookingAvailability(event) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const closesAt = new Date(event?.bookingClosesAt).getTime();
  const availableCount = Math.max(0, Number(event?.availableCount ?? (event?.capacity || 0) - (event?.reservedCount || 0)));
  const closed = !Number.isFinite(closesAt) || now >= closesAt;
  const soldOut = availableCount <= 0;
  const deadline = getDeadlineLabel(event?.bookingClosesAt, event?.timeZone);
  const closeMessage = closed
    ? `Booking closed · ${deadline}`
    : `Bookings close in ${formatTimeRemaining(closesAt - now)} · ${deadline}`;

  return {
    availableCount,
    closed,
    soldOut,
    canBook: !closed && !soldOut,
    closeMessage,
  };
}
