import { h, svg } from "../dom.js";
import { icon, jobCard, scoreRing, chip, emptyState, sourceCredits, toast } from "../ui.js";
import { store, mark } from "../data.js";
import { session } from "../session.js";
import { perDay, isNew } from "../filters.js";
import { ago, placeText, salaryText, LEVELS } from "../format.js";
import { tilt } from "../motion.js";

function greeting() {
  const hour = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "America/Bogota" }));
  return hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
}

function stat(label, value, iconName, href, dark = false) {
  return h(
    "a",
    { class: `stat ${dark ? "stat-dark" : "glass"}`, href, "data-reveal": "" },
    h("span", { class: "stat-icon" }, icon(iconName, 18)),
    h("span", { class: "stat-num", dataset: { count: String(value) } }, "0"),
    h("span", { class: "stat-label" }, label),
  );
}

function chart(days) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const w = 300;
  const hgt = 110;
  const bw = w / days.length;
  return h(
    "div",
    { class: "chart glass", "data-reveal": "" },
    h("div", { class: "card-head" }, h("h3", {}, "Ofertas nuevas por día"), h("span", { class: "muted small" }, "Últimas 2 semanas")),
    svg(
      "svg",
      { viewBox: `0 0 ${w} ${hgt + 18}`, class: "bars", role: "img", "aria-label": "Ofertas nuevas por día" },
      days.map((d, i) => {
        const bh = Math.max(3, (d.count / max) * hgt);
        const g = svg("g", { class: "bar" });
        g.style.setProperty("--i", String(i));
        g.append(svg("rect", { x: (i * bw + bw * 0.18).toFixed(1), y: (hgt - bh).toFixed(1), width: (bw * 0.64).toFixed(1), height: bh.toFixed(1), rx: 5, class: i === days.length - 1 ? "today" : "" }));
        const t = svg("title");
        t.textContent = `${d.key}: ${d.count}`;
        g.append(t);
        if (i % 2 === days.length % 2 || i === days.length - 1) {
          const label = svg("text", { x: (i * bw + bw / 2).toFixed(1), y: hgt + 14, "text-anchor": "middle", class: "bar-label" });
          label.textContent = d.key.slice(8);
          g.append(label);
        }
        return g;
      }),
    ),
  );
}

export function homeView() {
  const jobs = store.jobs.filter((j) => !j.closed);
  const fresh = jobs.filter((j) => isNew(j, store.state, store.lastVisit));
  const strong = jobs.filter((j) => j.score >= store.profile.notify_threshold && mark(j.id).status !== "descartada");
  const saved = store.jobs.filter((j) => mark(j.id).status === "guardada").length;
  const applied = store.jobs.filter((j) => mark(j.id).status === "aplicada").length;
  const top = jobs.filter((j) => !mark(j.id).status).sort((a, b) => b.score - a.score);
  const best = top[0];

  const refreshBtn = h(
    "button",
    {
      class: "btn btn-ghost",
      onclick: async () => {
        refreshBtn.disabled = true;
        try {
          await session.gh.dispatch({ dry_run: "false" });
          toast("Listo, estoy revisando. Te aviso por ntfy si sale algo bueno.");
        } catch (e) {
          toast(e.message, "bad");
        } finally {
          setTimeout(() => (refreshBtn.disabled = false), 4000);
        }
      },
    },
    icon("refresh", 16),
    "Revisar ahora",
  );

  if (!store.meta) {
    return h(
      "main",
      { class: "page" },
      h("section", { class: "hero", "data-reveal": "" }, h("p", { class: "eyebrow" }, greeting()), h("h1", {}, "Tu radar está ", h("em", {}, "listo."))),
      emptyState("Aún no hay ofertas", "Cuando el recolector haga su primera revisión, aquí verás todo. Puedes lanzarla ya.", refreshBtn),
    );
  }

  return h(
    "main",
    { class: "page" },
    h(
      "section",
      { class: "hero" },
      h("p", { class: "eyebrow", "data-reveal": "" }, greeting()),
      h("h1", { "data-reveal": "" }, fresh.length ? [h("span", { dataset: { count: String(fresh.length) } }, "0"), " ofertas nuevas ", h("em", {}, "para ti.")] : ["Todo al día, ", h("em", {}, "nada nuevo.")]),
      h("div", { class: "hero-meta", "data-reveal": "" }, h("span", { class: "muted" }, icon("clock", 15), `Revisado ${ago(store.meta.generated_at)}`), refreshBtn),
    ),
    h(
      "section",
      { class: "stats" },
      stat("Encajan contigo", strong.length, "spark", "#/ofertas?min=70", true),
      stat("Nuevas", fresh.length, "bell", "#/ofertas?estado=nuevas"),
      stat("Guardadas", saved, "bookmark", "#/guardadas"),
      stat("Aplicadas", applied, "send", "#/aplicadas"),
    ),
    best
      ? tilt(
          h(
            "a",
            { class: "feature", href: `#/oferta/${encodeURIComponent(best.id)}`, "data-reveal": "" },
            h("div", { class: "feature-glow" }),
            h("div", { class: "feature-top" }, h("span", { class: "eyebrow light" }, "Mejor oferta sin revisar"), scoreRing(best.score, 64)),
            h("h2", {}, best.title),
            h("p", { class: "feature-company" }, best.company),
            h("div", { class: "chips" }, chip(placeText(best), "pin", "chip-dark"), chip(LEVELS[best.level], "level", "chip-dark"), chip(salaryText(best.salary), "wallet", "chip-dark")),
            h("span", { class: "feature-cta" }, "Ver detalle", icon("external", 16)),
          ),
        )
      : null,
    chart(perDay(store.jobs)),
    h(
      "section",
      { class: "section" },
      h("div", { class: "section-head", "data-reveal": "" }, h("h2", {}, "Para revisar"), h("a", { class: "link", href: "#/ofertas" }, "Ver todas")),
      top.length ? h("div", { class: "job-list" }, top.slice(1, 7).map((j) => jobCard(j, { isNew: isNew(j, store.state, store.lastVisit) }))) : emptyState("Revisaste todo", "No quedan ofertas sin marcar. Buen trabajo."),
    ),
    sourceCredits(store.meta),
  );
}
