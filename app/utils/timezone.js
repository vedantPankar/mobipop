// Time zone helpers built on Intl only (no dependencies).
//
// Campaign dates are chosen by the merchant as calendar dates in the store's
// time zone and stored as UTC instants, so the server's own time zone never
// matters.

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86400000;

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== "string" || timeZone.trim() === "") {
    return false;
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

// True only for real calendar dates in YYYY-MM-DD ("2026-02-31" is rejected).
export function isValidDateString(value) {
  const match = typeof value === "string" ? DATE_PATTERN.exec(value) : null;

  if (!match) {
    return false;
  }

  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function addDays(dateString, days) {
  const [year, month, day] = dateString.split("-").map(Number);

  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

// The zone's offset from UTC in milliseconds at a UTC instant.
function offsetMs(timeZone, utcMs) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
    .formatToParts(new Date(utcMs))
    .reduce((accumulator, part) => {
      accumulator[part.type] = part.value;
      return accumulator;
    }, {});

  return (
    Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    ) - utcMs
  );
}

// The UTC instant of 00:00:00 on `dateString` in `timeZone`.
//
// Daylight saving edge cases: if that local midnight does not exist (the clocks
// skip it) the first valid instant after it is used; if it happens twice the
// earlier one is used. Throws for an invalid date or time zone.
export function localDateToUtcInstant(dateString, timeZone) {
  if (!isValidDateString(dateString)) {
    throw new RangeError("Invalid date");
  }

  if (!isValidTimeZone(timeZone)) {
    throw new RangeError("Invalid time zone");
  }

  const [year, month, day] = dateString.split("-").map(Number);
  const guess = Date.UTC(year, month - 1, day);

  // Offsets just before and after any change that could happen on this day.
  const offsets = [
    ...new Set([offsetMs(timeZone, guess - DAY_MS), offsetMs(timeZone, guess + DAY_MS)]),
  ];
  const candidates = offsets.map((offset) => ({ offset, instant: guess - offset }));
  const valid = candidates.filter(
    ({ offset, instant }) => offsetMs(timeZone, instant) === offset,
  );

  const chosen = valid.length > 0
    ? Math.min(...valid.map(({ instant }) => instant))
    : Math.max(...candidates.map(({ instant }) => instant));

  return new Date(chosen);
}

// The calendar date (YYYY-MM-DD) of a UTC instant as seen in `timeZone`.
export function utcInstantToLocalDate(instant, timeZone) {
  if (!isValidTimeZone(timeZone)) {
    throw new RangeError("Invalid time zone");
  }

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date(instant))
    .reduce((accumulator, part) => {
      accumulator[part.type] = part.value;
      return accumulator;
    }, {});

  return `${parts.year}-${parts.month}-${parts.day}`;
}
