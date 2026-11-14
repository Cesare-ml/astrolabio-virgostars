function buildTemaResponse(temaRow) {
  // Crea l'oggetto Citta
  const citta = new Citta();
  citta._id = temaRow.citta_id.toString();  // Usato l'id anziché _ObjId
  citta.citta = temaRow.citta;
  citta.lat = parseFloat(temaRow.lat);
  citta.lng = parseFloat(temaRow.lng);
  citta.stato = temaRow.nome;
  citta.iso2 = temaRow.iso2;
  citta.regione = temaRow.regione;
  citta.tz = temaRow.tz;
  citta.tz_offs = temaRow.tz_offs;

  // Crea l'oggetto Posizione
  const posizione = new Posizione();
  posizione._id_posizione = temaRow.posizione_id.toString();
  posizione.posizione = citta;
  posizione.posizioneManuale = {
    lat: temaRow.lat_manuale ? parseFloat(temaRow.lat_manuale) : undefined,
    lng: temaRow.lng_manuale ? parseFloat(temaRow.lng_manuale) : undefined,
    tz: temaRow.tz_manuale || undefined
  };
  posizione.usaPosizioneManuale = temaRow.usa_posizione_manuale;

  // Crea l'oggetto Tema
  const tema = new Tema();
  tema._id = temaRow.tema_id.toString();
  tema.nome = temaRow.nome;
  tema.data = temaRow.data.toISOString().split('T')[0]; // Data in formato aaaa-mm-dd
  tema.ora = temaRow.ora;
  tema.orariosconosciuto = temaRow.orariosconosciuto;
  tema.imgNome = temaRow.img_nome;
  tema._id_utente = temaRow.user_id.toString();
  tema.gruppi = temaRow.gruppi;
  tema.note = temaRow.note;
  tema.posizione = posizione;

  return tema;
}

module.exports = { buildTemaResponse };
