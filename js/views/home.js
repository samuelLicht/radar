import { h, clear } from "../dom.js";
import { icon, scoreRing, toast, setupNotice, sourceCredits, initials } from "../ui.js";
import { sparkline, areaChart } from "../charts.js";
import { store, mark } from "../data.js";
import { session } from "../session.js";
import { CONFIG } from "../config.js";
import { perDay, isNew, seriesFromDates, weekDelta } from "../filters.js";
import { ago, placeText, MODALITY, STATUS } from "../format.js";

const BLUE = "#5b8cff";
const PURPLE = "#9b7bff";
const GREEN = "#3ddc97";
const AMBER = "#ffb547";

function greeting() {
  const hour = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "America/Bogota" }));
  return hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
}

function runNow(btn) {
  return async () => {
    btn.disabled = true;
    try {
      await session.gh.dispatch({ dry_run: "false" });
      toast("Revisión lanzada. Si sale algo bueno te aviso por ntfy.");
    } catch (e) {
      toast(e.message, "bad");
    } finally {
      setTimeout(() => (btn.disabled = false), 4000);
    }
  };
}

function radarVisual(jobs) {
  const blips = jobs.slice(0, 7).map((j, i) => {
    const angle = (i / 7) * Math.PI * 2 + 0.6;
    const dist = 18 + (100 - (j.score || 0)) * 0.55;
    const b = h("a", { class: "blip", href: `#/oferta/${encodeURIComponent(j.id)}`, title: `${j.title} · ${j.company}` });
    b.style.setProperty("--x", `${50 + Math.cos(angle) * dist}%`);
    b.style.setProperty("--y", `${50 + Math.sin(angle) * dist}%`);
    b.style.setProperty("--d", `${i * 0.35}s`);
    return b;
  });
  return h("div", { class: "radar", "aria-hidden": "true" }, h("div", { class: "radar-ring r1" }), h("div", { class: "radar-ring r2" }), h("div", { class: "radar-ring r3" }), h("div", { class: "radar-sweep" }), h("div", { class: "radar-core" }), blips);
}

function statCard({ label, value, iconName, color, series, href }) {
  const delta = weekDelta(series);
  const deltaEl = delta === null ? h("span", { class: "delta up" }, icon("up", 13), "nuevo") : delta === 0 ? h("span", { class: "delta flat" }, "igual que la semana pasada") : h("span", { class: `delta ${delta > 0 ? "up" : "down"}` }, icon(delta > 0 ? "up" : "down", 13), `${Math.abs(delta)}%`);
  const card = h(
    "a",
    { class: "stat panel", href, "data-reveal": "" },
    h("span", { class: "stat-icon" }, icon(iconName, 20)),
    h("div", { class: "stat-body" }, h("span", { class: "stat-label" }, label), h("span", { class: "stat-num", dataset: { count: String(value) } }, "0"), deltaEl),
    sparkline(series, color),
  );
  card.style.setProperty("--c", color);
  return card;
}

function priority(score) {
  if (score >= 80) return ["Alto", "hi"];
  if (score >= 60) return ["Medio", "mid"];
  return ["Bajo", "lo"];
}

function toReview(jobs) {
  const rows = jobs.slice(0, 5).map((j) => {
    const [label, cls] = priority(j.score);
    return h(
      "a",
      { class: "todo", href: `#/oferta/${encodeURIComponent(j.id)}` },
      h("span", { class: "todo-check" }),
      h("span", { class: `todo-dot ${cls}` }),
      h("span", { class: "todo-main" }, h("span", { class: "todo-title" }, j.title), h("span", { class: "todo-sub" }, `${j.company} · ${placeText(j)}`)),
      h("span", { class: `prio ${cls}` }, label),
    );
  });
  return h(
    "section",
    { class: "panel card-review", "data-reveal": "" },
    h("div", { class: "card-head" }, h("h3", {}, "Para revisar"), h("a", { class: "view-all", href: "#/ofertas?estado=nuevas" }, "Ver todas", icon("arrow", 15))),
    rows.length ? h("div", { class: "todo-list" }, rows) : h("p", { class: "muted small" }, "No quedan ofertas sin marcar."),
  );
}

function statusCell(job) {
  const st = mark(job.id).status;
  if (job.closed) return h("span", { class: "pill-st st-closed" }, "Cerrada");
  if (!st) return h("span", { class: "pill-st st-new" }, "Nueva");
  return h("span", { class: `pill-st st-${st}` }, STATUS[st]);
}

function recentTable(jobs) {
  const rows = jobs.slice(0, 6).map((j) =>
    h(
      "a",
      { class: "trow", href: `#/oferta/${encodeURIComponent(j.id)}` },
      h("span", { class: "tcell tmain" }, h("span", { class: "avatar-sq" }, initials(j.company)), h("span", {}, h("span", { class: "todo-title" }, j.title), h("span", { class: "todo-sub" }, j.company))),
      h("span", { class: "tcell" }, statusCell(j)),
      h("span", { class: "tcell tbar" }, h("span", { class: "bar-track" }, h("span", { class: "bar-fill", style: { "--w": `${j.score || 0}%` } })), h("span", { class: "small" }, `${j.score}%`)),
      h("span", { class: "tcell hide-sm" }, MODALITY[j.modality] || "Remoto"),
      h("span", { class: "tcell hide-sm muted" }, ago(j.published || j.first_seen)),
    ),
  );
  return h(
    "section",
    { class: "panel card-table", "data-reveal": "" },
    h("div", { class: "card-head" }, h("h3", {}, "Ofertas recientes"), h("a", { class: "view-all", href: "#/ofertas?sort=recent" }, "Ver todas", icon("arrow", 15))),
    h(
      "div",
      { class: "table" },
      h("div", { class: "trow thead" }, h("span", { class: "tcell" }, "Oferta"), h("span", { class: "tcell" }, "Estado"), h("span", { class: "tcell" }, "Encaje"), h("span", { class: "tcell hide-sm" }, "Modalidad"), h("span", { class: "tcell hide-sm" }, "Publicada")),
      rows,
    ),
  );
}

function calendar(newDays, appliedDays) {
  const today = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Bogota" }));
  let y = today.getFullYear();
  let m = today.getMonth();
  const title = h("strong");
  const grid = h("div", { class: "cal-grid" });
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const todayKey = key(today);
  const paint = () => {
    title.textContent = new Date(y, m, 1).toLocaleDateString("es-CO", { month: "long", year: "numeric" });
    clear(grid);
    ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].forEach((d) => grid.append(h("span", { class: "cal-dow" }, d)));
    const first = new Date(y, m, 1);
    const offset = (first.getDay() + 6) % 7;
    for (let i = 0; i < 42; i++) {
      const d = new Date(y, m, 1 - offset + i);
      const k = key(d);
      grid.append(
        h(
          "span",
          { class: `cal-day${d.getMonth() !== m ? " out" : ""}${k === todayKey ? " today" : ""}`, title: [newDays[k] ? `${newDays[k]} nuevas` : "", appliedDays[k] ? `${appliedDays[k]} aplicadas` : ""].filter(Boolean).join(" · ") || null },
          String(d.getDate()),
          h("span", { class: "cal-dots" }, newDays[k] ? h("i", { class: "d-new" }) : null, appliedDays[k] ? h("i", { class: "d-app" }) : null),
        ),
      );
    }
  };
  const nav = (step) => () => {
    m += step;
    if (m < 0) (m = 11), y--;
    if (m > 11) (m = 0), y++;
    paint();
  };
  paint();
  return h(
    "section",
    { class: "panel card-cal", "data-reveal": "" },
    h("div", { class: "card-head" }, h("h3", {}, "Calendario"), h("span", { class: "legend" }, h("i", { class: "d-new" }), "nuevas", h("i", { class: "d-app" }), "aplicaste")),
    h("div", { class: "cal-head" }, title, h("span", {}, h("button", { class: "cal-nav", type: "button", "aria-label": "Mes anterior", onclick: nav(-1) }, icon("back", 16)), h("button", { class: "cal-nav", type: "button", "aria-label": "Mes siguiente", onclick: nav(1) }, icon("next", 16)))),
    grid,
  );
}

function activity(jobs, threshold) {
  let days = 14;
  const holder = h("div", { class: "chart-holder" });
  const draw = () => {
    const base = perDay(jobs, days);
    const strong = perDay(jobs.filter((j) => (j.score || 0) >= threshold), days);
    clear(holder).append(
      areaChart(
        [
          { name: "Nuevas", color: PURPLE, values: base.map((d) => d.count) },
          { name: `Encajan (${threshold}+)`, color: BLUE, values: strong.map((d) => d.count) },
        ],
        base.map((d) => d.key),
      ),
    );
  };
  const select = h("select", { class: "select select-sm", "aria-label": "Periodo", onchange: (e) => ((days = Number(e.target.value)), draw()) }, h("option", { value: "14" }, "14 días"), h("option", { value: "30" }, "30 días"));
  draw();
  return h(
    "section",
    { class: "panel card-activity", "data-reveal": "" },
    h(
      "div",
      { class: "card-head" },
      h("div", {}, h("h3", {}, "Actividad del radar"), h("p", { class: "muted small" }, "Ofertas nuevas frente a las que encajan contigo")),
      h("div", { class: "head-tools" }, h("span", { class: "legend" }, h("i", { class: "l-purple" }), "Nuevas", h("i", { class: "l-blue" }), "Encajan"), select),
    ),
    holder,
  );
}

export function homeView() {
  const run = h("button", { class: "btn btn-glass", type: "button" }, icon("refresh", 16), "Revisar ahora");
  run.addEventListener("click", runNow(run));

  if (!store.meta) {
    return h(
      "main",
      { class: "page dash" },
      h("section", { class: "hero panel", "data-reveal": "" }, h("div", { class: "hero-text" }, h("p", { class: "eyebrow" }, `${greeting()}, ${CONFIG.userName}`), h("h1", {}, "Tu radar está listo."), h("p", { class: "muted" }, "En cuanto el recolector guarde la primera revisión, aquí verás todo.")), radarVisual([])),
      setupNotice(session.gh),
    );
  }

  const live = store.jobs.filter((j) => !j.closed);
  const fresh = live.filter((j) => isNew(j, store.state, store.lastVisit));
  const threshold = store.profile.notify_threshold;
  const strong = live.filter((j) => j.score >= threshold && mark(j.id).status !== "descartada");
  const marks = Object.entries(store.state.jobs || {});
  const savedList = marks.filter(([, m]) => m.status === "guardada");
  const appliedList = marks.filter(([, m]) => m.status === "aplicada");
  const pending = live.filter((j) => !mark(j.id).status).sort((a, b) => b.score - a.score);
  const best = pending[0];

  const stamp = (ms) => (ms ? new Date(ms).toISOString() : null);
  const newDays = Object.fromEntries(perDay(store.jobs, 60).filter((d) => d.count).map((d) => [d.key, d.count]));
  const appliedDays = {};
  for (const [, m] of appliedList) {
    const k = m.appliedAt ? new Date(m.appliedAt).toLocaleDateString("en-CA", { timeZone: "America/Bogota" }) : null;
    if (k) appliedDays[k] = (appliedDays[k] || 0) + 1;
  }

  return h(
    "main",
    { class: "page dash" },
    h(
      "section",
      { class: "hero panel", "data-reveal": "" },
      h(
        "div",
        { class: "hero-text" },
        h("p", { class: "eyebrow" }, `${greeting()}, ${CONFIG.userName}`),
        h("h1", {}, fresh.length ? [h("span", { dataset: { count: String(fresh.length) } }, "0"), fresh.length === 1 ? " oferta nueva para ti." : " ofertas nuevas para ti."] : "Todo al día por ahora."),
        h("p", { class: "muted" }, `Última revisión ${ago(store.meta.generated_at)} en ${Object.values(store.meta.sources || {}).filter((s) => s.ok).length} fuentes.`),
        h("div", { class: "hero-actions" }, best ? h("a", { class: "btn btn-primary", href: `#/oferta/${encodeURIComponent(best.id)}` }, "Ver la mejor", icon("arrow", 16)) : null, run),
      ),
      radarVisual(pending),
      best
        ? h("a", { class: "hero-best", href: `#/oferta/${encodeURIComponent(best.id)}` }, h("span", { class: "eyebrow" }, "Mejor sin revisar"), h("strong", {}, best.title), h("span", { class: "muted small" }, best.company), scoreRing(best.score, 52))
        : null,
    ),
    h(
      "section",
      { class: "stats" },
      statCard({ label: "Encajan contigo", value: strong.length, iconName: "spark", color: BLUE, series: perDay(strong).map((d) => d.count), href: `#/ofertas?min=${threshold}` }),
      statCard({ label: "Sin revisar", value: pending.length, iconName: "bell", color: PURPLE, series: perDay(fresh.length ? fresh : pending).map((d) => d.count), href: "#/ofertas?estado=nuevas" }),
      statCard({ label: "Guardadas", value: savedList.length, iconName: "bookmark", color: AMBER, series: seriesFromDates(savedList.map(([, m]) => stamp(m.updatedAt))), href: "#/guardadas" }),
      statCard({ label: "Aplicadas", value: appliedList.length, iconName: "send", color: GREEN, series: seriesFromDates(appliedList.map(([, m]) => m.appliedAt || stamp(m.updatedAt))), href: "#/aplicadas" }),
    ),
    h("div", { class: "dash-row" }, activity(store.jobs, threshold), toReview(pending)),
    h("div", { class: "dash-row" }, recentTable([...live].sort((a, b) => (b.first_seen || "").localeCompare(a.first_seen || "") || b.score - a.score)), calendar(newDays, appliedDays)),
    sourceCredits(store.meta),
  );
}
