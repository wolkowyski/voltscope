/* ---------- what each thing means ---------- */
const TRUST = {
  firm: ["Firme", "Lo comprobamos con mediciones en este UPS."],
  rough: ["Orientativo", "Sirve como indicio, no como medida."],
  false: ["No es real", "Lo informa el UPS, pero no se corresponde con lo que pasa."],
  spec: ["De su manual", "Es lo que promete el fabricante. No se puede medir desde la PC."],
};
const range = (i, unit, digits = 0) => {
  const r = S.now?.ranges[i];
  const [low, high] = r?.map(number(digits).format) ?? [];
  return !r ? "" : low === high ? `Siempre ${low} ${unit}` : `${low} a ${high} ${unit}`;
};
const reading = (name) => fresh()?.[name];
/** `brief` is for the list. `what`, `mind` and `why`: what it is, when to mind it, and why to believe it or not. */
const FACTS = {
  input: {
    group: "wall",
    name: "Tensión de entrada",
    trust: "firm",
    value: () => fmtV(reading("input")),
    extremes: () => {
      const { low, high } = sumUp(S.volts, [], midnight(), Date.now());
      return low ? `Hoy, ${between(low.v, high.v)}` : "";
    },
    brief: "Lo que llega de la pared.",
    what: "Es la tensión que llega de la calle a tu enchufe. En Argentina lo nominal son 220 V, pero nunca está quieta: que suba y baje unos volts durante el día es normal.",
    mind: () =>
      `Por debajo de ${S.config.low} V o por encima de ${S.config.high} V queda anotada como baja o alta. Entre 165 y 275 V el UPS puede seguir con la red; fuera de eso pasa a batería.`,
    why: "El UPS la mide dos veces cada 3 segundos, en pasos de 2 V. Sirve para saber si tu tensión anda mal, pero no reemplaza a un tester.",
  },
  correction: {
    group: "out",
    name: "Corrección del UPS",
    trust: "firm",
    value: () => {
      const by = correction();
      return !fresh() ? "—" : by ? `${signed(by)} V` : "Ninguna";
    },
    extremes: () => {
      const { corrected } = sumUp([], allEvents(), midnight(), Date.now());
      return corrected ? `Hoy, durante ${duration(corrected)}` : "Hoy no hizo falta";
    },
    brief: "Cuánto sube o baja la tensión para tus equipos.",
    what: "Su transformador tiene un escalón para subir la tensión y otro para bajarla. Cuando la de la pared se aleja mucho de 220 V, lo usa para las tres tomas negras. No gasta batería.",
    mind: () =>
      "Que lo haga no es un problema: es su trabajo. Si lo hace durante horas, el problema está en la red, y el resto de tu casa recibe la tensión sin corregir.",
    why: "Es la diferencia entre la salida y la entrada, y coincide con la señal que manda el UPS. En este equipo se midió que sube un 14 %: con 194 V, entrega 222 V. Bajarla todavía no se vio.",
  },
  hertz: {
    group: "wall",
    name: "Frecuencia",
    trust: "rough",
    value: () => (reading("hertz") == null ? "—" : `${nf1.format(reading("hertz"))} Hz`),
    extremes: () => range(1, "Hz", 1),
    brief: "Cuántas veces por segundo va y viene la corriente.",
    what: "La corriente de la red cambia de sentido 50 veces por segundo en Argentina. Es igual en todo el país al mismo tiempo, porque depende de las centrales y no de tu barrio.",
    mind: () => "Este UPS acepta 50 Hz con un 10 % de margen. Si se va de ahí, pasa a batería.",
    why: "Este UPS casi siempre repite el mismo valor, así que no muestra las variaciones chicas de la red.",
  },
  fault: {
    group: "wall",
    name: "Último pico o caída",
    trust: "rough",
    value: () => {
      const r = fresh();
      return !r ? "—" : Math.abs(r.fault - r.input) < 10 ? "Ninguno" : fmtV(r.fault);
    },
    extremes: () => {
      const n = S.events.filter((e) => e.kind === "glitch").length;
      return n ? `${n} en el historial` : "";
    },
    brief: "Un sobresalto tan corto que se perdería entre dos lecturas.",
    what: "Entre una lectura y otra puede haber un pico o una caída muy corta. El UPS guarda esa tensión hasta que se la preguntan, y así queda anotada en el historial.",
    mind: () =>
      "Uno suelto no es para preocuparse. Varios por día pueden venir de un motor grande en la misma línea, un mal contacto o un problema de la red.",
    why: "Así lo describe el protocolo de Powercom, que fabrica la electrónica. Todavía no lo vimos funcionar en un caso real.",
  },
  output: {
    group: "out",
    name: "Tensión de salida",
    trust: "firm",
    value: () => fmtV(reading("output")),
    extremes: () => range(0, "V"),
    brief: "Lo que reciben las tres tomas negras.",
    what: "Es lo que les llega a los equipos enchufados en las tomas negras. Con luz es casi lo mismo que entra; si la tensión se aleja mucho, el transformador la corrige un escalón para arriba o para abajo.",
    mind: () =>
      "En 0 V con luz quiere decir que el UPS apagó sus tomas: por un autotest, una sobrecarga, el botón, o su «ahorro de energía», que las apaga a las 2 horas si consumís menos de 30 W. Viene desactivado.",
    why: "Coincidió con lo que pasaba en todas las pruebas: marcó 0 V cada vez que las tomas se quedaron sin tensión.",
  },
  load: {
    group: "out",
    name: "Consumo",
    trust: "rough",
    value: () => (reading("load") == null ? "—" : `${nf0.format(reading("load"))} %`),
    extremes: () => range(3, "%"),
    brief: "Cuánto usan tus equipos, sobre la corriente máxima.",
    what: "Es el porcentaje de la corriente máxima del UPS, que son 4 A. No son watts.",
    mind: () =>
      "El NEO 850 puede entregar 510 W. Si en un corte le pedís más, se apaga solo: al minuto con 110 % y a los 3 segundos con 130 %, según su manual.",
    why: "Salta de a escalones y se queda corto: un monitor solo marca 0 %, y dio 10 % tanto con 71 W como con 97 W. Para los watts sirve WattScope.",
  },
  power: {
    group: "out",
    name: "Potencia máxima",
    trust: "spec",
    value: () => "510 W",
    extremes: () => "850 VA",
    brief: "Lo que puede darles a tus equipos en un corte.",
    what: "Son dos límites a la vez: 510 W de potencia real y 850 VA de potencia aparente, que es la tensión por la corriente. El que se alcanza primero es el que manda.",
    mind: () =>
      "Con una PC de escritorio, casi siempre manda el de los watts. Jugando, una con placa de video grande puede acercarse sola a los 510 W: los monitores se suman.",
    why: "Sale del manual del NEO 850: 850 VA por un factor de potencia de 0,6.",
  },
  factor: {
    group: "out",
    name: "Factor de potencia",
    trust: "spec",
    value: () => "0,6",
    extremes: () => "Del UPS, no de tus equipos",
    brief: "Qué parte de los 850 VA son watts de verdad.",
    what: "Dice cuántos watts reales puede entregar por cada VA: 850 VA por 0,6 son 510 W. Es una característica del UPS, así que no cambia.",
    mind: () =>
      "El de tus equipos es otro. Las fuentes de PC modernas rondan 0,95 o más, y por eso con ellas te quedás antes sin watts que sin VA.",
    why: "El del UPS es el de su manual. El de tus equipos no se puede medir desde acá: haría falta conocer sus watts y su corriente exacta, y el UPS solo informa un porcentaje muy grueso.",
  },
  volts: {
    group: "battery",
    name: "Tensión de batería",
    trust: "firm",
    value: () => fmtV1(fresh() && S.now.volts),
    extremes: () => range(2, "V", 1),
    brief: "Con luz muestra el cargador; en un corte, la verdad.",
    what: "Con luz ves la tensión del cargador, entre 13,6 y 13,9 V, esté sana la batería o no. En un corte, la batería queda sola y ahí se nota cómo está.",
    mind: () =>
      "Si en un corte cae por debajo de 11 V en pocos segundos, hay que cambiarla. El manual le da unos 3 años de vida.",
    why: "En un corte real de esta batería, ya agotada, se la vio caer de 13,6 a 10,3 V en 3 segundos.",
  },
  charge: {
    group: "battery",
    name: "Carga de batería",
    trust: "false",
    value: () => (!fresh() || S.now.charge == null ? "—" : `${nf0.format(S.now.charge)} %`),
    extremes: () => "",
    brief: "Con luz dice casi siempre 100 %.",
    what: "El UPS la calcula a partir de la tensión, no de lo que la batería puede dar.",
    mind: () =>
      "No la uses para saber si la batería sirve. En un corte sí baja, y cuando llega a cero Windows apaga la PC.",
    why: "Marcó 100 % medio segundo antes de que la batería no aguantara nada.",
  },
  state: {
    group: "state",
    name: "Estado",
    trust: "firm",
    value: () =>
      ({ battery: "A batería", outage: "Sin salida", off: "Sin salida" })[status().tone] ??
      (fresh() ? "Con luz" : "—"),
    extremes: () => "",
    brief: "Las ocho señales que manda el UPS.",
    what: "Cada lectura trae ocho señales de sí o no. VoltScope no se fía solo de ellas: también mira la tensión, porque con la batería agotada el UPS llegó a decir que había luz cuando no había.",
    mind: () => "",
    why: "Son las del protocolo de Powercom. Están todas al pie de la página de Datos.",
  },
  beeper: {
    group: "state",
    name: "Alarma sonora",
    trust: "firm",
    value: () => ({ 2: "Activada", 3: "Silenciada" })[S.now?.extras?.beeper] ?? "—",
    extremes: () => "",
    brief: "Si pita en un corte.",
    what: "Con la alarma activada, el UPS pita mientras trabaja a batería. El pitido de batería baja y el de sobrecarga suenan siempre, aunque esté silenciada.",
    mind: () =>
      "Para silenciarla en un corte, tocá el botón del frente menos de un segundo. Si lo dejás apretado, el UPS se apaga.",
    why: "Cambió al instante cuando la probamos.",
  },
  usb: {
    group: "state",
    name: "Conexión USB",
    trust: "firm",
    value: () => (!S.now?.connected ? "Cortada" : isOpen("silent") ? "Sin respuesta" : "Conectada"),
    extremes: () =>
      !S.now
        ? ""
        : S.now.drops
          ? `${S.now.drops} ${S.now.drops === 1 ? "caída" : "caídas"} desde las ${clock(S.now.began)}`
          : `Sin caídas desde las ${clock(S.now.began)}`,
    brief: "Por donde llegan todos estos datos.",
    what: "El chip USB del UPS se alimenta de la PC por el mismo cable, así que un cable malo le corta los datos y la energía a la vez. Si se corta, VoltScope se vuelve a conectar solo.",
    mind: () =>
      "Una caída suelta no importa. Si se repite, probá otro cable corto, directo a un puerto trasero de la PC. Si sigue igual, el problema es la placa USB del UPS.",
    why: "Cuenta las veces que Windows perdió el UPS.",
  },
  rating: {
    group: "state",
    name: "Valores nominales",
    trust: "firm",
    value: () => {
      const r = S.now?.rating;
      return r ? `${r.volts} V, ${r.amps} A` : "—";
    },
    extremes: () => {
      const r = S.now?.rating;
      return r ? `Batería de ${r.battery} V, ${r.hertz} Hz` : "";
    },
    brief: "Para qué está hecho.",
    what: "Son los datos de fábrica: con qué tensión trabaja, cuánta corriente puede entregar y qué batería lleva.",
    mind: () => "",
    why: "Coinciden con el manual del NEO 850.",
  },
  runtime: {
    group: "false",
    name: "Autonomía",
    trust: "false",
    value: () => (S.now?.extras ? duration(S.now.extras.runtime * 1000) : "—"),
    extremes: () => "",
    brief: "No mira cuánto consumís.",
    what: "El UPS dice cuánto aguantaría un corte.",
    mind: () => "No planifiques nada con este número.",
    why: "Son 8 segundos por cada punto de carga, conectes lo que conectes: con 100 % siempre da 13 minutos y 20 segundos. En la prueba real aguantó 7 segundos.",
  },
  test: {
    group: "false",
    name: "Resultado del autotest",
    trust: "false",
    value: () => ({ 1: "Aprobado", 5: "En curso" })[S.now?.extras?.test] ?? "—",
    extremes: () => "",
    brief: "Aprueba hasta con la batería agotada.",
    what: "Al tocar el botón del frente, el UPS simula un corte unos segundos y dice si la batería pasó la prueba.",
    mind: () => "Con la batería gastada, ese toque te apaga lo que esté enchufado.",
    why: "Dio «aprobado» con una batería que no aguanta 10 segundos.",
  },
  temperature: {
    group: "false",
    name: "Temperatura",
    trust: "false",
    value: () => (S.now?.temperature == null ? "—" : `${nf1.format(S.now.temperature)} °C`),
    extremes: () => "",
    brief: "Siempre 25 grados.",
    what: "Sería la temperatura de adentro del UPS.",
    mind: () => "",
    why: "Marcó 25,0 °C en todas las lecturas. Todo indica que este modelo no tiene sensor.",
  },
  date: {
    group: "false",
    name: "Fecha de fabricación",
    trust: "false",
    value: () => S.now?.extras?.date.split("-").reverse().join("/") ?? "—",
    extremes: () => "",
    brief: "La misma que traen otros modelos.",
    what: "Sería la fecha en que se fabricó la batería.",
    mind: () => "",
    why: "Otro modelo de Powercom informa exactamente la misma, 15 de enero de 2014. Viene escrita de fábrica en el chip.",
  },
  // Parts without a figure of their own.
  surge: {
    name: "Toma blanca",
    what: "Filtra picos de tensión, pero no tiene batería: en un corte se apaga enseguida. Es para lo que no importa perder, como parlantes, luces o una impresora chica.",
    mind: () =>
      "Sigue con tensión aunque el UPS esté apagado, mientras esté enchufado a la pared. Nunca le conectes una impresora láser.",
  },
  fuse: {
    name: "Fusible con reposición",
    what: "Corta si entra demasiada corriente. No se cambia: se aprieta para que vuelva.",
    mind: () => "Si el UPS pasa a batería con luz en la casa, fijate si saltó.",
  },
  button: {
    name: "Botón del frente",
    what: "Prende el UPS si lo mantenés apretado hasta que se encienda la luz. Para apagarlo, lo mismo, hasta que se apague.",
    mind: () =>
      "Con el UPS prendido, un toque corto hace un autotest: simula un corte. Con la batería gastada, eso te apaga la PC. En un corte de verdad, un toque de menos de un segundo silencia la alarma.",
  },
  transformer: {
    name: "Transformador",
    what: "Corrige la tensión sin gastar batería: un escalón para subirla cuando está baja y otro para bajarla cuando está alta. En un corte, eleva los 12 V de la batería a 220 V.",
    mind: () => "Un clic al cambiar de escalón es normal.",
  },
  board: {
    name: "Inversor",
    what: "Es la electrónica que decide. En un corte convierte la corriente de la batería en 220 V, en 2 a 4 milésimas de segundo según el manual. Tu PC ni se entera, si la batería está sana.",
    mind: () =>
      "Su salida no es una onda perfecta, sino una aproximación en escalones. Para una PC alcanza; para motores y algunos equipos de audio, no siempre.",
  },
};
const GROUPS = {
  wall: ["outlet", "De la pared", "Lo que te entrega la distribuidora, antes de que el UPS haga nada."],
  out: ["plug", "Hacia tus equipos", "Lo que sale por las tres tomas negras, y cuánto puede dar."],
  battery: ["battery", "Batería", "Con luz dice poco. La verdad aparece en un corte."],
  state: ["gauge", "Cómo está el UPS", "Si trabaja con la red, y si nos llegan sus datos."],
  false: [
    "lies",
    "Lo que informa y no es cierto",
    "Están acá para que nadie se confíe: aparecen en otros programas como si fueran de verdad.",
  ],
};
/** What to tell when each part of the drawing is touched. */
const PART_FACTS = {
  wall: "input",
  outlets: "output",
  surge: "surge",
  usb: "usb",
  fuse: "fuse",
  led: "state",
  button: "button",
  battery: "volts",
  transformer: "transformer",
  board: "board",
};

/** The signals of the UPS from the first bit to the last, and what each one means when it is on. */
const SIGNALS = [
  ["Sin red", "No llega luz de la pared", "outage"],
  ["Batería baja", "Está por quedarse sin carga", "outage"],
  ["Corrige la tensión", "La está subiendo o bajando", "ink"],
  ["Falla del UPS", "Hay que llevarlo a revisar", "outage"],
  ["Fuera de línea", "El tipo de UPS que es, siempre prendida", "quiet"],
  ["Autotest", "Está haciendo la prueba", "battery"],
  ["Salida apagada", "Se la apagó con una orden", "outage"],
  ["Alarma habilitada", "Va a pitar en un corte", "quiet"],
];
function renderSignals() {
  const bits = reading("bits"),
    box = $("signals");
  if (!box.childElementCount)
    box.append(
      ...SIGNALS.map(([name, told, tone]) =>
        el("li", { data: { tone } }, el("i"), el("strong", {}, name), el("b"), el("p", {}, told)),
      ),
    );
  [...box.children].forEach((item, i) => {
    const on = bits == null ? null : (bits >> (7 - i)) & 1;
    item.dataset.on = on ? "yes" : "no";
    setText(item.children[2], on == null ? "—" : on ? "Sí" : "No");
  });
}
/** What the manual of the NEO 850 says. */
const PLATE = [
  ["Potencia aparente", "850 VA"],
  ["Potencia real", "510 W"],
  ["Factor de potencia", "0,6"],
  ["Corriente máxima", "3,86 A"],
  ["Trabaja con la red", "165 a 275 V"],
  ["Frecuencia", "50 Hz ± 10 %"],
  ["Batería", "12 V, 7,2 Ah"],
  ["Se recarga en", "4 h, al 90 %"],
  ["Autonomía", "9 a 11 min"],
  ["Pasa a batería en", "2 a 4 ms"],
  ["Corrige la tensión", "± 1 escalón"],
  ["Aguanta de más", "110 %, 1 min"],
];
const trustMark = (trust) =>
  el("span", { className: `trust ${trust}`, title: TRUST[trust][1] }, TRUST[trust][0]);

function renderFacts() {
  const box = $("facts");
  if (!box.childElementCount) {
    $("plate").append(
      ...PLATE.map(([name, figure]) => el("div", {}, el("dt", {}, name), el("dd", {}, figure))),
    );
    box.append(
      ...Object.entries(GROUPS).map(([id, [drawing, title, note]]) =>
        el(
          "section",
          { className: "sheet group" },
          el(
            "div",
            { className: "group-name" },
            icon(drawing),
            el("h2", {}, title),
            el("p", { className: "note" }, note),
          ),
          el(
            "div",
            { className: "facts" },
            Object.entries(FACTS)
              .filter(([, f]) => f.group === id)
              .map(([key, f]) =>
                el(
                  "button",
                  { type: "button", className: `fact ${f.trust}`, data: { fact: key } },
                  el("strong", {}, f.name),
                  el("span", { className: "value" }),
                  el("span", { className: "brief" }, f.brief),
                  el("span", { className: "extremes" }),
                  trustMark(f.trust),
                ),
              ),
          ),
        ),
      ),
    );
  }
  for (const row of box.querySelectorAll(".fact")) {
    const f = FACTS[row.dataset.fact];
    setText(row.children[1], f.value());
    setText(row.children[3], f.extremes());
  }
  renderSignals();
}

const sheet = $("fact-sheet");
let sheetFact = null;
function renderSheet() {
  const f = FACTS[sheetFact],
    mind = f.mind(),
    part = (title, text) => (text ? [el("h3", {}, title), el("p", {}, text)] : []);
  $("sheet-body").replaceChildren(
    el("h2", { id: "sheet-title" }, f.name),
    ...[
      f.value ? el("p", { className: `big ${f.trust === "false" ? "false" : ""}` }, f.value()) : null,
      f.extremes?.() ? el("p", { className: "note" }, f.extremes()) : null,
      f.trust ? trustMark(f.trust) : null,
      ...part("Qué es", f.what),
      ...part("Cuándo prestarle atención", mind),
      ...part("Cuánto creerle", f.why),
    ].filter(Boolean),
  );
}
function openFact(key) {
  sheetFact = key;
  renderSheet();
  if (!sheet.open) sheet.showModal();
}
sheet.addEventListener("close", () => {
  sheetFact = null;
});
sheet.addEventListener("click", (e) => {
  if (e.target === sheet) sheet.close();
}); // on what is outside
document.addEventListener("click", (e) => {
  const key = e.target.closest?.("[data-fact]")?.dataset.fact;
  if (key && S.config) openFact(key);
});
