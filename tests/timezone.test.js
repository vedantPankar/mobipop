import assert from "node:assert/strict";
import test from "node:test";
import {
  addDays,
  isValidDateString,
  isValidTimeZone,
  localDateToUtcInstant,
  utcInstantToLocalDate,
} from "../app/utils/timezone.js";

const iso = (date) => date.toISOString();

test("isValidTimeZone accepts IANA zones and rejects everything else", () => {
  for (const zone of ["America/New_York", "Asia/Kolkata", "UTC", "Pacific/Auckland"]) {
    assert.equal(isValidTimeZone(zone), true, zone);
  }
  for (const zone of ["", "Not/AZone", "  ", null, undefined, 5, {}]) {
    assert.equal(isValidTimeZone(zone), false, String(zone));
  }
});

test("isValidDateString only accepts real calendar dates", () => {
  for (const date of ["2026-10-10", "2024-02-29", "2026-12-31"]) {
    assert.equal(isValidDateString(date), true, date);
  }
  for (const date of ["2026-02-31", "2026-13-01", "2025-02-29", "2026-1-1", "26-10-10", "", null, 20261010]) {
    assert.equal(isValidDateString(date), false, String(date));
  }
});

test("addDays crosses month and year boundaries", () => {
  assert.equal(addDays("2026-10-10", 1), "2026-10-11");
  assert.equal(addDays("2026-10-31", 1), "2026-11-01");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("local midnight converts to the right UTC instant in several zones", () => {
  const cases = [
    ["2026-10-10", "UTC", "2026-10-10T00:00:00.000Z"],
    ["2026-10-10", "America/New_York", "2026-10-10T04:00:00.000Z"],
    ["2026-01-15", "America/New_York", "2026-01-15T05:00:00.000Z"],
    ["2026-10-10", "Asia/Kolkata", "2026-10-09T18:30:00.000Z"],
    ["2026-10-10", "Pacific/Auckland", "2026-10-09T11:00:00.000Z"],
    ["2026-10-10", "America/Los_Angeles", "2026-10-10T07:00:00.000Z"],
  ];
  for (const [date, zone, expected] of cases) {
    assert.equal(iso(localDateToUtcInstant(date, zone)), expected, `${date} ${zone}`);
  }
});

test("daylight saving change days use the correct offset at local midnight", () => {
  // US clocks fall back on 2026-11-01 at 02:00 and spring forward on 2026-03-08 at 02:00.
  assert.equal(iso(localDateToUtcInstant("2026-11-01", "America/New_York")), "2026-11-01T04:00:00.000Z");
  assert.equal(iso(localDateToUtcInstant("2026-11-02", "America/New_York")), "2026-11-02T05:00:00.000Z");
  assert.equal(iso(localDateToUtcInstant("2026-03-08", "America/New_York")), "2026-03-08T05:00:00.000Z");
  assert.equal(iso(localDateToUtcInstant("2026-03-09", "America/New_York")), "2026-03-09T04:00:00.000Z");
});

test("a local midnight that does not exist uses the first valid instant after it", () => {
  // Brazil's clocks skipped 00:00 to 01:00 on 2018-11-04 (UTC-3 to UTC-2).
  assert.equal(iso(localDateToUtcInstant("2018-11-04", "America/Sao_Paulo")), "2018-11-04T03:00:00.000Z");
});

test("a local midnight that happens twice uses the earlier instant", () => {
  // Cuba's clocks went from 01:00 back to 00:00 on 2026-11-01, so 00:00 repeats.
  const earlier = localDateToUtcInstant("2026-11-01", "America/Havana");
  assert.equal(iso(earlier), "2026-11-01T04:00:00.000Z");
});

test("round trip: the start date and a one-day campaign end date convert back unchanged", () => {
  for (const zone of ["America/New_York", "Asia/Kolkata", "Pacific/Auckland", "UTC", "America/Sao_Paulo"]) {
    for (const date of ["2026-03-08", "2026-10-10", "2026-11-01", "2026-12-31"]) {
      const startsAt = localDateToUtcInstant(date, zone);
      assert.equal(utcInstantToLocalDate(startsAt, zone), date, `${date} ${zone} start`);

      // End date is inclusive: endsAt is the next local midnight, exclusive.
      const endsAt = localDateToUtcInstant(addDays(date, 1), zone);
      assert.equal(utcInstantToLocalDate(new Date(endsAt.getTime() - 1), zone), date, `${date} ${zone} end`);
      assert.ok(endsAt > startsAt);
    }
  }
});

test("a campaign instant keeps its meaning when viewed in another zone", () => {
  const startsAt = localDateToUtcInstant("2026-10-10", "Asia/Kolkata");
  // The saved instant is fixed; only the displayed local date depends on the zone.
  assert.equal(utcInstantToLocalDate(startsAt, "Asia/Kolkata"), "2026-10-10");
  assert.equal(utcInstantToLocalDate(startsAt, "UTC"), "2026-10-09");
});

test("invalid inputs throw", () => {
  assert.throws(() => localDateToUtcInstant("2026-02-31", "UTC"), RangeError);
  assert.throws(() => localDateToUtcInstant("2026-10-10", "Not/AZone"), RangeError);
  assert.throws(() => localDateToUtcInstant("", "UTC"), RangeError);
  assert.throws(() => utcInstantToLocalDate(new Date(), "Nope"), RangeError);
});
