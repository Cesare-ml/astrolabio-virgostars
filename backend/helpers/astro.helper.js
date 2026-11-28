const LISTA_ASPETTI = [
  "congiunzione",
  "semisestile",
  "sestile",
  "quadrato",
  "trigono",
  "quinconce",
  "opposizione"
];
const NOMI_PIANETI = [
  "Moon",
  "Mercury",
  "Venus",
  "Sun",
  "Mars",
  "Jupiter",
  "Saturn",
  "Uranus",
  "Neptune",
  "Pluto",
  "Chiron",
  "osc. Apogee",
  "osc. Perigee",
  "true Node",
  "true Node Sud"
];
const GOVERNATORE_SEGNI = [
   "Mars",      // Aries
   "Venus",     // Taurus
   "Mercury",   // Gemini
   "Moon",      // Cancer
   "Sun",       // Leo
   "Mercury",   // Virgo
   "Venus",     // Libra
   "Mars",      // Scorpio
   "Jupiter",   // Sagittarius
   "Saturn",    // Capricorn
   "Saturn",    // Aquarius
   "Jupiter"    // Pisces
 ];
const NOMI_PIANETI_IT = {
 "Moon": "Luna",
 "Mercury": "Mercurio",
 "Venus": "Venere",
 "Sun": "Sole",
 "Mars": "Marte",
 "Jupiter": "Giove",
 "Saturn": "Saturno",
 "Uranus": "Urano",
 "Neptune": "Nettuno",
 "Pluto": "Plutone",
 "Chiron": "Chirone",
 "osc. Apogee": "Lilith",
 "osc. Perigee": "Perigeo Lunare",
 "true Node": "Nodo Nord",
 "true Node Sud": "Nodo Sud",
};
const SEGNI_ZODIACALI_IT = [
  'Ariete', 'Toro', 'Gemelli', 'Cancro', 'Leone', 'Vergine',
  'Bilancia', 'Scorpione', 'Sagittario', 'Capricorno', 'Acquario', 'Pesci'
];
const NOMI_ASPETTI_IT = {
  "congiunzione": "Congiunzione",
  "semisestile": "Semisestile",
  "sestile": "Sestile",
  "quadrato": "Quadratura",
  "trigono": "Trigono",
  "quinconce": "Quinconce",
  "opposizione": "Opposizione"
}

function convertFullLongitudeToSignDegree(longitude) {
  // Ensure the longitude is a valid number
  if (typeof longitude !== 'number' || isNaN(longitude)) {
      throw new Error('Invalid longitude value. It must be a number.');
  }

  var sign = Math.trunc(longitude/30);
  var deg = Math.trunc(longitude-sign*30);
  return deg;
}

/*
console.log(convertLongitudeToDMS(23.4567)); // "23° 27' 24\""
console.log(convertLongitudeToDMS(-45.6789)); // "-45° 40' 44\""
*/
function convertLongitudeToDMS(longitude) {
    // Ensure the longitude is a valid number
    if (typeof longitude !== 'number' || isNaN(longitude)) {
        throw new Error('Invalid longitude value. It must be a number.');
    }

    // Work with absolute value
    const absLongitude = Math.abs(longitude);
    const sign = longitude < 0 ? "-" : "";
    // Calculate degrees, minutes, and seconds
    const degrees = Math.floor(absLongitude);
    const minutesDecimal = (absLongitude - degrees) * 60;
    const minutes = Math.floor(minutesDecimal);
    const seconds = parseInt(((minutesDecimal - minutes) * 60)); // Two decimal places for precision

    // Format the result as a string, ensuring two digits for minutes and seconds
    const formattedDegrees = degrees.toString().padStart(2, '0');
    const formattedMinutes = minutes.toString().padStart(2, '0');
    const formattedSeconds = seconds.toString().padStart(2, '0');

    return `${sign}${formattedDegrees}° ${formattedMinutes}' ${formattedSeconds}"`;
}


function convertLongitudeToSignDegreesDMS(longitude) {
  return convertLongitudeToDMS(longitude%30);
}

function getZodiacEmoji(index) {
    const zodiacEmojis = [
        "♈️", // Aries
        "♉️", // Taurus
        "♊️", // Gemini
        "♋️", // Cancer
        "♌️", // Leo
        "♍️", // Virgo
        "♎️", // Libra
        "♏️", // Scorpio
        "♐️", // Sagittarius
        "♑️", // Capricorn
        "♒️", // Aquarius
        "♓️"  // Pisces
    ];

    // Return the corresponding emoji or an empty string if the index is invalid
    return zodiacEmojis[index] || '';
}


function getPlanetEmoji(planetName) {
    const planetColors = {
        "Moon": "⚪", // white or grey🌙
        "Mercury": "🟡", // yellow
        "Venus": "🟢", // green
        "Sun": "🔴", // red🔴☀️
        "Mars": "🟠", // orange
        "Jupiter": "🔵", // blue
        "Saturn": "🟣", // purple
        "Uranus": "🔘", // white
        "Neptune": "⚪", // white
        "Pluto": "🔘", // white
        "Chiron": "🔘", // white
        "osc. Apogee": "⚫", // black
        "osc. Perigee": "🟤", // black
        "true Node": "⚪", // gold
        "true Node Sud": "🌑", // silver
    };

    // Return the corresponding color circle emoji or a message if the planet is invalid
    return planetColors[planetName] || '';
}

function getPlanetSymbol(planetName) {
    const planetSymbols = {
        "Moon": "\u263D", // ☽
        "Mercury": "\u263F", // ☿
        "Venus": "\u200B\u2640\u200C", // ♀ (con spazio invisibile)
        "Sun": "\u2609", // ☉
        "Mars": "\u200B\u2642\u200C", // ♂ (con spazio invisibile)
        "Jupiter": "\u2643", // ♃
        "Saturn": "\u2644", // ♄
        "Uranus": "\u26E2", // ⛢
        "Neptune": "\u2646", // ♆
        "Pluto": "\u2647", // ♇
        "Chiron": "\u26B7", // ⚷
        "osc. Apogee": "L", //"\u26AC", // ⚬ (Luna Nera / Lilith)
        "osc. Perigee": "P", //"\u2298", // ⊘
        "true Node": "\u260A", // ☊
        "true Node Sud": "\u260B" // ☋
    };

    // Return the corresponding Unicode symbol or an empty string if the planet is invalid
    return planetSymbols[planetName] || '';
}


function getAspectEmoji(aspectName) {
    const aspectShapes = {
        "congiunzione": "🟢", // Circle (indicating conjunction, union)
        "semisestile": "🔸", // Small Diamond (indicating semi-sextile, minor aspect)
        "sestile": "🔯", // Large Diamond (indicating sextile, harmonious aspect)
        "quadrato": "🟧", // Square (indicating square, challenging aspect)
        "trigono": "🔺", // Triangle (indicating trine, harmonious aspect)
        "quinconce": "⬛", // Cross (indicating quincunx, adjustment aspect)
        "opposizione": "🔴", // Red Circle (indicating opposition, opposite energies)
    };

    // Return the corresponding shape or a message if the aspect is invalid
    return aspectShapes[aspectName] || '';
}

var trovaCasaPerLongitudine = (temaRender,domificazione,longitudine) => {
  const houses = temaRender.houses[domificazione].house;

  for (let c = 0; c < 12; c++) {
    const inizio = houses[c];
    const fine = houses[(c + 1) % 12];

    if (inizio <= fine) {
      // intervallo normale
      if (longitudine >= inizio && longitudine < fine) {
        return c;
      }
    } else {
      // intervallo che attraversa 0°
      if (longitudine >= inizio || longitudine < fine) {
        return c;
      }
    }
  }

  return null; // se non trovato
}

var calcolaCasa = (temaRender,domificazione,pianeta) => {
  // AS e DS non hanno direzione/casa
  if (['AS', 'DS'].includes(pianeta)) {
    return null;
  }

  let pLng = null;
  
  if (['MC', 'IC'].includes(pianeta)) {
    let asse = pianeta.toLocaleLowerCase();
    if (!temaRender.houses || !temaRender.houses[domificazione][asse]) {
      return null;
    }
    pLng = temaRender.houses[domificazione][asse] || null;
  } else {

    if (!temaRender?.planets || !temaRender.planets[pianeta]) {
      return null;
    }

    const planetData = temaRender.planets[pianeta];
    direzione = planetData.motoSinodico || null;
    pLng = planetData.longitude || null;
  }
  //console.log(pianeta, direzione, pLng);
  const casa = pLng !== null ? trovaCasaPerLongitudine(temaRender,domificazione,pLng) : null;
  return casa;
}

module.exports = {
  LISTA_ASPETTI,
  NOMI_PIANETI,
  GOVERNATORE_SEGNI,
  NOMI_PIANETI_IT,
  SEGNI_ZODIACALI_IT,
  NOMI_ASPETTI_IT,
  convertLongitudeToDMS,
  convertLongitudeToSignDegreesDMS,
  getZodiacEmoji,
  getPlanetEmoji,
  getAspectEmoji,
  getPlanetSymbol,
  convertFullLongitudeToSignDegree,

  calcolaCasa,
  trovaCasaPerLongitudine
};
