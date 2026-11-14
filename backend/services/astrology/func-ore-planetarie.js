var path = require('path');

var {getPianetiCase,pianetiIDNome,nomeToIDElementoCeleste,getDataoraRivoluzioneSolare,getAscendenze} = require('./func.js');
var swisseph = require ('swisseph');

var moment = require('moment');

var pianetiGiorniSett = [
  'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Sun'
];

var seqCaldaica = [
  'Moon', 'Mercury', 'Venus', 'Sun', 'Mars', 'Jupiter', 'Saturn'
]

function calcoloAlbaOTramonto(m_datetime,long,lat,flagAlbaOTramonto) {
  var anno = m_datetime.year();
  var mese = m_datetime.month() + 1;
  var giorno = m_datetime.date();
  var ora = m_datetime.hours()  + m_datetime.minutes()/60;


  //swisseph.swe_set_ephe_path (process.env.ASTRODIENST_EPHE_PATH);
  // Julian day
  var juldayUt = swisseph.swe_julday (anno, mese, giorno, ora, swisseph.SE_GREG_CAL);

  var r = swisseph.swe_rise_trans(
    juldayUt,
    swisseph.SE_SUN,
    "",
    swisseph.SEFLG_SWIEPH,
    flagAlbaOTramonto,
    long,
    lat,
    0,
    0,
    0
  );

  var julianRev = swisseph.swe_revjul(r.transitTime, swisseph.SE_GREG_CAL);

  var dataora = moment().set({
    'year': julianRev.year,
    'month': julianRev.month - 1,
    'date': julianRev.day,
    'hour': julianRev.hour,
    'minute': (julianRev.hour*60)%60,
    'second': (julianRev.hour*60*60)%60,
  });

  return dataora.format('YYYY-MM-DD HH:mm:ss');
}

function calcoloOrePlanetarie(datetime,long,lat) {
  // ##################
  // ## ELABORAZIONE ##
  // ##################

  //swisseph.swe_set_ephe_path (process.env.ASTRODIENST_EPHE_PATH);


  // ##############################################
  // ## CALCOLO ALBA, ALBA SUCCESSIVA e TRAMONTO ##
  // ##############################################
  var m_datetimeIter = moment(datetime);

  var dataoraAlba = "";
  var dataoraAlbaSucc = "";
  var dataoraTramonto = "";

  do {
    dataoraAlba = calcoloAlbaOTramonto(m_datetimeIter,long,lat,swisseph.SE_CALC_RISE);
    m_datetimeIter.add(-1,'days');
  } while(datetime < dataoraAlba);

  do {
    dataoraAlbaSucc = calcoloAlbaOTramonto(m_datetimeIter,long,lat,swisseph.SE_CALC_RISE);
    m_datetimeIter.add(1,'days');
  } while(dataoraAlba >= dataoraAlbaSucc);

  var m_datetimeAlba = moment(dataoraAlba);
  dataoraTramonto = calcoloAlbaOTramonto(m_datetimeAlba,long,lat,swisseph.SE_CALC_SET);

  // ##############################################
  // ## CALCOLO ALBA, ALBA SUCCESSIVA e TRAMONTO ##
  // ##############################################

  var pianetaDelGiorno = pianetiGiorniSett[(m_datetimeAlba.format('d')-1+7)%7];
  var pianetaDelGiornoIndex = seqCaldaica.indexOf(pianetaDelGiorno);

  var dhDiurne = [];
  var albaTramontoDiff = moment(dataoraTramonto).diff(moment(dataoraAlba), 'seconds');
  for(var i=0; i<12; i++) {
    var dh =
      moment(dataoraAlba)
      .add(albaTramontoDiff*i/12, 'seconds')
      .format('YYYY-MM-DD HH:mm:ss')
    ;

    dhDiurne.push({
      dataora: dh,
      pianeta: seqCaldaica[(pianetaDelGiornoIndex -i  +14)%7]
    });
  }

  var dhNotturne = [];
  var tramontoAlbaDiff = moment(dataoraAlbaSucc).diff(moment(dataoraTramonto), 'seconds');
  for(var i=0; i<12; i++) {
    var dh =
      moment(dataoraTramonto)
      .add(tramontoAlbaDiff*i/12, 'seconds')
      .format('YYYY-MM-DD HH:mm:ss')
    ;

    dhNotturne.push({
      dataora: dh,
      pianeta: seqCaldaica[(pianetaDelGiornoIndex -i - 12 +28)%7]
    });
  }

  return {
    dataora: datetime,
    long: long,
    lat: lat,
    alba: dataoraAlba,
    tramonto: dataoraTramonto,
    albaSucc: dataoraAlbaSucc,

    dh: {
      diurnaSecondi: albaTramontoDiff,
      diurne: dhDiurne,
      notturnaSecondi: tramontoAlbaDiff,
      notturne: dhNotturne
    }
  };
}

function calcoloOraPlanetariaCorrente(datetime,long,lat) {

  var orePlanetarie = calcoloOrePlanetarie(datetime,long,lat);

  datetime_m = moment.utc(datetime);
  //console.log(datetime,datetime_m,orePlanetarie);

  var dayRef = 'notturne';
  if(datetime_m.isBefore( moment(orePlanetarie.tramonto) )) {
    dayRef = 'diurne';
  }
  //console.log(dayRef);
  var pianeta;
  var i;
  for(i=1; i<orePlanetarie.dh[dayRef].length; i++) {
    //console.log(i,orePlanetarie.dh[dayRef].length);
    //console.log(moment.utc(orePlanetarie.dh[dayRef][i].dataora));
    if(datetime_m.isBefore(moment.utc(orePlanetarie.dh[dayRef][i].dataora))) {
      pianeta = orePlanetarie.dh[dayRef][i-1].pianeta;
      break;
    }
  }
  if(i==orePlanetarie.dh[dayRef].length) {
    pianeta = orePlanetarie.dh[dayRef][i-1].pianeta;
  }

  return pianeta;
}

module.exports = {
  calcoloOrePlanetarie,
  calcoloOraPlanetariaCorrente,
  calcoloAlbaOTramonto,
  seqCaldaica,
  pianetiGiorniSett
};
