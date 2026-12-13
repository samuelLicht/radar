// Piezas visuales compartidas: íconos, anillo de puntaje, chips, tarjetas y avisos.
import { h, svg, externalLink } from "./dom.js";
import { LEVELS, STATUS, ago, placeText, salaryText, scoreTone } from "./format.js";
import { mark } from "./data.js";

const PATHS = {
  home: ["M3 10.5 12 3l9 7.5", "M5 9.5V20h14V9.5", "M10 20v-6h4v6"],
  list: ["M8 6h13", "M8 12h13", "M8 18h13", "M3.5 6h.01", "M3.5 12h.01", "M3.5 18h.01"],
  bookmark: ["M6 3h12v18l-6-4-6 4z"],
  check: ["M20 6 9 17l-5-5"],
  send: ["M22 2 11 13", "M22 2 15 22l-4-9-9-4z"],
  user: ["M20 21a8 8 0 0 0-16 0", "M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z"],
  settings: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"],
  search: ["M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "m21 21-4.3-4.3"],
  filter: ["M3 5h18", "M6 12h12", "M10 19h4"],
  refresh: ["M21 12a9 9 0 1 1-2.6-6.4", "M21 3v6h-6"],
  x: ["M18 6 6 18", "M6 6l12 12"],
  external: ["M15 3h6v6", "M10 14 21 3", "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"],
  lock: ["M5 11h14v10H5z", "M8 11V7a4 4 0 0 1 8 0v4"],
  spark: ["M12 3v4", "M12 17v4", "M3 12h4", "M17 12h4", "m5.6 5.6 2.8 2.8", "m15.6 15.6 2.8 2.8", "m5.6 18.4 2.8-2.8", "m15.6 8.4 2.8-2.8"],
  pin: ["M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z", "M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
  wallet: ["M3 7h18v13H3z", "M3 7l3-4h12l3 4", "M16 13.5h.01"],
  globe: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M3 12h18", "M12 3a14 14 0 0 1 0 18", "M12 3a14 14 0 0 0 0 18"],
  back: ["M15 18l-6-6 6-6"],
  hide: ["M3 3l18 18", "M10.6 6.1A10 10 0 0 1 22 12a17 17 0 0 1-3 3.6", "M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6", "M9.9 9.9a3 3 0 0 0 4.2 4.2"],
  note: ["M4 4h16v12l-4 4H4z", "M16 20v-4h4", "M8 9h8", "M8 13h5"],
  bell: ["M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9", "M10.3 21a1.9 1.9 0 0 0 3.4 0"],
  level: ["M4 20h4v-6H4z", "M10 20h4V9h-4z", "M16 20h4V4h-4z"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
  plus: ["M12 5v14", "M5 12h14"],
  up: ["M7 17 17 7", "M8 7h9v9"],
  down: ["M7 7l10 10", "M17 8v9H8"],
  arrow: ["M5 12h14", "m13 6 6 6-6 6"],
  next: ["M9 18l6-6-6-6"],
  briefcase: ["M3 7h18v13H3z", "M8 7V4h8v3", "M3 13h18"],
  code: ["m8 9-4 3 4 3", "m16 9 4 3-4 3", "m14 5-4 14"],
  radar: ["M12 21a9 9 0 1 1 9-9", "M12 16a4 4 0 1 1 4-4", "M12 12l7-7"],
};

export function icon(name, size = 20) {
  return svg(
    "svg",
    { viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", class: "icon" },
    (PATHS[name] || []).map((d) => svg("path", { d })),
  );
}

export function scoreRing(score, size = 56) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const ring = svg("circle", { cx: 28, cy: 28, r, class: "ring-val", "stroke-dasharray": c.toFixed(1), "stroke-dashoffset": c.toFixed(1) });
  const el = h(
    "div",
    { class: `ring tone-${scoreTone(score || 0)}`, role: "img", "aria-label": `Encaje ${score} de 100`, style: { "--size": `${size}px` } },
    svg("svg", { viewBox: "0 0 56 56", width: size, height: size }, svg("circle", { cx: 28, cy: 28, r, class: "ring-bg" }), ring),
    h("span", { class: "ring-num" }, String(score ?? "–")),
  );
  requestAnimationFrame(() => requestAnimationFrame(() => ring.setAttribute("stroke-dashoffset", (c * (1 - (score || 0) / 100)).toFixed(1))));
  return el;
}

export function chip(text, iconName, cls = "") {
  if (!text) return null;
  return h("span", { class: `chip ${cls}` }, iconName ? icon(iconName, 14) : null, text);
}

export function statusBadge(status) {
  return status ? h("span", { class: `badge st-${status}` }, STATUS[status]) : null;
}

export function jobCard(job, { isNew = false } = {}) {
  const m = mark(job.id);
  return h(
    "a",
    { class: `job-card${job.closed ? " closed" : ""}${m.status === "descartada" ? " dim" : ""}`, href: `#/oferta/${encodeURIComponent(job.id)}`, "data-reveal": "" },
    h(
      "div",
      { class: "job-main" },
      h(
        "div",
        { class: "job-top" },
        h("span", { class: "company" }, job.company || "Empresa"),
        isNew ? h("span", { class: "badge st-new" }, "Nueva") : null,
        statusBadge(m.status),
        job.closed ? h("span", { class: "badge st-closed" }, "Cerrada") : null,
      ),
      h("h3", { class: "job-title" }, job.title),
      h(
        "div",
        { class: "chips" },
        chip(placeText(job), "pin"),
        chip(LEVELS[job.level], "level"),
        chip(salaryText(job.salary), "wallet", "chip-money"),
        job.lang === "en" ? chip("Inglés", "globe") : null,
      ),
      h("div", { class: "job-foot" }, h("span", {}, ago(job.published || job.first_seen)), m.note ? h("span", { class: "has-note" }, icon("note", 14), "Nota") : null),
    ),
    scoreRing(job.score),
  );
}

let toastTimer;
export function toast(message, tone = "") {
  let el = document.getElementById("toast");
  if (!el) {
    el = h("div", { id: "toast", role: "status", "aria-live": "polite" });
    document.body.append(el);
  }
  el.className = `toast show ${tone}`;
  el.replaceChildren(h("span", { class: "toast-icon" }, icon(tone === "bad" ? "x" : "check", 16)), h("span", { class: "toast-text" }, message));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

export function emptyState(title, text, action) {
  return h("div", { class: "empty glass", "data-reveal": "" }, icon("spark", 28), h("h3", {}, title), h("p", {}, text), action || null);
}

export function sourceCredits(meta) {
  const sources = Object.values(meta?.sources || {}).filter((s) => s.home);
  if (!sources.length) return null;
  return h(
    "p",
    { class: "credits" },
    "Ofertas de ",
    sources.flatMap((s, i) => [i ? (i === sources.length - 1 ? " y " : ", ") : "", externalLink(s.home, s.label)]),
    ". Cada oferta enlaza a su fuente original.",
  );
}

// Aviso cuando todavía no hay datos: dice qué pasó con la última revisión y qué hacer.
export function setupNotice(gh, onRun) {
  const status = h("p", { class: "muted" }, "Consultando la última revisión…");
  const steps = h("ol", { class: "setup-steps", hidden: true },
    h("li", {}, "Abre el repo radar-datos en GitHub."),
    h("li", {}, "Ve a Settings → Secrets and variables → Actions, pestaña Secrets."),
    h("li", {}, "Crea DATA_PASSPHRASE con la misma frase que usas aquí, y NTFY_TOPIC con tu tema de ntfy."),
    h("li", {}, "Vuelve y toca Revisar ahora."),
  );
  const btn = h("button", { class: "btn btn-primary", type: "button" }, icon("refresh", 16), "Revisar ahora");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      await gh.dispatch({ dry_run: "false" });
      status.textContent = "Revisión lanzada. Tarda unos 2 minutos; luego recarga.";
      onRun?.();
    } catch (e) {
      status.textContent = e.message;
    } finally {
      setTimeout(() => (btn.disabled = false), 4000);
    }
  });
  gh.latestRun()
    .then((run) => {
      if (!run) status.textContent = "El recolector aún no ha hecho ninguna revisión. Lanza la primera.";
      else if (run.status !== "completed") status.textContent = "Hay una revisión en curso. En un par de minutos recarga la página.";
      else if (run.conclusion === "success") status.textContent = "La última revisión terminó bien pero no guardó datos. Lanza otra para crearlos.";
      else {
        status.textContent = `La última revisión (${new Date(run.created_at).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}) falló. Casi siempre es porque falta un secreto en radar-datos:`;
        steps.hidden = false;
      }
    })
    .catch((e) => (status.textContent = e.message));
  return h("section", { class: "empty glass setup", "data-reveal": "" }, icon("spark", 28), h("h3", {}, "Aún no hay ofertas guardadas"), status, steps, btn);
}

export function initials(text) {
  return (text || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}
