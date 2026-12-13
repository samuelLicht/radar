// Arranque, rutas y estructura de la app.
import { h, clear } from "./dom.js";
import { icon, toast } from "./ui.js";
import { CONFIG } from "./config.js";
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
let bellCount = null;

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
  paintBell();
  requestAnimationFrame(() => {
    next.classList.add("view-in");
    reveal(next);
  });
}

function buildShell() {
  clear(root);
  syncDot = h("span", { class: "sync-dot", title: "Sincronizado" });
  navLinks = NAV.map(([href, label, ic]) => [href, h("a", { href, class: "side-link" }, icon(ic, 19), h("span", {}, label))]);
  const runBtn = h("button", { class: "btn btn-white", type: "button" }, "Revisar ahora", icon("arrow", 15));
  runBtn.addEventListener("click", async () => {
    runBtn.disabled = true;
    try {
      await session.gh.dispatch({ dry_run: "false" });
      toast("Revisión lanzada. Tarda unos 2 minutos.");
    } catch (e) {
      toast(e.message, "bad");
    } finally {
      setTimeout(() => (runBtn.disabled = false), 4000);
    }
  });
  const side = h(
    "aside",
    { class: "sidebar" },
    h("a", { class: "brand", href: "#/" }, h("span", { class: "brand-logo" }, icon("radar", 18)), "Radar", syncDot),
    h("nav", { class: "side-nav", "aria-label": "Principal" }, navLinks.slice(0, 5).map(([, el]) => el)),
    h("div", { class: "side-bottom" }, navLinks[5][1], h("div", { class: "promo" }, h("span", { class: "promo-icon" }, icon("refresh", 18)), h("strong", {}, "Buscar ahora"), h("p", {}, "Revisa las fuentes sin esperar a las 7:00 o las 17:00."), runBtn)),
  );

  const search = h("input", { type: "search", placeholder: "Buscar cargo, empresa o tecnología…", "aria-label": "Buscar ofertas" });
  search.addEventListener("keydown", (e) => {
    if (e.key === "Enter") location.hash = `#/ofertas?q=${encodeURIComponent(search.value.trim())}`;
  });
  bellCount = h("span", { class: "bell-count" });
  const top = h(
    "header",
    { class: "topbar" },
    h("a", { class: "brand brand-mobile", href: "#/" }, h("span", { class: "brand-logo" }, icon("radar", 16)), "Radar"),
    h("label", { class: "top-search" }, icon("search", 17), search, h("kbd", {}, "Enter")),
    h(
      "div",
      { class: "top-right" },
      h("a", { class: "icon-btn", href: "#/ofertas?estado=nuevas", "aria-label": "Ofertas sin revisar" }, icon("bell", 19), bellCount),
      h("a", { class: "user-chip", href: "#/perfil" }, h("span", { class: "avatar" }, CONFIG.userInitials), h("span", { class: "user-text" }, h("strong", {}, CONFIG.userName), h("small", {}, "Radar personal"))),
    ),
  );
  const tabs = h("nav", { class: "tabbar", "aria-label": "Secciones" }, NAV.filter(([href]) => href !== "#/aplicadas").map(([href, label, ic]) => {
    const el = h("a", { href, class: "tab" }, icon(ic, 21), h("span", {}, label));
    navLinks.push([href, el]);
    return el;
  }));
  outlet = h("div", { class: "outlet" });
  root.append(
    h("div", { class: "bg" }, h("div", { class: "blob b1" }), h("div", { class: "blob b2" }), h("div", { class: "blob b3" })),
    h("div", { class: "progress" }),
    side,
    h("div", { class: "main-col" }, top, outlet),
    tabs,
  );
}

function paintBell() {
  if (!bellCount) return;
  const n = store.jobs.filter((j) => !j.closed && !(store.state.jobs[j.id] || {}).status).length;
  bellCount.textContent = n ? (n > 99 ? "99+" : String(n)) : "";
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
  if (what === "state" || what === "jobs") paintBell();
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
