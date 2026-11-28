#!/usr/bin/env node
"use strict";

const { DateTime } = require("luxon");
const readline = require("readline");

// =========================
// CONFIG STATO INTERATTIVO
// =========================
const state = {
  timezone: "Europe/Rome",
  year: 2026,
  hourFormat: 24, // 24 | 12

  views: ["dates", "times", "datetimes"],
  viewIndex: 0,
  page: 0,
  pageSize: 20,

  datePortalTypes: {
    dayMonthEqual: true,
    dayMonthMirror: true,
    fullDatePalindrome: true,
    strongDateRepetition: false,
  },

  timePortalTypes: {
    double: true,
    palindrome: true,
    tripleDoubleWithSeconds: true,
    fullPalindromeWithSeconds: true,
    includeSeconds: false,
  },
};

// =========================
// HELPERS
// =========================
function pad2(n) {
  return String(n).padStart(2, "0");
}

function clear() {
  process.stdout.write("\x1Bc");
}

function title(text) {
  return text.toUpperCase();
}

function boolText(v) {
  return v ? "ON" : "OFF";
}

function currentView() {
  return state.views[state.viewIndex];
}

function clampPage(totalItems) {
  const totalPages = Math.max(1, Math.ceil(totalItems / state.pageSize));
  if (state.page < 0) state.page = 0;
  if (state.page > totalPages - 1) state.page = totalPages - 1;
  return totalPages;
}

function paginate(items) {
  const totalPages = clampPage(items.length);
  const start = state.page * state.pageSize;
  const end = start + state.pageSize;
  return {
    items: items.slice(start, end),
    totalPages,
    totalItems: items.length,
    start,
  };
}

// =========================
// DATE PORTALS
// =========================
function formatDate(dt) {
  return dt.toFormat("dd/MM/yyyy");
}

function isDayMonthEqual(dt) {
  return dt.day === dt.month;
}

function isDayMonthMirror(dt) {
  const mm = pad2(dt.month);
  const reversed = Number(mm.split("").reverse().join(""));
  return dt.day === reversed;
}

function isFullDatePalindrome(dt) {
  const raw = `${pad2(dt.day)}${pad2(dt.month)}${dt.year}`;
  return raw === raw.split("").reverse().join("");
}

function isStrongDateRepetition(dt) {
  const dd = pad2(dt.day);
  const mm = pad2(dt.month);
  const yyyy = String(dt.year);

  return (
    dd === mm ||
    yyyy.includes(dd) ||
    yyyy.includes(mm) ||
    `${dd}${mm}` === yyyy.slice(-4)
  );
}

function classifyDatePortals(dt) {
  const matches = [];

  if (state.datePortalTypes.dayMonthEqual && isDayMonthEqual(dt)) {
    matches.push("giorno=mese");
  }

  if (state.datePortalTypes.dayMonthMirror && isDayMonthMirror(dt)) {
    matches.push("giorno↔mese");
  }

  if (state.datePortalTypes.fullDatePalindrome && isFullDatePalindrome(dt)) {
    matches.push("palindroma");
  }

  if (state.datePortalTypes.strongDateRepetition && isStrongDateRepetition(dt)) {
    matches.push("ripetizione");
  }

  return matches;
}

function generateDatePortals(year) {
  const start = DateTime.fromObject(
    { year, month: 1, day: 1 },
    { zone: state.timezone }
  ).startOf("day");

  const end = start.endOf("year");

  const result = [];
  let cursor = start;

  while (cursor <= end) {
    const matches = classifyDatePortals(cursor);
    if (matches.length > 0) {
      result.push({
        date: formatDate(cursor),
        iso: cursor.toISODate(),
        matches,
      });
    }
    cursor = cursor.plus({ days: 1 });
  }

  return result;
}

// =========================
// TIME PORTALS
// =========================
function formatHHMM(h, m) {
  return `${pad2(h)}:${pad2(m)}`;
}

function formatHHMMSS(h, m, s) {
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

function isDoubleTime(h, m) {
  return pad2(h) === pad2(m);
}

function isPalindromeTime(h, m) {
  const hh = pad2(h);
  const mm = pad2(m);
  return hh === mm.split("").reverse().join("");
}

function isTripleDoubleTime(h, m, s) {
  return pad2(h) === pad2(m) && pad2(m) === pad2(s);
}

function isFullPalindromeTime(h, m, s) {
  const raw = `${pad2(h)}${pad2(m)}${pad2(s)}`;
  return raw === raw.split("").reverse().join("");
}

function classifyMinutePortals(h, m) {
  const matches = [];

  if (state.timePortalTypes.double && isDoubleTime(h, m)) {
    matches.push("doppio");
  }

  if (state.timePortalTypes.palindrome && isPalindromeTime(h, m)) {
    matches.push("palindromo");
  }

  return matches;
}

function classifySecondPortals(h, m, s) {
  const matches = [];

  if (state.timePortalTypes.tripleDoubleWithSeconds && isTripleDoubleTime(h, m, s)) {
    matches.push("triplo-doppio");
  }

  if (state.timePortalTypes.fullPalindromeWithSeconds && isFullPalindromeTime(h, m, s)) {
    matches.push("palindromo-ss");
  }

  return matches;
}

function hourRange() {
  if (state.hourFormat === 24) {
    return { start: 0, end: 23 };
  }
  return { start: 1, end: 12 };
}

function generateTimePortals() {
  const result = [];
  const { start, end } = hourRange();

  for (let h = start; h <= end; h += 1) {
    for (let m = 0; m < 60; m += 1) {
      const minuteMatches = classifyMinutePortals(h, m);

      // I portali minuto si aggiungono UNA sola volta
      if (minuteMatches.length > 0) {
        result.push({
          time: formatHHMM(h, m),
          precision: "minute",
          matches: minuteMatches,
        });
      }

      // Se i secondi non sono attivi, basta così
      if (!state.timePortalTypes.includeSeconds) {
        continue;
      }

      // I portali secondo si aggiungono solo se i secondi partecipano davvero
      for (let s = 0; s < 60; s += 1) {
        const secondMatches = classifySecondPortals(h, m, s);

        if (secondMatches.length > 0) {
          result.push({
            time: formatHHMMSS(h, m, s),
            precision: "second",
            matches: secondMatches,
          });
        }
      }
    }
  }

  return result;
}

// =========================
// DATE + TIME PORTALS
// =========================
function generateDateTimePortals(year, maxPerDate = 12) {
  const dates = generateDatePortals(year);
  const times = generateTimePortals();

  const result = [];

  for (const d of dates) {
    let pushed = 0;
    for (const t of times) {
      result.push({
        datetime: `${d.date} ${t.time}`,
        dateMatches: d.matches,
        timeMatches: t.matches,
      });
      pushed += 1;
      if (pushed >= maxPerDate) break;
    }
  }

  return result;
}

// =========================
// RENDER
// =========================
function renderHeader() {
  console.log(title("Portal Browser"));
  console.log("==============");
  console.log("");

  console.log(`Vista:           ${currentView()}`);
  console.log(`Anno:            ${state.year}`);
  console.log(`Timezone:        ${state.timezone}`);
  console.log(`Formato ora:     ${state.hourFormat}h`);
  console.log(`Secondi:         ${boolText(state.timePortalTypes.includeSeconds)}`);
  console.log("");

  console.log("DATE");
  console.log(
    `  [1] giorno=mese:${boolText(state.datePortalTypes.dayMonthEqual)}  ` +
    `[2] giorno↔mese:${boolText(state.datePortalTypes.dayMonthMirror)}  ` +
    `[3] palindroma:${boolText(state.datePortalTypes.fullDatePalindrome)}  ` +
    `[4] ripetizione:${boolText(state.datePortalTypes.strongDateRepetition)}`
  );

  console.log("ORE");
  console.log(
    `  [5] doppio:${boolText(state.timePortalTypes.double)}  ` +
    `[6] palindromo:${boolText(state.timePortalTypes.palindrome)}  ` +
    `[7] triplo-doppio:${boolText(state.timePortalTypes.tripleDoubleWithSeconds)}  ` +
    `[8] palindromo-ss:${boolText(state.timePortalTypes.fullPalindromeWithSeconds)}  ` +
    `[s] include secondi:${boolText(state.timePortalTypes.includeSeconds)}`
  );

  console.log("");
  console.log("[←/→] cambia vista  [↑/↓] pagina  [a/z] anno +/-  [h] 12/24h  [q] esci");
  console.log("");
}

function renderDates() {
  const rows = generateDatePortals(state.year);
  const page = paginate(rows);

  console.log(title("Date portale"));
  console.log("------------");
  console.log(`Totale: ${page.totalItems}  |  Pagina: ${state.page + 1}/${page.totalPages}`);
  console.log("");

  page.items.forEach((row, i) => {
    const idx = page.start + i + 1;
    console.log(
      `${String(idx).padStart(3, " ")}. ${row.date}   ${row.matches.join(", ")}`
    );
  });
}

function renderTimes() {
  const rows = generateTimePortals();
  const page = paginate(rows);

  console.log(title("Ore portale"));
  console.log("-----------");
  console.log(`Totale: ${page.totalItems}  |  Pagina: ${state.page + 1}/${page.totalPages}`);
  console.log("");

  page.items.forEach((row, i) => {
    const idx = page.start + i + 1;
    console.log(
      `${String(idx).padStart(4, " ")}. ${row.time}   ${row.matches.join(", ")}`
    );
  });
}

function renderDateTimes() {
  const rows = generateDateTimePortals(state.year, 8);
  const page = paginate(rows);

  console.log(title("Date + ore portale"));
  console.log("------------------");
  console.log(`Totale: ${page.totalItems}  |  Pagina: ${state.page + 1}/${page.totalPages}`);
  console.log("");

  page.items.forEach((row, i) => {
    const idx = page.start + i + 1;
    console.log(
      `${String(idx).padStart(4, " ")}. ${row.datetime}`
    );
    console.log(
      `      data: ${row.dateMatches.join(", ")} | ora: ${row.timeMatches.join(", ")}`
    );
  });
}

function render() {
  clear();
  renderHeader();

  const view = currentView();
  if (view === "dates") renderDates();
  else if (view === "times") renderTimes();
  else renderDateTimes();

  console.log("");
}

// =========================
// INPUT
// =========================
function toggleDateKey(key) {
  if (key === "1") state.datePortalTypes.dayMonthEqual = !state.datePortalTypes.dayMonthEqual;
  if (key === "2") state.datePortalTypes.dayMonthMirror = !state.datePortalTypes.dayMonthMirror;
  if (key === "3") state.datePortalTypes.fullDatePalindrome = !state.datePortalTypes.fullDatePalindrome;
  if (key === "4") state.datePortalTypes.strongDateRepetition = !state.datePortalTypes.strongDateRepetition;
}

function toggleTimeKey(key) {
  if (key === "5") state.timePortalTypes.double = !state.timePortalTypes.double;
  if (key === "6") state.timePortalTypes.palindrome = !state.timePortalTypes.palindrome;
  if (key === "7") state.timePortalTypes.tripleDoubleWithSeconds = !state.timePortalTypes.tripleDoubleWithSeconds;
  if (key === "8") state.timePortalTypes.fullPalindromeWithSeconds = !state.timePortalTypes.fullPalindromeWithSeconds;
  if (key.toLowerCase() === "s") state.timePortalTypes.includeSeconds = !state.timePortalTypes.includeSeconds;
}

function handleKey(buf) {
  const s = String(buf);

  // ctrl+c
  if (buf.length === 1 && buf[0] === 3) {
    process.exit(0);
  }

  // frecce
  if (s === "\u001B[D") { // left
    state.viewIndex = (state.viewIndex - 1 + state.views.length) % state.views.length;
    state.page = 0;
    render();
    return;
  }

  if (s === "\u001B[C") { // right
    state.viewIndex = (state.viewIndex + 1) % state.views.length;
    state.page = 0;
    render();
    return;
  }

  if (s === "\u001B[A") { // up
    state.page -= 1;
    render();
    return;
  }

  if (s === "\u001B[B") { // down
    state.page += 1;
    render();
    return;
  }

  const key = s.toLowerCase();

  if (key === "q") {
    process.exit(0);
  }

  if (key === "a") {
    state.year -= 1;
    state.page = 0;
    render();
    return;
  }

  if (key === "z") {
    state.year += 1;
    state.page = 0;
    render();
    return;
  }

  if (key === "h") {
    state.hourFormat = state.hourFormat === 24 ? 12 : 24;
    state.page = 0;
    render();
    return;
  }

  toggleDateKey(key);
  toggleTimeKey(key);
  state.page = 0;
  render();
}

// =========================
// START
// =========================
function main() {
  readline.emitKeypressEvents(process.stdin);
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
  }

  process.stdin.on("data", handleKey);

  render();
}

main();