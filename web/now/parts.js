/* ---------- each part of the UPS on its own ---------- */
// The rest goes away, the camera comes close, and beside it there is how it works, with something to try, and what it
// did in this UPS. The address says which one it is: #/ahora/relays.
const BOARD_TOP = 105.8; // in the drawing, in millimetres
const eventsOf = (...kinds) => allEvents().filter((e) => kinds.includes(e.kind));
const lengthOf = (events) => events.reduce((sum, e) => sum + untilOf(e) - e.start, 0);
const today = (events) => events.filter((e) => untilOf(e) >= midnight());
const ago = (events, none) => (events.length ? when(events[0].start) : none);
const timesSaid = (n) => count(n, L("vez", "time"), L("veces", "times"));
const NEVER = L("Todavía no", "Not yet");

/**
 * `look`: from where it is seen. `lead`: what it is. `now`: the colour and the words of what it is doing. `stats`: what
 * it did here. `mind`: what to have in mind. `physics`: the formula behind it, with the figures of now, and what it says. `symbol`: how it is drawn
 * in an electrical plan. `fails`: how it shows that it does not work, and what it is. `tags`: the names of what it has within,
 * with their place. `solid`: it has nothing to open.
 */
const PARTS = {
  battery: {
    look: [-1.05, 0.34],
    name: L("Batería", "Battery"),
    lead: L(
      "Seis celdas de 2 V en serie, con placas de plomo. Es lo único que mantiene encendidos los equipos en un corte, y lo primero que se desgasta.",
      "Six cells of 2 V in a row, full of lead plates. It is the only thing that keeps your devices on in an outage, and the first thing that wears out.",
    ),
    now: () =>
      isOpen("outage")
        ? ["battery", L(`En uso, con ${fmtV1(S.now.volts)}`, `Working, with ${fmtV1(S.now.volts)}`)]
        : ["normal", L(`En carga, con ${fmtV1(S.now.volts)}`, `Charging, with ${fmtV1(S.now.volts)}`)],
    stats: () => {
      const cuts = eventsOf("outage"),
        held = Math.max(0, ...cuts.map((e) => e.held ?? seenOf(e)));
      return [
        [
          L("Cortes que enfrentó", "Outages it faced"),
          nf0.format(cuts.length),
          ago(cuts, L("Ninguno todavía", "None yet")),
        ],
        [L("Mayor tiempo en uso", "The longest it was seen working"), held ? duration(held) : "—", ""],
        [
          L("Según su manual", "According to its manual"),
          L("9 a 11 min", "9 to 11 min"),
          L("Nueva y con poca carga", "New and with little load"),
        ],
        [
          L("Vida útil", "Life"),
          L("Unos 3 años", "About 3 years"),
          L("Menos con calor", "Less if it is hot"),
        ],
      ];
    },
    mind: L(
      "Con red eléctrica no es posible saber si está sana: el UPS informa la tensión del cargador. Si en un corte cae por debajo de 11 V en segundos, hay que reemplazarla. Usa una de 12 V y 7 Ah.",
      "With power there is no way to know if it is healthy: the UPS shows the voltage of the charger. If in an outage it falls below 11 V in seconds, it has to be replaced. It takes one of 12 V and 7 Ah.",
    ),
    physics: () => {
      const ah = MODEL?.ah ?? 7.2,
        watts = wattsNow()?.[1];
      return [
        `E = V · Q = 12 V × ${fmtHours(ah)} = ${nf0.format(12 * ah)} Wh`,
        L(
          `Las seis celdas están en serie: sus tensiones se suman, 6 × 2 V = 12 V, y por todas pasa la misma corriente.${watts ? ` Para los ${fmtW(watts)} actuales tendría que entregar I = P / V, unos ${nf0.format(watts / ON_THE_WAY / 12)} A. Una de este tamaño se agota en minutos.` : ""}`,
          `The six cells are in series: their voltages add up, 6 × 2 V = 12 V, and the same current goes through all of them.${watts ? ` To give the ${fmtW(watts)} of now it would have to deliver I = P / V, about ${nf0.format(watts / ON_THE_WAY / 12)} A. One of this size runs out in minutes.` : ""}`,
        ),
      ];
    },
    symbol: [
      "M4 32H40M40 12V52M52 22V42M64 12V52M76 22V42M88 12V52M100 22V42M100 32H136M28 14H36M32 10V18",
      L(
        "La línea larga de cada par es el positivo. Varios pares seguidos representan varias celdas.",
        "The long line of each pair is the positive one. Several pairs in a row are several cells.",
      ),
    ],
    fails: [
      [
        L("En un corte se apaga todo en segundos", "In an outage everything turns off in seconds"),
        L(
          "Placas gastadas: ya no almacenan energía. Se reemplaza la batería, no el UPS.",
          "Worn plates: they no longer keep energy. The battery is replaced, not the UPS.",
        ),
      ],
      [
        L("Está hinchada, o caliente con red eléctrica", "It is swollen, or hot with power"),
        L(
          "Recibió sobrecarga o calor excesivo. No debe usarse ni perforarse: corresponde llevarla a un punto de reciclaje.",
          "It was charged too much or got too hot. Do not use it or pierce it: it goes to a recycling point.",
        ),
      ],
    ],
    tags: [
      [L("Una celda, 2 V", "One cell, 2 V"), [20.4, 58, 36]],
      [L("Válvula", "Valve"), [50, 94, 59.6]],
      [L("Puente entre celdas", "Bridge between cells"), [30, 89.4, 72]],
      [L("Rejilla de plomo, con su pasta", "Grid of lead, with its paste"), [30, 126, 163]],
      [L("Vidrio empapado en ácido", "Glass soaked in acid"), [30, 90, 172]],
    ],
  },
  transformer: {
    look: [-2.2, 0.36],
    name: L("Transformador", "Transformer"),
    lead: L(
      "Dos alambres enrollados en el mismo núcleo de hierro, sin contacto entre sí. La tensión de salida depende de cuántas vueltas usa cada uno: al elegir otra derivación, la tensión se eleva o se reduce.",
      "Two wires wound around the same iron, without touching. The voltage that comes out depends on how many turns each one uses: choosing another end of the wire is what raises it or lowers it.",
    ),
    now: () => {
      const by = correction();
      if (isOpen("outage"))
        return [
          "battery",
          L("Eleva los 12 V de la batería a 220 V", "Raises the 12 V of the battery to 220 V"),
        ];
      return by
        ? [inputNow().zone, `${by > 0 ? L("Suma", "Adds") : L("Resta", "Takes away")} ${fmtV(Math.abs(by))}`]
        : [
            "normal",
            L("En reposo: la tensión pasa sin cambios", "At rest: the voltage goes straight through"),
          ];
    },
    stats: () => {
      const all = eventsOf("boost", "trim"),
        most = Math.max(0, ...all.map((e) => e.worst ?? 0));
      return [
        [
          L("En uso hoy", "Worked today"),
          today(all).length
            ? duration(sumUp([], all, midnight(), Date.now()).corrected)
            : L("Nada", "Nothing"),
          timesSaid(today(all).length),
        ],
        [
          L("Desde que se mide", "Since it is measured"),
          all.length ? duration(lengthOf(all)) : L("Nada", "Nothing"),
          timesSaid(all.length),
        ],
        [L("Mayor corrección", "The most it corrected"), most ? fmtV(most) : "—", ""],
        [L("Última vez", "The last time"), ago(all, NEVER), ""],
      ];
    },
    mind: L(
      "Es el componente más pesado. Un zumbido parejo es normal, igual que una temperatura tibia cuando corrige.",
      "It is the heaviest part. A steady hum is normal, and so is being warm while it corrects.",
    ),
    physics: () => {
      const r = fresh(),
        by = correction();
      return [
        by
          ? `V₂ / V₁ = N₂ / N₁ = ${r.output} / ${r.input} = ${number(2).format(r.output / r.input)}`
          : "V₂ / V₁ = N₂ / N₁",
        L(
          "Es la ley de Faraday: el mismo campo magnético atraviesa ambos alambres, y cada vuelta aporta la misma tensión. Para elevarla un 14 % basta con usar 114 vueltas por cada 100. La potencia no cambia: si la tensión sube, la corriente baja en la misma proporción.",
          "It is Faraday's law: the same magnetic field goes through both wires, and each turn gives the same voltage. To raise it 14 % it is enough to use 114 turns for each 100. The power does not change: if the voltage goes up, the current goes down by the same proportion.",
        ),
      ];
    },
    symbol: [
      "M4 12H44M44 12a7 7 0 0 1 0 13.4a7 7 0 0 1 0 13.3a7 7 0 0 1 0 13.3M4 52H44M66 10V54M74 10V54M136 12H96M96 12a7 7 0 0 0 0 13.4a7 7 0 0 0 0 13.3a7 7 0 0 0 0 13.3M136 52H96",
      L(
        "Dos bobinas enfrentadas y, en el medio, las líneas del núcleo de hierro que comparten.",
        "Two coils face to face and, in between, the lines of the iron that they share.",
      ),
    ],
    fails: [
      [
        L("Zumbido fuerte o vibración del UPS", "It hums loudly or makes the UPS shake"),
        L(
          "Chapas flojas o carga excesiva. Desconecta algún equipo y comprueba si disminuye.",
          "Loose plates or too much load. Unplug something and see whether it goes down.",
        ),
      ],
      [
        L("Olor a barniz quemado", "There is a smell of burnt varnish"),
        L(
          "Vueltas en cortocircuito. Desconéctalo y no vuelvas a usarlo.",
          "Shorted turns. Unplug it and do not use it any more.",
        ),
      ],
    ],
    tags: [
      [L("Núcleo de hierro", "Iron core"), [50, 61, 214]],
      [L("Pocas vueltas gruesas, 12 V", "A few thick turns, 12 V"), [34.4, 48, 214]],
      [L("Muchas vueltas finas, 220 V", "Many thin turns, 220 V"), [31.4, 25, 224]],
      [L("El campo vuelve por el hierro", "The field comes back by the iron"), [23.4, 57, 200]],
    ],
  },
  relays: {
    look: [-0.75, 0.42],
    name: L("Relés", "Relays"),
    lead: L(
      "Interruptores accionados por un electroimán. Eligen el recorrido de la corriente: directo, por el escalón de elevación o por el de reducción. En un corte, separan el UPS de la red.",
      "Switches moved by a magnet instead of a finger. They choose where the current goes: straight, through the raising step or through the lowering one. In an outage, they separate the UPS from the mains.",
    ),
    now: () => {
      const by = correction();
      if (isOpen("outage"))
        return ["battery", L("Separan al UPS de la red", "They keep the UPS off the mains")];
      return by
        ? [
            inputNow().zone,
            by > 0
              ? L("En el escalón de elevación", "On the raising step")
              : L("En el escalón de reducción", "On the lowering step"),
          ]
        : ["normal", L("La corriente pasa de forma directa", "The current goes straight through")];
    },
    stats: () => {
      const all = eventsOf("boost", "trim", "outage"),
        clicks = (some) => some.reduce((n, e) => n + 1 + (e.end ? 1 : 0), 0); // one to go and another one to come back
      return [
        [
          L("Cambios hoy", "Changes today"),
          nf0.format(clicks(today(all))),
          L("Cada uno produce un clic", "Each one, a click"),
        ],
        [L("Desde que se mide", "Since it is measured"), nf0.format(clicks(all)), ""],
        [L("Último", "The last one"), ago(all, NEVER), ""],
        [
          L("Tardan", "They take"),
          L("2 a 4 ms", "2 to 4 ms"),
          L("Según el manual del UPS", "According to the manual of the UPS"),
        ],
      ];
    },
    mind: FACTS.relays.mind(),
    physics: () => [
      "B = μ · N · I / ℓ",
      L(
        "El campo de una bobina crece con la cantidad de vueltas N y con la corriente I, y el hierro lo multiplica. Por eso una bobina de 12 V que consume menos de medio watt puede accionar un contacto de 10 A y 250 V, sin que los dos circuitos se toquen.",
        "The magnet of a coil grows with its number of turns N and with the current I, and the iron multiplies it. That is why a 12 V coil that uses less than half a watt is enough to move a switch of 10 A and 250 V, without the two circuits ever touching.",
      ),
    ],
    symbol: [
      "M4 44H22M22 32H50V56H22ZM50 44H68M36 32V24M36 20V16M76 20H92M92 20L118 8M122 20H136M36 12H104M104 12V16",
      L(
        "El rectángulo es la bobina. El contacto que acciona se dibuja aparte, unido por una línea de puntos.",
        "The rectangle is the coil. The switch that it moves is drawn apart, joined by a dotted line.",
      ),
    ],
    fails: [
      [
        L("Conmuta de forma continua", "It clicks every now and then"),
        L(
          "La tensión está justo en el límite y oscila. No es una falla: es su funcionamiento normal.",
          "The voltage is right on the edge and comes and goes. It is not a failure: it is working.",
        ),
      ],
      [
        L(
          "Hay energía, pero las tomas negras no tienen tensión",
          "There is power, but the black outlets have no voltage",
        ),
        L(
          "Un contacto gastado o pegado, si no se apagó con el botón.",
          "A worn or stuck contact, if you did not turn it off with the button.",
        ),
      ],
    ],
    tags: [
      [L("Bobina", "Coil"), [47.6, 112, 194.6]],
      [L("Chapa móvil", "Plate that moves"), [68, 119.4, 214]],
      [L("Contactos", "Contacts"), [68, 115.4, 224.8]],
    ],
  },
  mosfets: {
    look: [-1.45, 0.3],
    name: L("Transistores", "Transistors"),
    lead: L(
      "Interruptores sin partes móviles, capaces de conmutar millones de veces sin desgaste. En un corte invierten la corriente de la batería 50 veces por segundo, porque un transformador no funciona con corriente continua.",
      "Switches without moving parts, able to turn on and off millions of times without wearing out. In an outage they flip the current of the battery 50 times per second, because a transformer does not understand direct current.",
    ),
    now: () =>
      isOpen("outage") && fresh()?.output >= 50
        ? ["battery", L("Generando los 220 V", "Making the 220 V")]
        : ["quiet", L("En espera, fríos", "Waiting, cold")],
    stats: () => {
      const cuts = eventsOf("outage"),
        worked = cuts.reduce((sum, e) => sum + (e.held ?? untilOf(e) - e.start), 0);
      return [
        [
          L("Tiempo total en uso", "They worked in all"),
          worked ? duration(worked) : L("Nada", "Nothing"),
          timesSaid(cuts.length),
        ],
        [L("Última vez", "The last time"), ago(cuts, NEVER), ""],
        [
          L("Capacidad máxima", "What they can give"),
          `${MOST_W} W`,
          L("Según su manual", "According to its manual"),
        ],
        [
          L("Salen de la batería", "They take from the battery"),
          L("Más de 40 A", "Over 40 A"),
          L(`A ${MOST_W} W y 12 V`, `At ${MOST_W} W and 12 V`),
        ],
      ];
    },
    mind: FACTS.mosfets.mind(),
    physics: () => {
      const watts = wattsNow()?.[1] || MOST_W,
        amps = watts / ON_THE_WAY / 12;
      return [
        `P = I² · R = (${nf0.format(amps)} A)² × 10 mΩ = ${number(1).format(amps ** 2 * 0.01)} W`,
        L(
          `Es el calor que generarían con ${fmtW(watts)} en un corte, con una resistencia total de 10 milésimas de ohm, un valor típico. Con el doble de corriente el calor se multiplica por cuatro: por eso llevan un disipador de aluminio y hay varios en paralelo, que reparten la corriente.`,
          `It is the heat that they would make with ${fmtW(watts)} on battery, if all together they had 10 thousandths of an ohm, a typical value. With twice the current the heat is four times as much: hence the aluminium, and several of them in parallel to share the current.`,
        ),
      ];
    },
    symbol: [
      "M4 32H50M50 14V50M60 12V22M60 27V37M60 42V52M60 17H96M96 17V4M60 47H96M96 47V60M60 32H96M96 32V47M72 27L62 32L72 37",
      L(
        "La línea de la izquierda es la compuerta. No hace contacto con las otras: por eso activarlo casi no consume corriente.",
        "The line on the left is the gate. It does not touch the others: that is why turning it on hardly uses any current.",
      ),
    ],
    fails: [
      [
        L(
          "Con una batería nueva, un corte apaga el UPS de inmediato",
          "With a new battery, an outage still turns it off at once",
        ),
        L(
          "Un transistor en cortocircuito suele quemar el fusible de la batería.",
          "A shorted transistor usually takes the fuse of the battery with it.",
        ),
      ],
      [
        L(
          "Se apaga por sobrecarga con pocos equipos conectados",
          "It turns off by overload with few things plugged in",
        ),
        L(
          "Quedan menos en buen estado y no reparten la corriente.",
          "Fewer of them are fit, and they cannot share the current.",
        ),
      ],
    ],
    tags: [
      [L("El silicio", "The silicon"), [13.8, 117, 213]],
      [L("Cobre que disipa el calor", "Copper that takes the heat"), [14.4, 124, 191]],
      [L("Aletas de aluminio", "Aluminium fins"), [26, 128, 208]],
    ],
  },
  caps: {
    look: [-0.5, 0.4],
    name: L("Capacitores", "Capacitors"),
    lead: L(
      "Dos láminas de aluminio enrolladas con papel entre ambas. Se cargan cuando la tensión sube y se descargan cuando baja, y así la estabilizan para la placa.",
      "Two sheets of aluminium rolled up with paper in between. They fill up when the voltage rises and empty when it falls, and so they keep it even for the board.",
    ),
    now: () =>
      fresh()
        ? ["normal", L("Estabilizando la tensión de la placa", "Smoothing the voltage of the board")]
        : ["quiet", "—"],
    stats: () => [
      [
        L("Se cargan y descargan", "They charge and discharge"),
        L("100 veces por segundo", "100 times per second"),
        L("Dos por cada ciclo de la red", "Twice for each cycle of the mains"),
      ],
      [L("Principal causa de desgaste", "What wears them out the most"), L("El calor", "Heat"), ""],
    ],
    mind: L(
      "Después de la batería, son lo primero que envejece. Si alguno está hinchado, corresponde llevar el UPS a revisión. VoltScope no puede medirlos desde la PC.",
      "After the battery, they are the first thing to age. If you ever see one swollen at the top, it is time to have the UPS checked. VoltScope cannot measure them from the PC.",
    ),
    physics: () => [
      "Q = C · V,   ΔV = I · Δt / C",
      L(
        `Entre un pico y otro pasan 10 milésimas de segundo. Uno de 2200 µF que alimenta 0,3 A cae ΔV = 0,3 × 0,01 / 0,0022 = ${number(1).format(1.36)} V en ese tiempo; con el doble de capacidad, la mitad. En paralelo las capacidades se suman; en serie se suman sus inversas, al revés que las resistencias.`,
        `Between one peak and the next there are 10 thousandths of a second. One of 2200 µF that feeds 0.3 A falls ΔV = 0.3 × 0.01 / 0.0022 = ${number(1).format(1.36)} V in that time; with twice the capacity, half of it. In parallel their capacities add up; in series, their inverses do, the opposite of resistors.`,
      ),
    ],
    symbol: [
      "M4 32H60M60 12H66V52H60ZM76 12V52M76 32H136M44 14H52M48 10V18",
      L(
        "Dos placas que no se tocan. El + indica la polaridad: conectado al revés, se daña.",
        "Two plates that do not touch. The + warns that it has sides: connected backwards, it breaks.",
      ),
    ],
    fails: [
      [
        L(
          "Tapa hinchada, o una mancha marrón en la base",
          "Its lid is swollen, or there is a brown stain at its foot",
        ),
        L("Se secó por dentro y perdió capacidad.", "It dried up inside and lost capacity."),
      ],
      [
        L("El UPS se reinicia sin que haya cortes", "The UPS restarts by itself, without outages"),
        L("La alimentación de la placa deja de ser estable.", "The supply of the board is no longer even."),
      ],
    ],
    tags: [
      [L("Aluminio y papel, enrollados", "Aluminium and paper, rolled up"), [33, BOARD_TOP + 19, 246]],
      [L("Una terminal para cada lámina", "A leg for each sheet"), [34.6, BOARD_TOP - 1, 246]],
    ],
  },
  chip: {
    look: [-0.7, 0.62],
    name: L("Microcontrolador", "Microcontroller"),
    lead: L(
      "Una computadora diminuta con una sola tarea: medir, comparar y decidir, de forma continua. De él provienen los datos de esta página.",
      "A tiny computer that does nothing else: it measures, compares and decides, all the time. Every figure of this page comes from it.",
    ),
    now: () => (fresh() ? ["normal", L("Midiendo", "Measuring")] : ["quiet", L("Sin respuesta", "No news")]),
    stats: () => {
      const gaps = S.recent.slice(1).map((p, i) => p[0] - S.recent[i][0]),
        usual = gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
      return [
        [L("Respuestas en la última hora", "Answers in the last hour"), nf0.format(S.recent.length), ""],
        [
          L("Intervalo entre respuestas", "Between one and the next"),
          usual ? `${nf1.format(usual / 1000)} s` : "—",
          L("Lo más común", "Most of the times"),
        ],
        [L("Última", "The last one"), S.now?.at ? clock(S.now.at, true) : "—", ""],
        [
          L("Protocolo", "It speaks in"),
          "Megatec",
          L("Un lenguaje común entre los UPS", "A common language among UPS"),
        ],
      ];
    },
    mind: FACTS.chip.mind(),
    physics: () => [
      L("escalón = rango / (2ⁿ − 1)", "step = range / (2ⁿ − 1)"),
      L(
        "El chip no procesa volts, sino números: un conversor divide la tensión en escalones. Este UPS informa siempre de 2 en 2 volts, lo que corresponde a un conversor de 8 bits que reparte unos 510 V en 255 escalones. Es una deducción, pero explica por qué nunca aparece un número impar.",
        "The chip does not see volts, it sees numbers: a converter cuts the voltage into steps. This UPS always reports 2 by 2 volts, which is what a converter of 8 bits would give by sharing some 510 V among 255 steps. It is a deduction, but it explains why you will never see an odd number.",
      ),
    ],
    symbol: [
      "M44 8H96V56H44ZM30 18H44M30 28H44M30 38H44M30 48H44M96 18H110M96 28H110M96 38H110M96 48H110M64 8a6 6 0 0 0 12 0",
      L(
        "Un rectángulo con sus terminales. El interior no se dibuja: se consulta en su hoja de datos.",
        "A rectangle with its legs. What it has within is not drawn: it is read in its data sheet.",
      ),
    ],
    fails: [
      [
        L(
          "Los datos quedan congelados o muestran valores imposibles",
          "The figures freeze, or are impossible",
        ),
        L(
          "La causa más común es el cable USB. El chip es de lo último que falla.",
          "It is almost always the USB cable. The chip is among the last things to fail.",
        ),
      ],
      [
        L("No enciende ni la luz frontal", "Not even the light of the front turns on"),
        L(
          "Antes se revisa su alimentación: el fusible, la batería y los capacitores.",
          "Before it, its supply is checked: the fuse, the battery and the capacitors.",
        ),
      ],
    ],
    tags: [
      [L("El chip de silicio", "The real chip"), [49.5, BOARD_TOP + 3, 226.6]],
      [L("Hilos más finos que un cabello", "Wires thinner than a hair"), [53, BOARD_TOP + 3.8, 219]],
      [L("Terminales", "Legs"), [56, BOARD_TOP + 1.6, 236]],
    ],
  },
  buzzer: {
    look: [-0.5, 0.5],
    name: L("Alarma", "Alarm"),
    lead: L(
      "Un disco que se deforma con la electricidad y empuja el aire. No tiene control de volumen: solo cambia el ritmo, y cada ritmo tiene un significado.",
      "A disc that bends with electricity and pushes the air. It has no volume: the only thing that changes is its rhythm, and each rhythm means something else.",
    ),
    now: () =>
      S.now?.extras
        ? [S.now.extras.beeper === 2 ? "normal" : "quiet", FACTS.beeper.value()]
        : ["quiet", L("Todavía sin consultar", "It has not been asked yet")],
    stats: () => {
      const cuts = eventsOf("outage");
      return [
        [
          L("Motivos de alarma", "Reasons to sound"),
          timesSaid(cuts.length),
          L("Uno por corte", "An outage each"),
        ],
        [L("Último", "The last one"), ago(cuts, NEVER), ""],
      ];
    },
    mind: FACTS.beeper.mind(),
    physics: () => [
      L("λ = v / f = 343 m/s ÷ 2700 Hz ≈ 13 cm", "λ = v / f = 343 m/s ÷ 2700 Hz ≈ 13 cm"),
      L(
        "La cerámica es piezoeléctrica: si recibe tensión se deforma, y si se deforma genera tensión. Estos discos suelen sonar cerca de los 2700 Hz, su frecuencia de resonancia, donde con muy poca energía producen un sonido intenso, en la zona en que el oído es más sensible.",
        "The ceramic is piezoelectric: if you put a voltage on it, it bends, and if you bend it, it gives a voltage. They usually sound near 2700 Hz, because there the disc resonates and makes a lot of noise with very little energy, right where the ear is most sensitive.",
      ),
    ],
    symbol: [
      "M44 10V54M44 10a30 22 0 0 1 0 44M4 22H44M4 42H44",
      L("Una media luna con dos terminales.", "Half a moon with two legs."),
    ],
    fails: [
      [
        L("No suena en un corte", "It does not sound in an outage"),
        L(
          "Está silenciada. Se activa desde aquí o con una pulsación corta del botón.",
          "It was silenced with the button. It is turned on right here or with a touch of the button.",
        ),
      ],
      [
        L("Suena de forma continua", "It sounds without stopping"),
        L(
          "Sobrecarga: hay demasiados equipos en las tomas negras.",
          "Overload: there is too much plugged into the black outlets.",
        ),
      ],
    ],
    tags: [
      [L("Disco que vibra", "Disc that vibrates"), [27, BOARD_TOP + 4.6, 262]],
      [L("Cerámica", "Ceramic"), [22.4, BOARD_TOP + 5.1, 258.6]],
    ],
  },
  bridge: {
    look: [-0.35, 0.22],
    solid: true,
    name: L("Placa USB", "USB board"),
    lead: L(
      "El intérprete entre el UPS y la PC. Consulta los datos al microcontrolador y los deja en una memoria que la PC puede leer. Se alimenta de la PC, por el mismo cable.",
      "The translator. It asks the microcontroller for the data and leaves it written on a board that the PC can look at. The PC powers it, through the same cable.",
    ),
    now: () =>
      fresh()
        ? ["normal", L("Conectada", "Connected")]
        : ["outage", S.now?.connected ? L("No responde", "It does not answer") : L("Desconectada", "Cut")],
    stats: () => {
      const gaps = eventsOf("silent");
      return [
        [
          L("Desconexiones del USB", "Drops of the USB"),
          nf0.format(S.now?.drops ?? 0),
          S.now ? L(`Desde las ${clock(S.now.began)}`, `Since ${clock(S.now.began)}`) : "",
        ],
        [
          L("Interrupciones de datos", "Gaps without data"),
          nf0.format(gaps.length),
          gaps.length ? L(`${duration(lengthOf(gaps))} en total`, `${duration(lengthOf(gaps))} in all`) : "",
        ],
        [L("Última", "The last one"), ago(gaps, L("Ninguno", "None")), ""],
      ];
    },
    mind: FACTS.usb.mind(),
    physics: () => [
      L("t = 64 bits ÷ 1,5 Mbit/s ≈ 43 µs", "t = 64 bits ÷ 1.5 Mbit/s ≈ 43 µs"),
      L(
        "Es un USB de baja velocidad, como el de un teclado antiguo. Cada respuesta ocupa 8 bytes, que viajan como diferencia de tensión entre dos hilos: si el cable capta ruido, afecta a ambos por igual y al restarlos desaparece. Un contacto flojo, en cambio, interrumpe uno solo.",
        "It is a low speed USB, like the one of an old keyboard. Each answer is 8 bytes, and they travel as a difference of voltage between two wires: if the cable picks up noise, both get the same and it disappears when they are subtracted. A loose contact, instead, cuts only one.",
      ),
    ],
    symbol: [
      "M52 8H104V56H52ZM28 17H52M28 27H52M28 37H52M28 47H52M60 17H72M60 27H72M60 37H72M60 47H72",
      L(
        "Un conector con cuatro hilos: 5 V, masa y los dos por los que viajan los datos.",
        "A connector with four wires: 5 V, ground and the two where the data travels.",
      ),
    ],
    fails: [
      [
        L("VoltScope indica que el UPS no responde", "VoltScope says that the UPS does not answer"),
        L(
          "Cable flojo o dañado. Prueba con otro cable y otro puerto de la PC.",
          "A loose or damaged cable. Try another cable and another port of the PC.",
        ),
      ],
      [
        L(
          "Se desconecta por momentos y vuelve por sí solo",
          "It drops now and then and comes back by itself",
        ),
        L(
          "Un contacto defectuoso. La protección del UPS sigue funcionando.",
          "A contact that is not good. The UPS goes on protecting all the same.",
        ),
      ],
    ],
    tags: [
      [L("Chip USB", "USB chip"), [20, 114, 258]],
      [L("Conector del cable", "Where the cable goes"), [30, 125, 268]],
    ],
  },
  board: {
    look: [-0.8, 0.62],
    solid: true,
    name: L("Placa principal", "Main board"),
    lead: L(
      "El punto de encuentro de todos los componentes. Recibe la red por un lado y la batería por el otro, y según lo que mida el microcontrolador, entrega una u otra.",
      "Where everybody meets. The mains come in on one side, the battery on the other, and depending on what the microcontroller measures, one or the other goes out.",
    ),
    now: () => {
      const [, text] = TOLD.board();
      return [isOpen("outage") ? "battery" : fresh() ? "normal" : "quiet", text];
    },
    stats: () => {
      const measured = S.volts.reduce((sum, one) => sum + one[1], 0);
      return [
        [
          L("Supervisada en las últimas 24 h", "Watched in the last 24 h"),
          measured ? duration(measured * 1000) : "—",
          "",
        ],
        [
          L("Eventos resueltos hoy", "Things it solved today"),
          nf0.format(today(eventsOf("boost", "trim", "outage")).length),
          L("Cortes y correcciones", "Outages and corrections"),
        ],
        [
          L("Pasa a la batería en", "Goes to battery in"),
          L("2 a 4 ms", "2 to 4 ms"),
          L("Según su manual", "According to its manual"),
        ],
      ];
    },
    mind: FACTS.board.mind(),
    physics: () => {
      const r = fresh(),
        watts = wattsNow()?.[1];
      return [
        watts
          ? `ΣI = 0,   I = P / (V · cos φ) = ${nf0.format(roundTen(watts))} / (${r.output} × ${number(2).format(USUAL_FACTOR)}) = ${number(1).format(watts / r.output / USUAL_FACTOR)} A`
          : "ΣI = 0",
        L(
          "Es la primera ley de Kirchhoff: en cada nodo de la placa, la corriente que entra es igual a la que sale. Los equipos se conectan en paralelo a las tomas negras: todos reciben la misma tensión y sus corrientes se suman. Esa suma es la que el UPS debe poder entregar.",
          "It is the first law of Kirchhoff: at each node of the board, the current that comes in is the one that goes out. Your devices hang in parallel from the black outlets: all of them get the same voltage and their currents add up. That sum is what the UPS has to be able to give.",
        ),
      ];
    },
    symbol: [
      "M4 32H136M44 32V6M96 32V58M40 32a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M92 32a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M66 4V60",
      L(
        "Donde hay un punto, los cables se conectan. Donde no lo hay, se cruzan sin tocarse.",
        "Where there is a dot, the wires touch. Where there is none, they cross without touching.",
      ),
    ],
    fails: [
      [
        L("Funciona o falla al moverlo", "It works or stops working when you move it"),
        L(
          "Una soldadura agrietada: hace contacto de forma intermitente.",
          "A cracked solder joint: it makes contact sometimes.",
        ),
      ],
      [
        L(
          "El fusible trasero se activó y vuelve a activarse",
          "The fuse of the back went off, and it goes off again",
        ),
        L(
          "Si ocurre con poca carga, la falla es interna.",
          "If it happens with little load, the problem is inside.",
        ),
      ],
    ],
    tags: ["mosfets", "relays", "chip", "caps", "buzzer"].map((key) => [
      TOLD[key]()[0],
      {
        mosfets: [22, 131, 208],
        relays: [61, 121, 204],
        chip: [49.5, 110, 226],
        caps: [26, 129, 246],
        buzzer: [24, 116, 260],
      }[key],
      key,
    ]),
  },
};
const PART_KEYS = Object.keys(PARTS);
