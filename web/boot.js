"use strict";
// Before anything is drawn, so that the page never shows with the wrong theme or size.
function applyLooks() {
  const chosen = localStorage.getItem("voltscope.theme") ?? "auto";
  const dark = chosen === "dark" || (chosen === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.size = localStorage.getItem("voltscope.size") ?? "1";
}
applyLooks();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyLooks);
// From another device it can only look: what changes something stays out.
const remote = !["127.0.0.1", "localhost"].includes(location.hostname);
document.documentElement.classList.toggle("remote", remote);
if (remote)
  document.head.append(
    Object.assign(document.createElement("link"), {
      rel: "manifest",
      href: "/app.json",
      crossOrigin: "use-credentials",
    }),
  );
