/* ---------- settings ---------- */
const form = $("settings"),
  looks = $("looks");
async function loadSettings() {
  if (remote) return;
  askDoor();
  const { outlets, low, high, notices, plain_icon } = S.config;
  outlets.split("|").forEach((name, i) => {
    form.elements[`outlet${i}`].value = name;
  });
  form.elements.low.value = low;
  form.elements.high.value = high;
  form.elements.notices.checked = notices === "on";
  form.elements.figure.checked = plain_icon === "off";
  setText($("saved"), "");
  try {
    form.elements.autostart.checked = (await (await fetch("/autostart")).text()) === "on";
  } catch {
    /* the page already says that it does not answer */
  }
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = form.elements,
    onOff = (on) => (on ? "on" : "off"),
    names = [0, 1, 2, 3].map((i) => f[`outlet${i}`].value.replace(/[|\r\n]/g, " ").trim());
  const config = {
    low: f.low.value,
    high: f.high.value,
    notices: onOff(f.notices.checked),
    plain_icon: onOff(!f.figure.checked),
    outlets: names.join("|"),
  };
  try {
    const answer = await fetch("/config", {
      method: "POST",
      body: Object.entries(config)
        .map(([k, v]) => `${k}=${v}`)
        .join("\n"),
    });
    if (!answer.ok) {
      setText($("saved"), await answer.text());
      return;
    }
    await fetch("/autostart", { method: "POST", body: onOff(f.autostart.checked) });
    setText($("saved"), "Guardado.");
  } catch {
    setText($("saved"), "No se pudo guardar: VoltScope no contesta.");
  }
});
form.addEventListener("input", () => setText($("saved"), ""));

function markTheme() {
  for (const b of $("theme").children)
    b.setAttribute(
      "aria-pressed",
      b.dataset.themeChoice === (localStorage.getItem("voltscope.theme") ?? "auto"),
    );
}
$("theme").addEventListener("click", (e) => {
  const chosen = e.target.dataset?.themeChoice;
  if (chosen) {
    localStorage.setItem("voltscope.theme", chosen);
    applyTheme();
    markTheme();
    drawChart();
  }
});
looks.elements.relief.value = localStorage.getItem("voltscope.relief") ?? 1;
looks.elements.relief.addEventListener("input", (e) => {
  localStorage.setItem("voltscope.relief", e.target.value);
  ground.paint(0);
});
looks.elements.motion.checked = localStorage.getItem("voltscope.motion") !== "off";
looks.elements.motion.addEventListener("change", (e) => {
  localStorage.setItem("voltscope.motion", e.target.checked ? "on" : "off");
  wake();
});
markTheme();
