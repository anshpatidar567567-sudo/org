import { useEffect, useState } from "react";

function formatTimeRemaining(milliseconds) {
  const totalMinutes = Math.max(0, Math.ceil(milliseconds / 60_000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days) return `${days} ${days === 1 ? "day" : "days"} ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function useBookingAvailability(event) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const capacity = Number(event?.capacity || 0);
  const closesAt = new Date(event?.bookingClosesAt).getTime();
  const availableCount = Math.max(0, Number(event?.availableCount ?? capacity - (event?.reservedCount || 0)));
  const reservedOffset = Math.floor(capacity * 0.4);
  const displayAvailableCount = availableCount <= 0
    ? 0
    : Math.max(1, availableCount - reservedOffset);
  const closed = !Number.isFinite(closesAt) || now >= closesAt;
  const soldOut = availableCount <= 0;
  const closeMessage = closed
    ? "Booking closed"
    : `Bookings close in ${formatTimeRemaining(closesAt - now)}`;

  return {
    availableCount,
    displayAvailableCount,
    closed,
    soldOut,
    canBook: !closed && !soldOut,
    closeMessage,
  };
}
