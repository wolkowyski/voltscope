"use strict";
const $ = (id) => document.getElementById(id);
async function pair(key) {
  $("enter").disabled = true;
  $("say").textContent = "";
  try {
    const answer = await fetch("/pair", { method: "POST", body: key });
    if (answer.ok) {
      location.replace("/");
      return;
    }
    $("say").textContent = "Esa clave no es la de ahora. Fijate en la PC si cambió.";
  } catch {
    $("say").textContent = "La PC no responde. Fijate si VoltScope sigue abierto.";
  }
  $("enter").disabled = false;
}
// The code carries the key after the #, a part of the address that browsers never send.
function readCode() {
  const scanned = location.hash.slice(1);
  history.replaceState(null, "", "/");
  if (scanned && !scanned.startsWith("/")) pair(scanned);
}
readCode();
addEventListener("hashchange", readCode); // scanned again with this page open
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  pair(
    $("key")
      .value.toLowerCase()
      .replace(/[^a-z0-9]/g, ""),
  );
});
