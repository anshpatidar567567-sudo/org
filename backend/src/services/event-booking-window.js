function getZonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
}

function localMidnightToUtc(year, month, day, timeZone) {
  const target = Date.UTC(year, month - 1, day);
  let timestamp = target;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = getZonedParts(new Date(timestamp), timeZone);
    const represented = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    const adjustment = target - represented;
    timestamp += adjustment;
    if (adjustment === 0) break;
  }
  return new Date(timestamp);
}

export function getBookingClosesAt(startsAt, timeZone = "Asia/Kolkata") {
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) throw new TypeError("Event start date is invalid.");

  const localStart = getZonedParts(start, timeZone);
  const previousDate = new Date(Date.UTC(localStart.year, localStart.month - 1, localStart.day - 1));
  return localMidnightToUtc(
    previousDate.getUTCFullYear(),
    previousDate.getUTCMonth() + 1,
    previousDate.getUTCDate(),
    timeZone,
  );
}
