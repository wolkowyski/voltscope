/* ---------- what can be asked of the UPS ---------- */
// Only from the PC, and only what the user asks: the program opens the UPS to write for that instant and nothing else.
const HOLD = 1600; // how long the test has to be held, in milliseconds: nobody runs it by mistake
const orders = { box: null, busy: false };
async function sendOrder(name) {
  orders.busy = true;
  renderOrders();
  const why = await send("/order", name);
  orders.busy = false;
  orders.said = [why, name];
  renderOrders();
}
/** What a self-test would do to what is plugged in, by what is known of the battery. */
const TEST_RISK = {
  spent: L(
    "Apagado: en el último corte tu batería no aguantó, y esta prueba te apagaría la PC de golpe. Se habilita cuando anotes la batería nueva.",
    "Off: in the last outage your battery did not hold, and this test would turn your PC off suddenly. It comes back when you write down the new battery.",
  ),
  unknown: L(
    "Todavía no se vio trabajar a tu batería. Si está gastada, te apaga la PC en el acto: guardá todo antes.",
    "Your battery has not been seen working yet. If it is worn, it turns your PC off at once: save everything before.",
  ),
  fine: L(
    "Tu batería respondió bien en el último corte. Igual, guardá lo que estés haciendo.",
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
      [0, L("Soltalo antes de 1 segundo", "Let go before 1 second")],
      [1000, L("Ojo: ya es largo", "Careful: it is already long")],
      [3000, L("El UPS se apaga", "The UPS turns off")],
    ];
  let from = 0,
    cut = false;
  const fill = el("i"),
    told = el("p", { className: "part-told", role: "status" }),
    round = el(
      "button",
      { type: "button", className: "front-button", "aria-label": L("El botón", "The button") },
      icon("off"),
    ),
    choice = pickOne(
      L("Cuándo", "When"),
      [
        ["mains", L("Con luz", "With power")],
        ["cut", L("En un corte", "In an outage")],
      ],
      "mains",
      (id) => {
        cut = id === "cut";
        setText(
          told,
          cut
            ? L(
                "Un toque corto calla el pitido, salvo con batería baja o sobrecarga. Apretalo acá para probar.",
                "A short touch stops the beep, except with a low battery or an overload. Press it here to try.",
              )
            : L(
                "Un toque corto hace un autotest. Mantenerlo apretado lo apaga. Apretalo acá para probar.",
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
              "Lo habrías apagado, con todo lo que tiene enchufado.",
              "You would have turned it off, with everything that is plugged in.",
            )
          : ms >= 1000
            ? L(
                "Muy largo: cerca de los 3 segundos se apaga. Para silenciar o probar, un toque alcanza.",
                "Too long: near 3 seconds it turns off. To silence or to test, a touch is enough.",
              )
            : cut
              ? L("Alarma silenciada.", "Alarm silenced.")
              : L(
                  "Autotest: el UPS corta la luz unos segundos y trabaja con la batería. Con una gastada, se apaga todo.",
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
    test = holdButton(L("Mantené apretado para probar", "Hold it to test"), () => sendOrder("test"));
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
    el("h3", {}, L("El botón de verdad, sin riesgo", "The real button, without risk")),
    buttonTrial(),
    el("h3", {}, L("Desde VoltScope", "From VoltScope")),
    remote
      ? el(
          "p",
          {},
          L(
            "Las órdenes solo se dan desde la PC. Acá se mira.",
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
                "Silenciada, no pita en los cortes. Con la batería por terminarse puede pitar igual.",
                "Silenced, it does not beep in outages. With the battery about to run out it may beep all the same.",
              ),
            ),
            alarm,
          ),
          el(
            "div",
            { className: "order" },
            el("b", {}, L("Autotest: unos segundos a batería", "Self-test: a few seconds on battery")),
            orders.risk,
            test,
          ),
          el(
            "p",
            { className: "note" },
            L(
              "Un «modo batería» para dejar puesto no existe: lo más parecido es el autotest. Y apagar las tomas no está a propósito, porque de ellas cuelga la PC que está mirando esto.",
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
  if (!said) return;
  const [why, name] = said;
  told.dataset.tone = why ? "outage" : "normal";
  setText(
    told,
    why ||
      (name === "test"
        ? going
          ? L("Probando: está con la batería", "Testing: it is on its battery")
          : L(
              "Hecho. Ojo: este UPS dice «aprobado» hasta con la batería agotada.",
              "Done. Careful: this UPS says «passed» even with a spent battery.",
            )
        : beeper === (name === "alarm-on" ? 2 : 3)
          ? name === "alarm-on"
            ? L("Alarma activada", "Alarm on")
            : L("Alarma silenciada", "Alarm silenced")
          : L("Esperando que el UPS lo confirme", "Waiting for the UPS to confirm it")),
  );
}
