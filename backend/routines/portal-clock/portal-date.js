"use strict";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatDateDDMMYYYY(dt) {
  return `${pad2(dt.day)}/${pad2(dt.month)}/${dt.year}`;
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


function classifyDatePortals(dt, config) {
  const results = [];

  if (config?.dayMonthEqual && isDayMonthEqual(dt)) {
    results.push({
      type: "day-month-equal",
      label: "Giorno = mese",
      date: formatDateDDMMYYYY(dt),
    });
  }

  if (config?.dayMonthMirror && isDayMonthMirror(dt)) {
    results.push({
      type: "day-month-mirror",
      label: "Giorno specchio del mese",
      date: formatDateDDMMYYYY(dt),
    });
  }

  if (config?.fullDatePalindrome && isFullDatePalindrome(dt)) {
    results.push({
      type: "full-date-palindrome",
      label: "Data palindroma completa",
      date: formatDateDDMMYYYY(dt),
    });
  }

  if (config?.strongDateRepetition && isStrongDateRepetition(dt)) {
    results.push({
      type: "strong-date-repetition",
      label: "Ripetizione forte della data",
      date: formatDateDDMMYYYY(dt),
    });
  }

  return results;
}


function findLastDatePortal(dt, config, maxLookbackDays = 366) {
  let cursor = dt.startOf("day");

  for (let i = 0; i < maxLookbackDays; i += 1) {
    const matches = classifyDatePortals(cursor, config);
    if (matches.length > 0) {
      return {
        date: formatDateDDMMYYYY(cursor),
        iso: cursor.toISODate(),
        matches,
        primaryMatch: matches[matches.length - 1],
      };
    }

    cursor = cursor.minus({ days: 1 });
  }

  return null;
}

module.exports = {
  classifyDatePortals,
  findLastDatePortal
};