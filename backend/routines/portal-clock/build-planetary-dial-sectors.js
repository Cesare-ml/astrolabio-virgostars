"use strict";

function wrapIndex(index, length) {
  return ((index % length) + length) % length;
}

function normalizeDeg(deg) {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

function timeModulo12H(hhmmss) {
  const [h, m, s] = String(hhmmss).split(":").map(Number);
  const h12 = h % 12;
  return [
    String(h12).padStart(2, "0"),
    String(m || 0).padStart(2, "0"),
    String(s || 0).padStart(2, "0"),
  ].join(":");
}

function timeToSeconds(hhmmss) {
  const [h, m, s] = String(hhmmss).split(":").map(Number);
  return (h || 0) * 3600 + (m || 0) * 60 + (s || 0);
}

function getDegDaOrario(hhmmss) {
  const time12H = timeModulo12H(hhmmss);
  const seconds = timeToSeconds(time12H);
  const hours = seconds / 3600;
  const offsetBase = -90;
  return normalizeDeg(offsetBase + (360 * hours) / 12);
}

function readableTextRotation(angle) {
  let rotation = angle + 90;
  const normalized = normalizeDeg(rotation);

  if (normalized > 0 && normalized < 180) {
    rotation += 180;
  }

  return rotation;
}

function circularDistanceDeg(a, b) {
  const diff = Math.abs(normalizeDeg(a) - normalizeDeg(b));
  return Math.min(diff, 360 - diff);
}

function overlapsAny(existing, deg, minSeparationDeg) {
  return existing.some((row) => circularDistanceDeg(row.deg, deg) < minSeparationDeg);
}

function buildPlanetaryDialSectors(allHours) {
  if (!Array.isArray(allHours) || allHours.length === 0) {
    return [];
  }

  const validHours = allHours.filter(
    (row) =>
      typeof row.localShort === "string" &&
      row.localShort &&
      row.planetAsset
  );

  if (!validHours.length) {
    return [];
  }

  const currentIndex = validHours.findIndex((row) => row.isCurrent === true);
  if (currentIndex === -1) {
    return [];
  }

  const len = validHours.length;
  const MIN_SEPARATION_DEG = 12; // puoi provare 10, 12, 14

  const result = [];

  // 5 precedenti + corrente: queste le teniamo sempre
  for (let offset = 0; offset <= 0; offset += 1) {
    const row = validHours[wrapIndex(currentIndex + offset, len)];
    result.push({
      ...row,
      deg: getDegDaOrario((row.localHms || `${row.localShort}:00`)),
    });
  }

  // Aggiungi successive finché NON si accavallano con qualcosa già in finestra
  for (let offset = 1; offset <= 12; offset += 1) {
    const row = validHours[wrapIndex(currentIndex + offset, len)];
    const deg = getDegDaOrario((row.localHms || `${row.localShort}:00`));

    if (overlapsAny(result, deg, MIN_SEPARATION_DEG)) {
      break;
    }

    result.push({
      ...row,
      deg,
    });

    // sicurezza: non vogliamo più di 12 settori visibili
    if (result.length >= 12) {
      break;
    }
  }

  const sectors = result.map((row, i) => {
    const next = i + 1 < result.length ? result[i + 1] : null;

    let endDeg;
    if (next) {
      endDeg = next.deg;
      if (endDeg <= row.deg) endDeg += 360;
    } else {
      // ultimo settore: piccolo fallback, non dovrebbe esplodere
      endDeg = row.deg + 18;
    }

    const midDeg = row.deg + (endDeg - row.deg) / 2;

    return {
      ...row,
      startAngle: row.deg,
      endAngle: endDeg,
      midAngle: midDeg,
      labelAngle: row.deg,
      labelRotation: readableTextRotation(row.deg),
      labelText: row.localShort,
    };
  });

  return sectors;
}

module.exports = {
  buildPlanetaryDialSectors,
  getDegDaOrario,
};