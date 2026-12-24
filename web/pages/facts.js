/* ---------- what each thing means ---------- */
const TRUST = {
  firm: [
    L("Firme", "Solid"),
    IS_MEASURED
      ? L("Comprobado con mediciones en este modelo.", "Checked with measurements on this model.")
      : L(
          "Comprobado con mediciones en un NEO 850, que usa la misma electrónica.",
          "Checked with measurements on a NEO 850, which has the same electronics.",
        ),
  ],
  rough: [
    L("Orientativo", "Rough"),
    L("Es un indicio, no una medida exacta.", "It is a hint, not a measure."),
  ],
  false: [
    L("No es real", "Not real"),
    L(
      "El UPS lo informa, pero no coincide con la realidad.",
      "The UPS reports it, but it does not match what happens.",
    ),
  ],
  spec: [
    L("De su manual", "From its manual"),
    L(
      "Es un dato del fabricante. No se puede medir desde la PC.",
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
/** Whether the temperature is the figure that the units without a sensor always give. */
const hasNoSensor = () => (S.now?.ranges[4] ?? [25, 25]).every((degrees) => degrees === 25);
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
    brief: L("La tensión que llega desde la red.", "What comes from the wall."),
    what: L(
      "Es la tensión que llega de la red eléctrica al tomacorriente. En Argentina el valor nominal es de 220 V, y una variación de unos volts durante el día es normal.",
      "It is the voltage that comes from the street to your outlet. In Argentina it should be 220 V, but it is never still: going up and down a few volts during the day is normal.",
    ),
    mind: () =>
      L(
        `Por debajo de ${S.config.low} V o por encima de ${S.config.high} V se registra como baja o alta. Entre 165 y 275 V el UPS puede seguir con la red; fuera de ese rango pasa a la batería.`,
        `Below ${S.config.low} V or above ${S.config.high} V it is written down as low or high. Between 165 and 275 V the UPS can go on with the mains; out of that it goes to its battery.`,
      ),
    why: L(
      "El UPS la mide dos veces cada 3 segundos, en pasos de 2 V. Permite detectar problemas de tensión, pero no reemplaza un multímetro.",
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
        : L("Hoy no fue necesaria", "Not needed today");
    },
    brief: L(
      "Cuánto eleva o reduce la tensión para los equipos.",
      "How much it raises or lowers the voltage for your devices.",
    ),
    what: L(
      "El transformador tiene un escalón para elevar la tensión y otro para reducirla. Empieza a elevarla cerca de 200 V y a reducirla cerca de 240 V, solo para las tres tomas negras. No usa la batería.",
      "Its transformer has one step to raise the voltage and another to lower it. It begins to raise it near 200 V and to lower it near 240 V, only for the three black outlets. It uses no battery.",
    ),
    mind: () =>
      L(
        "La corrección no es un problema: es su función. Si se prolonga durante horas, el problema está en la red, y el resto de la instalación recibe la tensión sin corregir.",
        "It is not a problem that it does it: that is its job. If it does it for hours, the problem is in the mains, and the rest of your home gets the voltage uncorrected.",
      ),
    why: L(
      "Es la diferencia entre la salida y la entrada, y coincide con la señal que envía el UPS. En un NEO 850 se midió que empieza cerca de 200 V, suma un 14 % y se detiene cerca de 208 V. Su manual no indica en qué tensión lo hace; los de otros modelos de Powercom, fabricante de la electrónica, indican un 9 % por debajo o por encima: 200 y 240 V. La reducción todavía no se registró.",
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
      "Cuántas veces por segundo cambia de sentido la corriente.",
      "How many times per second the current goes back and forth.",
    ),
    what: L(
      "La corriente de la red cambia de sentido 50 veces por segundo en Argentina. El valor es igual en todo el país al mismo tiempo, porque depende de las centrales y no de la distribuidora local.",
      "The current of the mains changes direction 50 times per second in Argentina. It is the same in the whole country at the same time, because it depends on the power plants and not on your neighbourhood.",
    ),
    mind: () =>
      L(
        "Este UPS acepta 50 Hz con un margen del 10 %. Fuera de ese rango, pasa a la batería.",
        "This UPS accepts 50 Hz with a margin of 10 %. Out of there, it goes to its battery.",
      ),
    why: L(
      "Este UPS repite casi siempre el mismo valor, por lo que no muestra las variaciones pequeñas de la red.",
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
      "Una variación tan breve que se perdería entre dos lecturas.",
      "A jolt so short that it would be lost between two readings.",
    ),
    what: L(
      "Entre una lectura y otra puede haber un pico o una caída muy breve. El UPS conserva esa tensión hasta que se la consulta, y así queda registrada en el historial.",
      "Between one reading and the next there can be a very short spike or dip. The UPS keeps that voltage until it is asked for it, and so it is written down in the history.",
    ),
    mind: () =>
      L(
        "Uno aislado no es motivo de preocupación. Varios por día pueden deberse a un motor grande en la misma línea, un contacto defectuoso o un problema de la red.",
        "A single one is nothing to worry about. Several per day may come from a big motor on the same line, a bad contact or a problem of the mains.",
      ),
    why: L(
      "Así lo describe el protocolo de Powercom, fabricante de la electrónica. Todavía no se comprobó en un caso real.",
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
      "Es la tensión que reciben los equipos conectados a las tomas negras. Con red eléctrica es casi igual a la de entrada; si la tensión se aleja demasiado, el transformador la corrige un escalón.",
      "It is what gets to the devices plugged into the black outlets. With power it is almost the same as what comes in; if the voltage is far off, the transformer corrects it one step up or down.",
    ),
    mind: () =>
      L(
        "Un valor de 0 V con red eléctrica indica que el UPS apagó sus tomas: por un autotest, una sobrecarga, el botón o su «ahorro de energía», que las apaga a las 2 horas con un consumo menor a 30 W. Esta función viene desactivada.",
        "0 V with power means that the UPS turned its outlets off: because of a self-test, an overload, the button, or its «energy saving», which turns them off after 2 hours if you use less than 30 W. It comes disabled.",
      ),
    why: L(
      "Coincidió con lo observado en todas las pruebas: marcó 0 V cada vez que las tomas quedaron sin tensión.",
      "It matched what happened in every test: it said 0 V each time the outlets were left without voltage.",
    ),
  },
  used: {
    group: "out",
    name: L("Uso del UPS", "How much of the UPS you use"),
    trust: "rough",
    value: () => {
      const watts = wattsNow();
      return watts ? `≈ ${nf0.format(shareOf(watts[1]))} %` : "—";
    },
    extremes: () => {
      const [least, , most] = wattsNow()?.map((w) => nf0.format(shareOf(w))) ?? [];
      return least ? L(`Entre ${least} y ${most} %`, `Between ${least} and ${most} %`) : "";
    },
    brief: L(`De los ${MOST_W} W que puede entregar.`, `Of the ${MOST_W} W that it can give.`),
    what: L(
      `Son los watts que consumen los equipos sobre los ${MOST_W} W que el UPS puede entregar. Es el dato que indica cuánto margen queda.`,
      `It is the watts that your devices use over the ${MOST_W} W that the UPS can give. It is what to look at to know how much room is left.`,
    ),
    mind: () =>
      L(
        "Desde el 90 % VoltScope envía un aviso. En un corte, según el manual, el UPS se apaga al minuto con 110 % y a los 3 segundos con 130 %.",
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
    brief: L("Informa menos que la carga real.", "It falls short: do not use it."),
    what: L(
      `Es el porcentaje que envía el UPS, el mismo que muestran otros programas. Parece indicar cuánto se usa de los ${MOST_W} W, pero con poco consumo marca mucho menos que el valor real.`,
      `It is the percentage that the UPS sends, the same one that other programs show. It seems to tell how much of the ${MOST_W} W you use, but it does not: with little consumption it says much less than it is.`,
    ),
    mind: () =>
      L(
        "Para conocer el margen disponible conviene usar «Uso del UPS».",
        "To know how much room is left, look at «How much of the UPS you use».",
      ),
    why: L(
      "Se comprobó con mediciones: con 10 % el UPS estaría entregando 51 W, mientras que solo el procesador y la placa de video consumían 66 W, sin contar el resto de la PC ni los monitores. Con 15 % serían 76 W, y esos dos componentes usaban 128 W. El número crece con el cuadrado de la corriente, y VoltScope invierte ese cálculo para obtener los watts.",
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
    brief: L(`Lo que consumen los equipos de los ${MOST_W} W.`, `What your devices use of the ${MOST_W} W.`),
    what: L(
      "Es la potencia real, la misma que factura la distribuidora. El UPS no la informa: VoltScope la calcula con la carga informada y la tensión de salida. No incluye la toma blanca.",
      "It is the real power, the one on the electricity bill. The UPS does not report it: VoltScope works it out from the load that it reports and the output voltage. It does not include the white outlet.",
    ),
    mind: () =>
      L(
        `Si se acerca a ${MOST_W} W, un corte puede apagar todo aunque la batería esté sana. Una PC con una placa de video de gama alta puede alcanzar ese valor durante un juego.`,
        `If it gets close to ${MOST_W} W, an outage can turn everything off even with a healthy battery. When gaming, a PC with a big graphics card gets there by itself.`,
      ),
    get why() {
      return S.config.gauge
        ? L(
            "El cálculo está ajustado con el valor de un medidor. El error puede ser del 10 % en ambos sentidos, y mayor si el consumo de ese momento era muy distinto del actual.",
            "It is corrected with what your meter said. It can be wrong by 10 % to each side, and by more if what was used at that moment was very different from now.",
          )
        : L(
            "El cálculo surge de comparar 13 mediciones de un NEO 850 con el consumo del procesador y la placa de video. El error puede ser del 20 % en ambos sentidos. En Ajustes, Consumo, se puede ajustar con un medidor de enchufe.",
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
      "Los VA son lo que deben soportar los cables y el UPS; los watts, lo que realmente se consume. La diferencia es el factor de potencia de los equipos. VoltScope supone 0,95, el de las fuentes de PC actuales.",
      "The VA are what the wires and the UPS have to stand; the watts, what is really used. The difference is the power factor of your devices. VoltScope assumes 0.95, the one of the PC power supplies of today.",
    ),
    mind: () =>
      L(
        "Con una PC, el límite de watts se alcanza siempre antes que el de VA.",
        "With a PC you always run out of watts before running out of VA.",
      ),
    why: L(
      "Surge del mismo cálculo que los watts, con el mismo margen de error.",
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
      "Lo que puede entregar a los equipos en un corte.",
      "What it can give to your devices in an outage.",
    ),
    what: L(
      `Son dos límites simultáneos: ${MOST_W} W de potencia real y ${MOST_VA} VA de potencia aparente, que es la tensión por la corriente. Rige el que se alcance primero.`,
      `They are two limits at once: ${MOST_W} W of real power and ${MOST_VA} VA of apparent power, which is the voltage times the current. The one that is reached first is the one that counts.`,
    ),
    mind: () =>
      L(
        `Con una PC de escritorio casi siempre rige el de watts. Durante un juego, una con placa de video de gama alta puede acercarse a los ${MOST_W} W, y a eso se suman los monitores.`,
        `With a desktop PC, it is almost always the one of the watts. When gaming, one with a big graphics card can get close to ${MOST_W} W by itself: the monitors add to it.`,
      ),
    why: L(
      `Proviene del manual o de la etiqueta: ${MOST_VA} VA por un factor de potencia de ${number(2).format(OWN_FACTOR)}.`,
      `It comes from its manual or its label: ${MOST_VA} VA with a power factor of ${number(2).format(OWN_FACTOR)}.`,
    ),
  },
  factor: {
    group: "out",
    name: L("Factor de potencia", "Power factor"),
    trust: "spec",
    value: () => nf1.format(OWN_FACTOR),
    extremes: () => L("Del UPS, no de los equipos", "Of the UPS, not of your devices"),
    brief: L(
      `Qué parte de los ${MOST_VA} VA son watts reales.`,
      `What part of the ${MOST_VA} VA are real watts.`,
    ),
    what: L(
      `Es lo que convierte los VA en watts: ${MOST_VA} VA por ${number(2).format(OWN_FACTOR)} son ${MOST_W} W. Es una característica del UPS, por lo que no cambia.`,
      `It is what turns its VA into watts: ${MOST_VA} VA times ${number(2).format(OWN_FACTOR)} is ${MOST_W} W. It is a characteristic of the UPS, so it does not change.`,
    ),
    mind: () =>
      L(
        "El de los equipos es otro. Las fuentes de PC modernas rondan 0,95 o más, y por eso con ellas el límite de watts se alcanza antes que el de VA.",
        "The one of your devices is another. Modern PC power supplies are around 0.95 or more, and that is why with them you run out of watts before running out of VA.",
      ),
    why: L(
      "El del UPS figura en su manual. El de los equipos no se puede medir desde aquí: haría falta conocer sus watts y su corriente exacta, y el UPS solo informa un porcentaje de poca precisión.",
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
      "Con red eléctrica muestra el cargador; en un corte, la batería.",
      "With power it shows the charger; in an outage, the truth.",
    ),
    what: L(
      "Con red eléctrica se ve la tensión del cargador, entre 13,6 y 13,9 V, tanto si la batería está sana como si no. En un corte, la batería trabaja sola y se conoce su estado real.",
      "With power you see the voltage of the charger, between 13.6 and 13.9 V, whether the battery is healthy or not. In an outage the battery is on its own, and there it shows how it is.",
    ),
    mind: () =>
      L(
        "Si en un corte cae por debajo de 11 V en pocos segundos, hay que reemplazarla. El manual estima unos 3 años de vida útil.",
        "If in an outage it falls below 11 V in a few seconds, it has to be replaced. The manual gives it about 3 years of life.",
      ),
    why: L(
      "En una prueba con una batería agotada, cayó de 13,6 a 10,3 V en 3 segundos.",
      "In a real outage of this battery, already spent, it was seen to fall from 13.6 to 10.3 V in 3 seconds.",
    ),
  },
  charge: {
    group: "battery",
    name: L("Carga de batería", "Battery charge"),
    trust: "false",
    value: () => (!fresh() || S.now.charge == null ? "—" : `${nf0.format(S.now.charge)} %`),
    extremes: () => "",
    brief: L("Con red eléctrica informa casi siempre 100 %.", "With power it almost always says 100 %."),
    what: L(
      "El UPS la calcula a partir de la tensión, no de la energía que la batería puede entregar.",
      "The UPS works it out from the voltage, not from what the battery can give.",
    ),
    mind: () =>
      L(
        "No sirve para saber si la batería está en buen estado. En un corte sí baja, y al llegar a cero Windows apaga la PC.",
        "Do not use it to know whether the battery is good. In an outage it does go down, and when it gets to zero Windows turns the PC off.",
      ),
    why: L(
      "En una prueba marcó 100 % medio segundo antes de que la batería dejara de responder.",
      "It said 100 % half a second before the battery could not hold anything.",
    ),
  },
  state: {
    group: "state",
    name: L("Estado", "State"),
    trust: "firm",
    value: () =>
      ({
        battery: L("Con batería", "On battery"),
        outage: L("Sin salida", "No output"),
        off: L("Sin salida", "No output"),
      })[status().tone] ?? (fresh() ? L("Con red eléctrica", "With power") : "—"),
    extremes: () => "",
    brief: L("El resumen de las ocho señales que envía el UPS.", "The eight signals that the UPS sends."),
    what: L(
      "Cada lectura incluye ocho señales de sí o no. VoltScope las contrasta con la tensión, porque con la batería agotada el UPS puede informar que hay red cuando no la hay.",
      "Each reading brings eight yes or no signals. VoltScope does not rely on them alone: it also looks at the voltage, because with its battery spent the UPS said that there was power when there was none.",
    ),
    mind: () => "",
    why: L(
      "Son las del protocolo de Powercom. Todas figuran al final de la página de Datos.",
      "They are the ones of the protocol of Powercom. All of them are at the foot of the Data page.",
    ),
  },
  beeper: {
    group: "state",
    name: L("Alarma sonora", "Sound alarm"),
    trust: "firm",
    value: () => {
      const { beeper } = S.now?.extras ?? {};
      if (beeper === 3 && S.config.hushed === "on")
        return L(`Silenciada hasta las ${S.config.quiet_to}`, `Silenced until ${S.config.quiet_to}`);
      return { 2: L("Habilitada", "On"), 3: L("Silenciada", "Silenced") }[beeper] ?? "—";
    },
    extremes: () => "",
    brief: L("Si suena durante un corte.", "Whether it beeps in an outage."),
    what: L(
      "Con la alarma habilitada, el UPS suena mientras usa la batería. El aviso de batería baja y el de sobrecarga suenan siempre, incluso silenciada.",
      "With the alarm on, the UPS beeps while it works on battery. The beep of a low battery and the one of an overload always sound, even if it is silenced.",
    ),
    mind: () =>
      L(
        "Para silenciarla en un corte, presiona el botón frontal menos de un segundo. Si se mantiene presionado, el UPS se apaga. En Ajustes, Avisos y alarma, se puede silenciar en un horario.",
        "To silence it in an outage, touch the front button for less than a second. If you hold it, the UPS turns off. In Settings, Notices and alarm, it can be silent at some hours.",
      ),
    why: L("En las pruebas cambió al instante.", "It changed at once when we tried it."),
  },
  usb: {
    group: "state",
    name: L("Conexión USB", "USB connection"),
    trust: "firm",
    value: () =>
      !S.now?.connected
        ? L("Desconectada", "Cut")
        : isOpen("silent")
          ? L("Sin respuesta", "No answer")
          : L("Conectada", "Connected"),
    extremes: () =>
      !S.now
        ? ""
        : S.now.drops
          ? L(
              `${count(S.now.drops, "desconexión", "desconexiones")} desde las ${clock(S.now.began)}`,
              `${count(S.now.drops, "drop", "drops")} since ${clock(S.now.began)}`,
            )
          : L(`Sin desconexiones desde las ${clock(S.now.began)}`, `No drops since ${clock(S.now.began)}`),
    brief: L("La vía por la que llegan todos estos datos.", "Where all of this data comes through."),
    what: L(
      "El chip USB del UPS se alimenta de la PC por el mismo cable, por lo que un cable defectuoso interrumpe los datos y la energía a la vez. Si se desconecta, VoltScope vuelve a conectarse de forma automática.",
      "The USB chip of the UPS is powered by the PC through the same cable, so a bad cable cuts its data and its power at once. If it drops, VoltScope connects again by itself.",
    ),
    mind: () =>
      L(
        "Una desconexión aislada no es importante. Si se repite, prueba otro cable corto, directo a un puerto trasero de la PC. Si persiste, el problema es la placa USB del UPS.",
        "A single drop does not matter. If it repeats, try another short cable, straight into a port at the back of the PC. If it goes on, the problem is the USB board of the UPS.",
      ),
    why: L(
      "Cuenta las veces que Windows perdió la conexión con el UPS.",
      "It counts the times that Windows lost the UPS.",
    ),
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
    brief: L("Las características de fábrica.", "What it is made for."),
    what: L(
      "Son los datos de fábrica: con qué tensión trabaja, cuánta corriente puede entregar y qué batería usa.",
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
    brief: L("No tiene en cuenta el consumo.", "It does not look at how much you use."),
    what: L(
      "El tiempo que, según el UPS, resistiría un corte.",
      "The UPS says how long it would last in an outage.",
    ),
    mind: () => L("No conviene planificar nada con este valor.", "Do not plan anything with this number."),
    why: L(
      "Son 8 segundos por cada punto de carga, sin importar qué esté conectado: con 100 % siempre da 13 minutos y 20 segundos. En una prueba real resistió 7 segundos.",
      "It is 8 seconds for each point of charge, whatever you connect: with 100 % it is always 13 minutes and 20 seconds. In the real test it lasted 7 seconds.",
    ),
  },
  test: {
    group: "false",
    name: L("Resultado del autotest", "Result of the self-test"),
    trust: "false",
    value: () => ({ 1: L("Aprobado", "Passed"), 5: L("En curso", "Going on") })[S.now?.extras?.test] ?? "—",
    extremes: () => "",
    brief: L("Aprueba incluso con la batería agotada.", "It passes even with a spent battery."),
    what: L(
      "Al presionar el botón frontal, el UPS simula un corte de unos segundos e informa si la batería pasó la prueba.",
      "When the front button is touched, the UPS simulates an outage for a few seconds and says whether the battery passed the test.",
    ),
    mind: () =>
      L(
        "Con la batería gastada, esa prueba apaga todo lo que esté conectado.",
        "With a worn battery, that touch turns off whatever is plugged in.",
      ),
    why: L(
      "Informó «aprobado» con una batería que no resistía 10 segundos.",
      "It said «passed» with a battery that does not last 10 seconds.",
    ),
  },
  temperature: {
    group: "false",
    name: L("Temperatura", "Temperature"),
    // Some units measure it. The ones that never leave this figure have it written in their program.
    get trust() {
      return hasNoSensor() ? "false" : "rough";
    },
    value: () => (S.now?.temperature == null ? "—" : `${nf1.format(S.now.temperature)} °C`),
    extremes: () => (hasNoSensor() ? "" : range(4, "°C", 1)),
    brief: L("La temperatura interna que informa el UPS.", "The temperature inside that the UPS reports."),
    what: L("La temperatura dentro del gabinete del UPS.", "The temperature inside of the case of the UPS."),
    mind: () =>
      hasNoSensor()
        ? ""
        : L(
            "Por encima de 40 °C la batería se desgasta más rápido. Conviene dejar libre la ventilación.",
            "Above 40 °C the battery wears faster. It is better to leave its vents free.",
          ),
    get why() {
      return hasNoSensor()
        ? L(
            "Es un valor fijo: el UPS informa 25,0 °C en todas las lecturas, frío o después de horas de uso. El protocolo reserva un lugar para este dato, pero este modelo no tiene sensor. Otros Powercom sí lo tienen e informan valores que cambian; en ese caso, VoltScope lo muestra como un dato real.",
            "It is a fixed value: the UPS reports 25.0 °C in every reading, cold or after hours of use. The protocol keeps a place for this figure, but this model has no sensor. Other Powercom units do, and report values that change; in that case VoltScope shows it as a real figure.",
          )
        : L(
            "El valor cambia con el uso, por lo que proviene de un sensor. No hay una medición externa para comparar.",
            "It changes with use, so it comes from a sensor. There is no other measurement to compare it with.",
          );
    },
  },
  date: {
    group: "false",
    name: L("Fecha de fabricación", "Manufacturing date"),
    trust: "false",
    value: () => (S.now?.extras ? new Date(`${S.now.extras.date}T12:00`).toLocaleDateString(LOCALE) : "—"),
    extremes: () => "",
    brief: L("Es igual en otros modelos.", "The same one that other models bring."),
    what: L(
      "Debería ser la fecha de fabricación de la batería.",
      "It would be the date when the battery was made.",
    ),
    mind: () => "",
    why: L(
      "Otro modelo de Powercom informa exactamente la misma, 15 de enero de 2014. Está grabada de fábrica en el chip.",
      "Another model of Powercom reports exactly the same one, January 15, 2014. It is written in the chip at the factory.",
    ),
  },
  // Parts without a figure of their own.
  surge: {
    name: L("Toma blanca", "White outlet"),
    what: L(
      "Filtra picos de tensión, pero no tiene batería: en un corte se apaga de inmediato. Es adecuada para equipos que no son críticos, como parlantes, lámparas o una impresora pequeña.",
      "It filters voltage spikes, but it has no battery: in an outage it turns off at once. It is for what does not matter to lose, like speakers, lights or a small printer.",
    ),
    mind: () =>
      L(
        "Sigue con tensión aunque el UPS esté apagado, mientras esté conectado a la red. No se debe conectar una impresora láser.",
        "It still has voltage with the UPS off, as long as it is plugged into the wall. Never connect a laser printer to it.",
      ),
  },
  fuse: {
    name: L("Fusible rearmable", "Resettable fuse"),
    what: L(
      "Interrumpe el paso si la corriente es excesiva. No se reemplaza: se presiona para restablecerlo.",
      "It cuts if too much current comes in. It is not replaced: it is pressed to bring it back.",
    ),
    mind: () =>
      L(
        "Si el UPS pasa a la batería y hay energía en la casa, comprueba si se activó.",
        "If the UPS goes to battery while there is power at home, check whether it tripped.",
      ),
  },
  button: {
    more: () => orderBox(),
    name: L("Botón frontal", "Front button"),
    what: L(
      "Enciende el UPS al mantenerlo presionado hasta que se ilumine. Para apagarlo, igual, hasta que se apague la luz.",
      "It turns the UPS on if you hold it until the light comes on. To turn it off, the same, until it goes out.",
    ),
    mind: () =>
      L(
        "Con el UPS encendido, una pulsación corta inicia un autotest, que simula un corte. Con la batería gastada, eso apaga la PC. En un corte real, una pulsación de menos de un segundo silencia la alarma.",
        "With the UPS on, a short touch runs a self-test: it simulates an outage. With a worn battery, that turns your PC off. In a real outage, a touch of less than a second silences the alarm.",
      ),
  },
  transformer: {
    name: L("Transformador", "Transformer"),
    what: L(
      "Corrige la tensión sin usar la batería: un escalón para elevarla cuando está baja y otro para reducirla cuando está alta. En un corte, eleva los 12 V de la batería a 220 V.",
      "It corrects the voltage without using the battery: one step to raise it when it is low and another to lower it when it is high. In an outage, it raises the 12 V of the battery to 220 V.",
    ),
    mind: () =>
      L(
        "Un clic al cambiar de escalón es normal. Es el componente más pesado del UPS, junto con la batería.",
        "A click when it changes its step is normal. It is the heaviest part, and with the battery almost all of what the UPS weighs.",
      ),
  },
  board: {
    name: L("Placa principal", "Main board"),
    what: L(
      "Reúne todos los componentes: mide la red, decide y acciona los relés y los transistores. En un corte genera los 220 V con la batería, en 2 a 4 milésimas de segundo según el manual. Con una batería sana, la PC no percibe el cambio.",
      "It holds everything: it measures the mains, decides and drives the relays and the transistors. In an outage it makes the 220 V from the battery, in 2 to 4 thousandths of a second according to the manual. Your PC does not even notice, if the battery is healthy.",
    ),
    mind: () =>
      L(
        "La salida con batería no es una onda perfecta, sino una aproximación en escalones. Es suficiente para una PC; para motores y algunos equipos de audio, no siempre.",
        "On battery its output is not a perfect wave, but an approximation in steps. It is enough for a PC; for motors and some audio devices, not always.",
      ),
  },
  relays: {
    name: L("Relés", "Relays"),
    what: L(
      "Son contactos accionados por un electroimán. Uno elige si la corriente pasa de forma directa, elevada o reducida por el transformador; otro separa el UPS de la red en un corte. El clic que se escucha proviene de ellos.",
      "They are switches moved by an electromagnet. One chooses whether the current goes straight, raised or lowered by the transformer; another separates the UPS from the mains in an outage. The click that you hear is theirs.",
    ),
    mind: () =>
      L(
        "Si conmutan de forma continua, la tensión está justo en el punto donde el UPS cambia de escalón. En Datos, «Cómo corrige el UPS» muestra cuál es.",
        "If they click all the time, your voltage is right at the edge where the UPS changes its step. In Data, «How your UPS corrects» shows where it is.",
      ),
  },
  mosfets: {
    name: L("Transistores y disipador", "Transistors and heat sink"),
    what: L(
      "En un corte activan y desactivan la corriente de la batería 50 veces por segundo en cada sentido, para que el transformador pueda elevarla. El aluminio disipa el calor.",
      "In an outage they switch the current of the battery one way and the other 50 times per second, so that the transformer can raise it. The aluminium takes their heat away.",
    ),
    mind: () =>
      L(
        "Solo trabajan con batería, y con mucha carga se calientan: por eso este UPS está diseñado para minutos y no para horas.",
        "They only work on battery, and with a big load they get hot: that is why this UPS is meant for minutes and not for hours.",
      ),
  },
  caps: {
    name: L("Capacitores", "Capacitors"),
    what: L(
      "Almacenan un poco de energía y la devuelven al instante. Estabilizan la tensión que alimenta la placa.",
      "They keep a little energy and give it back at once. They smooth the voltage that feeds the board.",
    ),
    mind: () =>
      L(
        "Se desgastan con los años y el calor. Si alguno está hinchado, corresponde llevar el UPS a revisión.",
        "They wear out with the years and the heat. If you ever see one swollen, it is time to have the UPS checked.",
      ),
  },
  chip: {
    name: L("Microcontrolador", "Microcontroller"),
    what: L(
      "Es el control del UPS: mide la tensión, la corriente y la batería, y decide cuándo elevar, reducir o pasar a la batería. De él provienen los datos de esta página.",
      "It is the one that thinks: it measures the voltage, the current and the battery, and decides when to raise, lower or go to battery. The data of this page comes from it.",
    ),
    mind: () =>
      L(
        "Funciona aunque la PC esté apagada: el UPS no necesita VoltScope para proteger los equipos.",
        "It works even with the PC off: the UPS does not need VoltScope to protect you.",
      ),
  },
  buzzer: {
    name: L("Alarma sonora", "Buzzer of the alarm"),
    what: L(
      "Con batería, suena cada 2 segundos al principio y después una vez por minuto; con batería baja, dos veces por segundo.",
      "It is the one that beeps. On battery, every 2 seconds at first and then once a minute; with a low battery, twice per second.",
    ),
    mind: () =>
      L(
        "Se puede silenciar, salvo con batería baja o sobrecarga.",
        "It can be silenced, except with a low battery or an overload.",
      ),
  },
  bridge: {
    name: L("Placa USB", "USB board"),
    what: L(
      "Es de Powercom. Consulta los datos al microcontrolador y los envía a la PC, que además la alimenta por el mismo cable.",
      "It is made by Powercom. It asks the microcontroller for the data and passes it to the PC, which also powers it through the same cable.",
    ),
    mind: () =>
      L(
        "Si las desconexiones continúan con otro cable, la falla está en esta placa.",
        "If you changed the cable and the connection still drops, this is what fails.",
      ),
  },
};
const GROUPS = {
  wall: [
    "outlet",
    L("Desde la red", "From the wall"),
    L(
      "Lo que entrega la distribuidora, antes de que intervenga el UPS.",
      "What the electricity company gives you, before the UPS does anything.",
    ),
  ],
  out: [
    "plug",
    L("Hacia los equipos", "To your devices"),
    L(
      "Lo que sale por las tres tomas negras, y cuánto puede entregar.",
      "What goes out through the three black outlets, and how much it can give.",
    ),
  ],
  battery: [
    "battery",
    L("Batería", "Battery"),
    L(
      "Con red eléctrica aporta poca información. Su estado real se conoce en un corte.",
      "With power it says little. The truth comes out in an outage.",
    ),
  ],
  state: [
    "gauge",
    L("Estado del UPS", "How the UPS is"),
    L(
      "Si trabaja con la red, y si llegan sus datos.",
      "Whether it works with the mains, and whether its data reaches us.",
    ),
  ],
  false: [
    "lies",
    L("Datos informados que no son reales", "What it reports and is not true"),
    L(
      "Se incluyen como advertencia: otros programas los muestran como si fueran válidos.",
      "They are here so that nobody relies on them: other programs show them as if they were real.",
    ),
  ],
};
/** What to tell when each part of the drawing is touched. */
const PART_FACTS = { wall: "input", outlets: "output", led: "state", battery: "volts" };
/** The rest have one with their own name. */
const factOf = (key) => PART_FACTS[key] ?? key;

/** The signals of the UPS from the first bit to the last, and what each one means when it is on. */
/**
 * The eight signals of each reading, from the first bit to the last: its name, what it is about, and how it is said and
 * which colour it has when it is off and when it is on.
 */
const SIGNALS = [
  [
    L("Red eléctrica", "Mains"),
    L("Si llega energía desde la pared.", "Whether power comes from the wall."),
    [L("Presente", "Present"), "normal"],
    [L("Ausente", "Missing"), "outage"],
  ],
  [
    L("Nivel de batería", "Battery level"),
    L("Avisa cuando la batería está por agotarse.", "It warns when the battery is about to run out."),
    [L("Sin aviso", "No warning"), "normal"],
    [L("Por agotarse", "Running out"), "outage"],
  ],
  [
    L("Corrección de tensión", "Voltage correction"),
    L(
      "Si el transformador eleva o reduce la tensión.",
      "Whether the transformer raises or lowers the voltage.",
    ),
    [L("Inactiva", "Inactive"), "quiet"],
    [L("Activa", "Active"), "low"],
  ],
  [
    L("Falla interna", "Internal failure"),
    L("Si se activa, el UPS necesita servicio técnico.", "If it turns on, the UPS has to be checked."),
    [L("Ninguna", "None"), "normal"],
    [L("Detectada", "Detected"), "outage"],
  ],
  [
    L("Tipo de UPS", "Kind of UPS"),
    L(
      "Fuera de línea: trabaja con la red y usa la batería solo en un corte.",
      "Offline: it works with the mains and uses the battery only in an outage.",
    ),
    [L("En línea", "Online"), "quiet"],
    [L("Fuera de línea", "Offline"), "quiet"],
  ],
  [
    L("Autotest", "Self-test"),
    L("Prueba breve de la batería.", "A short test of the battery."),
    [L("En espera", "Waiting"), "quiet"],
    [L("En curso", "Going on"), "battery"],
  ],
  [
    L("Salida", "Output"),
    L("Si las tomas con batería entregan tensión.", "Whether the outlets with battery give voltage."),
    [L("Encendida", "On"), "normal"],
    [L("Apagada por una orden", "Turned off by an order"), "outage"],
  ],
  [
    L("Alarma sonora", "Sound alarm"),
    L("Si suena durante un corte.", "Whether it beeps in an outage."),
    [L("Silenciada", "Silenced"), "quiet"],
    [L("Habilitada", "Enabled"), "normal"],
  ],
];
const isAlert = (tone) => tone === "outage";
/** How each signal is now: what it says and its colour, or nothing without a reading. */
function signalsNow(bits) {
  if (bits == null) return null;
  const by = correction();
  return SIGNALS.map(([name, , off, on], i) => {
    const lit = (bits >> (7 - i)) & 1,
      [said, tone] = lit ? on : off;
    // Which way it corrects is not in the signal, but it is in the voltages.
    if (i === 2 && lit && by)
      return {
        name,
        lit,
        said: by > 0 ? L("Eleva", "Raising") : L("Reduce", "Lowering"),
        tone: by > 0 ? "low" : "high",
      };
    return { name, lit, said, tone };
  });
}
let signalsAt = 0; // the reading that was shown last
function renderSignals() {
  const box = $("signals"),
    lamps = $("lamps"),
    all = signalsNow(reading("bits")),
    alerts = all?.filter(({ tone }) => isAlert(tone)) ?? [];
  if (!box.childElementCount) {
    box.append(
      ...SIGNALS.map(([name, told]) =>
        el("li", {}, el("i", { className: "lamp" }), el("strong", {}, name), el("b"), el("p", {}, told)),
      ),
    );
    lamps.append(
      ...SIGNALS.map((_, i) =>
        el("span", { style: { "--turn": i } }, el("i", { className: "lamp" }), el("b")),
      ),
    );
  }
  SIGNALS.forEach((_, i) => {
    const { lit, said, tone } = all?.[i] ?? { said: "—", tone: "quiet" },
      [item, lamp] = [box.children[i], lamps.children[i]];
    item.dataset.tone = lamp.dataset.tone = tone;
    setText(item.children[2], said);
    setText(lamp.lastChild, all ? String(lit) : "–");
  });
  // The light goes over them each time that the UPS answers.
  if (all && S.now.at !== signalsAt) {
    signalsAt = S.now.at;
    lamps.dataset.beat = lamps.dataset.beat === "a" ? "b" : "a";
  }
  $("signals-said").dataset.tone = !all ? "quiet" : alerts.length ? "outage" : "normal";
  setText(
    $("signals-said"),
    !all
      ? L("Sin lecturas del UPS", "No readings of the UPS")
      : alerts.length
        ? alerts.map(({ name, said }) => `${name}: ${said.toLowerCase()}`).join(". ")
        : L("Sin alertas", "No alerts"),
  );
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
        [L("Pasa a la batería en", "Goes to battery in"), L("2 a 4 ms", "2 to 4 ms")],
        [L("Batería", "Battery"), `12 V, ${fmtHours(MODEL.ah)}`],
        [L("Se recarga en", "Recharges in"), L("4 h, al 90 %", "4 h, to 90 %")],
        [L("Autonomía, nueva", "Runtime, new"), `${MODEL.minutes.join(L(" a ", " to "))} min`],
        [L("Sobrecarga admitida", "Stands more"), "110 %, 1 min"],
        [L("Peso", "It weighs"), `${nf1.format(MODEL.kilos)} kg`],
        // How the unit that was measured calls itself: another of the same name could carry another one.
        ...(IS_MEASURED ? [[L("Nombre interno", "Name inside"), "RPT-800AP, V1.34"]] : []),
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
  if (sheetFor === wanted) {
    renderOrders();
    return;
  }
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
      ...part(L("Qué tan confiable es", "How much to believe it"), f.why),
      f.more?.(),
    ].filter(Boolean),
  );
  renderOrders(); // once they are there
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
