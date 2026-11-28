"use strict";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatHHMM(hours, minutes) {
  return `${pad2(hours)}:${pad2(minutes)}`;
}

function to12h(hours24) {
  let h = hours24 % 12;
  if (h === 0) h = 12;
  return h;
}

function formatHHMMSS(hours, minutes, seconds) {
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

function isTripleDoubleTime(hours, minutes, seconds) {
  return pad2(hours) === pad2(minutes) && pad2(minutes) === pad2(seconds);
}

function isFullPalindromeTime(hours, minutes, seconds) {
  const raw = `${pad2(hours)}${pad2(minutes)}${pad2(seconds)}`;
  return raw === raw.split("").reverse().join("");
}

function classifyPortalWithSeconds(hours, minutes, seconds, config) {
  const results = [];

  if (config?.fullPalindromeWithSeconds && isFullPalindromeTime(hours, minutes, seconds)) {
    results.push({
      type: "full-palindrome-seconds",
      label: "Palindromico completo",
      time: formatHHMMSS(hours, minutes, seconds),
    });
  }

  if (config?.tripleDoubleWithSeconds && isTripleDoubleTime(hours, minutes, seconds)) {
    results.push({
      type: "triple-double-seconds",
      label: "Triplo doppio",
      time: formatHHMMSS(hours, minutes, seconds),
    });
  }

  return results;
}

function getTimeParts(date, hourFormat = 24) {
  const h24 = date.hour;
  const m = date.minute;
  const s = date.second;

  if (hourFormat === 24) {
    return {
      hours: h24,
      minutes: m,
      seconds: s,
      suffix: "",
    };
  }

  return {
    hours: to12h(h24),
    minutes: m,
    seconds: s,
    suffix: h24 < 12 ? "AM" : "PM",
  };
}

function isDoubleTime(hours, minutes) {
  return pad2(hours) === pad2(minutes);
}

function isPalindromeTime(hours, minutes) {
  const hh = pad2(hours);
  const mm = pad2(minutes);
  return hh === mm.split("").reverse().join("");
}

function classifyPortal(hours, minutes, mode = "both") {
  const double = isDoubleTime(hours, minutes);
  const palindrome = isPalindromeTime(hours, minutes);

  if (mode === "double") {
    if (!double) return null;
    return {
      type: "double",
      label: "Doppio",
      time: formatHHMM(hours, minutes),
    };
  }

  if (mode === "palindrome") {
    if (!palindrome) return null;
    return {
      type: "palindrome",
      label: "Palindromico",
      time: formatHHMM(hours, minutes),
    };
  }

  if (double && palindrome) {
    return {
      type: "double+palindrome",
      label: "Doppio + Palindromico",
      time: formatHHMM(hours, minutes),
    };
  }

  if (double) {
    return {
      type: "double",
      label: "Doppio",
      time: formatHHMM(hours, minutes),
    };
  }

  if (palindrome) {
    return {
      type: "palindrome",
      label: "Palindromico",
      time: formatHHMM(hours, minutes),
    };
  }

  return null;
}

function generateDailyPortals(mode = "both", hourFormat = 24) {
  const portals = [];
  const seen = new Set();

  const startHour = hourFormat === 24 ? 0 : 1;
  const endHour = hourFormat === 24 ? 23 : 12;

  for (let h = startHour; h <= endHour; h += 1) {
    for (let m = 0; m < 60; m += 1) {
      const p = classifyPortal(h, m, mode);
      if (!p) continue;

      const key = `${pad2(h)}:${pad2(m)}`;
      if (seen.has(key)) continue;
      seen.add(key);

      portals.push({
        hours: h,
        minutes: m,
        time: key,
        type: p.type,
        label: p.label,
      });
    }
  }

  portals.sort((a, b) => a.hours * 60 + a.minutes - (b.hours * 60 + b.minutes));
  return portals;
}

function findLastSecondPortal(dt, hourFormat, config) {
  const parts = getTimeParts(dt, hourFormat);
  const currentValue = parts.hours * 3600 + parts.minutes * 60 + parts.seconds;

  let last = null;

  const startHour = hourFormat === 24 ? 0 : 1;
  const endHour = hourFormat === 24 ? 23 : 12;

  for (let h = startHour; h <= endHour; h += 1) {
    for (let m = 0; m < 60; m += 1) {
      for (let s = 0; s < 60; s += 1) {
        const value = h * 3600 + m * 60 + s;
        if (value > currentValue) break;

        const matches = classifyPortalWithSeconds(h, m, s, config);
        if (matches.length > 0) {
          last = {
            hours: h,
            minutes: m,
            seconds: s,
            time: formatHHMM(h, m),
            secondSuffix: `${pad2(s)}s`,
            matches,
            primaryMatch: matches[0],
          };
        }
      }
    }
  }

  return last;
}

function findActivePortal(date, { mode = "both", hourFormat = 24, persistence = "last" }) {
  const parts = getTimeParts(date, hourFormat);

  if (persistence === "exact") {
    return classifyPortal(parts.hours, parts.minutes, mode);
  }

  const portals = generateDailyPortals(mode, hourFormat);
  const nowValue = parts.hours * 60 + parts.minutes;

  let last = null;
  for (const p of portals) {
    const value = p.hours * 60 + p.minutes;
    if (value <= nowValue) last = p;
    else break;
  }

  if (!last && portals.length) {
    last = portals[portals.length - 1];
  }

  return last;
}

module.exports = {
  pad2,
  formatHHMM,
  formatHHMMSS,
  getTimeParts,
  classifyPortal,
  classifyPortalWithSeconds,
  generateDailyPortals,
  findActivePortal,
  findLastSecondPortal
};