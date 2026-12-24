/* ---------- what can be asked of the UPS ---------- */
// Only from the PC, and only what the user asks: the program opens the UPS to write for that instant and nothing else.
const HOLD = 1600; // how long the test has to be held, in milliseconds: nobody runs it by mistake
const orders = { box: null, busy: false };
async function sendOrder(name) {
  Object.assign(orders, { busy: true, said: null, done: false });
  renderOrders();
  const why = await send("/order", name);
  Object.assign(orders, { busy: false, said: [why, name] });
  renderOrders();
  if (page === "ajustes") renderAlarm(why);
}
/** What a self-test would do to what is plugged in, by what is known of the battery. */
const TEST_RISK = {
  spent: L(
    "No disponible: en el último corte la batería no resistió, y esta prueba apagaría la PC de forma repentina. Se habilita al registrar una batería nueva.",
    "Off: in the last outage your battery did not hold, and this test would turn your PC off suddenly. It comes back when you write down the new battery.",
  ),
  unknown: L(
    "Todavía no se conoce el estado de la batería. Si está gastada, la PC se apaga de inmediato: guarda todo antes de continuar.",
    "Your battery has not been seen working yet. If it is worn, it turns your PC off at once: save everything before.",
  ),
  fine: L(
    "La batería respondió bien en el último corte. De todos modos, guarda tu trabajo.",
    "Your battery responded well in the last outage. Even so, save what you are doing.",
  ),
};
/** A button that has to be held: a line fills up, and only at its end it does something. */
function holdButton(text, run) {
  const button = el("button", { type: "button", className: "plain hold" }, el("i"), el("span", {}, text));
  let wait = 0;
  const begin = (e) => {
      if (button.disabled || wait || (e.type === "keydown" && ![" ", "Enter"].includes(e.key))) return;
      if (e.type === "keydown") e.preventDefault();
      button.dataset.held = "yes";
      wait = setTimeout(() => {
        stop();
        run();
      }, HOLD);
    },
    stop = () => {
      clearTimeout(wait);
      wait = 0;
      delete button.dataset.held;
    };
  button.style.setProperty("--hold", `${HOLD}ms`);
  for (const name of ["pointerdown", "keydown"]) button.addEventListener(name, begin);
  for (const name of ["pointerup", "pointerleave", "pointercancel", "keyup", "blur"])
    button.addEventListener(name, stop);
  return button;
}
/** The button of the front, to press it without risk: what it would do depends on how long it is held. */
function buttonTrial() {
  const LONG = 4000,
    STEPS = [
      [0, L("Suéltalo antes de 1 segundo", "Let go before 1 second")],
      [1000, L("Atención: ya es una pulsación larga", "Careful: it is already long")],
      [3000, L("El UPS se apaga", "The UPS turns off")],
    ];
  let from = 0,
    cut = false;
  const fill = el("i"),
    told = el("p", { className: "part-told", role: "status" }),
    round = el(
      "button",
      { type: "button", className: "front-button", "aria-label": L("Botón frontal", "The button") },
      icon("off"),
    ),
    choice = pickOne(
      L("Cuándo", "When"),
      [
        ["mains", L("Con red eléctrica", "With power")],
        ["cut", L("En un corte", "In an outage")],
      ],
      "mains",
      (id) => {
        cut = id === "cut";
        setText(
          told,
          cut
            ? L(
                "Una pulsación corta silencia la alarma, salvo con batería baja o sobrecarga. Mantenlo presionado aquí para simularlo.",
                "A short touch stops the beep, except with a low battery or an overload. Press it here to try.",
              )
            : L(
                "Una pulsación corta inicia un autotest. Mantenerlo presionado apaga el UPS. Pruébalo aquí sin riesgo.",
                "A short touch runs a self-test. Holding it turns it off. Press it here to try.",
              ),
        );
      },
    );
  const stepAt = (ms) => STEPS.findLast(([since]) => ms >= since)[1];
  function count(now) {
    if (!from) return;
    const ms = Math.min(now - from, LONG);
    fill.style.width = `${(ms / LONG) * 100}%`;
    setText(told, stepAt(ms));
    requestAnimationFrame(count);
  }
  const down = (e) => {
      if (from || (e.type === "keydown" && ![" ", "Enter"].includes(e.key))) return;
      from = performance.now();
      requestAnimationFrame(count);
    },
    up = () => {
      if (!from) return;
      const ms = performance.now() - from;
      from = 0;
      fill.style.width = `${(Math.min(ms, LONG) / LONG) * 100}%`;
      setText(
        told,
        ms >= 3000
          ? L(
              "El UPS se habría apagado, con todo lo que tiene conectado.",
              "You would have turned it off, with everything that is plugged in.",
            )
          : ms >= 1000
            ? L(
                "Demasiado largo: cerca de los 3 segundos se apaga. Para silenciar o probar basta una pulsación corta.",
                "Too long: near 3 seconds it turns off. To silence or to test, a touch is enough.",
              )
            : cut
              ? L("Alarma silenciada.", "Alarm silenced.")
              : L(
                  "Autotest: el UPS se separa de la red unos segundos y usa la batería. Con una batería gastada, se apaga todo.",
                  "Self-test: the UPS cuts the mains for a few seconds and works with its battery. With a worn one, everything turns off.",
                ),
      );
    };
  for (const name of ["pointerdown", "keydown"]) round.addEventListener(name, down);
  for (const name of ["pointerup", "pointerleave", "keyup", "blur"]) round.addEventListener(name, up);
  const box = el(
    "div",
    { className: "front-trial" },
    choice,
    el(
      "div",
      { className: "front-row" },
      round,
      el(
        "div",
        { className: "front-time", "aria-hidden": "true" },
        fill,
        el("span", {}, "1 s"),
        el("span", {}, "3 s"),
      ),
    ),
    told,
  );
  choice.start();
  return box;
}
/** The orders of the program, which stay as they are while the figures change around them. */
function orderBox() {
  if (orders.box) return orders.box;
  const alarm = el("input", { type: "checkbox", className: "toggle" }),
    test = holdButton(L("Mantén presionado para iniciar", "Hold it to test"), () => sendOrder("test"));
  alarm.addEventListener("change", () => sendOrder(alarm.checked ? "alarm-on" : "alarm-off"));
  Object.assign(orders, {
    alarm,
    test,
    risk: el("p", { className: "note" }),
    told: el("p", { className: "saved", role: "status" }),
  });
  orders.box = el(
    "div",
    { className: "orders" },
    el("h3", {}, L("Simulador del botón, sin riesgo", "The real button, without risk")),
    buttonTrial(),
    el("h3", {}, L("Desde VoltScope", "From VoltScope")),
    remote
      ? el(
          "p",
          {},
          L(
            "Las órdenes solo se envían desde la PC. Desde aquí solo se consulta.",
            "Orders are only given from the PC. Here you look.",
          ),
        )
      : el(
          "div",
          { className: "order-list" },
          el(
            "label",
            { className: "order" },
            el("b", {}, L("Alarma sonora", "Sound alarm")),
            el(
              "span",
              { className: "note" },
              L(
                "Silenciada: no suena durante los cortes. Con la batería por agotarse puede sonar de todos modos.",
                "Silenced, it does not beep in outages. With the battery about to run out it may beep all the same.",
              ),
            ),
            alarm,
          ),
          el(
            "p",
            {},
            el(
              "a",
              { href: "#/ajustes/avisos", className: "text-link" },
              L("Silenciarla en un horario", "Silence it at some hours"),
            ),
          ),
          el(
            "div",
            { className: "order" },
            el("b", {}, L("Autotest: unos segundos con batería", "Self-test: a few seconds on battery")),
            orders.risk,
            test,
          ),
          el(
            "p",
            { className: "note" },
            L(
              "El UPS no tiene un «modo batería» permanente; lo más parecido es el autotest. La opción de apagar las tomas se omite a propósito, porque alimentan la PC.",
              "There is no «battery mode» to leave on: the closest thing is the self-test. And turning the outlets off is not here on purpose, because the PC that is looking at this hangs from them.",
            ),
          ),
          orders.told,
        ),
  );
  return orders.box;
}
function renderOrders() {
  if (!orders.box || remote) return;
  const { alarm, test, risk, told, busy, said } = orders,
    beeper = S.now?.extras?.beeper,
    { state } = batteryNow(),
    going = S.now?.extras?.test === 5,
    able = !!fresh() && !busy && !pretending; // what is seen then is not what there is
  alarm.disabled = !able || !beeper;
  if (!busy) alarm.checked = beeper === 2;
  test.disabled = !able || state === "spent" || going || !!isOpen("outage");
  setText(risk, TEST_RISK[state]);
  if (!said) {
    told.dataset.tone = "normal";
    setText(told, busy ? L("Enviando la orden al UPS…", "Sending it to the UPS…") : "");
    return;
  }
  const [why, name] = said,
    asked = { "alarm-on": 2, "alarm-off": 3 }[name];
  // It was done, and later something else changed it: what was said is old.
  if (orders.done && asked && beeper !== asked) {
    orders.said = null;
    setText(told, "");
    return;
  }
  orders.done ||= !why && beeper === asked;
  told.dataset.tone = why ? "outage" : "normal";
  setText(
    told,
    why ||
      (name === "test"
        ? going
          ? L("Prueba en curso, con batería", "Testing: it is on its battery")
          : L(
              "Prueba terminada. Este UPS informa «aprobado» incluso con la batería agotada.",
              "Done. Careful: this UPS says «passed» even with a spent battery.",
            )
        : beeper === asked
          ? name === "alarm-on"
            ? L("Alarma activada", "Alarm on")
            : L("Alarma silenciada", "Alarm silenced")
          : L("Esperando la confirmación del UPS", "Waiting for the UPS to confirm it")),
  );
}
