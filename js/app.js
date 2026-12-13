// Arranque, rutas y estructura de la app.
import { h, clear } from "./dom.js";
import { icon, toast } from "./ui.js";
import { restore, session } from "./session.js";
import { store, loadCache, refresh, onChange } from "./data.js";
import { reveal, startMotion } from "./motion.js";
import { unlockView } from "./views/unlock.js";
import { homeView } from "./views/home.js";
import { listView } from "./views/list.js";
import { detailView } from "./views/detail.js";
import { profileView } from "./views/profile.js";
import { settingsView } from "./views/settings.js";

const root = document.getElementById("app");
const NAV = [
  ["#/", "Inicio", "home"],
  ["#/ofertas", "Ofertas", "list"],
  ["#/guardadas", "Guardadas", "bookmark"],
  ["#/aplicadas", "Aplicadas", "send"],
  ["#/perfil", "Perfil", "user"],
  ["#/ajustes", "Ajustes", "settings"],
];

let current = null;
let outlet = null;
let navLinks = [];
let syncDot = null;

function parse() {
  const raw = location.hash.slice(1) || "/";
  const [path, query = ""] = raw.split("?");
  return { parts: path.split("/").filter(Boolean), params: new URLSearchParams(query) };
}

function viewFor({ parts, params }) {
  const [a, b] = parts;
  if (!a) return homeView();
  if (a === "ofertas") return listView(params);
  if (a === "guardadas") return listView(params, "guardada");
  if (a === "aplicadas") return listView(params, "aplicada");
  if (a === "oferta" && b) return detailView(decodeURIComponent(b));
  if (a === "perfil") return profileView();
  if (a === "ajustes") return settingsView(showUnlock);
  return homeView();
}

function render({ keepScroll = false } = {}) {
  if (!session.key) return showUnlock();
  if (!outlet) buildShell();
  const route = parse();
  const base = `#/${route.parts[0] || ""}`;
  navLinks.forEach(([href, el]) => el.setAttribute("aria-current", String(href === base || (href === "#/ofertas" && base === "#/oferta"))));
  const y = scrollY;
  current?.dispatchEvent(new Event("view:leave"));
  const next = viewFor(route);
  next.classList.add("view-enter");
  clear(outlet).append(next);
  current = next;
  if (keepScroll) scrollTo(0, y);
  else scrollTo({ top: 0, behavior: "instant" });
  requestAnimationFrame(() => {
    next.classList.add("view-in");
    reveal(next);
  });
}

function buildShell() {
  clear(root);
  syncDot = h("span", { class: "sync-dot", title: "Sincronizado" });
  navLinks = NAV.map(([href, label, ic]) => [href, h("a", { href, class: "nav-link" }, icon(ic, 18), h("span", {}, label))]);
  const top = h(
    "header",
    { class: "topbar" },
    h("a", { class: "brand", href: "#/" }, h("span", { class: "brand-dot" }), "Radar", syncDot),
    h("nav", { class: "nav-pill glass", "aria-label": "Principal" }, navLinks.map(([, el]) => el)),
  );
  const tabs = h("nav", { class: "tabbar glass", "aria-label": "Secciones" }, NAV.filter(([href]) => href !== "#/aplicadas").map(([href, label, ic]) => {
    const el = h("a", { href, class: "tab" }, icon(ic, 22), h("span", {}, label));
    navLinks.push([href, el]);
    return el;
  }));
  outlet = h("div", { class: "outlet" });
  root.append(
    h("div", { class: "bg" }, h("div", { class: "blob b1" }), h("div", { class: "blob b2" }), h("div", { class: "blob b3" })),
    h("div", { class: "progress" }),
    top,
    outlet,
    tabs,
  );
}

function showUnlock() {
  outlet = null;
  current = null;
  clear(root).append(unlockView(start));
  requestAnimationFrame(() => reveal(root));
}

async function start() {
  const cached = await loadCache();
  if (cached) render();
  else {
    buildShell();
    outlet.append(h("main", { class: "page loading" }, h("div", { class: "loader" }), h("p", { class: "muted" }, "Descifrando tus ofertas…")));
  }
  await refresh();
  if (store.error) toast(store.error, "bad");
  if (!cached || !location.hash.startsWith("#/oferta/")) render({ keepScroll: Boolean(cached) });
}

onChange((what) => {
  if (what === "saving" && syncDot) {
    syncDot.classList.toggle("busy", store.saving);
    syncDot.classList.toggle("err", Boolean(store.error) && !store.saving);
    syncDot.title = store.saving ? "Guardando…" : store.error || "Sincronizado";
    if (!store.saving && store.error) toast(store.error, "bad");
  }
});

addEventListener("hashchange", () => render());
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState === "visible" && session.key && store.meta) {
    const before = store.meta.generated_at;
    await refresh();
    if (store.meta?.generated_at !== before && !location.hash.startsWith("#/oferta/") && !location.hash.startsWith("#/perfil")) render({ keepScroll: true });
  }
});

startMotion();
navigator.serviceWorker?.register("./sw.js").catch(() => {});
(async () => {
  if (await restore()) start();
  else showUnlock();
})();
