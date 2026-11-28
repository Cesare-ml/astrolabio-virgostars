// src/app/shared/astrology-utils.ts
export const SEGNI_ZODIACALI = [
  { id: 0, nome: "Ariete", icona: "aries", governatore_id: "Mars" },
  { id: 1, nome: "Toro", icona: "taurus", governatore_id: "Venus" },
  { id: 2, nome: "Gemelli", icona: "gemini", governatore_id: "Mercury" },
  { id: 3, nome: "Cancro", icona: "cancer", governatore_id: "Moon" },
  { id: 4, nome: "Leone", icona: "leo", governatore_id: "Sun" },
  { id: 5, nome: "Vergine", icona: "virgo", governatore_id: "Mercury" },
  { id: 6, nome: "Bilancia", icona: "libra", governatore_id: "Venus" },
  { id: 7, nome: "Scorpione", icona: "scorpio", governatore_id: "Mars" },
  { id: 8, nome: "Sagittario", icona: "sagittarius", governatore_id: "Jupiter" },
  { id: 9, nome: "Capricorno", icona: "capricorn", governatore_id: "Saturn" },
  { id: 10, nome: "Acquario", icona: "aquarius", governatore_id: "Saturn" },
  { id: 11, nome: "Pesci", icona: "pisces", governatore_id: "Jupiter" }
];


export const ELEMENTI_CELESTI: Record<string, { nome: string; icona: string; slug: string }> = {
  AS: { nome: 'Ascendente', icona: 'AS', slug: 'ascendente' },
  DS: { nome: 'Discendente', icona: 'DS', slug: 'discendente' },
  MC: { nome: 'Medio Cielo', icona: 'MC', slug: 'medio-cielo' },
  IC: { nome: 'Fondo Cielo', icona: 'IC', slug: 'fondo-cielo' },
  Sun: { nome: 'Sole', icona: 'sun', slug: 'sole' },
  Moon: { nome: 'Luna', icona: 'moon', slug: 'luna' },
  Mercury: { nome: 'Mercurio', icona: 'mercury', slug: 'mercurio' },
  Venus: { nome: 'Venere', icona: 'venus', slug: 'venere' },
  Mars: { nome: 'Marte', icona: 'mars', slug: 'marte' },
  Jupiter: { nome: 'Giove', icona: 'jupiter', slug: 'giove' },
  Saturn: { nome: 'Saturno', icona: 'saturn', slug: 'saturno' },
  Uranus: { nome: 'Urano', icona: 'uranus', slug: 'urano' },
  Neptune: { nome: 'Nettuno', icona: 'neptune', slug: 'nettuno' },
  Pluto: { nome: 'Plutone', icona: 'pluto', slug: 'plutone' },
  Chiron: { nome: 'Chirone', icona: 'chiron', slug: 'chirone' },

  'mean Apogee': { nome: 'Lilith (medio)', icona: 'mean-apogee', slug: 'lilith-medio' },
  'mean Perigee': { nome: 'Perigeo (medio)', icona: 'mean-perigee', slug: 'perigeo-medio' },
  'osc. Apogee': { nome: 'Lilith', icona: 'osc-apogee', slug: 'lilith' },
  'osc. Perigee': { nome: 'Perigeo', icona: 'osc-perigee', slug: 'perigeo' },

  'true Node': { nome: 'Nodo Nord', icona: 'true-node', slug: 'nodo-nord' },
  'true Node Nord': { nome: 'Nodo Nord', icona: 'true-node', slug: 'nodo-nord' },
  'true Node Sud': { nome: 'Nodo Sud', icona: 'true-node-sud', slug: 'nodo-sud' },
  'mean Node Nord': { nome: 'Nodo Nord (medio)', icona: 'mean-node-nord', slug: 'nodo-nord-medio' },
  'mean Node Sud': { nome: 'Nodo Sud (medio)', icona: 'mean-node-sud', slug: 'nodo-sud-medio' }
};


// Calcola segno da gradi (0–360)
export function getSegnoDaGradi(degrees: number) {
  const index = Math.floor(degrees / 30) % 12;
  return SEGNI_ZODIACALI[index];
}

// Ritorna segno da numero 0–11
export function getSegnoDaIndice(index: number) {
  return SEGNI_ZODIACALI[index];
}
