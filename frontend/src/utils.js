export const PAYMENT_WINDOW_MS = 30_000;

export const rupees = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;

export function formatEventDate(date, timeZone) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Date to be announced";
  const options = { weekday: "short", day: "numeric", month: "short", year: "numeric" };
  try {
    return new Intl.DateTimeFormat("en-IN", { ...options, timeZone }).format(value);
  } catch {
    return new Intl.DateTimeFormat("en-IN", options).format(value);
  }
}

export function formatEventTime(start, end, timeZone) {
  const options = { hour: "numeric", minute: "2-digit" };
  try {
    const formatter = new Intl.DateTimeFormat("en-IN", { ...options, timeZone });
    return `${formatter.format(new Date(start))} – ${formatter.format(new Date(end))}`;
  } catch {
    const formatter = new Intl.DateTimeFormat("en-IN", options);
    return `${formatter.format(new Date(start))} – ${formatter.format(new Date(end))}`;
  }
}

export function eventDateTime(event) {
  return `${formatEventDate(event.startsAt, event.timeZone)} · ${formatEventTime(event.startsAt, event.endsAt, event.timeZone)}`;
}

export function dateTimeLocalValue(value) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}
