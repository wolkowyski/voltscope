/* ---------- what each thing means ---------- */
const TRUST = {
  firm: [
    L("Firme", "Solid"),
    IS_MEASURED
      ? L("Lo comprobamos con mediciones en este UPS.", "We checked it with measurements on this UPS.")
      : L(
          "Lo comprobamos con mediciones en un NEO 850, que lleva la misma electrónica.",
          "We checked it with measurements on a NEO 850, which has the same electronics.",
        ),
  ],
  rough: [
    L("Orientativo", "Rough"),
    L("Sirve como indicio, no como medida.", "It is a hint, not a measure."),
  ],
  false: [
    L("No es real", "Not real"),
    L(
      "Lo informa el UPS, pero no se corresponde con lo que pasa.",
      "The UPS reports it, but it does not match what happens.",
    ),
  ],
  spec: [
    L("De su manual", "From its manual"),
    L(
      "Es lo que promete el fabricante. No se puede medir desde la PC.",
      "It is what the maker promises. It cannot be measured from the PC.",
    ),
  ],
};
const range = (i, unit, digits = 0) => {
  const r = S.now?.ranges[i];
  const [low, high] = r?.map(number(digits).format) ?? [];
  return !r
    ? ""
    : low === high
      ? L(`Siempre ${low} ${unit}`, `Always ${low} ${unit}`)
      : L(`${low} a ${high} ${unit}`, `${low} to ${high} ${unit}`);
};
const reading = (name) => fresh()?.[name];
/** `brief` is for the list. `what`, `mind` and `why`: what it is, when to mind it, and why to believe it or not. */
const FACTS = {
  input: {
    group: "wall",
    name: L("Tensión de entrada", "Input voltage"),
    trust: "firm",
    value: () => fmtV(reading("input")),
    extremes: () => {
      const { low, high } = sumUp(S.volts, [], midnight(), Date.now());
      return low ? L(`Hoy, ${between(low.v, high.v)}`, `Today, ${between(low.v, high.v)}`) : "";
    },
    brief: L("Lo que llega de la pared.", "What comes from the wall."),
    what: L(
      "Es la tensión que llega de la calle a tu enchufe. En Argentina lo nominal son 220 V, pero nunca está quieta: que suba y baje unos volts durante el día es normal.",
      "It is the voltage that comes from the street to your outlet. In Argentina it should be 220 V, but it is never still: going up and down a few volts during the day is normal.",
    ),
    mind: () =>
      L(
        `Por debajo de ${S.config.low} V o por encima de ${S.config.high} V queda anotada como baja o alta. Entre 165 y 275 V el UPS puede seguir con la red; fuera de eso pasa a batería.`,
        `Below ${S.config.low} V or above ${S.config.high} V it is written down as low or high. Between 165 and 275 V the UPS can go on with the mains; out of that it goes to its battery.`,
      ),
    why: L(
      "El UPS la mide dos veces cada 3 segundos, en pasos de 2 V. Sirve para saber si tu tensión anda mal, pero no reemplaza a un tester.",
      "The UPS measures it twice every 3 seconds, in steps of 2 V. It tells whether your voltage is wrong, but it does not replace a meter.",
    ),
  },
  correction: {
    group: "out",
    name: L("Corrección del UPS", "Correction of the UPS"),
    trust: "firm",
    value: () => {
      const by = correction();
      return !fresh() ? "—" : by ? `${signed(by)} V` : L("Ninguna", "None");
    },
    extremes: () => {
      const { corrected } = sumUp([], allEvents(), midnight(), Date.now());
      return corrected
        ? L(`Hoy, durante ${duration(corrected)}`, `Today, for ${duration(corrected)}`)
        : L("Hoy no hizo falta", "Not needed today");
    },
    brief: L(
      "Cuánto sube o baja la tensión para tus equipos.",
      "How much it raises or lowers the voltage for your devices.",
    ),
    what: L(
      "Su transformador tiene un escalón para subir la tensión y otro para bajarla. Empieza a subirla cerca de 200 V y a bajarla cerca de 240 V, solo para las tres tomas negras. No gasta batería.",
      "Its transformer has one step to raise the voltage and another to lower it. It begins to raise it near 200 V and to lower it near 240 V, only for the three black outlets. It uses no battery.",
    ),
    mind: () =>
      L(
        "Que lo haga no es un problema: es su trabajo. Si lo hace durante horas, el problema está en la red, y el resto de tu casa recibe la tensión sin corregir.",
        "It is not a problem that it does it: that is its job. If it does it for hours, the problem is in the mains, and the rest of your home gets the voltage uncorrected.",
      ),
    why: L(
      "Es la diferencia entre la salida y la entrada, y coincide con la señal que manda el UPS. En este equipo se midió que empieza cerca de 200 V, suma un 14 % y la suelta recién cerca de 208 V. Su manual no dice en qué tensión lo hace; los de otros modelos de Powercom, que fabrica la electrónica, dicen 9 % por debajo o por encima: 200 y 240 V. Bajarla todavía no se vio.",
      "It is the difference between the output and the input, and it matches the signal that the UPS sends. On this unit it was measured to begin near 200 V, add 14 % and let go only near 208 V. Its manual does not say at what voltage it does it; the ones of other models of Powercom, which makes the electronics, say 9 % below or above: 200 and 240 V. Lowering it has not been seen yet.",
    ),
  },
  hertz: {
    group: "wall",
    name: L("Frecuencia", "Frequency"),
    trust: "rough",
    value: () => (reading("hertz") == null ? "—" : `${nf1.format(reading("hertz"))} Hz`),
    extremes: () => range(1, "Hz", 1),
    brief: L(
      "Cuántas veces por segundo va y viene la corriente.",
      "How many times per second the current goes back and forth.",
    ),
    what: L(
      "La corriente de la red cambia de sentido 50 veces por segundo en Argentina. Es igual en todo el país al mismo tiempo, porque depende de las centrales y no de tu barrio.",
      "The current of the mains changes direction 50 times per second in Argentina. It is the same in the whole country at the same time, because it depends on the power plants and not on your neighbourhood.",
    ),
    mind: () =>
      L(
        "Este UPS acepta 50 Hz con un 10 % de margen. Si se va de ahí, pasa a batería.",
        "This UPS accepts 50 Hz with a margin of 10 %. Out of there, it goes to its battery.",
      ),
    why: L(
      "Este UPS casi siempre repite el mismo valor, así que no muestra las variaciones chicas de la red.",
      "This UPS almost always repeats the same value, so it does not show the small changes of the mains.",
    ),
  },
  fault: {
    group: "wall",
    name: L("Último pico o caída", "Last spike or dip"),
    trust: "rough",
    value: () => {
      const r = fresh();
      return !r ? "—" : Math.abs(r.fault - r.input) < 10 ? L("Ninguno", "None") : fmtV(r.fault);
    },
    extremes: () => {
      const n = S.events.filter((e) => e.kind === "glitch").length;
      return n ? L(`${n} en el historial`, `${n} in the history`) : "";
    },
    brief: L(
      "Un sobresalto tan corto que se perdería entre dos lecturas.",
      "A jolt so short that it would be lost between two readings.",
    ),
    what: L(
      "Entre una lectura y otra puede haber un pico o una caída muy corta. El UPS guarda esa tensión hasta que se la preguntan, y así queda anotada en el historial.",
      "Between one reading and the next there can be a very short spike or dip. The UPS keeps that voltage until it is asked for it, and so it is written down in the history.",
    ),
    mind: () =>
      L(
        "Uno suelto no es para preocuparse. Varios por día pueden venir de un motor grande en la misma línea, un mal contacto o un problema de la red.",
        "A single one is nothing to worry about. Several per day may come from a big motor on the same line, a bad contact or a problem of the mains.",
      ),
    why: L(
      "Así lo describe el protocolo de Powercom, que fabrica la electrónica. Todavía no lo vimos funcionar en un caso real.",
      "That is how the protocol of Powercom, which makes the electronics, describes it. We have not seen it work in a real case yet.",
    ),
  },
  output: {
    group: "out",
    name: L("Tensión de salida", "Output voltage"),
    trust: "firm",
    value: () => fmtV(reading("output")),
    extremes: () => range(0, "V"),
    brief: L("Lo que reciben las tres tomas negras.", "What the three black outlets get."),
    what: L(
      "Es lo que les llega a los equipos enchufados en las tomas negras. Con luz es casi lo mismo que entra; si la tensión se aleja mucho, el transformador la corrige un escalón para arriba o para abajo.",
      "It is what gets to the devices plugged into the black outlets. With power it is almost the same as what comes in; if the voltage is far off, the transformer corrects it one step up or down.",
    ),
    mind: () =>
      L(
        "En 0 V con luz quiere decir que el UPS apagó sus tomas: por un autotest, una sobrecarga, el botón, o su «ahorro de energía», que las apaga a las 2 horas si consumís menos de 30 W. Viene desactivado.",
        "0 V with power means that the UPS turned its outlets off: because of a self-test, an overload, the button, or its «energy saving», which turns them off after 2 hours if you use less than 30 W. It comes disabled.",
      ),
    why: L(
      "Coincidió con lo que pasaba en todas las pruebas: marcó 0 V cada vez que las tomas se quedaron sin tensión.",
      "It matched what happened in every test: it said 0 V each time the outlets were left without voltage.",
    ),
  },
  used: {
    group: "out",
    name: L("Cuánto usás del UPS", "How much of the UPS you use"),
    trust: "rough",
    value: () => {
      const watts = wattsNow();
      return watts ? `≈ ${nf0.format(shareOf(watts[1]))} %` : "—";
    },
    extremes: () => {
      const [least, , most] = wattsNow()?.map((w) => nf0.format(shareOf(w))) ?? [];
      return least ? L(`Entre ${least} y ${most} %`, `Between ${least} and ${most} %`) : "";
    },
    brief: L(`De los ${MOST_W} W que puede dar.`, `Of the ${MOST_W} W that it can give.`),
    what: L(
      `Son los watts que usan tus equipos sobre los ${MOST_W} W que el UPS puede dar. Es lo que hay que mirar para saber cuánto margen te queda.`,
      `It is the watts that your devices use over the ${MOST_W} W that the UPS can give. It is what to look at to know how much room is left.`,
    ),
    mind: () =>
      L(
        "Desde 90 % VoltScope te avisa. En un corte, según su manual, el UPS se apaga al minuto con 110 % y a los 3 segundos con 130 %.",
        "From 90 % on, VoltScope tells you. In an outage, according to its manual, the UPS turns off after a minute with 110 % and after 3 seconds with 130 %.",
      ),
    get why() {
      return FACTS.watts.why;
    },
  },
  load: {
    group: "false",
    name: L("Carga según el UPS", "Load according to the UPS"),
    trust: "false",
    value: () => (reading("load") == null ? "—" : `${nf0.format(reading("load"))} %`),
    extremes: () => range(3, "%"),
    brief: L("Se queda corta: no la uses.", "It falls short: do not use it."),
    what: L(
      `Es el porcentaje que manda el UPS, el mismo que muestran otros programas. Parece decir cuánto usás de los ${MOST_W} W, pero no: con poco consumo marca mucho menos de lo que es.`,
      `It is the percentage that the UPS sends, the same one that other programs show. It seems to tell how much of the ${MOST_W} W you use, but it does not: with little consumption it says much less than it is.`,
    ),
    mind: () =>
      L(
        "Para saber cuánto margen te queda, mirá «Cuánto usás del UPS».",
        "To know how much room is left, look at «How much of the UPS you use».",
      ),
    why: L(
      "Se midió: con 10 % el UPS estaría dando 51 W, y a la vez solo el procesador y la placa de video ya gastaban 66 W, sin contar el resto de la PC ni los monitores. Con 15 % serían 76 W, y esos dos solos usaban 128 W. El número crece con el cuadrado de la corriente, y VoltScope deshace esa cuenta para llegar a los watts.",
      "It was measured: with 10 % the UPS would be giving 51 W, and at the same time the processor and the graphics card alone were already using 66 W, without the rest of the PC or the monitors. With 15 % it would be 76 W, and those two alone used 128 W. The figure grows with the square of the current, and VoltScope undoes that sum to get to the watts.",
    ),
  },
  watts: {
    group: "out",
    name: L("Consumo en watts", "Consumption in watts"),
    trust: "rough",
    value: () => {
      const watts = wattsNow();
      return watts ? `≈ ${fmtW(watts[1])}` : "—";
    },
    extremes: () => {
      const watts = wattsNow();
      return watts
        ? L(`Entre ${fmtW(watts[0])} y ${fmtW(watts[2])}`, `Between ${fmtW(watts[0])} and ${fmtW(watts[2])}`)
        : "";
    },
    brief: L(`Lo que usan tus equipos de los ${MOST_W} W.`, `What your devices use of the ${MOST_W} W.`),
    what: L(
      "Es la potencia real, la misma que cobra la distribuidora. El UPS no la informa: VoltScope la calcula con la carga que informa y la tensión de salida. No incluye la toma blanca.",
      "It is the real power, the one on the electricity bill. The UPS does not report it: VoltScope works it out from the load that it reports and the output voltage. It does not include the white outlet.",
    ),
    mind: () =>
      L(
        `Si se acerca a ${MOST_W} W, un corte puede apagar todo aunque la batería esté sana. Jugando, una PC con una placa de video grande llega sola.`,
        `If it gets close to ${MOST_W} W, an outage can turn everything off even with a healthy battery. When gaming, a PC with a big graphics card gets there by itself.`,
      ),
    get why() {
      return S.config.gauge
        ? L(
            "La cuenta está ajustada con lo que marcó tu medidor. Puede errar un 10 % para cada lado, y más si el consumo de ese momento era muy distinto del de ahora.",
            "It is corrected with what your meter said. It can be wrong by 10 % to each side, and by more if what was used at that moment was very different from now.",
          )
        : L(
            "La cuenta sale de comparar 13 mediciones de este UPS con lo que gastaban el procesador y la placa de video. Puede errar un 20 % para cada lado. En Ajustes, Consumo, la podés afinar con un medidor de enchufe.",
            "It comes from comparing 13 readings of this UPS with what the processor and the graphics card used. It can be wrong by 20 % to each side. In Settings, Consumption, you can correct it with a plug-in meter.",
          );
    },
  },
  va: {
    group: "out",
    name: L("Consumo en VA", "Consumption in VA"),
    trust: "rough",
    value: () => {
      const watts = wattsNow();
      return watts ? `≈ ${nf0.format(roundTen(watts[1] / USUAL_FACTOR))} VA` : "—";
    },
    extremes: () => L(`De ${MOST_VA} VA`, `Of ${MOST_VA} VA`),
    brief: L("La tensión por la corriente.", "The voltage times the current."),
    what: L(
      "Los VA son lo que tienen que aguantar los cables y el UPS; los watts, lo que de verdad se gasta. La diferencia es el factor de potencia de tus equipos. VoltScope supone 0,95, el de las fuentes de PC de hoy.",
      "The VA are what the wires and the UPS have to stand; the watts, what is really used. The difference is the power factor of your devices. VoltScope assumes 0.95, the one of the PC power supplies of today.",
    ),
    mind: () =>
      L(
        "Con una PC siempre te quedás antes sin watts que sin VA.",
        "With a PC you always run out of watts before running out of VA.",
      ),
    why: L(
      "Sale de la misma cuenta que los watts, así que puede errar lo mismo.",
      "It comes from the same sum as the watts, so it can be just as wrong.",
    ),
  },
  power: {
    group: "out",
    name: L("Potencia máxima", "Highest power"),
    trust: "spec",
    value: () => `${MOST_W} W`,
    extremes: () => `${MOST_VA} VA`,
    brief: L(
      "Lo que puede darles a tus equipos en un corte.",
      "What it can give to your devices in an outage.",
    ),
    what: L(
      `Son dos límites a la vez: ${MOST_W} W de potencia real y ${MOST_VA} VA de potencia aparente, que es la tensión por la corriente. El que se alcanza primero es el que manda.`,
      `They are two limits at once: ${MOST_W} W of real power and ${MOST_VA} VA of apparent power, which is the voltage times the current. The one that is reached first is the one that counts.`,
    ),
    mind: () =>
      L(
        `Con una PC de escritorio, casi siempre manda el de los watts. Jugando, una con placa de video grande puede acercarse sola a los ${MOST_W} W: los monitores se suman.`,
        `With a desktop PC, it is almost always the one of the watts. When gaming, one with a big graphics card can get close to ${MOST_W} W by itself: the monitors add to it.`,
      ),
    why: L(
      `Sale de su manual o de su etiqueta: ${MOST_VA} VA por un factor de potencia de ${number(2).format(OWN_FACTOR)}.`,
      `It comes from its manual or its label: ${MOST_VA} VA with a power factor of ${number(2).format(OWN_FACTOR)}.`,
    ),
  },
  factor: {
    group: "out",
    name: L("Factor de potencia", "Power factor"),
    trust: "spec",
    value: () => nf1.format(OWN_FACTOR),
    extremes: () => L("Del UPS, no de tus equipos", "Of the UPS, not of your devices"),
    brief: L(
      `Qué parte de los ${MOST_VA} VA son watts de verdad.`,
      `What part of the ${MOST_VA} VA are real watts.`,
    ),
    what: L(
      `Es lo que convierte sus VA en watts: ${MOST_VA} VA por ${number(2).format(OWN_FACTOR)} son ${MOST_W} W. Es una característica del UPS, así que no cambia.`,
      `It is what turns its VA into watts: ${MOST_VA} VA times ${number(2).format(OWN_FACTOR)} is ${MOST_W} W. It is a characteristic of the UPS, so it does not change.`,
    ),
    mind: () =>
      L(
        "El de tus equipos es otro. Las fuentes de PC modernas rondan 0,95 o más, y por eso con ellas te quedás antes sin watts que sin VA.",
        "The one of your devices is another. Modern PC power supplies are around 0.95 or more, and that is why with them you run out of watts before running out of VA.",
      ),
    why: L(
      "El del UPS es el de su manual. El de tus equipos no se puede medir desde acá: haría falta conocer sus watts y su corriente exacta, y el UPS solo informa un porcentaje muy grueso.",
      "The one of the UPS is in its manual. The one of your devices cannot be measured from here: it would take their exact watts and current, and the UPS only reports a very rough percentage.",
    ),
  },
  volts: {
    group: "battery",
    name: L("Tensión de batería", "Battery voltage"),
    trust: "firm",
    value: () => fmtV1(fresh() && S.now.volts),
    extremes: () => range(2, "V", 1),
    brief: L(
      "Con luz muestra el cargador; en un corte, la verdad.",
      "With power it shows the charger; in an outage, the truth.",
    ),
    what: L(
      "Con luz ves la tensión del cargador, entre 13,6 y 13,9 V, esté sana la batería o no. En un corte, la batería queda sola y ahí se nota cómo está.",
      "With power you see the voltage of the charger, between 13.6 and 13.9 V, whether the battery is healthy or not. In an outage the battery is on its own, and there it shows how it is.",
    ),
    mind: () =>
      L(
        "Si en un corte cae por debajo de 11 V en pocos segundos, hay que cambiarla. El manual le da unos 3 años de vida.",
        "If in an outage it falls below 11 V in a few seconds, it has to be replaced. The manual gives it about 3 years of life.",
      ),
    why: L(
      "En un corte real de esta batería, ya agotada, se la vio caer de 13,6 a 10,3 V en 3 segundos.",
      "In a real outage of this battery, already spent, it was seen to fall from 13.6 to 10.3 V in 3 seconds.",
    ),
  },
  charge: {
    group: "battery",
    name: L("Carga de batería", "Battery charge"),
    trust: "false",
    value: () => (!fresh() || S.now.charge == null ? "—" : `${nf0.format(S.now.charge)} %`),
    extremes: () => "",
    brief: L("Con luz dice casi siempre 100 %.", "With power it almost always says 100 %."),
    what: L(
      "El UPS la calcula a partir de la tensión, no de lo que la batería puede dar.",
      "The UPS works it out from the voltage, not from what the battery can give.",
    ),
    mind: () =>
      L(
        "No la uses para saber si la batería sirve. En un corte sí baja, y cuando llega a cero Windows apaga la PC.",
        "Do not use it to know whether the battery is good. In an outage it does go down, and when it gets to zero Windows turns the PC off.",
      ),
    why: L(
      "Marcó 100 % medio segundo antes de que la batería no aguantara nada.",
      "It said 100 % half a second before the battery could not hold anything.",
    ),
  },
  state: {
    group: "state",
    name: L("Estado", "State"),
    trust: "firm",
    value: () =>
      ({
        battery: L("A batería", "On battery"),
        outage: L("Sin salida", "No output"),
        off: L("Sin salida", "No output"),
      })[status().tone] ?? (fresh() ? L("Con luz", "With power") : "—"),
    extremes: () => "",
    brief: L("Las ocho señales que manda el UPS.", "The eight signals that the UPS sends."),
    what: L(
      "Cada lectura trae ocho señales de sí o no. VoltScope no se fía solo de ellas: también mira la tensión, porque con la batería agotada el UPS llegó a decir que había luz cuando no había.",
      "Each reading brings eight yes or no signals. VoltScope does not rely on them alone: it also looks at the voltage, because with its battery spent the UPS said that there was power when there was none.",
    ),
    mind: () => "",
    why: L(
      "Son las del protocolo de Powercom. Están todas al pie de la página de Datos.",
      "They are the ones of the protocol of Powercom. All of them are at the foot of the Data page.",
    ),
  },
  beeper: {
    group: "state",
    name: L("Alarma sonora", "Sound alarm"),
    trust: "firm",
    value: () => ({ 2: L("Activada", "On"), 3: L("Silenciada", "Silenced") })[S.now?.extras?.beeper] ?? "—",
    extremes: () => "",
    brief: L("Si pita en un corte.", "Whether it beeps in an outage."),
    what: L(
      "Con la alarma activada, el UPS pita mientras trabaja a batería. El pitido de batería baja y el de sobrecarga suenan siempre, aunque esté silenciada.",
      "With the alarm on, the UPS beeps while it works on battery. The beep of a low battery and the one of an overload always sound, even if it is silenced.",
    ),
    mind: () =>
      L(
        "Para silenciarla en un corte, tocá el botón del frente menos de un segundo. Si lo dejás apretado, el UPS se apaga.",
        "To silence it in an outage, touch the front button for less than a second. If you hold it, the UPS turns off.",
      ),
    why: L("Cambió al instante cuando la probamos.", "It changed at once when we tried it."),
  },
  usb: {
    group: "state",
    name: L("Conexión USB", "USB connection"),
    trust: "firm",
    value: () =>
      !S.now?.connected
        ? L("Cortada", "Cut")
        : isOpen("silent")
          ? L("Sin respuesta", "No answer")
          : L("Conectada", "Connected"),
    extremes: () =>
      !S.now
        ? ""
        : S.now.drops
          ? L(
              `${count(S.now.drops, "caída", "caídas")} desde las ${clock(S.now.began)}`,
              `${count(S.now.drops, "drop", "drops")} since ${clock(S.now.began)}`,
            )
          : L(`Sin caídas desde las ${clock(S.now.began)}`, `No drops since ${clock(S.now.began)}`),
    brief: L("Por donde llegan todos estos datos.", "Where all of this data comes through."),
    what: L(
      "El chip USB del UPS se alimenta de la PC por el mismo cable, así que un cable malo le corta los datos y la energía a la vez. Si se corta, VoltScope se vuelve a conectar solo.",
      "The USB chip of the UPS is powered by the PC through the same cable, so a bad cable cuts its data and its power at once. If it drops, VoltScope connects again by itself.",
    ),
    mind: () =>
      L(
        "Una caída suelta no importa. Si se repite, probá otro cable corto, directo a un puerto trasero de la PC. Si sigue igual, el problema es la placa USB del UPS.",
        "A single drop does not matter. If it repeats, try another short cable, straight into a port at the back of the PC. If it goes on, the problem is the USB board of the UPS.",
      ),
    why: L("Cuenta las veces que Windows perdió el UPS.", "It counts the times that Windows lost the UPS."),
  },
  rating: {
    group: "state",
    name: L("Valores nominales", "Rated values"),
    trust: "firm",
    value: () => {
      const r = S.now?.rating;
      return r ? `${r.volts} V, ${r.amps} A` : "—";
    },
    extremes: () => {
      const r = S.now?.rating;
      return r
        ? L(`Batería de ${r.battery} V, ${r.hertz} Hz`, `Battery of ${r.battery} V, ${r.hertz} Hz`)
        : "";
    },
    brief: L("Para qué está hecho.", "What it is made for."),
    what: L(
      "Son los datos de fábrica: con qué tensión trabaja, cuánta corriente puede entregar y qué batería lleva.",
      "They are the factory data: what voltage it works with, how much current it can give and what battery it takes.",
    ),
    mind: () => "",
    why: L("Coinciden con su manual.", "They match its manual."),
  },
  runtime: {
    group: "false",
    name: L("Autonomía", "Runtime"),
    trust: "false",
    value: () => (S.now?.extras ? duration(S.now.extras.runtime * 1000) : "—"),
    extremes: () => "",
    brief: L("No mira cuánto consumís.", "It does not look at how much you use."),
    what: L("El UPS dice cuánto aguantaría un corte.", "The UPS says how long it would last in an outage."),
    mind: () => L("No planifiques nada con este número.", "Do not plan anything with this number."),
    why: L(
      "Son 8 segundos por cada punto de carga, conectes lo que conectes: con 100 % siempre da 13 minutos y 20 segundos. En la prueba real aguantó 7 segundos.",
      "It is 8 seconds for each point of charge, whatever you connect: with 100 % it is always 13 minutes and 20 seconds. In the real test it lasted 7 seconds.",
    ),
  },
  test: {
    group: "false",
    name: L("Resultado del autotest", "Result of the self-test"),
    trust: "false",
    value: () => ({ 1: L("Aprobado", "Passed"), 5: L("En curso", "Going on") })[S.now?.extras?.test] ?? "—",
    extremes: () => "",
    brief: L("Aprueba hasta con la batería agotada.", "It passes even with a spent battery."),
    what: L(
      "Al tocar el botón del frente, el UPS simula un corte unos segundos y dice si la batería pasó la prueba.",
      "When the front button is touched, the UPS simulates an outage for a few seconds and says whether the battery passed the test.",
    ),
    mind: () =>
      L(
        "Con la batería gastada, ese toque te apaga lo que esté enchufado.",
        "With a worn battery, that touch turns off whatever is plugged in.",
      ),
    why: L(
      "Dio «aprobado» con una batería que no aguanta 10 segundos.",
      "It said «passed» with a battery that does not last 10 seconds.",
    ),
  },
  temperature: {
    group: "false",
    name: L("Temperatura", "Temperature"),
    trust: "false",
    value: () => (S.now?.temperature == null ? "—" : `${nf1.format(S.now.temperature)} °C`),
    extremes: () => "",
    brief: L("Siempre 25 grados.", "Always 25 degrees."),
    what: L("Sería la temperatura de adentro del UPS.", "It would be the temperature inside of the UPS."),
    mind: () => "",
    why: L(
      "Marcó 25,0 °C en todas las lecturas. Todo indica que este modelo no tiene sensor.",
      "It said 25.0 °C in every reading. Everything suggests that this model has no sensor.",
    ),
  },
  date: {
    group: "false",
    name: L("Fecha de fabricación", "Manufacturing date"),
    trust: "false",
    value: () => (S.now?.extras ? new Date(`${S.now.extras.date}T12:00`).toLocaleDateString(LOCALE) : "—"),
    extremes: () => "",
    brief: L("La misma que traen otros modelos.", "The same one that other models bring."),
    what: L(
      "Sería la fecha en que se fabricó la batería.",
      "It would be the date when the battery was made.",
    ),
    mind: () => "",
    why: L(
      "Otro modelo de Powercom informa exactamente la misma, 15 de enero de 2014. Viene escrita de fábrica en el chip.",
      "Another model of Powercom reports exactly the same one, January 15, 2014. It is written in the chip at the factory.",
    ),
  },
  // Parts without a figure of their own.
  surge: {
    name: L("Toma blanca", "White outlet"),
    what: L(
      "Filtra picos de tensión, pero no tiene batería: en un corte se apaga enseguida. Es para lo que no importa perder, como parlantes, luces o una impresora chica.",
      "It filters voltage spikes, but it has no battery: in an outage it turns off at once. It is for what does not matter to lose, like speakers, lights or a small printer.",
    ),
    mind: () =>
      L(
        "Sigue con tensión aunque el UPS esté apagado, mientras esté enchufado a la pared. Nunca le conectes una impresora láser.",
        "It still has voltage with the UPS off, as long as it is plugged into the wall. Never connect a laser printer to it.",
      ),
  },
  fuse: {
    name: L("Fusible con reposición", "Resettable fuse"),
    what: L(
      "Corta si entra demasiada corriente. No se cambia: se aprieta para que vuelva.",
      "It cuts if too much current comes in. It is not replaced: it is pressed to bring it back.",
    ),
    mind: () =>
      L(
        "Si el UPS pasa a batería con luz en la casa, fijate si saltó.",
        "If the UPS goes to battery while there is power at home, check whether it tripped.",
      ),
  },
  button: {
    more: () => orderBox(),
    name: L("Botón del frente", "Front button"),
    what: L(
      "Prende el UPS si lo mantenés apretado hasta que se encienda la luz. Para apagarlo, lo mismo, hasta que se apague.",
      "It turns the UPS on if you hold it until the light comes on. To turn it off, the same, until it goes out.",
    ),
    mind: () =>
      L(
        "Con el UPS prendido, un toque corto hace un autotest: simula un corte. Con la batería gastada, eso te apaga la PC. En un corte de verdad, un toque de menos de un segundo silencia la alarma.",
        "With the UPS on, a short touch runs a self-test: it simulates an outage. With a worn battery, that turns your PC off. In a real outage, a touch of less than a second silences the alarm.",
      ),
  },
  transformer: {
    name: L("Transformador", "Transformer"),
    what: L(
      "Corrige la tensión sin gastar batería: un escalón para subirla cuando está baja y otro para bajarla cuando está alta. En un corte, eleva los 12 V de la batería a 220 V.",
      "It corrects the voltage without using the battery: one step to raise it when it is low and another to lower it when it is high. In an outage, it raises the 12 V of the battery to 220 V.",
    ),
    mind: () =>
      L(
        "Un clic al cambiar de escalón es normal. Es la pieza más pesada, y casi todo lo que pesa el UPS además de la batería.",
        "A click when it changes its step is normal. It is the heaviest part, and with the battery almost all of what the UPS weighs.",
      ),
  },
  board: {
    name: L("Placa principal", "Main board"),
    what: L(
      "Junta todo: mide la red, decide y mueve los relés y los transistores. En un corte arma los 220 V con la batería, en 2 a 4 milésimas de segundo según el manual. Tu PC ni se entera, si la batería está sana.",
      "It holds everything: it measures the mains, decides and drives the relays and the transistors. In an outage it makes the 220 V from the battery, in 2 to 4 thousandths of a second according to the manual. Your PC does not even notice, if the battery is healthy.",
    ),
    mind: () =>
      L(
        "Su salida a batería no es una onda perfecta, sino una aproximación en escalones. Para una PC alcanza; para motores y algunos equipos de audio, no siempre.",
        "On battery its output is not a perfect wave, but an approximation in steps. It is enough for a PC; for motors and some audio devices, not always.",
      ),
  },
  relays: {
    name: L("Relés", "Relays"),
    what: L(
      "Son llaves que mueve un electroimán. Una elige si la corriente pasa derecho, subida o bajada por el transformador; otra separa el UPS de la red en un corte. El clic que se escucha es de ellas.",
      "They are switches moved by an electromagnet. One chooses whether the current goes straight, raised or lowered by the transformer; another separates the UPS from the mains in an outage. The click that you hear is theirs.",
    ),
    mind: () =>
      L(
        "Si hacen clic a cada rato, tu tensión anda justo en el borde donde el UPS cambia de escalón. En Datos, «Cómo corrige tu UPS» muestra cuál es.",
        "If they click all the time, your voltage is right at the edge where the UPS changes its step. In Data, «How your UPS corrects» shows where it is.",
      ),
  },
  mosfets: {
    name: L("Transistores y disipador", "Transistors and heat sink"),
    what: L(
      "En un corte prenden y apagan la corriente de la batería 50 veces por segundo hacia un lado y hacia el otro, para que el transformador la pueda elevar. El aluminio les saca el calor.",
      "In an outage they switch the current of the battery one way and the other 50 times per second, so that the transformer can raise it. The aluminium takes their heat away.",
    ),
    mind: () =>
      L(
        "Solo trabajan a batería, y con mucha carga se calientan: por eso este UPS está pensado para minutos y no para horas.",
        "They only work on battery, and with a big load they get hot: that is why this UPS is meant for minutes and not for hours.",
      ),
  },
  caps: {
    name: L("Capacitores", "Capacitors"),
    what: L(
      "Guardan un poco de energía y la devuelven al instante. Emparejan la tensión que alimenta a la placa.",
      "They keep a little energy and give it back at once. They smooth the voltage that feeds the board.",
    ),
    mind: () =>
      L(
        "Se gastan con los años y el calor. Si alguna vez ves uno hinchado, es hora de llevar el UPS a revisar.",
        "They wear out with the years and the heat. If you ever see one swollen, it is time to have the UPS checked.",
      ),
  },
  chip: {
    name: L("Microcontrolador", "Microcontroller"),
    what: L(
      "Es el que piensa: mide la tensión, la corriente y la batería, y decide cuándo subir, bajar o pasar a batería. De él salen los datos de esta página.",
      "It is the one that thinks: it measures the voltage, the current and the battery, and decides when to raise, lower or go to battery. The data of this page comes from it.",
    ),
    mind: () =>
      L(
        "Trabaja aunque la PC esté apagada: el UPS no necesita a VoltScope para protegerte.",
        "It works even with the PC off: the UPS does not need VoltScope to protect you.",
      ),
  },
  buzzer: {
    name: L("Parlante de la alarma", "Buzzer of the alarm"),
    what: L(
      "Es el que pita. A batería, cada 2 segundos al principio y después una vez por minuto; con batería baja, dos veces por segundo.",
      "It is the one that beeps. On battery, every 2 seconds at first and then once a minute; with a low battery, twice per second.",
    ),
    mind: () =>
      L(
        "Se puede silenciar, menos con batería baja o con sobrecarga.",
        "It can be silenced, except with a low battery or an overload.",
      ),
  },
  bridge: {
    name: L("Placa USB", "USB board"),
    what: L(
      "Es de Powercom. Le pregunta los datos al microcontrolador y se los pasa a la PC, que además la alimenta por el mismo cable.",
      "It is made by Powercom. It asks the microcontroller for the data and passes it to the PC, which also powers it through the same cable.",
    ),
    mind: () =>
      L(
        "Si cambiaste el cable y la conexión se sigue cortando, la que falla es esta.",
        "If you changed the cable and the connection still drops, this is what fails.",
      ),
  },
};
const GROUPS = {
  wall: [
    "outlet",
    L("De la pared", "From the wall"),
    L(
      "Lo que te entrega la distribuidora, antes de que el UPS haga nada.",
      "What the electricity company gives you, before the UPS does anything.",
    ),
  ],
  out: [
    "plug",
    L("Hacia tus equipos", "To your devices"),
    L(
      "Lo que sale por las tres tomas negras, y cuánto puede dar.",
      "What goes out through the three black outlets, and how much it can give.",
    ),
  ],
  battery: [
    "battery",
    L("Batería", "Battery"),
    L(
      "Con luz dice poco. La verdad aparece en un corte.",
      "With power it says little. The truth comes out in an outage.",
    ),
  ],
  state: [
    "gauge",
    L("Cómo está el UPS", "How the UPS is"),
    L(
      "Si trabaja con la red, y si nos llegan sus datos.",
      "Whether it works with the mains, and whether its data reaches us.",
    ),
  ],
  false: [
    "lies",
    L("Lo que informa y no es cierto", "What it reports and is not true"),
    L(
      "Están acá para que nadie se confíe: aparecen en otros programas como si fueran de verdad.",
      "They are here so that nobody relies on them: other programs show them as if they were real.",
    ),
  ],
};
/** What to tell when each part of the drawing is touched. */
const PART_FACTS = { wall: "input", outlets: "output", led: "state", battery: "volts" };
/** The rest have one with their own name. */
const factOf = (key) => PART_FACTS[key] ?? key;

/** The signals of the UPS from the first bit to the last, and what each one means when it is on. */
const SIGNALS = [
  [L("Sin red", "No mains"), L("No llega luz de la pared", "No power comes from the wall"), "outage"],
  [L("Batería baja", "Low battery"), L("Está por quedarse sin carga", "It is about to run out"), "outage"],
  [
    L("Corrige la tensión", "Corrects the voltage"),
    L("La está subiendo o bajando", "It is raising or lowering it"),
    "ink",
  ],
  [L("Falla del UPS", "UPS failure"), L("Hay que llevarlo a revisar", "It has to be checked"), "outage"],
  [
    L("Fuera de línea", "Offline"),
    L("El tipo de UPS que es, siempre prendida", "The kind of UPS it is, always on"),
    "quiet",
  ],
  [L("Autotest", "Self-test"), L("Está haciendo la prueba", "It is running the test"), "battery"],
  [
    L("Salida apagada", "Output off"),
    L("Se la apagó con una orden", "It was turned off with an order"),
    "outage",
  ],
  [
    L("Alarma habilitada", "Alarm enabled"),
    L("Va a pitar en un corte", "It will beep in an outage"),
    "quiet",
  ],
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
    setText(item.children[2], on == null ? "—" : on ? L("Sí", "Yes") : "No");
  });
}
/** What its manual says, or what can be worked out from its power if it is another one. */
const PLATE = [
  [L("Potencia aparente", "Apparent power"), `${MOST_VA} VA`],
  [L("Potencia real", "Real power"), `${MOST_W} W`],
  [L("Factor de potencia", "Power factor"), nf1.format(OWN_FACTOR)],
  [
    L("Corriente máxima", "Highest current"),
    `${number(2).format(Math.floor((MOST_VA / NOMINAL) * 100) / 100)} A`,
  ],
  ...(MODEL
    ? [
        [L("Trabaja con la red", "Works with the mains"), L("165 a 275 V", "165 to 275 V")],
        [L("Frecuencia", "Frequency"), "50 Hz ± 10 %"],
        [L("Corrige la tensión", "Corrects the voltage"), L("± 1 escalón", "± 1 step")],
        [L("Pasa a batería en", "Goes to battery in"), L("2 a 4 ms", "2 to 4 ms")],
        [L("Batería", "Battery"), `12 V, ${fmtHours(MODEL.ah)}`],
        [L("Se recarga en", "Recharges in"), L("4 h, al 90 %", "4 h, to 90 %")],
        [L("Autonomía, nueva", "Runtime, new"), `${MODEL.minutes.join(L(" a ", " to "))} min`],
        [L("Aguanta de más", "Stands more"), "110 %, 1 min"],
        [L("Pesa", "It weighs"), `${nf1.format(MODEL.kilos)} kg`],
      ]
    : []),
];
$("plate-title").append(MODEL?.name ?? `${MOST_VA} VA`);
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
let sheetFor = "";
function renderSheet() {
  const f = FACTS[sheetFact],
    mind = f.mind(),
    wanted = JSON.stringify([sheetFact, f.value?.(), f.extremes?.(), mind, f.why]);
  renderOrders();
  if (sheetFor === wanted) return;
  sheetFor = wanted;
  const part = (title, text) => (text ? [el("h3", {}, title), el("p", {}, text)] : []);
  $("sheet-body").replaceChildren(
    el("h2", { id: "sheet-title" }, f.name),
    ...[
      f.value ? el("p", { className: `big ${f.trust === "false" ? "false" : ""}` }, f.value()) : null,
      f.extremes?.() ? el("p", { className: "note" }, f.extremes()) : null,
      f.trust ? trustMark(f.trust) : null,
      ...part(L("Qué es", "What it is"), f.what),
      ...part(L("Cuándo prestarle atención", "When to pay attention to it"), mind),
      ...part(L("Cuánto creerle", "How much to believe it"), f.why),
      f.more?.(),
    ].filter(Boolean),
  );
}
function openFact(key) {
  sheetFact = key;
  sheetFor = "";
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
