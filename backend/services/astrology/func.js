var swisseph = require ('swisseph');
const { DateTime } = require('luxon');
var path = require('path');

const pianetiIDNome = [
  'Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto','mean Node','true Node','mean Apogee','osc. Apogee','Chiron'
];

const nomeToIDElementoCeleste = {
  'Sun':          0,
  'Moon':         1,
  'Mercury':      2,
  'Venus':        3,
  'Mars':         4,
  'Jupiter':      5,
  'Saturn':       6,
  'Uranus':       7,
  'Neptune':      8,
  'Pluto':        9,
  'mean Node':    10,
  'true Node':    11,
  'mean Apogee':  12,
  'osc. Apogee':  13,
  'Chiron':       15,
};

const nomePianetaOffsLatitudeSpeed = {
  'Moon':         30*60,
  'Mercury':      7*60*60,
  'Venus':        20*60*60,
  'Mars':         24*60*60,
  'Jupiter':      6*24*60*60,
  'Saturn':       5*24*60*60,
  'Uranus':       6*24*60*60,
  'Neptune':      7*24*60*60,
  'Pluto':        36*60*60,
  'mean Apogee':  30*60,
  'osc. Apogee':  30*60,
  'Chiron':       7*24*60*60,
};

var governatoriSegni = [
  'Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'
];

function inversaDelSegnoDeg(deg) {
  return (deg+180)%360;
}

function getLatitudeSpeed(nomePianeta,pianetaT2,dataoraT2) {
  if(nomePianeta == 'Sun' || nomePianeta == 'mean Node' || nomePianeta == 'true Node')
    return 0;

  var m_dataoraT1 =
    DateTime.fromFormat(dataoraT2,"yyyy-MM-dd HH:mm:ss", { zone: 'utc' })
    .plus({"seconds":-nomePianetaOffsLatitudeSpeed[nomePianeta]})
  ;

  var flag = swisseph.SEFLG_SPEED;

  var anno = m_dataoraT1.year;
  var mese = m_dataoraT1.month;
  var giorno = m_dataoraT1.day;
  var ora = m_dataoraT1.hour  + m_dataoraT1.minute/60;

  var juldayUt = swisseph.swe_julday (anno, mese, giorno, ora, swisseph.SE_GREG_CAL);

  var pianetaT1 = swisseph.swe_calc_ut (juldayUt, nomeToIDElementoCeleste[nomePianeta], flag);
/*
  console.log(
    nomePianeta,
    dataoraT2, pianetaT2['latitude'],
    m_dataoraT1, pianetaT1['latitude'],
    pianetaT2['latitude'] - pianetaT1['latitude'],
    nomePianetaOffsLatitudeSpeed[nomePianeta],
    nomePianetaOffsLatitudeSpeed[nomePianeta]/(24*60*60)
  );
*/
  var v = (pianetaT2['latitude'] - pianetaT1['latitude']) / (nomePianetaOffsLatitudeSpeed[nomePianeta]/(24*60*60));
  return v;
}

function getPianetiCase(
  datetime,lng,lat,
  pianeti=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,15],
  calcCase=true,
  inversioneInAustrale=true
) {
  // path to ephemeris data
  //swisseph.swe_set_ephe_path (__dirname + '/../ephe');
  //swisseph.swe_set_ephe_path (path.resolve(__dirname +'/../../../ephe'));
  //var ephePath = path.resolve(__dirname +'/../../../ephe');
  //swisseph.swe_set_ephe_path (process.env.ASTRODIENST_EPHE_PATH);

  //console.log(datetime);// Rimuovo spazi e caratteri invisibili
  if (typeof datetime !== "string" || !datetime) {
    console.error("datetime non valido:", datetime);
    return null; // o gestiscilo come vuoi
  }

  m_datetime = DateTime.fromFormat(datetime,"yyyy-MM-dd HH:mm:ss", { zone: 'utc' });

  //console.log(datetime,"=>",m_datetime);

  var anno = m_datetime.year;
  var mese = m_datetime.month ;
  var giorno = m_datetime.day ;
  var ora = m_datetime.hour  + m_datetime.minute/60 + m_datetime.second/(60*60);
  //console.log(anno,mese,giorno,ora);

  //console.log(anno,mese,giorno,m_datetime.hours(),m_datetime.minutes());

  //Costanti
  //var orbitaDefault = 8; //gradi
  //var tipiAspetti = [0,30,45,60,72,90,120,135,150,180];

  // Julian day
  var juldayUt = swisseph.swe_julday (anno, mese, giorno, ora, swisseph.SE_GREG_CAL);

  //console.log(juldayUt, swisseph.swe_calc_ut (juldayUt, swisseph.SE_MARS, swisseph.SEFLG_SPEED | swisseph.SEFLG_SWIEPH));
  var obj = {
    dataora: m_datetime.toFormat("yyyy-MM-dd HH:mm:ss"),
    lng: lng,
    lat: lat,
    planets: {},
    houses: {},
    australInversion: false
  };

  if(calcCase) {
    obj.houses = {
      'egizia':         swisseph.swe_houses (juldayUt, lat, lng, 'V'),
      'placido':        swisseph.swe_houses (juldayUt, lat, lng, 'P'),
      'koch':           swisseph.swe_houses (juldayUt, lat, lng, 'K'),
      'regio-montano':  swisseph.swe_houses (juldayUt, lat, lng, 'R'),
      'porfirio':       swisseph.swe_houses (juldayUt, lat, lng, 'O')
    };

    //Se la fonte è sotto l'equatore le posizioni nei segni vanno all'opposizione
    if(lat < 0 && inversioneInAustrale) {
      obj.australInversion = true;

      for(let casa in obj.houses) {
        for(let prop in obj.houses[casa]) {
          if(prop == 'house') {
            for(var hi=0; hi<obj.houses[casa]['house'].length; hi++) {
              obj.houses[casa]['house'][hi] = inversaDelSegnoDeg(obj.houses[casa]['house'][hi]);
            }
          } else {
            obj.houses[casa][prop] = inversaDelSegnoDeg(obj.houses[casa][prop]);
          }
        }
      }
    }
    obj.houses.egiziaplacido = obj.houses.egizia;
  }
  //aggiungo ds e ic
  for(let casa in obj.houses) {
    obj.houses[casa].ds = inversaDelSegnoDeg(obj.houses[casa].ascendant);
    obj.houses[casa].ic = inversaDelSegnoDeg(obj.houses[casa].mc);
  }

  //pianeti e dodecatemori
  // tipo di calcolo
  if(pianeti.length > 0) {
    for(var i=swisseph.SE_SUN; i<=swisseph.SE_PLUTO_PICKERING; i++) {
      if(pianeti.indexOf(i) >= 0) {
        var pianeta = swisseph.swe_calc_ut (juldayUt, i, swisseph.SEFLG_SPEED | swisseph.SEFLG_SWIEPH);
        var pianeta_helctr = swisseph.swe_calc_ut (juldayUt, i, swisseph.SEFLG_HELCTR | swisseph.SEFLG_SWIEPH);
        var pianeta_equatorial = swisseph.swe_calc_ut (juldayUt, i, swisseph.SEFLG_EQUATORIAL | swisseph.SEFLG_SWIEPH);
        var ecl_obliquity = swisseph.swe_calc(juldayUt, swisseph.SE_ECL_NUT, 0).longitude;

        var pianeta_azalt;
        if(pianeta.longitude && pianeta.latitude) {
          pianeta_azalt = swisseph.swe_azalt(
            juldayUt, swisseph.SE_ECL2HOR,
            lng,lat,0,
            0, //pressione atmosferica
            0, //temperatura
            pianeta.longitude, pianeta.latitude, 0
          );
        }
        /*
        if(i==swisseph.SE_CHIRON) {
          console.log("swisseph.SE_SUN ");
          console.log("pianeta.longitude ",pianeta);
        }*/

        var house_pos_latlng = undefined;

        if(calcCase && i!=15) {
          house_pos_latlng = swisseph.swe_houses_pos(
            obj.houses['egizia'].armc,
            lat,
            ecl_obliquity,
            'P',
            pianeta.longitude,
            pianeta.latitude
          ).housePosition - 1;
        }
        var nome_pianeta = swisseph.swe_get_planet_name(i).name;
        var dodecatemore = (pianeta.longitude*13)%360;
        //var orbita = orbite[pianeti.indexOf(i)] ? orbite[pianeti.indexOf(i)] : orbitaDefault;

        /*
        dodecatemore solo se
        #define SE_SUN                    0
        #define SE_MOON                   1
        #define SE_MERCURY                2
        #define SE_VENUS                  3
        #define SE_MARS                   4
        #define SE_JUPITER                5
        #define SE_SATURN                 6
        */
        obj.planets[nome_pianeta] = {};

        if(i>=0 && i<7) {
          obj.planets[nome_pianeta]["dodecatemoria"] = {
            "longitude": dodecatemore,
            "longitudeSpeed": pianeta.longitudeSpeed,
            "longitudeSign": Math.floor (dodecatemore / 30),
            "longitude30": dodecatemore - Math.floor(dodecatemore / 30)*30
          }
        }

        obj.planets[nome_pianeta]["name"] = nome_pianeta;
        obj.planets[nome_pianeta]["latitude"] = pianeta.latitude;
        obj.planets[nome_pianeta]['latitudeSpeed'] = getLatitudeSpeed(nome_pianeta,obj.planets[nome_pianeta],datetime);
        obj.planets[nome_pianeta]["longitude"] = pianeta.longitude;
        obj.planets[nome_pianeta]["longitudeSpeed"] = pianeta.longitudeSpeed;
        obj.planets[nome_pianeta]["longitudeSign"] = Math.floor (pianeta.longitude / 30);
        obj.planets[nome_pianeta]["longitude30"] = pianeta.longitude - Math.floor(pianeta.longitude / 30)*30;
        obj.planets[nome_pianeta]["distance"] = pianeta.distance;
        obj.planets[nome_pianeta]["distanceSpeed"] = pianeta.distanceSpeed;

        if(house_pos_latlng) {
          obj.planets[nome_pianeta]["housePosLatLng"] = house_pos_latlng;
          obj.planets[nome_pianeta]["housePosLatLngDeg"] = 540-(-30*house_pos_latlng);
        }

        //eliocentrico
        obj.planets[nome_pianeta]['eliocentrico'] = {};
        obj.planets[nome_pianeta]['eliocentrico']["latitude"] = pianeta_helctr.latitude;
        obj.planets[nome_pianeta]['eliocentrico']['latitudeSpeed'] = pianeta_helctr.latitudeSpeed;
        obj.planets[nome_pianeta]['eliocentrico']["longitude"] = pianeta_helctr.longitude;
        obj.planets[nome_pianeta]['eliocentrico']["longitudeSpeed"] = pianeta_helctr.longitudeSpeed;
        obj.planets[nome_pianeta]['eliocentrico']["distance"] = pianeta_helctr.distance;
        obj.planets[nome_pianeta]['eliocentrico']["distanceSpeed"] = pianeta_helctr.distanceSpeed;

        //equatoriale
        obj.planets[nome_pianeta]['equatoriale'] = {};
        obj.planets[nome_pianeta]['equatoriale']["rectAscension"] = pianeta_equatorial.rectAscension;
        obj.planets[nome_pianeta]['equatoriale']["rectAscensionSpeed"] = pianeta_equatorial.rectAscensionSpeed;
        obj.planets[nome_pianeta]['equatoriale']['declination'] = pianeta_equatorial.declination;
        obj.planets[nome_pianeta]['equatoriale']["declinationSpeed"] = pianeta_equatorial.declinationSpeed;
        obj.planets[nome_pianeta]['equatoriale']["distance"] = pianeta_equatorial.distance;
        obj.planets[nome_pianeta]['equatoriale']["distanceSpeed"] = pianeta_equatorial.distanceSpeed;

        //azalt
        obj.planets[nome_pianeta]['azalt'] = {};
        if(pianeta_azalt) {
          obj.planets[nome_pianeta]['azalt']["azimuth"] = (pianeta_azalt.azimuth + 180)%360;
          obj.planets[nome_pianeta]['azalt']["trueAltitude"] = pianeta_azalt.trueAltitude;
          obj.planets[nome_pianeta]['azalt']["apparentAltitude"] = pianeta_azalt.apparentAltitude;
        }


        //Se la fonte è sotto l'equatore le posizioni nei segni vanno all'opposizione
        if(lat < 0 && inversioneInAustrale) {
          obj.planets[nome_pianeta]["longitude"] = inversaDelSegnoDeg(pianeta.longitude);
          obj.planets[nome_pianeta]["longitudeSign"] = (obj.planets[nome_pianeta]["longitudeSign"] + 6) % 12;
          if(house_pos_latlng) {
            obj.planets[nome_pianeta]["housePosLatLng"] = (house_pos_latlng + 6) % 12;
            obj.planets[nome_pianeta]["housePosLatLngDeg"] = 540-(-30*((house_pos_latlng + 6) % 12));
          }

          /*
          DEFINIRE L'INVERSIONE AUSTRALE IN eliocentrico E equatoriale
          //eliocentrico
          obj.planets[nome_pianeta]['eliocentrico']["longitude"] = inversaDelSegnoDeg(pianeta_helctr.longitude);

          //equatoriale
          obj.planets[nome_pianeta]['equatoriale']["rectAscension"] = inversaDelSegnoDeg(pianeta_equatorial.rectAscension);

          //azalt
          */

          if(obj.planets[nome_pianeta].dodecatemoria) {
            obj.planets[nome_pianeta].dodecatemoria.longitude = inversaDelSegnoDeg(obj.planets[nome_pianeta].dodecatemoria.longitude);
            obj.planets[nome_pianeta].dodecatemoria.longitudeSign = (obj.planets[nome_pianeta].dodecatemoria.longitudeSign + 6) % 12;
          }
        }
      }
    }

    var opposizioni = [
      {
        'nome': 'osc. Perigee',
        'use': pianeti.indexOf(nomeToIDElementoCeleste['osc. Apogee']) >=0,
        'nomeOpposto': 'osc. Apogee'
      },
      {
        'nome': 'mean Perigee',
        'use': pianeti.indexOf(nomeToIDElementoCeleste['mean Apogee']) >=0,
        'nomeOpposto': 'mean Apogee'
      },
      {
        'nome': 'mean Node Sud',
        'use': pianeti.indexOf(nomeToIDElementoCeleste['mean Node']) >=0,
        'nomeOpposto': 'mean Node'
      },
      {
        'nome': 'true Node Sud',
        'use': pianeti.indexOf(nomeToIDElementoCeleste['true Node']) >=0,
        'nomeOpposto': 'true Node'
      }
    ];

    for(var i=0; i<opposizioni.length; i++) {
      if(opposizioni[i].use) {
        obj.planets[opposizioni[i].nome] = {
          "name": opposizioni[i].nome,
          "latitude": -obj.planets[opposizioni[i].nomeOpposto].latitude,
          "latitudeSpeed": obj.planets[opposizioni[i].nomeOpposto].latitudeSpeed,
          "longitude": inversaDelSegnoDeg(obj.planets[opposizioni[i].nomeOpposto].longitude),
          "longitudeSpeed": obj.planets[opposizioni[i].nomeOpposto].longitudeSpeed,

          "housePosLatLng": (obj.planets[opposizioni[i].nomeOpposto].housePosLatLng + 6) % 12,
          "housePosLatLngDeg": inversaDelSegnoDeg(obj.planets[opposizioni[i].nomeOpposto].housePosLatLngDeg),


          "eliocentrico": {
            "latitude": -obj.planets[opposizioni[i].nomeOpposto].eliocentrico.latitude,
            'latitudeSpeed': obj.planets[opposizioni[i].nomeOpposto].eliocentrico.latitudeSpeed,
            "longitude": inversaDelSegnoDeg(obj.planets[opposizioni[i].nomeOpposto].eliocentrico.longitude),
            "longitudeSpeed": obj.planets[opposizioni[i].nomeOpposto].eliocentrico.longitudeSpeed,
            "distance": - obj.planets[opposizioni[i].nomeOpposto].eliocentrico.distance,
            "distanceSpeed": obj.planets[opposizioni[i].nomeOpposto].eliocentrico.distanceSpeed,
          },

          "equatoriale": {
            "rectAscension": inversaDelSegnoDeg(obj.planets[opposizioni[i].nomeOpposto].equatoriale.rectAscension),
            "rectAscensionSpeed": obj.planets[opposizioni[i].nomeOpposto].equatoriale.rectAscensionSpeed,
            'declination': -obj.planets[opposizioni[i].nomeOpposto].equatoriale.declination,
            "declinationSpeed": obj.planets[opposizioni[i].nomeOpposto].equatoriale.declinationSpeed,
            "distance": - obj.planets[opposizioni[i].nomeOpposto].equatoriale.distance,
            "distanceSpeed": obj.planets[opposizioni[i].nomeOpposto].equatoriale.distanceSpeed,
          },
        };
        if(house_pos_latlng) {
          obj.planets[opposizioni[i].nome].housePosLatLng = (obj.planets[opposizioni[i].nomeOpposto]["housePosLatLng"] + 6) % 12;
          obj.planets[opposizioni[i].nome].housePosLatLngDeg = 540-(-30*((obj.planets[opposizioni[i].nomeOpposto]["housePosLatLng"] + 6) % 12));
        }
        if(pianeta_azalt) {
          obj.planets[opposizioni[i].nome].azalt = {};
          obj.planets[opposizioni[i].nome].azalt.azimuth = inversaDelSegnoDeg(obj.planets[opposizioni[i].nomeOpposto]['azalt']["azimuth"]);
          obj.planets[opposizioni[i].nome].azalt.trueAltitude = - obj.planets[opposizioni[i].nomeOpposto].azalt.trueAltitude;
          obj.planets[opposizioni[i].nome].azalt.apparentAltitude = - obj.planets[opposizioni[i].nomeOpposto].azalt.apparentAltitude;
        }

        obj.planets[opposizioni[i].nome].longitudeSign = Math.floor (obj.planets[opposizioni[i].nome].longitude / 30);
        obj.planets[opposizioni[i].nome].longitude30= obj.planets[opposizioni[i].nome].longitude - Math.floor(obj.planets[opposizioni[i].nome].longitude / 30)*30;
      }
    }

    // Calcolo parti arabe
    if(calcCase && pianeti.indexOf(swisseph.SE_SUN) >= 0 && pianeti.indexOf(swisseph.SE_MOON) >= 0) {

      var as = obj.houses['egizia'].ascendant;
      var diurno = true;
      if(((obj.planets['Sun'].longitude - as + 360 )%360) < 180 ) {
        diurno = false;
      }

      var daimon,tyche,ananke,basis,eros,hermes,tolma,nike,nemesi;
      if(!diurno) {
        daimon = (as + obj.planets['Moon'].longitude - obj.planets['Sun'].longitude + 360)%360;
        tyche = (as + obj.planets['Sun'].longitude - obj.planets['Moon'].longitude + 360)%360;
        ananke = (as + daimon - tyche + 360)%360;
        basis = (as + tyche - daimon + 360)%360;

        if(pianeti.indexOf(swisseph.SE_VENUS) >= 0) {
          eros = (as + obj.planets['Venus'].longitude - tyche + 360)%360;
        }
        if(pianeti.indexOf(swisseph.SE_MERCURY) >= 0) {
          hermes = (as + obj.planets['Mercury'].longitude - daimon + 360)%360;
        }
        if(pianeti.indexOf(swisseph.SE_MARS) >= 0) {
          tolma = (as + obj.planets['Mars'].longitude - daimon + 360)%360;
        }
        if(pianeti.indexOf(swisseph.SE_JUPITER) >= 0) {
          nike = (as + obj.planets['Jupiter'].longitude - tyche + 360)%360;
        }
        if(pianeti.indexOf(swisseph.SE_SATURN) >= 0) {
          nemesi = (as + obj.planets['Saturn'].longitude - daimon + 360)%360;
        }

      } else {
        daimon = (as + obj.planets['Sun'].longitude - obj.planets['Moon'].longitude + 360)%360;
        tyche = (as + obj.planets['Moon'].longitude - obj.planets['Sun'].longitude + 360)%360;
        ananke = (as + tyche - daimon + 360)%360;
        basis = (as + daimon - tyche + 360)%360;

        if(pianeti.indexOf(swisseph.SE_VENUS) >= 0) {
          eros = (as + obj.planets['Venus'].longitude - daimon + 360)%360;
        }
        if(pianeti.indexOf(swisseph.SE_MERCURY) >= 0) {
          hermes = (as + obj.planets['Mercury'].longitude - tyche + 360)%360;
        }
        if(pianeti.indexOf(swisseph.SE_MARS) >= 0) {
          tolma = (as + obj.planets['Mars'].longitude - tyche + 360)%360;
        }
        if(pianeti.indexOf(swisseph.SE_JUPITER) >= 0) {
          nike = (as + obj.planets['Jupiter'].longitude - daimon + 360)%360;
        }
        if(pianeti.indexOf(swisseph.SE_SATURN) >= 0) {
          nemesi = (as + obj.planets['Saturn'].longitude - tyche + 360)%360;
        }


      }
      obj.planets['Daimon'] = {'longitude': daimon};
      obj.planets['Tyche'] = {'longitude': tyche};
      obj.planets['Ananke'] = {'longitude': ananke};
      obj.planets['Basis'] = {'longitude': basis};
      if(eros!=undefined) obj.planets['Eros'] = {'longitude': eros};
      if(hermes!=undefined) obj.planets['Hermes'] = {'longitude': hermes};
      if(tolma!=undefined) obj.planets['Tolma'] = {'longitude': tolma};
      if(nike!=undefined) obj.planets['Nike'] = {'longitude': nike};
      if(nemesi!=undefined) obj.planets['Nemesi'] = {'longitude': nemesi};
    }

  }

  return obj;
}

//una funzione che permette di richiedere le informazioni sugli elementi celesti,
//richiamandoli per nome anziché per l'id impostato dalle effemeridi di astrodienst.
//in questo modo é possibile interrogare la funzione per richiedere la posizione
//di elementi che non hanno un id preimpostato, come il nodo sud, o il perigeo lunare
function getPianetiCaseByNomiElCelesti(
  datetime,lng,lat,
  nomiElCelesti=['Sun'],
  calcCase=true,
  inversioneInAustrale=true
) {
  var ids = {};
  for(var k in nomiElCelesti) {
    var nomeEl = nomiElCelesti[k];
    //questi elementi celesti vengono calcolati in automatico per opposizione
    switch (nomeEl) {
      case 'mean Node Sud':
        ids[nomeToIDElementoCeleste['mean Node']] = true;
      break;
      case 'true Node Sud':
        ids[nomeToIDElementoCeleste['true Node']] = true;
      break;
      case 'mean Perigee':
        ids[nomeToIDElementoCeleste['mean Apogee']] = true;
      break;
      case 'osc. Perigee':
        ids[nomeToIDElementoCeleste['osc. Apogee']] = true;
      break;
      case 'AS':
      case 'DS':
      case 'MC':
      case 'IC': break;
      default:
        ids[nomeToIDElementoCeleste[nomeEl]] = true;
    }
  }
  var pianeti = Object.keys(ids);
  for(var i=0; i<pianeti.length; i++)
    pianeti[i]=parseInt(pianeti[i]);
  var r = getPianetiCase(datetime,lng,lat,pianeti,calcCase,inversioneInAustrale);
  //console.log(nomiElCelesti,r);
  return r;
}

function getStella(
  datetime,lng,lat,
  nomeStella,
  inversioneInAustrale=true
) {
  // path to ephemeris data
  //swisseph.swe_set_ephe_path (config.ephePath);
  var p = path.resolve(process.env.ASTRODIENST_EPHE_PATH);
  //var p = path.resolve(__dirname + '/../../../ephe');
  swisseph.swe_set_ephe_path (p);

  // tipo di calcolo
  var flag = swisseph.SEFLG_SPEED;//swisseph.SEFLG_EQUATORIAL;//swisseph.SEFLG_SPEED; //| swisseph.SEFLG_HELCTR;//;

  m_datetime = DateTime.fromFormat(datetime,"yyyy-MM-dd HH:mm:ss", { zone: 'utc' });
  //console.log(m_datetime);
  var anno = m_datetime.year;
  var mese = m_datetime.month;
  var giorno = m_datetime.day;
  var ora = m_datetime.hour  + m_datetime.minute/60;

  // Julian day
  juldayUt = swisseph.swe_julday (anno, mese, giorno, ora, swisseph.SE_GREG_CAL);

  var obj = {
    australInversion: false
  };

  //stella lat lng
  var stellalatlng = swisseph.swe_fixstar_ut (nomeStella, juldayUt, flag);
  obj.name = stellalatlng.name;
  obj.latlng = stellalatlng;
  delete obj.latlng.name;

  //stella alt azimuth
  if(stellalatlng.longitude) {
    var stellaazalt = swisseph.swe_azalt(
      juldayUt, swisseph.SE_ECL2HOR,
      lng,lat,0,
      0, //pressione atmosferica
      0, //temperatura
      stellalatlng.longitude, stellalatlng.latitude, 0
    );
    stellaazalt.azimuth = (stellaazalt.azimuth + 180)%360
    obj.azalt = stellaazalt;

    if(inversioneInAustrale && lat < 0) {
      stellalatlng.longitude = (stellalatlng.longitude + 180)%360;
    }

    //stella magnitude
    obj.magnitude = swisseph.swe_fixstar_mag(nomeStella).magnitude;
  } else {
    console.log('Stella '+nomeStella+' non trovata nelle effemeridi');
    console.log( p);
    return undefined;
  }

  return obj;
}

function getAssiAzalt(
  datetime,lng,lat,as,mc
) {
  // path to ephemeris data
  //swisseph.swe_set_ephe_path (config.ephePath);
  //var p = path.resolve(__dirname + '/../../../ephe');
  //swisseph.swe_set_ephe_path (p);
  // tipo di calcolo
  var flag = swisseph.SEFLG_SPEED;//swisseph.SEFLG_EQUATORIAL;//swisseph.SEFLG_SPEED; //| swisseph.SEFLG_HELCTR;//;

  m_datetime = DateTime.fromFormat(datetime,"yyyy-MM-dd HH:mm:ss", { zone: 'utc' });
  //console.log(m_datetime);
  var anno = m_datetime.year;
  var mese = m_datetime.month;
  var giorno = m_datetime.day;
  var ora = m_datetime.hour  + m_datetime.minute/60;

  // Julian day
  juldayUt = swisseph.swe_julday (anno, mese, giorno, ora, swisseph.SE_GREG_CAL);

  //calcolo assi
  var as_azimuth = (swisseph.swe_azalt(
    juldayUt, swisseph.SE_ECL2HOR,
    lng,lat,0,
    0, //pressione atmosferica
    0, //temperatura
    as,0,0
  ).azimuth + 180)%360;
  var ds_azimuth = (as_azimuth + 180)%360;
  var mc_azimuth = (swisseph.swe_azalt(
    juldayUt, swisseph.SE_ECL2HOR,
    lng,lat,0,
    0, //pressione atmosferica
    0, //temperatura
    mc,0,0
  ).azimuth + 180)%360;
  var ic_azimuth = (mc_azimuth + 180)%360;

  var obj = {
    as: as_azimuth,
    mc: mc_azimuth,
    ds: ds_azimuth,
    ic: ic_azimuth,
  };
  return obj;
}

function calcDistanzaAssePianeta(lngAsse, lngPianeta, dir) {
  var lngDx;
  var lngSx;

  if(dir>=0) {
    lngSx = lngPianeta;
    lngDx = lngAsse;
  } else {
    lngSx = lngAsse;
    lngDx = lngPianeta;
  }

  if(lngDx < lngSx) {
    lngDx += 360;
  }
  return 360 - (lngDx - lngSx);
}

function getDataoraCongiunzioneAsseConPianeta(nomeAsse, nomePianeta, tempoDir/* -1 o 1 */, datetimeRef, lng,lat) {
  var tmpOffs = 2*60*60; //2H
  var distanza;
  var distanzaPrec;
  var dataoraIter = DateTime.fromFormat(datetimeRef,"yyyy-MM-dd HH:mm:ss", { zone: 'utc' });

  var pianetiReq = [nomeToIDElementoCeleste[nomePianeta]];
  var render = getPianetiCase(dataoraIter.toFormat("yyyy-MM-dd HH:mm:ss"),lng,lat,pianetiReq,true);

  var count = 0;
  do {
    ////console.log('####### macroCiclo #######');
    ////console.log(nomeAsse,render.houses['egizia'][nomeAsse],nomePianeta,render.planets[nomePianeta].longitude,tempoDir);
    distanza = calcDistanzaAssePianeta(
      render.houses['egizia'][nomeAsse],
      render.planets[nomePianeta].longitude,
      tempoDir
    );
    ////console.log('distanza',distanza);
    ////console.log('tmpOffs',tmpOffs);
    do {
      ////console.log('## ciclo');
      distanzaPrec = distanza,
      dataoraIter.plus({"seconds":tempoDir*tmpOffs});
      render = getPianetiCase(dataoraIter.toFormat("yyyy-MM-dd HH:mm:ss"),lng,lat,pianetiReq,true);
      distanza = calcDistanzaAssePianeta(
        render.houses['egizia'][nomeAsse],
        render.planets[nomePianeta].longitude,
        tempoDir
      );
      ////console.log(nomeAsse,render.houses['egizia'][nomeAsse],nomePianeta,render.planets[nomePianeta].longitude,tempoDir);
      ////console.log('iter',distanzaPrec,distanza);
      //console.log(distanzaPrec,distanza);
      count++;
    } while(distanza < distanzaPrec && distanza>=0.0002);

    tmpOffs /= 2;
    tempoDir *= -1;

  } while(tmpOffs > 1 && distanza>=0.0002);

  //console.log(nomeAsse,nomePianeta,count);
  return dataoraIter.toFormat("yyyy-MM-dd HH:mm:ss");
}

function getDataoraAscendenze(dataora,lng,lat,nomePianeta,angolarita) {
  var ascendenze = {};

  ascendenze.AS = getDataoraCongiunzioneAsseConPianeta('ascendant',nomePianeta,-1,dataora,lng,lat);
  for(var i=0; i<angolarita.length; i++) {
    ascendenze[angolarita[i]] = getDataoraCongiunzioneAsseConPianeta(angolarita[i].toLowerCase(),nomePianeta,1,ascendenze.AS,lng,lat);
  }

  return ascendenze;
}

function getAscendenze(dataora,lng,lat,pianeti,nomePianeta,eseguiRender=true,angolarita=['MC','DS','IC']) {
  var dataoraAscendenze = getDataoraAscendenze(dataora,lng,lat,nomePianeta,angolarita);
  ////console.log(nomePianeta,dataoraAscendenze);
  var assi = ['AS'].concat(angolarita);
  var ascendenze = {};
  for(var i=0; i<assi.length; i++) {
    var dt = dataoraAscendenze[assi[i]];
    ascendenze[assi[i]] = {
      datetime: dt
    };
    if(eseguiRender)
      ascendenze[assi[i]].render = getPianetiCase(dt,lng,lat,pianeti,true);
  }

  return ascendenze;
}


function getDataoraRivoluzioneSolare(dataora,lng,lat,annoRiv,lngRiv,latRiv) {

  var pianeti = [nomeToIDElementoCeleste['Sun']];

  var lngRef = getPianetiCase(dataora,lng,lat,pianeti,false,false) .planets['Sun'].longitude;

  var dataoraRiv = DateTime.fromFormat(dataora,"yyyy-MM-dd HH:mm:ss", { zone: 'utc' });
  dataoraRiv.set('year',annoRiv);
  var sunRiv = getPianetiCase(dataoraRiv.toFormat("yyyy-MM-dd HH:mm:ss"),lngRiv,latRiv,pianeti,false,false) .planets['Sun'];

  var distanza = (sunRiv.longitude - lngRef);
  if(distanza<-180)
    distanza += 360;
  else if(distanza>180)
    distanza -= 360;

  //console.log(sunRiv.longitude,lngRef);

  var tmpOffs = -1 * distanza *24*60*60 / sunRiv.longitudeSpeed;

  ////console.log('INIT',lngRef,sunRiv.longitude);
  ////console.log('tmpOffs: ',tmpOffs);
  while(sunRiv.longitude != lngRef && (tmpOffs >= 40 || tmpOffs <= -40)) {
    dataoraRiv.plus({"seconds":tmpOffs});
    sunRiv = getPianetiCase(dataoraRiv.toFormat("yyyy-MM-dd HH:mm:ss"),lngRiv,latRiv,pianeti,false,false) .planets['Sun'];

    distanza = (sunRiv.longitude - lngRef);
    if(distanza<-180)
      distanza += 360;
    else if(distanza>180)
      distanza -= 360;

    tmpOffs = -1 * distanza *24*60*60 / sunRiv.longitudeSpeed;
    ////console.log(lngRef,sunRiv.longitude);
    ////console.log('tmpOffs: ',tmpOffs);
  }
  return dataoraRiv.toFormat("yyyy-MM-dd HH:mm:ss");
}

function getDataoraRivoluzioneLunare(dataora,annoRiv) {
  var pianeti = [nomeToIDElementoCeleste['Moon']];

  var lngRef = getPianetiCase(dataora,0,0,pianeti,false,false) .planets['Moon'].longitude;

  var date_m = [];

  /*
   * Trovo la luna più vicina (potrebbe essere dell'anno prima)
   */
  var dataoraRiv = DateTime.fromFormat(annoRiv+'-01-01 00:00:00',"yyyy-MM-dd HH:mm:ss", { zone: 'utc' });
  var moonRiv = getPianetiCase(dataoraRiv.toFormat("yyyy-MM-dd HH:mm:ss"),0,0,pianeti,false,false) .planets['Moon'];

  var distanza = (moonRiv.longitude - lngRef);
  if(distanza<-180)
    distanza += 360;
  else if(distanza>180)
    distanza -= 360;
  var tmpOffs = -1 * distanza *24*60*60 / moonRiv.longitudeSpeed;

  while(moonRiv.longitude != lngRef && (tmpOffs >= 40 || tmpOffs <= -40)) {
    dataoraRiv.plus({"seconds":tmpOffs});
    moonRiv = getPianetiCase(dataoraRiv.toFormat("yyyy-MM-dd HH:mm:ss"),0,0,pianeti,false,false) .planets['Moon'];

    var distanza = (moonRiv.longitude - lngRef);
    if(distanza<-180)
      distanza += 360;
    else if(distanza>180)
      distanza -= 360;
    tmpOffs = -1 * distanza *24*60*60 / moonRiv.longitudeSpeed;
  }
  date_m.push(dataoraRiv);
  /*
   * Trovo le successive lune che rientrano nell'anno
   */

  do {
    dataoraRiv = dataoraRiv.clone();
    dataoraRiv.plus({"days":29});

    moonRiv = getPianetiCase(dataoraRiv.toFormat("yyyy-MM-dd HH:mm:ss"),0,0,pianeti,false,false) .planets['Moon'];
    var distanza = (moonRiv.longitude - lngRef);
    if(distanza<-180)
      distanza += 360;
    else if(distanza>180)
      distanza -= 360;

    tmpOffs = -1 * distanza *24*60*60 / moonRiv.longitudeSpeed;

    while(moonRiv.longitude != lngRef && (tmpOffs >= 40 || tmpOffs <= -40)) {
      dataoraRiv.plus({"seconds":tmpOffs});
      moonRiv = getPianetiCase(dataoraRiv.toFormat("yyyy-MM-dd HH:mm:ss"),0,0,pianeti,false,false) .planets['Moon'];

      distanza = (moonRiv.longitude - lngRef);
      if(distanza<-180)
        distanza += 360;
      else if(distanza>180)
        distanza -= 360;

      tmpOffs = -1 * distanza *24*60*60 / moonRiv.longitudeSpeed;
    }
    date_m.push(dataoraRiv);
  } while(dataoraRiv.year() == annoRiv);

  /*
   * Rimuovo le lune che non sono dell'anno scelto
   */
  var date = [];
  for(var i=0; i<date_m.length; i++) {
    if(date_m[i].year() == annoRiv) {
      date.push(date_m[i].toFormat("yyyy-MM-dd HH:mm:ss"));
    }
  }

  return date;
}

module.exports = {
  pianetiIDNome,
  nomeToIDElementoCeleste,
  governatoriSegni,
  getPianetiCase,
  getPianetiCaseByNomiElCelesti,
  getAscendenze,
  getStella,
  getAssiAzalt,
  getDataoraRivoluzioneSolare,
  getDataoraRivoluzioneLunare
};

/*
#define SE_ECL_NUT                -1
#define SE_SUN                    0
#define SE_MOON                   1
#define SE_MERCURY                2
#define SE_VENUS                  3
#define SE_MARS                   4
#define SE_JUPITER                5
#define SE_SATURN                 6
#define SE_URANUS                 7
#define SE_NEPTUNE                8
#define SE_PLUTO                  9
#define SE_MEAN_NODE              10
#define SE_TRUE_NODE              11
#define SE_MEAN_APOG              12
#define SE_OSCU_APOG              13
#define SE_EARTH                  14
#define SE_CHIRON                 15
#define SE_PHOLUS                 16
#define SE_CERES                  17
#define SE_PALLAS                 18
#define SE_JUNO                   19
#define SE_VESTA                  20
#define SE_INTP_APOG              21
#define SE_INTP_PERG              22
#define SE_NPLANETS               23
#define SE_FICT_OFFSET            40
#define SE_NFICT_ELEM             15
#define SE_AST_OFFSET             10000
#define SE_CUPIDO                 40
#define SE_HADES                  41
#define SE_ZEUS                   42
#define SE_KRONOS                 43
#define SE_APOLLON                44
#define SE_ADMETOS                45
#define SE_VULKANUS               46
#define SE_POSEIDON               47
#define SE_ISIS                   48
#define SE_NIBIRU                 49
#define SE_HARRINGTON             50
#define SE_NEPTUNE_LEVERRIER      51
#define SE_NEPTUNE_ADAMS          52
#define SE_PLUTO_LOWELL           53
#define SE_PLUTO_PICKERING        54
*/
