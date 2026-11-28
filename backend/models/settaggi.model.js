class Settaggi {
  static domificazioni = {
    egizia: "Egizia",
    egiziaplacido: "Egizia + Placido",
    placido: "Placido",
    "regio-montano": "Regio Montano",
    porfirio: "Porfirio",
    koch: "Koch"
  }

  static elementiCelesti = {
    Sun: { n: "Sole" },
    Moon: { n: "Luna" },
    Mercury: { n: "Mercurio" },
    Venus: { n: "Venere" },
    Mars: { n: "Marte" },
    Jupiter: { n: "Giove" },
    Saturn: { n: "Saturno" },
    Uranus: { n: "Urano" },
    Neptune: { n: "Nettuno" },
    Pluto: { n: "Plutone" },
    vertex: { n: "Vertex" },
    puntoFortuna: { n: "Punto Fortuna" },
    Chiron: { n: "Chirone" },
    MC: { n: "Medio Cielo" },
    IC: { n: "Fondo Cielo" },
    AS: { n: "Ascendente" },
    DS: { n: "Discendente" },
    "mean Apogee": { n: "Luna Nera Media" },
    "mean Perigee": { n: "Perigeo Lunare Medio" },
    "osc. Apogee": { n: "Luna Nera Vera" },
    "osc. Perigee": { n: "Perigeo Lunare Vero" },
    "mean Node": { n: "Nodo Lunare" },
    "mean Node Sud": { n: "Nodo Lunare Sud" },
    "true Node": { n: "Nodo Lunare Vero" },
    "true Node Sud": { n: "Nodo Lunare Sud Vero" },

    Tyche: { n: "Tyche" },
    Daimon: { n: "Daimon" },
    Basis: { n: "Basis" },
    Ananke: { n: "Ananke" },
    Eros: { n: "Eros" },
    Hermes: { n: "Hermes" },
    Tolma: { n: "Tolma" },
    Nike: { n: "Nike" },
    Nemesi: { n: "Nemesi" }
  }
  static aspetti = {
    congiunzione: { n: "Congiunzione", g: 0 },
    opposizione: { n: "Opposizione", g: 180 },
    trigono: { n: "Trigono", g: 120 }, //3
    quadrato: { n: "Quadrato", g: 90 }, //4
    quintile: { n: "Quintile", g: 72 }, //5
    sestile: { n: "Sestile", g: 60 }, //6
    settile: { n: "Settile", g: 51.42 }, //7 => 51g 25'
    semiquadrato: { n: "SemiQuadrato", g: 45 }, //8
    novile: { n: "Novile", g: 40 }, //9
    semiquintile: { n: "SemiQuintile", g: 36 }, //10
    semisestile: { n: "SemiSestile", g: 30 }, //12

    phisolare: { n: "Phi Solare", g: 222.49 }, //segue l'ordine dei segni
    quinconce: { n: "Quinconce", g: 150 },
    biquintile: { n: "BiQuintile", g: 144 },
    philunare: { n: "Phi Lunare", g: 137.5 }, // segue l'ordine dei segni

    parallelodideclinazione: { n: "Parallelo di Decl.", g: -1 }, // segue l'ordine dei segni
    antiparallelo: { n: "Antiparallelo di Decl.", g: -2 } // segue l'ordine dei segni
  }
}

module.exports = {
  Settaggi
};
