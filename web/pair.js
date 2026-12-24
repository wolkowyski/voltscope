"use strict";
const $ = (id) => document.getElementById(id);
const L = (es, en) => (document.documentElement.lang === "en" ? en : es);
for (const node of document.querySelectorAll("[data-en]"))
  node.textContent = L(node.textContent, node.dataset.en);
async function pair(key) {
  $("enter").disabled = true;
  $("say").textContent = "";
  try {
    const answer = await fetch("/pair", { method: "POST", body: key });
    if (answer.ok) {
      location.replace("/");
      return;
    }
    $("say").textContent = L(
      "La clave no coincide con la actual. Comprueba en la PC si cambió.",
      "That key is not the one of now. Check on the PC whether it changed.",
    );
  } catch {
    $("say").textContent = L(
      "La PC no responde. Comprueba que VoltScope esté abierto.",
      "The PC does not answer. Check whether VoltScope is still open.",
    );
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
