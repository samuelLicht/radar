import { h, clear } from "../dom.js";
import { icon, jobCard, emptyState, setupNotice } from "../ui.js";
import { session } from "../session.js";
import { store } from "../data.js";
import { applyFilters, DEFAULT_FILTERS, isNew, countBy, techsOf } from "../filters.js";
import { LEVELS, MODALITY, SCOPE } from "../format.js";
import { reveal } from "../motion.js";

const PAGE = 30;
let saved = structuredClone(DEFAULT_FILTERS);

const TITLES = {
  activas: ["Ofertas", "Todo lo que encaja con tu perfil."],
  guardada: ["Guardadas", "Las que quieres mirar con calma."],
  aplicada: ["Aplicadas", "Donde ya enviaste tu hoja de vida."],
};

function toggleIn(list, value) {
  const i = list.indexOf(value);
  if (i >= 0) list.splice(i, 1);
  else list.push(value);
}

export function listView(params, fixedStatus) {
  const f = fixedStatus ? { ...structuredClone(DEFAULT_FILTERS), status: fixedStatus } : saved;
  if (!fixedStatus) {
    if (params.get("estado")) f.status = params.get("estado");
    if (params.get("min")) f.minScore = Number(params.get("min")) || 0;
    if (params.has("q")) f.q = params.get("q");
    if (["score", "recent", "salary"].includes(params.get("sort"))) f.sort = params.get("sort");
  }
  const [title, sub] = TITLES[fixedStatus || "activas"];

  const results = h("div", { class: "job-list" });
  const count = h("span", { class: "count-pill" });
  const sentinel = h("div", { class: "sentinel" });
  let shown = [];
  let rendered = 0;

  const more = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) renderMore();
  }, { rootMargin: "400px" });

  function renderMore() {
    const slice = shown.slice(rendered, rendered + PAGE);
    results.append(...slice.map((j) => jobCard(j, { isNew: isNew(j, store.state, store.lastVisit) })));
    rendered += slice.length;
    reveal(results);
    sentinel.hidden = rendered >= shown.length;
  }

  function update() {
    shown = applyFilters(store.jobs, f, store.state);
    count.textContent = `${shown.length} ${shown.length === 1 ? "oferta" : "ofertas"}`;
    clear(results);
    rendered = 0;
    syncChips();
    if (!store.meta) {
      results.append(setupNotice(session.gh));
      reveal(results);
      sentinel.hidden = true;
      return;
    }
    if (!shown.length) {
      results.append(emptyState(fixedStatus ? "Nada por aquí todavía" : "Ninguna oferta con estos filtros", fixedStatus ? "Marca ofertas desde su detalle y aparecerán aquí." : "Prueba quitando algún filtro."));
      reveal(results);
      sentinel.hidden = true;
      return;
    }
    renderMore();
  }

  // --- Controles -------------------------------------------------------------
  const search = h("input", { type: "search", class: "search-input", placeholder: "Buscar cargo, empresa o tecnología", value: f.q, "aria-label": "Buscar" });
  let qTimer;
  search.addEventListener("input", () => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => ((f.q = search.value), update()), 180);
  });

  const sort = h(
    "select",
    { class: "select", "aria-label": "Ordenar", onchange: (e) => ((f.sort = e.target.value), update()) },
    [["score", "Mejor encaje"], ["recent", "Más recientes"], ["salary", "Mayor salario"]].map(([v, t]) => h("option", { value: v, selected: f.sort === v }, t)),
  );

  const chipEls = [];
  function group(label, options, list) {
    return h(
      "div",
      { class: "filter-group" },
      h("span", { class: "filter-label" }, label),
      h(
        "div",
        { class: "pill-row" },
        options.map(([value, text, n]) => {
          const b = h("button", { type: "button", class: "pill", "aria-pressed": String(list.includes(value)) }, text, n ? h("small", {}, String(n)) : null);
          b.addEventListener("click", () => {
            toggleIn(list, value);
            update();
          });
          chipEls.push([b, () => list.includes(value)]);
          return b;
        }),
      ),
    );
  }
  function syncChips() {
    for (const [b, on] of chipEls) b.setAttribute("aria-pressed", String(on()));
    const active = f.levels.length + f.modalities.length + f.scopes.length + f.langs.length + f.techs.length + (f.minSalary ? 1 : 0) + (f.minScore ? 1 : 0) + (!fixedStatus && f.status !== "activas" ? 1 : 0);
    filterBtn.querySelector(".n").textContent = active ? String(active) : "";
  }

  const base = store.jobs.filter((j) => !j.closed);
  const lv = countBy(base, (j) => j.level || "sin");
  const md = countBy(base, (j) => j.modality || "remote");
  const sc = countBy(base, (j) => (j.modality === "remote" || !j.modality ? j.remote_scope || "unknown" : null));
  const lg = countBy(base, (j) => j.lang);
  const tech = Object.entries(countBy(base.flatMap((j) => techsOf(j).map((t) => ({ t }))), (x) => x.t)).sort((a, b) => b[1] - a[1]).slice(0, 14);

  const salaryRange = h("input", { type: "range", min: "0", max: "10000000", step: "500000", value: String(f.minSalary), "aria-label": "Salario mínimo" });
  const salaryOut = h("output", {}, f.minSalary ? `Desde $${f.minSalary / 1e6} M` : "Cualquiera");
  salaryRange.addEventListener("input", () => {
    f.minSalary = Number(salaryRange.value);
    salaryOut.textContent = f.minSalary ? `Desde $${(f.minSalary / 1e6).toString().replace(".", ",")} M` : "Cualquiera";
  });
  salaryRange.addEventListener("change", update);

  const scoreRange = h("input", { type: "range", min: "0", max: "90", step: "10", value: String(f.minScore), "aria-label": "Encaje mínimo" });
  const scoreOut = h("output", {}, f.minScore ? `${f.minScore}+` : "Todos");
  scoreRange.addEventListener("input", () => {
    f.minScore = Number(scoreRange.value);
    scoreOut.textContent = f.minScore ? `${f.minScore}+` : "Todos";
  });
  scoreRange.addEventListener("change", update);

  const panel = h(
    "div",
    { class: "filters glass", hidden: true },
    !fixedStatus
      ? h(
          "div",
          { class: "filter-group" },
          h("span", { class: "filter-label" }, "Mostrar"),
          h(
            "div",
            { class: "pill-row" },
            [["activas", "Activas"], ["nuevas", "Sin revisar"], ["descartada", "Descartadas"], ["todas", "Todas"]].map(([v, t]) => {
              const b = h("button", { type: "button", class: "pill", "aria-pressed": String(f.status === v) }, t);
              b.addEventListener("click", () => ((f.status = v), update()));
              chipEls.push([b, () => f.status === v]);
              return b;
            }),
          ),
        )
      : null,
    group("Nivel", Object.entries(LEVELS).filter(([k]) => lv[k]).map(([k, t]) => [k, t, lv[k]]).concat(lv.sin ? [["sin", "Sin indicar", lv.sin]] : []), f.levels),
    group("Modalidad", Object.entries(MODALITY).filter(([k]) => md[k]).map(([k, t]) => [k, t, md[k]]), f.modalities),
    group("Alcance del remoto", Object.entries(SCOPE).filter(([k]) => sc[k]).map(([k, t]) => [k, t, sc[k]]), f.scopes),
    group("Idioma", [["es", "Español", lg.es], ["en", "Inglés", lg.en]].filter((x) => x[2]), f.langs),
    tech.length ? group("Tecnologías", tech.map(([t, n]) => [t, t, n]), f.techs) : null,
    h("div", { class: "filter-group" }, h("span", { class: "filter-label" }, "Salario mensual ", salaryOut), salaryRange),
    h("div", { class: "filter-group" }, h("span", { class: "filter-label" }, "Encaje mínimo ", scoreOut), scoreRange),
    h(
      "button",
      {
        type: "button",
        class: "btn btn-ghost",
        onclick: () => {
          Object.assign(f, structuredClone(DEFAULT_FILTERS), fixedStatus ? { status: fixedStatus } : {}, { q: f.q, sort: f.sort });
          salaryRange.value = scoreRange.value = "0";
          salaryOut.textContent = "Cualquiera";
          scoreOut.textContent = "Todos";
          update();
        },
      },
      "Limpiar filtros",
    ),
  );

  const filterBtn = h(
    "button",
    { type: "button", class: "btn btn-icon", "aria-expanded": "false", onclick: () => {
      panel.hidden = !panel.hidden;
      filterBtn.setAttribute("aria-expanded", String(!panel.hidden));
      if (!panel.hidden) requestAnimationFrame(() => panel.classList.add("open"));
      else panel.classList.remove("open");
    } },
    icon("filter", 18),
    h("span", {}, "Filtros"),
    h("span", { class: "n" }),
  );

  const view = h(
    "main",
    { class: "page" },
    h("section", { class: "page-head" }, h("h1", { "data-reveal": "" }, title), h("p", { class: "muted", "data-reveal": "" }, sub)),
    h("div", { class: "toolbar glass", "data-reveal": "" }, h("label", { class: "search" }, icon("search", 18), search), h("div", { class: "toolbar-row" }, filterBtn, sort, count)),
    panel,
    results,
    sentinel,
  );
  update();
  more.observe(sentinel);
  view.addEventListener("view:leave", () => more.disconnect());
  return view;
}
