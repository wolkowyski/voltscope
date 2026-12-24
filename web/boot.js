"use strict";
// Before anything is drawn, so that the page never shows with the wrong theme, size or language.
function applyLooks() {
  const chosen = localStorage.getItem("voltscope.theme") ?? "auto";
  const dark = chosen === "dark" || (chosen === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  window.chrome?.webview?.postMessage(dark ? "dark" : "light"); // the bar of its own window follows
  document.documentElement.dataset.size = localStorage.getItem("voltscope.size") ?? "1";
  document.documentElement.toggleAttribute("data-still", localStorage.getItem("voltscope.flow") === "0");
}
applyLooks();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyLooks);
// From another device it can only look: what changes something stays out.
const remote = !["127.0.0.1", "localhost"].includes(location.hostname);
document.documentElement.classList.toggle("remote", remote);
// The page comes in the language of the PC, and another device can choose its own.
const lang = (remote && localStorage.getItem("voltscope.lang")) || document.documentElement.lang;
document.documentElement.lang = lang;
if (remote)
  document.head.append(
    Object.assign(document.createElement("link"), {
      rel: "manifest",
      href: "/app.json",
      crossOrigin: "use-credentials",
    }),
  );
