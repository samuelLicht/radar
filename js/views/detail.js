import { h, externalLink } from "../dom.js";
import { icon, scoreRing, chip, emptyState } from "../ui.js";
import { store, mark, setMark, onChange } from "../data.js";
import { LEVELS, placeText, salaryText, ago, STATUS } from "../format.js";

const ACTIONS = [
  ["guardada", "Guardar", "bookmark"],
  ["aplicada", "Ya apliqué", "send"],
  ["descartada", "Descartar", "hide"],
];

export function detailView(id) {
  const job = store.byId.get(id);
  if (!job) {
    return h("main", { class: "page" }, backLink(), emptyState("No encuentro esta oferta", "Puede que ya no esté publicada o que aún no se haya cargado.", h("a", { class: "btn btn-dark", href: "#/ofertas" }, "Ver ofertas")));
  }
  if (!mark(id).status) setMark(id, { status: "vista" });

  const buttons = ACTIONS.map(([status, label, ic]) => {
    const b = h("button", { type: "button", class: `btn act act-${status}` }, icon(ic, 18), h("span", {}, label));
    b.addEventListener("click", () => {
      const now = mark(id).status;
      setMark(id, { status: now === status ? "vista" : status, ...(status === "aplicada" && now !== status ? { appliedAt: new Date().toISOString() } : {}) });
    });
    return b;
  });
  const statusLine = h("p", { class: "status-line muted" });
  const sync = () => {
    const st = mark(id).status;
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(ACTIONS[i][0] === st)));
    const m = mark(id);
    statusLine.textContent = st && st !== "vista" ? `${STATUS[st]}${m.appliedAt && st === "aplicada" ? ` el ${new Date(m.appliedAt).toLocaleDateString("es-CO", { day: "numeric", month: "long" })}` : ""}` : "";
  };
  sync();
  const off = onChange((what) => what === "state" && sync());

  const note = h("textarea", { class: "note", rows: "4", placeholder: "Ej.: contacté a la reclutadora, pedir referido, preparar prueba técnica…", maxlength: "2000" });
  note.value = mark(id).note || "";
  const noteState = h("span", { class: "muted small" });
  let noteTimer;
  note.addEventListener("input", () => {
    noteState.textContent = "Escribiendo…";
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => {
      setMark(id, { note: note.value.trim() });
      noteState.textContent = "Guardada";
    }, 700);
  });

  const good = (job.reasons || []).filter((r) => r.startsWith("✓"));
  const meh = (job.reasons || []).filter((r) => !r.startsWith("✓"));
  const sources = job.sources?.length ? job.sources : [{ name: job.source, url: job.url }];
  const srcLabel = (name) => store.meta?.sources?.[name]?.label || name;

  const view = h(
    "main",
    { class: "page detail" },
    backLink(),
    h(
      "section",
      { class: "detail-hero glass", "data-reveal": "" },
      h(
        "div",
        { class: "detail-top" },
        h("div", {}, h("p", { class: "company" }, job.company), h("h1", {}, job.title)),
        scoreRing(job.score, 76),
      ),
      h(
        "div",
        { class: "chips" },
        chip(placeText(job), "pin"),
        chip(LEVELS[job.level], "level"),
        chip(salaryText(job.salary) || "Salario no publicado", "wallet", job.salary ? "chip-money" : ""),
        chip(job.lang === "en" ? "En inglés" : "En español", "globe"),
        job.years ? chip(`${job.years} ${job.years === 1 ? "año" : "años"} de experiencia`, "clock") : null,
      ),
      h("p", { class: "muted small" }, `Publicada ${ago(job.published || job.first_seen)}`, job.closed ? " · Ya no está publicada" : ""),
      h(
        "div",
        { class: "apply-row" },
        externalLink(job.url, h("span", { class: "btn btn-dark btn-lg" }, "Ver y aplicar", icon("external", 18))),
      ),
    ),
    h("section", { class: "actions-bar glass", "data-reveal": "" }, h("div", { class: "act-row" }, buttons), statusLine),
    h(
      "section",
      { class: "why glass", "data-reveal": "" },
      h("h2", {}, "Por qué encaja"),
      h("ul", { class: "reasons" }, good.map((r) => h("li", { class: "ok" }, icon("check", 16), r.slice(2))), meh.map((r) => h("li", { class: r.startsWith("✗") ? "bad" : "meh" }, h("span", { class: "dot" }), r.slice(2)))),
    ),
    h("section", { class: "notes glass", "data-reveal": "" }, h("div", { class: "card-head" }, h("h2", {}, "Tu nota"), noteState), note),
    job.description
      ? h("section", { class: "desc glass", "data-reveal": "" }, h("h2", {}, "Descripción"), job.description.split(/\n{2,}/).map((p) => h("p", {}, p)), h("p", { class: "muted small" }, "Resumen recortado. El texto completo está en la oferta original."))
      : null,
    h(
      "section",
      { class: "sources", "data-reveal": "" },
      h("h2", {}, "Dónde está publicada"),
      h("div", { class: "pill-row" }, sources.map((s) => externalLink(s.url, h("span", { class: "pill" }, `Ver en ${srcLabel(s.name)}`, icon("external", 14))))),
    ),
  );
  view.addEventListener("view:leave", () => {
    off();
    if (note.value.trim() !== (mark(id).note || "")) setMark(id, { note: note.value.trim() });
  });
  return view;
}

function backLink() {
  return h("button", { type: "button", class: "back", onclick: () => (history.length > 1 ? history.back() : (location.hash = "#/ofertas")) }, icon("back", 18), "Volver");
}
