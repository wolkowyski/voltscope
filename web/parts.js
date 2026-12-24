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
 * it did here. `mind`: what to have in mind. `physics`: the formula behind it, with the figures of now, and what it says. `tags`: the names of what it has within, with their place. `solid`: it has
 * nothing to open.
 */
const PARTS = {
  battery: {
    look: [-1.05, 0.34],
    name: L("Batería", "Battery"),
    lead: L(
      "Seis celdas de 2 V en fila, llenas de placas de plomo. Es lo único que mantiene prendidos tus equipos en un corte, y lo primero que se gasta.",
      "Six cells of 2 V in a row, full of lead plates. It is the only thing that keeps your devices on in an outage, and the first thing that wears out.",
    ),
    now: () =>
      isOpen("outage")
        ? ["battery", L(`Trabajando, con ${fmtV1(S.now.volts)}`, `Working, with ${fmtV1(S.now.volts)}`)]
        : ["normal", L(`Cargando, con ${fmtV1(S.now.volts)}`, `Charging, with ${fmtV1(S.now.volts)}`)],
    stats: () => {
      const cuts = eventsOf("outage"),
        held = Math.max(0, ...cuts.map((e) => e.held ?? seenOf(e)));
      return [
        [
          L("Cortes que enfrentó", "Outages it faced"),
          nf0.format(cuts.length),
          ago(cuts, L("Ninguno todavía", "None yet")),
        ],
        [
          L("Lo más que se la vio trabajar", "The longest it was seen working"),
          held ? duration(held) : "—",
          "",
        ],
        [
          L("Según su manual", "According to its manual"),
          L("9 a 11 min", "9 to 11 min"),
          L("Nueva y con poca carga", "New and with little load"),
        ],
        [
          L("Vida útil", "Life"),
          L("Unos 3 años", "About 3 years"),
          L("Menos si hace calor", "Less if it is hot"),
        ],
      ];
    },
    mind: L(
      "Con luz no hay forma de saber si está sana: el UPS muestra la tensión del cargador. Si en un corte cae por debajo de 11 V en segundos, hay que cambiarla. Lleva una de 12 V y 7 Ah.",
      "With power there is no way to know if it is healthy: the UPS shows the voltage of the charger. If in an outage it falls below 11 V in seconds, it has to be replaced. It takes one of 12 V and 7 Ah.",
    ),
    physics: () => {
      const ah = MODEL?.ah ?? 7.2,
        watts = wattsNow()?.[1];
      return [
        `E = V · Q = 12 V × ${fmtHours(ah)} = ${nf0.format(12 * ah)} Wh`,
        L(
          `Las seis celdas están en serie: sus tensiones se suman, 6 × 2 V = 12 V, y por todas pasa la misma corriente.${watts ? ` Para dar los ${fmtW(watts)} de ahora tendría que entregar I = P / V, unos ${nf0.format(watts / ON_THE_WAY / 12)} A. Una de este tamaño se agota en minutos.` : ""}`,
          `The six cells are in series: their voltages add up, 6 × 2 V = 12 V, and the same current goes through all of them.${watts ? ` To give the ${fmtW(watts)} of now it would have to deliver I = P / V, about ${nf0.format(watts / ON_THE_WAY / 12)} A. One of this size runs out in minutes.` : ""}`,
        ),
      ];
    },
    tags: [
      [L("Una celda, 2 V", "One cell, 2 V"), [50, 86, 37]],
      [L("Válvula", "Valve"), [50, 99.4, 115]],
      [L("Placas de plomo", "Lead plates"), [21, 46, 98]],
      [L("Puente entre celdas", "Bridge between cells"), [71, 87, 147]],
    ],
  },
  transformer: {
    look: [-2.2, 0.36],
    name: L("Transformador", "Transformer"),
    lead: L(
      "Dos alambres enrollados en el mismo hierro, sin tocarse. La tensión que sale depende de cuántas vueltas usa cada uno: elegir otra salida del alambre es lo que la sube o la baja.",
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
        ? [inputNow().zone, `${by > 0 ? L("Suma", "Adds") : L("Saca", "Takes away")} ${fmtV(Math.abs(by))}`]
        : ["normal", L("En reposo: la tensión pasa derecho", "At rest: the voltage goes straight through")];
    },
    stats: () => {
      const all = eventsOf("boost", "trim"),
        most = Math.max(0, ...all.map((e) => e.worst ?? 0));
      return [
        [
          L("Trabajó hoy", "Worked today"),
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
        [L("Lo más que corrigió", "The most it corrected"), most ? fmtV(most) : "—", ""],
        [L("La última vez", "The last time"), ago(all, NEVER), ""],
      ];
    },
    mind: L(
      "Es la pieza más pesada. Un zumbido parejo es normal, y también que esté tibio cuando corrige.",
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
          "Es la ley de Faraday: el mismo campo magnético atraviesa los dos alambres, y cada vuelta aporta la misma tensión. Para subir un 14 % alcanza con usar 114 vueltas por cada 100. La potencia no cambia: si sube la tensión, baja la corriente en la misma proporción.",
          "It is Faraday's law: the same magnetic field goes through both wires, and each turn gives the same voltage. To raise it 14 % it is enough to use 114 turns for each 100. The power does not change: if the voltage goes up, the current goes down by the same proportion.",
        ),
      ];
    },
    tags: [
      [L("Núcleo de hierro", "Iron core"), [50, 61, 214]],
      [L("Pocas vueltas gruesas, 12 V", "A few thick turns, 12 V"), [34.4, 48, 214]],
      [L("Muchas vueltas finas, 220 V", "Many thin turns, 220 V"), [31.4, 25, 224]],
    ],
  },
  relays: {
    look: [-0.75, 0.42],
    name: L("Relés", "Relays"),
    lead: L(
      "Llaves que mueve un imán en lugar de un dedo. Eligen por dónde pasa la corriente: derecho, por el escalón de subida o por el de bajada. En un corte, separan al UPS de la red.",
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
              ? L("En el escalón de subida", "On the raising step")
              : L("En el escalón de bajada", "On the lowering step"),
          ]
        : ["normal", L("La corriente pasa derecho", "The current goes straight through")];
    },
    stats: () => {
      const all = eventsOf("boost", "trim", "outage"),
        clicks = (some) => some.reduce((n, e) => n + 1 + (e.end ? 1 : 0), 0); // one to go and another one to come back
      return [
        [
          L("Cambios hoy", "Changes today"),
          nf0.format(clicks(today(all))),
          L("Cada uno, un clic", "Each one, a click"),
        ],
        [L("Desde que se mide", "Since it is measured"), nf0.format(clicks(all)), ""],
        [L("El último", "The last one"), ago(all, NEVER), ""],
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
        "El imán de una bobina crece con la cantidad de vueltas N y con la corriente I, y el hierro lo multiplica. Por eso una bobina de 12 V que gasta menos de medio watt alcanza para mover una llave de 10 A y 250 V, sin que los dos circuitos se toquen nunca.",
        "The magnet of a coil grows with its number of turns N and with the current I, and the iron multiplies it. That is why a 12 V coil that uses less than half a watt is enough to move a switch of 10 A and 250 V, without the two circuits ever touching.",
      ),
    ],
    tags: [
      [L("Bobina", "Coil"), [68, 112, 214.4]],
      [L("Chapa que se mueve", "Plate that moves"), [68, 118.4, 218]],
      [L("Contactos", "Contacts"), [68, 115, 223.6]],
    ],
  },
  mosfets: {
    look: [-1.45, 0.3],
    name: L("Transistores", "Transistors"),
    lead: L(
      "Llaves sin partes que se muevan, capaces de prender y apagar millones de veces sin gastarse. En un corte le dan vuelta la corriente a la batería 50 veces por segundo, porque un transformador no entiende la corriente continua.",
      "Switches without moving parts, able to turn on and off millions of times without wearing out. In an outage they flip the current of the battery 50 times per second, because a transformer does not understand direct current.",
    ),
    now: () =>
      isOpen("outage") && fresh()?.output >= 50
        ? ["battery", L("Haciendo los 220 V", "Making the 220 V")]
        : ["quiet", L("En espera, fríos", "Waiting, cold")],
    stats: () => {
      const cuts = eventsOf("outage"),
        worked = cuts.reduce((sum, e) => sum + (e.held ?? untilOf(e) - e.start), 0);
      return [
        [
          L("Trabajaron en total", "They worked in all"),
          worked ? duration(worked) : L("Nada", "Nothing"),
          timesSaid(cuts.length),
        ],
        [L("La última vez", "The last time"), ago(cuts, NEVER), ""],
        [
          L("Lo que pueden dar", "What they can give"),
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
          `Es el calor que harían con ${fmtW(watts)} a batería, si entre todos sumaran 10 milésimas de ohm, un valor típico. Con el doble de corriente el calor se multiplica por cuatro: de ahí el aluminio, y que haya varios en paralelo para repartirse la corriente.`,
          `It is the heat that they would make with ${fmtW(watts)} on battery, if all together they had 10 thousandths of an ohm, a typical value. With twice the current the heat is four times as much: hence the aluminium, and several of them in parallel to share the current.`,
        ),
      ];
    },
    tags: [
      [L("El silicio", "The silicon"), [13.8, 117, 213]],
      [L("Cobre que se lleva el calor", "Copper that takes the heat"), [14.4, 124, 191]],
      [L("Aletas de aluminio", "Aluminium fins"), [26, 128, 208]],
    ],
  },
  caps: {
    look: [-0.5, 0.4],
    name: L("Capacitores", "Capacitors"),
    lead: L(
      "Dos láminas de aluminio enrolladas con papel en el medio. Se llenan cuando la tensión sube y se vacían cuando baja, y así la dejan pareja para la placa.",
      "Two sheets of aluminium rolled up with paper in between. They fill up when the voltage rises and empty when it falls, and so they keep it even for the board.",
    ),
    now: () =>
      fresh()
        ? ["normal", L("Emparejando la tensión de la placa", "Smoothing the voltage of the board")]
        : ["quiet", "—"],
    stats: () => [
      [
        L("Se cargan y descargan", "They charge and discharge"),
        L("100 veces por segundo", "100 times per second"),
        L("Dos por cada vuelta de la red", "Twice for each cycle of the mains"),
      ],
      [L("Lo que más los gasta", "What wears them out the most"), L("El calor", "Heat"), ""],
    ],
    mind: L(
      "Son, después de la batería, lo que primero envejece. Si alguna vez ves uno hinchado arriba, es hora de llevar el UPS a revisar. VoltScope no puede medirlos desde la PC.",
      "After the battery, they are the first thing to age. If you ever see one swollen at the top, it is time to have the UPS checked. VoltScope cannot measure them from the PC.",
    ),
    physics: () => [
      "Q = C · V,   ΔV = I · Δt / C",
      L(
        `Entre un pico y otro pasan 10 milésimas. Uno de 2200 µF que alimenta 0,3 A cae ΔV = 0,3 × 0,01 / 0,0022 = ${number(1).format(1.36)} V en ese rato; con el doble de capacidad, la mitad. En paralelo las capacidades se suman; en serie se suman sus inversas, al revés que las resistencias.`,
        `Between one peak and the next there are 10 thousandths of a second. One of 2200 µF that feeds 0.3 A falls ΔV = 0.3 × 0.01 / 0.0022 = ${number(1).format(1.36)} V in that time; with twice the capacity, half of it. In parallel their capacities add up; in series, their inverses do, the opposite of resistors.`,
      ),
    ],
    tags: [
      [L("Aluminio y papel, enrollados", "Aluminium and paper, rolled up"), [33, BOARD_TOP + 19, 246]],
      [L("Una pata para cada lámina", "A leg for each sheet"), [34.6, BOARD_TOP - 1, 246]],
    ],
  },
  chip: {
    look: [-0.7, 0.62],
    name: L("Microcontrolador", "Microcontroller"),
    lead: L(
      "Una computadora chiquita que no hace otra cosa: mide, compara y decide, todo el tiempo. De él sale cada dato de esta página.",
      "A tiny computer that does nothing else: it measures, compares and decides, all the time. Every figure of this page comes from it.",
    ),
    now: () => (fresh() ? ["normal", L("Midiendo", "Measuring")] : ["quiet", L("Sin noticias", "No news")]),
    stats: () => {
      const gaps = S.recent.slice(1).map((p, i) => p[0] - S.recent[i][0]),
        usual = gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
      return [
        [L("Respuestas en la última hora", "Answers in the last hour"), nf0.format(S.recent.length), ""],
        [
          L("Entre una y otra", "Between one and the next"),
          usual ? `${nf1.format(usual / 1000)} s` : "—",
          L("Lo más común", "Most of the times"),
        ],
        [L("La última", "The last one"), S.now?.at ? clock(S.now.at, true) : "—", ""],
        [
          L("Habla en", "It speaks in"),
          "Megatec",
          L("Un idioma común entre los UPS", "A common language among UPS"),
        ],
      ];
    },
    mind: FACTS.chip.mind(),
    physics: () => [
      L("escalón = rango / (2ⁿ − 1)", "step = range / (2ⁿ − 1)"),
      L(
        "El chip no ve volts, ve números: un conversor corta la tensión en escalones. Este UPS informa siempre de 2 en 2 volts, lo que daría un conversor de 8 bits repartiendo unos 510 V en 255 escalones. Es una deducción, pero explica por qué nunca vas a ver un número impar.",
        "The chip does not see volts, it sees numbers: a converter cuts the voltage into steps. This UPS always reports 2 by 2 volts, which is what a converter of 8 bits would give by sharing some 510 V among 255 steps. It is a deduction, but it explains why you will never see an odd number.",
      ),
    ],
    tags: [
      [L("El chip de verdad", "The real chip"), [49.5, BOARD_TOP + 3, 226.6]],
      [L("Hilos más finos que un pelo", "Wires thinner than a hair"), [53, BOARD_TOP + 3.8, 219]],
      [L("Patas", "Legs"), [56, BOARD_TOP + 1.6, 236]],
    ],
  },
  buzzer: {
    look: [-0.5, 0.5],
    name: L("Alarma", "Alarm"),
    lead: L(
      "Un disco que se dobla con la electricidad y empuja el aire. No tiene volumen: lo único que cambia es el ritmo, y cada ritmo quiere decir otra cosa.",
      "A disc that bends with electricity and pushes the air. It has no volume: the only thing that changes is its rhythm, and each rhythm means something else.",
    ),
    now: () => [S.now?.extras?.beeper === 2 ? "normal" : "quiet", FACTS.beeper.value()],
    stats: () => {
      const cuts = eventsOf("outage");
      return [
        [
          L("Motivos para sonar", "Reasons to sound"),
          timesSaid(cuts.length),
          L("Un corte cada una", "An outage each"),
        ],
        [L("El último", "The last one"), ago(cuts, NEVER), ""],
      ];
    },
    mind: FACTS.beeper.mind(),
    physics: () => [
      L("λ = v / f = 343 m/s ÷ 2700 Hz ≈ 13 cm", "λ = v / f = 343 m/s ÷ 2700 Hz ≈ 13 cm"),
      L(
        "La cerámica es piezoeléctrica: si le ponés tensión se deforma, y si la deformás da tensión. Suelen sonar cerca de los 2700 Hz, porque ahí el disco resuena y con muy poca energía hace mucho ruido, justo donde el oído es más sensible.",
        "The ceramic is piezoelectric: if you put a voltage on it, it bends, and if you bend it, it gives a voltage. They usually sound near 2700 Hz, because there the disc resonates and makes a lot of noise with very little energy, right where the ear is most sensitive.",
      ),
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
      "La traductora. Le pregunta los datos al microcontrolador y los deja anotados en una pizarra que la PC puede mirar. La alimenta la PC, por el mismo cable.",
      "The translator. It asks the microcontroller for the data and leaves it written on a board that the PC can look at. The PC powers it, through the same cable.",
    ),
    now: () =>
      fresh()
        ? ["normal", L("Conectada", "Connected")]
        : ["outage", S.now?.connected ? L("No contesta", "It does not answer") : L("Cortada", "Cut")],
    stats: () => {
      const gaps = eventsOf("silent");
      return [
        [
          L("Caídas del USB", "Drops of the USB"),
          nf0.format(S.now?.drops ?? 0),
          S.now ? L(`Desde las ${clock(S.now.began)}`, `Since ${clock(S.now.began)}`) : "",
        ],
        [
          L("Huecos sin datos", "Gaps without data"),
          nf0.format(gaps.length),
          gaps.length ? L(`${duration(lengthOf(gaps))} en total`, `${duration(lengthOf(gaps))} in all`) : "",
        ],
        [L("El último", "The last one"), ago(gaps, L("Ninguno", "None")), ""],
      ];
    },
    mind: FACTS.usb.mind(),
    physics: () => [
      L("t = 64 bits ÷ 1,5 Mbit/s ≈ 43 µs", "t = 64 bits ÷ 1.5 Mbit/s ≈ 43 µs"),
      L(
        "Es un USB de baja velocidad, como el de un teclado viejo. Cada respuesta son 8 bytes, y viajan como diferencia de tensión entre dos hilos: si el cable toma ruido, lo toman los dos por igual y al restarlos desaparece. Un contacto flojo, en cambio, corta uno solo.",
        "It is a low speed USB, like the one of an old keyboard. Each answer is 8 bytes, and they travel as a difference of voltage between two wires: if the cable picks up noise, both get the same and it disappears when they are subtracted. A loose contact, instead, cuts only one.",
      ),
    ],
    tags: [
      [L("Chip USB", "USB chip"), [20, 114, 258]],
      [L("Donde va el cable", "Where the cable goes"), [30, 125, 268]],
    ],
  },
  board: {
    look: [-0.8, 0.62],
    solid: true,
    name: L("Placa principal", "Main board"),
    lead: L(
      "Donde se encuentran todos. Por un lado entra la red, por el otro la batería, y según lo que mida el microcontrolador, sale una o la otra.",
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
          L("Vigilada en las últimas 24 h", "Watched in the last 24 h"),
          measured ? duration(measured * 1000) : "—",
          "",
        ],
        [
          L("Cosas que resolvió hoy", "Things it solved today"),
          nf0.format(today(eventsOf("boost", "trim", "outage")).length),
          L("Cortes y correcciones", "Outages and corrections"),
        ],
        [
          L("Pasa a batería en", "Goes to battery in"),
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
          "Es la primera ley de Kirchhoff: en cada nudo de la placa, la corriente que entra es la que sale. Tus equipos cuelgan en paralelo de las tomas negras: todos reciben la misma tensión y sus corrientes se suman. Esa suma es la que el UPS tiene que poder dar.",
          "It is the first law of Kirchhoff: at each node of the board, the current that comes in is the one that goes out. Your devices hang in parallel from the black outlets: all of them get the same voltage and their currents add up. That sum is what the UPS has to be able to give.",
        ),
      ];
    },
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

/* ---------- something to try with each one ---------- */
/** What moves by itself moves while it is seen, and only one at a time. */
let running = null;
function keepRunning(step) {
  const mine = (running = {});
  let before = performance.now();
  requestAnimationFrame(function go(now) {
    if (running !== mine) return;
    if (motionOn() && looking()) step(Math.min(now - before, 100) / 1000);
    before = now;
    requestAnimationFrame(go);
  });
}
/** Some buttons of which one is chosen. `options`: `[value, name]`. */
function pickOne(label, options, value, run) {
  const box = el(
    "div",
    { className: "choice", role: "group", "aria-label": label },
    options.map(([id, name]) => el("button", { type: "button", data: { pick: id } }, name)),
  );
  const set = (id) => {
    mark(box, "pick", id);
    run(id);
  };
  onPick(box, "pick", set);
  slidingSizes.observe(box);
  box.start = () => set(value);
  return box;
}
/** Something that slides between two figures, and says how much it is. */
function slideOne(label, { min, max, step = 1, value, say }, run) {
  const input = el("input", { type: "range", min, max, step }),
    figure = el("output", {}),
    box = el("label", { className: "slide" }, el("span", {}, label), figure, input);
  input.value = value;
  const set = () => {
    setText(figure, say(Number(input.value)));
    run(Number(input.value));
  };
  input.addEventListener("input", set);
  box.start = set;
  box.input = input;
  return box;
}
const sheetOfSvg = (height, ...children) =>
  svg("svg", { viewBox: `0 0 480 ${height}`, "aria-hidden": "true" }, ...children);
const word = (x, y, text, more = {}) => svg("text", { x, y, ...more }, text);
const trail = (d, more = {}) => svg("path", { d, ...more });

/** Each one gets its box, that of its controls and how to say what is seen. Gives what to do with each new reading, if anything. */
const TRIALS = {
  transformer(box, controls, say) {
    const Y = (v) => 16 + ((285 - v) / 135) * 190,
      left = trail("", { class: "wire" }),
      right = trail("", { class: "wire" }),
      sun = word(36, 0, "", { class: "figure-in" }),
      moon = word(444, 0, "", { class: "figure-in", "text-anchor": "end" }),
      taps = [-34, 0, 34].map((dy) => svg("circle", { cx: 268, cy: 111 + dy, r: 4, class: "tap" }));
    const coil = (x, turns, side) =>
      Array.from({ length: turns }, (_, i) => {
        const step = 104 / turns;
        return `M${x} ${59 + i * step}a${step / 2 + 3} ${step / 2} 0 0 ${side} 0 ${step}`;
      }).join("");
    box.append(
      sheetOfSvg(
        224,
        svg("rect", {
          x: 28,
          y: Y(S.config.high),
          width: 424,
          height: Y(S.config.low) - Y(S.config.high),
          class: "usual",
        }),
        word(32, Y(S.config.high) + 15, L("lo normal", "the normal"), { class: "small" }),
        svg("rect", { x: 232, y: 50, width: 4, height: 122, class: "iron" }),
        svg("rect", { x: 241, y: 50, width: 4, height: 122, class: "iron" }),
        trail(coil(222, 7, 1), { class: "copper" }),
        trail(coil(256, 9, 0), { class: "copper" }),
        taps,
        left,
        right,
        sun,
        moon,
      ),
    );
    // It remembers, as the UPS does: that is why between two voltages it depends on where it comes from.
    let step = Math.sign(correction() ?? 0);
    const slide = slideOne(
      L("Entran", "Comes in"),
      {
        min: UPS_LOW,
        max: UPS_HIGH,
        value: Math.min(Math.max(fresh()?.input || 214, UPS_LOW), UPS_HIGH),
        say: fmtV,
      },
      (v) => {
        if (v <= RAISES) step = 1;
        else if (v >= LOWERS) step = -1;
        else if ((step > 0 && v >= LETS_GO) || (step < 0 && v <= 2 * NOMINAL - LETS_GO)) step = 0;
        const out = Math.round(v * (step > 0 ? 1.14 : step < 0 ? 0.87 : 1)),
          tap = 111 - step * 34;
        left.setAttribute("d", `M28 ${Y(v)}H150C190 ${Y(v)} 190 59 222 59`);
        right.setAttribute("d", `M268 ${tap}C300 ${tap} 300 ${Y(out)} 330 ${Y(out)}H452`);
        left.dataset.tone = zoneOf(v);
        right.dataset.tone = zoneOf(out);
        for (const [node, volts] of [
          [sun, v],
          [moon, out],
        ]) {
          node.setAttribute("y", Y(volts) - 10);
          setText(node, fmtV(volts));
        }
        taps.forEach((one, i) => one.classList.toggle("on", i === 1 - step));
        const between = v > RAISES && v < LETS_GO;
        say(
          step > 0
            ? between
              ? L(
                  `Con ${v} V la sigue subiendo: recién la suelta en ${LETS_GO} V. Si vinieras desde más arriba, la dejaría pasar.`,
                  `With ${v} V it goes on raising it: it only lets go at ${LETS_GO} V. If you came from further up, it would let it through.`,
                )
              : L(
                  `Por debajo de ${RAISES} V usa la salida con más vueltas: suma un 14 % y salen ${out} V.`,
                  `Below ${RAISES} V it uses the end with more turns: it adds 14 % and ${out} V go out.`,
                )
            : step < 0
              ? L(
                  `Cerca de ${LOWERS} V pasa a la salida con menos vueltas: saca un 13 % y salen ${out} V. Esto lo dicen los manuales de otros Powercom: en este UPS todavía no se vio.`,
                  `Near ${LOWERS} V it goes to the end with fewer turns: it takes away 13 % and ${out} V go out. This is what the manuals of other Powercom say: it has not been seen on this UPS yet.`,
                )
              : between
                ? L(
                    `Con ${v} V la deja pasar, porque venía de más arriba. Bajá hasta ${RAISES} V y volvé: vas a ver que ahí ya no la suelta.`,
                    `With ${v} V it lets it through, because it came from further up. Go down to ${RAISES} V and come back: you will see that then it does not let go.`,
                  )
                : L(
                    `Con ${v} V no hace falta corregir: sale lo mismo que entra.`,
                    `With ${v} V there is no need to correct: the same goes out.`,
                  ),
        );
      },
    );
    controls.append(slide);
    slide.start();
  },
  relays(box, controls, say) {
    const drawing = sheetOfSvg(
      200,
      // The coil around its iron, and its two wires.
      svg("rect", { x: 122, y: 74, width: 14, height: 96, class: "iron" }),
      svg("rect", { x: 122, y: 164, width: 96, height: 10, class: "iron" }),
      svg("rect", { x: 208, y: 48, width: 10, height: 126, class: "iron" }),
      Array.from({ length: 8 }, (_, i) => trail(`M108 ${84 + i * 9}h42`, { class: "copper" })),
      trail("M20 84H108M20 147H108", { class: "wire coil" }),
      word(20, 74, "12 V", { class: "small" }),
      svg(
        "g",
        { class: "arm" },
        svg("rect", { x: 112, y: 44, width: 106, height: 8, class: "iron" }),
        trail("M218 48H330", { class: "copper" }),
        svg("circle", { cx: 326, cy: 53, r: 5, class: "tap on" }),
      ),
      svg("circle", { cx: 326, cy: 79, r: 5, class: "tap on" }),
      trail("M326 84V120H452", { class: "wire load" }),
      trail("M218 48V20H452", { class: "wire load" }),
      word(452, 146, L("a tus equipos", "to your devices"), { class: "small", "text-anchor": "end" }),
      word(452, 40, L("de la pared", "from the wall"), { class: "small", "text-anchor": "end" }),
    );
    box.append(drawing);
    const choice = pickOne(
      L("La bobina", "The coil"),
      [
        ["off", L("Bobina sin corriente", "Coil without current")],
        ["on", L("Con corriente", "With current")],
      ],
      "off",
      (id) => {
        drawing.dataset.on = id;
        say(
          id === "on"
            ? L(
                "La corriente convierte la bobina en un imán, que baja la chapa. Los contactos se tocan: ese es el clic. Con apenas 12 V se maneja toda la corriente de tus equipos.",
                "The current turns the coil into a magnet, which pulls the plate down. The contacts touch: that is the click. With barely 12 V all the current of your devices is driven.",
              )
            : L(
                "Sin corriente no hay imán: un resorte levanta la chapa y los contactos quedan separados. Si el UPS se queda sin nada, vuelve solo a esta posición.",
                "Without current there is no magnet: a spring lifts the plate and the contacts stay apart. If the UPS is left without anything, it goes back to this position by itself.",
              ),
        );
      },
    );
    controls.append(choice);
    choice.start();
  },
  battery(box, controls, say) {
    const X = (s) => 44 + (s / 10) * 420,
      Y = (v) => 14 + ((14.2 - v) / 4.6) * 160,
      cut = eventsOf("outage").find((e) => e.curve?.length > 1);
    const path = (points) =>
        points
          .map(
            ([s, v], i) =>
              `${i ? "L" : "M"}${X(Math.min(s, 10)).toFixed(1)} ${Y(Math.max(v, 9.6)).toFixed(1)}`,
          )
          .join(""),
      flat = [
        [0, 13.7],
        [10, 13.7],
      ],
      healthy = [
        [0, 13.7],
        [0.4, 12.6],
        [1.2, 12.3],
        [10, 12.2],
      ],
      own = cut && [[0, cut.curve[0][1]], ...cut.curve.map(([ms, v]) => [ms / 1000, v])];
    const good = trail("", { class: "trace model" }),
      yours = trail("", { class: "trace own" });
    box.append(
      sheetOfSvg(
        204,
        [14, 12, 10].flatMap((v) => [
          trail(`M44 ${Y(v)}H464`, { class: "level-line" }),
          word(36, Y(v) + 4, `${v} V`, { class: "small", "text-anchor": "end" }),
        ]),
        trail(`M44 ${Y(10.5)}H464`, { class: "limit" }),
        word(464, Y(10.5) + 15, L("agotada", "empty"), { class: "small", "text-anchor": "end" }),
        word(44, 198, "0 s", { class: "small" }),
        word(464, 198, "10 s", { class: "small", "text-anchor": "end" }),
        good,
        yours,
      ),
    );
    const choice = pickOne(
      L("Cuándo", "When"),
      [
        ["mains", L("Con luz", "With power")],
        ["cut", L("En un corte", "In an outage")],
      ],
      "mains",
      (id) => {
        const falls = id === "cut";
        good.setAttribute("d", path(falls ? healthy : flat));
        yours.setAttribute("d", falls ? (own ? path(own) : "") : path(flat));
        for (const line of [good, yours]) redrawTrace(line);
        say(
          !falls
            ? L(
                "Con luz, una batería sana y una agotada se ven iguales: lo que se mide es el cargador, cerca de 13,7 V.",
                "With power, a healthy battery and a spent one look the same: what is measured is the charger, near 13.7 V.",
              )
            : own
              ? L(
                  `En un corte queda sola y se nota. La línea gruesa es la tuya, ${when(cut.start).toLowerCase()}; la punteada, un ejemplo de una sana.`,
                  `In an outage it is on its own, and it shows. The thick line is yours, ${when(cut.start).toLowerCase()}; the dashed one, an example of a healthy one.`,
                )
              : L(
                  "En un corte queda sola y se nota. La punteada es un ejemplo de una sana; la tuya se va a dibujar acá con el próximo corte.",
                  "In an outage it is on its own, and it shows. The dashed line is an example of a healthy one; yours will be drawn here with the next outage.",
                ),
        );
      },
    );
    controls.append(choice);
    choice.start();
  },
  mosfets(box, controls, say) {
    const X = (ms) => 20 + (ms / 40) * 440,
      Y = (v) => 150 - v * 44, // from −1 to 1
      wave = (ms) => [1, 0, -1, 0][Math.floor(((ms + 17.5) % 20) / 5)], // 5 ms to a side, 5 ms resting
      line = (at) =>
        Array.from(
          { length: 401 },
          (_, i) => `${i ? "L" : "M"}${X(i / 10).toFixed(1)} ${Y(at(i / 10)).toFixed(1)}`,
        ).join("");
    const head = trail("M0 98V202", { class: "needle" }),
      groups = ["A", "B"].map((name, i) =>
        svg(
          "g",
          { class: "bank" },
          svg("rect", { x: 128 + i * 130, y: 16, width: 94, height: 52, rx: 6 }),
          word(175 + i * 130, 48, L(`Grupo ${name}`, `Group ${name}`), { "text-anchor": "middle" }),
        ),
      );
    box.append(
      sheetOfSvg(
        216,
        word(20, 38, "12 V", {}),
        word(20, 56, L("batería", "battery"), { class: "small" }),
        groups,
        word(460, 38, "220 V", { "text-anchor": "end" }),
        word(460, 56, L("a tus equipos", "to your devices"), { class: "small", "text-anchor": "end" }),
        trail(`M20 ${Y(0)}H460`, { class: "level-line" }),
        trail(
          line((ms) => Math.sin((ms / 10) * Math.PI)),
          { class: "trace model" },
        ),
        trail(line(wave), { class: "trace own" }),
        head,
      ),
    );
    let ms = 0,
      held = false;
    const show = (at) => {
      ms = at;
      const side = wave(at);
      head.setAttribute("transform", `translate(${X(at)} 0)`);
      groups[0].classList.toggle("on", side > 0);
      groups[1].classList.toggle("on", side < 0);
    };
    const slide = slideOne(
      L("Cámara lenta", "Slow motion"),
      { min: 0, max: 40, step: 0.1, value: 0, say: (v) => `${nf1.format(v)} ms` },
      show,
    );
    slide.input.addEventListener("pointerdown", () => (held = true));
    slide.input.addEventListener("keydown", () => (held = true));
    controls.append(slide);
    slide.start();
    say(
      L(
        "Un grupo empuja la corriente para un lado, el otro para el contrario, y entre medio descansan. El transformador eleva eso a 220 V. La línea punteada es la onda de la red: la del UPS es una aproximación en escalones, que a una PC le alcanza.",
        "One group pushes the current one way, the other the opposite way, and in between they rest. The transformer raises that to 220 V. The dashed line is the wave of the mains: the one of the UPS is an approximation in steps, which is enough for a PC.",
      ),
    );
    keepRunning((seconds) => {
      if (held) return;
      slide.input.value = (ms + seconds * 8) % 40;
      slide.start();
    });
  },
  caps(box, controls, say) {
    const X = (ms) => 20 + (ms / 40) * 440,
      Y = (v) => 184 - v * 150,
      raw = (ms) => Math.abs(Math.sin((ms / 10) * Math.PI)),
      path = (at) =>
        Array.from(
          { length: 401 },
          (_, i) => `${i ? "L" : "M"}${X(i / 10).toFixed(1)} ${Y(at[i]).toFixed(1)}`,
        ).join(""),
      bumps = Array.from({ length: 401 }, (_, i) => raw(i / 10)),
      out = trail("", { class: "trace own" });
    box.append(
      sheetOfSvg(
        200,
        trail(`M20 ${Y(0)}H460`, { class: "level-line" }),
        trail(path(bumps), { class: "trace model" }),
        out,
      ),
    );
    const slide = slideOne(
      L("Cuánto guardan", "How much they keep"),
      { min: 0, max: 100, value: 35, say: (v) => (v ? `${v} %` : L("Nada", "Nothing")) },
      (v) => {
        const loses = v ? 0.1 * 0.955 ** v * 1.2 : 1;
        let level = 1;
        for (let i = 0; i < 200; i++) level = Math.max(raw(i / 10), level * (1 - loses)); // until it repeats itself
        const all = bumps.map((_, i) => (level = Math.max(raw(i / 10), level * (1 - loses)))),
          low = Math.min(...all);
        out.setAttribute("d", path(all));
        say(
          !v
            ? L(
                "Sin capacitores la tensión cae a cero 100 veces por segundo: el microcontrolador se apagaría en cada una.",
                "Without capacitors the voltage falls to zero 100 times per second: the microcontroller would turn off in each one.",
              )
            : L(
                `Entre un pico y el siguiente la sostienen ellos: solo baja hasta el ${nf0.format(low * 100)} %. ${low > 0.85 ? "Con esto la placa trabaja tranquila." : "Uno gastado guarda menos, y la tensión empieza a temblar así."}`,
                `Between a peak and the next one they hold it: it only falls to ${nf0.format(low * 100)} %. ${low > 0.85 ? "With this the board works at ease." : "A worn one keeps less, and the voltage begins to shake like this."}`,
              ),
        );
      },
    );
    controls.append(slide);
    slide.start();
  },
  chip(box, controls, say) {
    // What travels: the figures of the last answer, in their order.
    const FIELDS = [
      [(r) => r.input.toFixed(1), "input"],
      [(r) => r.fault.toFixed(1), "fault"],
      [(r) => r.output.toFixed(1), "output"],
      [(r) => String(r.load).padStart(3, "0"), "load"],
      [(r) => r.hertz.toFixed(1), "hertz"],
      [() => (S.now.volts ?? 0).toFixed(1), "volts"],
      [() => (S.now.temperature ?? 25).toFixed(1), "temperature"],
      [(r) => r.bits.toString(2).padStart(8, "0"), "state"],
    ];
    const line = el("div", { className: "answer" }, "(");
    let chosen = "input";
    for (const [, key] of FIELDS) line.append(el("button", { type: "button", data: { field: key } }, "—"));
    box.append(line);
    const tell = () => {
      const fact = FACTS[chosen];
      for (const b of line.querySelectorAll("button"))
        b.setAttribute("aria-pressed", b.dataset.field === chosen);
      say(
        `${fact.name}: ${fact.value()}. ${fact.brief} ${fact.trust === "false" ? TRUST.false[1] : ""}`.trim(),
      );
    };
    onPick(line, "field", (key) => {
      chosen = key;
      tell();
    });
    const decides = el("p", { className: "note" });
    controls.append(decides);
    return () => {
      const r = fresh();
      line.querySelectorAll("button").forEach((b, i) => setText(b, r ? FIELDS[i][0](r) : "—"));
      const v = r?.input;
      setText(
        decides,
        !r
          ? ""
          : v < 50
            ? L("Mide 0 V y decide: a batería.", "It measures 0 V and decides: to the battery.")
            : correction()
              ? L(
                  `Mide ${v} V y decide: hay que corregir.`,
                  `It measures ${v} V and decides: it has to be corrected.`,
                )
              : L(
                  `Mide ${v} V, está entre ${RAISES} y ${LOWERS}, y decide: que pase como viene.`,
                  `It measures ${v} V, it is between ${RAISES} and ${LOWERS}, and decides: let it through as it comes.`,
                ),
      );
      tell();
    };
  },
  buzzer(box, controls, say) {
    // Seconds of silence between beeps, and how long each one is.
    const RHYTHMS = {
      battery: [
        2,
        0.25,
        L(
          "A batería: uno cada 2 segundos al principio, y después uno por minuto. Hay tiempo para guardar.",
          "On battery: one every 2 seconds at first, and then one per minute. There is time to save.",
        ),
      ],
      low: [
        0.5,
        0.15,
        L(
          "Batería baja: dos por segundo. Queda muy poco, y este no se puede silenciar.",
          "Low battery: two per second. There is very little left, and this one cannot be silenced.",
        ),
      ],
      over: [
        0,
        1,
        L(
          "Sobrecarga: sin parar. Desenchufá algo ya, porque se apaga en un minuto o en 3 segundos, según cuánto te pases.",
          "Overload: without stopping. Unplug something now, because it turns off in a minute or in 3 seconds, depending on how far over you are.",
        ),
      ],
    };
    const X = (s) => 20 + (s / 8) * 440,
      beeps = svg("g", { class: "beeps" }),
      head = trail("M0 24V116", { class: "needle" });
    box.append(
      sheetOfSvg(
        140,
        beeps,
        head,
        word(20, 134, "0 s", { class: "small" }),
        word(460, 134, "8 s", { class: "small", "text-anchor": "end" }),
      ),
    );
    let at = 0,
      kind = "battery",
      sound = null;
    const isOn = (s) => {
      const [every, long] = RHYTHMS[kind];
      return !every || s % every < long;
    };
    const choice = pickOne(
      L("Qué pasa", "What is going on"),
      [
        ["battery", L("En un corte", "In an outage")],
        ["low", L("Batería baja", "Low battery")],
        ["over", L("Sobrecarga", "Overload")],
      ],
      "battery",
      (id) => {
        kind = id;
        at = 0;
        const [every, long, told] = RHYTHMS[id];
        beeps.replaceChildren(
          ...(every
            ? Array.from({ length: Math.ceil(8 / every) }, (_, i) => [i * every, long])
            : [[0, 8]]
          ).map(([from, wide]) =>
            svg("rect", { x: X(from), y: 44, width: (wide / 8) * 440, height: 52, rx: 2 }),
          ),
        );
        say(told);
      },
    );
    const listen = el(
      "button",
      { type: "button", className: "plain", "aria-pressed": "false" },
      L("Escuchar", "Listen"),
    );
    listen.addEventListener("click", () => {
      if (sound) stopSound();
      else {
        const air = new AudioContext(),
          voice = air.createOscillator(),
          level = air.createGain();
        voice.type = "square";
        voice.frequency.value = 2700;
        level.gain.value = 0;
        voice.connect(level).connect(air.destination);
        voice.start();
        sound = { air, level };
        at = 0;
      }
      listen.setAttribute("aria-pressed", !!sound);
      setText(listen, sound ? L("Callar", "Quiet") : L("Escuchar", "Listen"));
    });
    const stopSound = () => {
      sound?.air.close();
      sound = null;
    };
    controls.append(choice, listen);
    choice.start();
    keepRunning((seconds) => {
      at = (at + seconds) % 8;
      head.setAttribute("transform", `translate(${X(at)} 0)`);
      head.classList.toggle("on", isOn(at));
      sound?.level.gain.setTargetAtTime(isOn(at) ? 0.03 : 0, sound.air.currentTime, 0.004);
    });
    return { stop: stopSound };
  },
  bridge(box, controls, say) {
    // Each answer can be read for 0.4 s. They come one after another like this, in milliseconds.
    const X = (ms) => 20 + (ms / 8000) * 440,
      answers = [300, 2200, 2860, 4760, 5420, 7320],
      windows = answers.map((from) =>
        svg("rect", { x: X(from), y: 34, width: X(400) - X(0), height: 40, rx: 3, class: "window" }),
      ),
      looks = svg("g", { class: "looks" });
    box.append(
      sheetOfSvg(
        152,
        word(20, 22, L("Cada dato queda a la vista 0,4 s", "Each figure can be seen for 0.4 s"), {
          class: "small",
        }),
        trail("M20 74H460", { class: "level-line" }),
        windows,
        looks,
        word(20, 146, L("Cada vez que la PC mira", "Each time the PC looks"), { class: "small" }),
      ),
    );
    const slide = slideOne(
      L("La PC mira cada", "The PC looks every"),
      { min: 100, max: 2000, step: 50, value: 200, say: (v) => `${nf1.format(v / 1000)} s` },
      (every) => {
        const all = Array.from({ length: Math.floor(8000 / every) + 1 }, (_, i) => i * every),
          seen = answers.map((from) => all.some((t) => t >= from && t < from + 400));
        looks.replaceChildren(...all.map((t) => trail(`M${X(t)} 92V120`)));
        windows.forEach((one, i) => one.classList.toggle("lost", !seen[i]));
        const lost = seen.filter((one) => !one).length;
        say(
          lost
            ? L(
                `Se pierden ${lost} de ${answers.length}. Es lo que les pasa a los programas que preguntan de a ratos.`,
                `${lost} of ${answers.length} are lost. It is what happens to the programs that ask every now and then.`,
              )
            : every === 200
              ? L(
                  "Así mira VoltScope, 5 veces por segundo: no se le escapa ninguna.",
                  "This is how VoltScope looks, 5 times per second: it misses none.",
                )
              : L("No se pierde ninguna.", "None is lost."),
        );
      },
    );
    controls.append(slide);
    slide.start();
  },
  board(box, controls, say) {
    const block = (key, x, y, name, wide = 92) => {
      const link = svg(
        "a",
        { href: `#/ahora/${key}`, class: "block", "data-block": key },
        svg("rect", { x, y, width: wide, height: 34, rx: 5 }),
        word(x + wide / 2, y + 22, name, { "text-anchor": "middle" }),
      );
      return link;
    };
    const paths = {
      straight: "M10 47H76M168 47H470",
      raised: "M10 47H76M122 64V103H166M290 103H330V47H470",
      charge: "M122 64V178H176",
      cut: "M268 178H314M364 161V103H290M330 103V47H470",
    };
    const lines = Object.entries(paths).map(([name, d]) => trail(d, { class: "wire", "data-way": name }));
    box.append(
      sheetOfSvg(
        212,
        lines,
        word(10, 34, L("Red", "Mains"), { class: "small" }),
        word(470, 34, L("Tus equipos", "Your devices"), { class: "small", "text-anchor": "end" }),
        block("relays", 76, 30, L("Relés", "Relays")),
        block("transformer", 166, 86, L("Transformador", "Transformer"), 124),
        block("battery", 176, 161, L("Batería", "Battery")),
        block("mosfets", 314, 161, L("Transistores", "Transistors"), 100),
      ),
    );
    const WAYS = {
      mains: [
        ["straight", "charge"],
        L(
          "La red pasa derecho por los relés, y de paso carga la batería.",
          "The mains go straight through the relays, and charge the battery on the way.",
        ),
      ],
      raised: [
        ["raised", "charge"],
        L(
          "Los relés la mandan por el transformador, que le suma un escalón.",
          "The relays send it through the transformer, which adds a step.",
        ),
      ],
      cut: [
        ["cut"],
        L(
          "Los relés sueltan la red. La batería alimenta a los transistores, y el transformador lleva eso a 220 V.",
          "The relays let go of the mains. The battery feeds the transistors, and the transformer takes that to 220 V.",
        ),
      ],
    };
    const choice = pickOne(
      L("Qué pasa", "What is going on"),
      [
        ["mains", L("Con luz", "With power")],
        ["raised", L("Tensión baja", "Low voltage")],
        ["cut", L("En un corte", "In an outage")],
      ],
      isOpen("outage") ? "cut" : correction() ? "raised" : "mains",
      (id) => {
        const [ways, told] = WAYS[id];
        for (const line of lines) {
          line.classList.toggle("off", !ways.includes(line.dataset.way));
          line.dataset.tone =
            id === "cut" || line.dataset.way === "charge" ? "battery" : id === "raised" ? "low" : "normal";
        }
        say(told);
      },
    );
    controls.append(choice);
    choice.start();
  },
};
/** A line that draws itself again from its beginning. */
function redrawTrace(line) {
  line.classList.remove("draws");
  void line.getBoundingClientRect();
  line.classList.add("draws");
}

/* ---------- the page of a part ---------- */
let partShown = null,
  trial = null; // what its drawing does with each reading, and how it stops
$("part-list").append(
  ...PART_KEYS.map((key) => el("a", { href: `#/ahora/${key}`, data: { part: key } }, PARTS[key].name)),
);
function stopTrial() {
  running = null;
  trial?.stop?.();
  trial = null;
}
/** Shows a part, or the whole UPS with none. */
function showPart(key) {
  if (!PARTS[key] || !scene.drawing) key = null;
  if (key === partShown) return;
  partShown = key;
  stopTrial();
  $("ahora").toggleAttribute("data-part", !!key);
  $("part").hidden = $("part-foot").hidden = !key;
  goToPart(key);
  if (page === "ahora") document.body.dataset.hero = key ? "no" : "yes"; // the figures go to the top
  if (!key) return;
  const part = PARTS[key];
  setText($("part-title"), part.name);
  setText($("part-lead"), part.lead);
  setText($("part-mind"), part.mind);
  for (const id of ["part-figure", "part-controls"]) $(id).replaceChildren();
  const told = $("part-told");
  trial = TRIALS[key]($("part-figure"), $("part-controls"), (text) => setText(told, text));
  for (const a of $("part-list").children) {
    if (a.dataset.part === key) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  }
  $("part-list").querySelector("[aria-current]").scrollIntoView({ block: "nearest", inline: "center" });
  $("open-part").hidden = !!part.solid;
  $("part").scrollTo(0, 0);
  scrollTo({ top: 0, behavior: "instant" });
  $("part-stats").dataset.for = "";
  $("part").dataset.part = key;
  renderPart();
  $("part-title").focus({ preventScroll: true });
}
function renderPart() {
  if (!partShown) return;
  const { now, stats, physics } = PARTS[partShown],
    [tone, text] = fresh() ? now() : ["quiet", L("Sin datos del UPS", "No data from the UPS")];
  $("part-now").dataset.tone = tone;
  setText($("part-now"), text);
  const [formula, why] = physics();
  setText($("part-formula"), formula);
  setText($("part-physics"), why);
  const cells = stats(),
    wanted = JSON.stringify(cells);
  if ($("part-stats").dataset.for !== wanted) {
    $("part-stats").dataset.for = wanted;
    $("part-stats").replaceChildren(...cells.map((cell) => tally(...cell)));
  }
  if (typeof trial === "function") trial();
}
const nextTo = (step) =>
  PART_KEYS[(PART_KEYS.indexOf(partShown) + step + PART_KEYS.length) % PART_KEYS.length];
for (const [id, step] of [
  ["part-before", -1],
  ["part-after", 1],
])
  $(id).addEventListener("click", () => {
    location.hash = `#/ahora/${nextTo(step)}`;
  });
$("part-before").append(icon("back"));
$("part-after").append(icon("next"));
$("open-part").addEventListener("click", () => openCover(!scene.wantsOpen));
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && partShown && !document.querySelector("dialog[open]")) location.hash = "#/ahora";
});
