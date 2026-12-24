/* ---------- on the phone ---------- */
/** The QR code of a short text, as rows of dark and light squares: versions 1 to 5, which are a single block, at the lowest correction level. */
function qrCode(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const [version, room, spare] = [
    [1, 19, 7],
    [2, 34, 10],
    [3, 55, 15],
    [4, 80, 20],
    [5, 108, 26],
  ].find(([, n]) => bytes.length + 2 <= n);
  // Mode 0100, the length and the bytes, all of it half a byte out of step.
  const nibbles = [4, bytes.length >> 4, bytes.length & 15, ...bytes.flatMap((b) => [b >> 4, b & 15]), 0];
  const data = Array.from(
    { length: nibbles.length / 2 },
    (_, i) => (nibbles[2 * i] << 4) | nibbles[2 * i + 1],
  );
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 0x11 : 0xec);
  // Reed-Solomon: the remainder of dividing the data by the generator, in GF(256).
  const times = (a, b) => {
    let r = 0;
    for (let i = 7; i >= 0; i--) r = (r << 1) ^ ((r >> 7) * 0x11d) ^ (((b >> i) & 1) * a);
    return r;
  };
  let generator = [1];
  for (let i = 0, root = 1; i < spare; i++, root = times(root, 2))
    generator = [...generator, 0].map((c, k) => c ^ (k ? times(generator[k - 1], root) : 0));
  const rest = [...data, ...Array(spare).fill(0)];
  for (let i = 0; i < room; i++) {
    const lead = rest[i];
    generator.forEach((c, k) => {
      rest[i + k] ^= times(c, lead);
    });
  }
  const bits = [...data, ...rest.slice(room)].flatMap((b) =>
    Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1),
  );

  const size = 17 + 4 * version,
    rows = Array.from({ length: size }, () => Array(size).fill(null));
  const set = (x, y, dark) => {
    if (rows[y]?.[x] !== undefined) rows[y][x] = !!dark;
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const square = (cx, cy, reach, light) => {
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++)
        set(cx + dx, cy + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))));
  };
  for (const [x, y] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ])
    square(x, y, 4, [2, 4]);
  if (version > 1) square(size - 7, size - 7, 2, [1]);
  const format = 0b111011111000100,
    bit = (i) => (format >> i) & 1; // level L with mask 0
  for (let i = 0; i < 15; i++) {
    set(...(i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i < 9 ? [7, 8] : [14 - i, 8]), bit(i));
    set(...(i < 8 ? [size - 1 - i, 8] : [8, size - 15 + i]), bit(i));
  }
  set(8, size - 8, true);
  let next = 0;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5; // the timing column
    for (let step = 0; step < size; step++)
      for (const x of [right, right - 1]) {
        const y = (right + 1) & 2 ? step : size - 1 - step;
        if (rows[y][x] === null) rows[y][x] = !!bits[next++] !== ((x + y) % 2 === 0);
      }
  }
  return rows;
}

let door = null,
  doorError = "",
  copied = false,
  away = false,
  doorDrawn = "";
async function askDoor() {
  door = await ask("/phone");
  renderPhone();
}
async function setPhone(value) {
  doorError = await send("/config", `phone=${value}`);
  setTimeout(askDoor, 300); // the door takes a moment
}
async function allowPhones() {
  doorError = L("Acepta el permiso que solicita Windows.", "Accept the permission that Windows asks for.");
  renderPhone();
  try {
    const answer = await fetch("/phone/allow", { method: "POST" });
    doorError = answer.ok ? "" : await answer.text();
  } catch {
    doorError = L("VoltScope no responde.", "VoltScope does not answer.");
  }
  askDoor();
}
function renderPhone() {
  const key = S.config?.phone,
    link = away ? door?.away : door?.home,
    now = JSON.stringify([key, door, doorError, copied, away]);
  if (now === doorDrawn) return;
  doorDrawn = now;
  const act = (text, run, main = false) => {
    const b = el("button", { type: "button", className: main ? "main" : "text-link" }, text);
    b.addEventListener("click", run);
    return b;
  };
  const text = [],
    box = $("phone-box");
  if (!key) {
    text.push(
      el(
        "p",
        {},
        L(
          "Permite consultar la tensión, los cortes y el historial desde el teléfono. Es esta misma página, sin instalar nada, y desde allí solo se puede consultar.",
          "See the voltage, the outages and the history from your phone. It is this same page, with nothing to install, and from there it can only be looked at.",
        ),
      ),
      el(
        "p",
        { className: "note" },
        L(
          "El acceso es local: solo entra quien esté en la misma red y tenga la clave. Los datos viajan sin cifrar, por lo que conviene activarlo únicamente en una red wifi de confianza.",
          "It stays inside of your home: only who is on your network and has the key can come in. It travels unencrypted, so turn it on only on a wifi that you trust.",
        ),
      ),
      el(
        "p",
        { className: "save" },
        act(L("Activar", "Turn on"), () => setPhone("new"), true),
      ),
    );
  } else if (door?.firewall === "public") {
    text.push(
      el(
        "p",
        {},
        L(
          "Windows tiene esta red marcada como pública, donde no conviene permitir accesos. Si es la red de tu casa, cámbiala a privada en Configuración, Red e Internet.",
          "Windows has this network marked as public, and there it is better that nobody comes in. If it is the one of your home, change it to private in Settings, Network and Internet.",
        ),
      ),
    );
  } else if (door?.firewall === "closed") {
    text.push(
      el(
        "p",
        {},
        L(
          "El firewall de Windows bloquea el acceso del teléfono. Hay que permitirlo una sola vez: Windows pide confirmación, y el permiso vale solo para VoltScope y esta red.",
          "The Windows firewall does not let the phone in. You have to allow it once: Windows will ask you to confirm, and it is only for VoltScope and your network.",
        ),
      ),
      el("p", { className: "save" }, act(L("Permitir el acceso", "Let my phone in"), allowPhones, true)),
    );
  } else if (door && !door.open) {
    text.push(
      el(
        "p",
        {},
        L(
          "Abriendo el acceso para el teléfono. Si esto no cambia, otro programa está usando ese puerto.",
          "Opening the door for the phone. If this does not change, another program is using that port.",
        ),
      ),
    );
  } else if (door) {
    if (door.away) {
      const pick = (name, value) => {
        const b = el("button", { type: "button" }, name);
        b.setAttribute("aria-pressed", away === value);
        b.addEventListener("click", () => {
          away = value;
          renderPhone();
        });
        return b;
      };
      text.push(
        el(
          "div",
          { className: "choice", role: "group" },
          pick(L("En la red local", "At home"), false),
          pick(L("Con Tailscale", "With Tailscale"), true),
        ),
      );
    }
    text.push(
      ...(link
        ? [
            el(
              "p",
              {},
              away
                ? L(
                    "Con Tailscale activo en ambos equipos, escanea el código con la cámara.",
                    "With Tailscale on in both, scan the code with the camera.",
                  )
                : L(
                    "Con el teléfono en la misma red wifi, escanea el código con la cámara.",
                    "With the phone on the same wifi, scan the code with the camera.",
                  ),
            ),
            el(
              "p",
              { className: "note" },
              L(`O abre ${link} y escribe la clave: `, `Or open ${link} and write the key: `),
              el("code", {}, key.replace(/(.{4})(?=.)/g, "$1 ")),
            ),
          ]
        : [el("p", {}, L("Esta PC no está conectada a ninguna red.", "This PC is not on any network."))]),
      el(
        "p",
        { className: "note", role: "status" },
        door.looking
          ? L(
              `${door.looking === 1 ? "Hay 1 página abierta" : `Hay ${door.looking} páginas abiertas`} fuera de esta PC.`,
              `${door.looking === 1 ? "There is 1 page open" : `There are ${door.looking} pages open`} from outside of the PC.`,
            )
          : L("No hay conexiones en este momento.", "Nobody is looking now."),
      ),
    );
  }
  if (key)
    text.push(
      el(
        "p",
        { className: "save" },
        link && door?.open && door.firewall !== "closed"
          ? act(copied ? L("Copiado", "Copied") : L("Copiar enlace", "Copy link"), async () => {
              try {
                await navigator.clipboard.writeText(`${link}#${key}`);
                copied = true;
                setTimeout(() => {
                  copied = false;
                  renderPhone();
                }, 2500);
              } catch {
                doorError = L("El navegador no permitió copiarlo.", "This browser did not let it be copied.");
              }
              renderPhone();
            })
          : null,
        act(L("Cambiar la clave", "Change the key"), () => setPhone("new")),
        act(L("Desactivar", "Turn off"), () => setPhone("off")),
      ),
    );
  if (doorError) text.push(el("p", { role: "alert" }, doorError));
  const rows =
      key && link && door?.open && ["open", "unknown"].includes(door.firewall)
        ? qrCode(`${link}#${key}`)
        : null,
    size = rows ? rows.length + 8 : 0; // with the blank border that readers need
  const code = rows
    ? svg(
        "svg",
        {
          class: "qr",
          viewBox: `-4 -4 ${size} ${size}`,
          role: "img",
          "aria-label": L("Código de acceso para el teléfono", "Code to come in from the phone"),
          "shape-rendering": "crispEdges",
        },
        svg("path", {
          d: rows.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join(""),
        }),
      )
    : null;
  box.classList.toggle("with-code", !!code);
  box.replaceChildren(el("div", {}, ...text), ...(code ? [code] : []));
  for (const choice of box.querySelectorAll(".choice")) slidingSizes.observe(choice);
}
if (!remote)
  setInterval(() => {
    if (!document.hidden && page === "ajustes" && S.alive) askDoor();
  }, 3000);
