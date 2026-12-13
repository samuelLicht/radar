import { h, clear } from "../dom.js";
import { icon, toast } from "../ui.js";
import { store, saveProfile } from "../data.js";
import { LEVELS } from "../format.js";

const ACCEPT = [
  ["remote_worldwide", "Remoto mundial"],
  ["remote_latam", "Remoto LatAm"],
  ["remote_colombia", "Remoto Colombia"],
  ["hybrid_colombia", "Híbrido en Colombia"],
  ["onsite_colombia", "Presencial en Colombia"],
];
const WEIGHT = { 1: "Algo", 2: "Bien", 3: "Fuerte" };

export function profileView() {
  const p = structuredClone(store.profile);

  const section = (title, hint, ...body) => h("section", { class: "form-card glass", "data-reveal": "" }, h("h2", {}, title), hint ? h("p", { class: "muted small" }, hint) : null, ...body);
  const toggle = (label, get, set) => {
    const b = h("button", { type: "button", class: "pill", "aria-pressed": String(get()) }, label);
    b.addEventListener("click", () => {
      set(!get());
      b.setAttribute("aria-pressed", String(get()));
    });
    return b;
  };

  const levelRow = h(
    "div",
    { class: "pill-row" },
    Object.entries(LEVELS).filter(([k]) => k !== "lead").map(([k, label]) => {
      const state = () => (p.levels_ok.includes(k) ? "ok" : p.levels_maybe.includes(k) ? "maybe" : "no");
      const b = h("button", { type: "button", class: "pill tri" }, label);
      const paint = () => {
        b.dataset.state = state();
        b.title = { ok: "Sí", maybe: "Tal vez", no: "No" }[state()];
      };
      b.addEventListener("click", () => {
        const s = state();
        p.levels_ok = p.levels_ok.filter((x) => x !== k);
        p.levels_maybe = p.levels_maybe.filter((x) => x !== k);
        if (s === "no") p.levels_ok.push(k);
        else if (s === "ok") p.levels_maybe.push(k);
        paint();
      });
      paint();
      return b;
    }),
  );

  const num = (value, attrs, onset) => {
    const el = h("input", { type: "number", class: "input", value: String(value), ...attrs });
    el.addEventListener("change", () => onset(Number(el.value)));
    return el;
  };

  // Tecnologías con peso
  const skillList = h("div", { class: "skill-list" });
  const paintSkills = () => {
    clear(skillList);
    Object.entries(p.skills).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).forEach(([name, w]) => {
      const weight = h("button", { type: "button", class: `skill-w w${w}`, title: "Cambiar peso" }, WEIGHT[w]);
      weight.addEventListener("click", () => {
        p.skills[name] = (p.skills[name] % 3) + 1;
        paintSkills();
      });
      const del = h("button", { type: "button", class: "skill-x", "aria-label": `Quitar ${name}` }, icon("x", 14));
      del.addEventListener("click", () => {
        delete p.skills[name];
        paintSkills();
      });
      skillList.append(h("span", { class: "skill" }, h("span", {}, name), weight, del));
    });
  };
  paintSkills();
  const newSkill = h("input", { class: "input", placeholder: "Agregar tecnología (ej. kotlin)", maxlength: "30" });
  const addSkill = () => {
    const v = newSkill.value.trim().toLowerCase().replace(/node\.js/, "nodejs");
    if (v && !p.skills[v]) p.skills[v] = 2;
    newSkill.value = "";
    paintSkills();
  };
  newSkill.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), addSkill()));

  // Empresas extra en Greenhouse / Lever / Ashby
  const companyInputs = ["greenhouse", "lever", "ashby"].map((ats) => {
    const el = h("input", { class: "input", value: (p.companies?.[ats] || []).join(", "), placeholder: "nombre-en-la-url, otra" });
    el.addEventListener("change", () => {
      p.companies = p.companies || {};
      p.companies[ats] = el.value.split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^[a-z0-9-_.]+$/.test(s));
    });
    return h("label", { class: "field" }, h("span", {}, ats[0].toUpperCase() + ats.slice(1)), el);
  });

  const save = h("button", { class: "btn btn-dark btn-lg", type: "button" }, icon("check", 18), "Guardar perfil");
  save.addEventListener("click", async () => {
    save.disabled = true;
    try {
      await saveProfile(p);
      toast("Perfil guardado. Se aplica en la próxima revisión.");
    } catch (e) {
      toast(e.status === 404 ? "Aún no existe la rama state. Ejecuta “Revisar ofertas” una vez." : e.message, "bad");
    } finally {
      save.disabled = false;
    }
  });

  const cities = h("input", { class: "input", value: p.cities.join(", ") });
  cities.addEventListener("change", () => (p.cities = cities.value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)));

  return h(
    "main",
    { class: "page" },
    h("section", { class: "page-head" }, h("h1", { "data-reveal": "" }, "Tu perfil"), h("p", { class: "muted", "data-reveal": "" }, "Con esto se calcula el encaje y decide cuándo avisarte.")),
    section("Nivel", "Toca para cambiar entre Sí, Tal vez y No.", levelRow, h("label", { class: "field" }, h("span", {}, "Máximo de años de experiencia que piden"), num(p.max_years, { min: "0", max: "10" }, (v) => (p.max_years = v)))),
    section("Dónde", null, h("div", { class: "pill-row" }, ACCEPT.map(([k, label]) => toggle(label, () => p.accept[k], (v) => (p.accept[k] = v)))), h("label", { class: "field" }, h("span", {}, "Tus ciudades (separadas por coma)"), cities)),
    section(
      "Salario",
      "Las ofertas con salario publicado por debajo de esto no se muestran.",
      h("label", { class: "field" }, h("span", {}, "Mínimo mensual en pesos"), num(p.salary_min_cop, { min: "0", step: "100000" }, (v) => (p.salary_min_cop = v))),
      h("div", { class: "pill-row" }, toggle("Mostrar ofertas sin salario publicado", () => p.show_without_salary, (v) => (p.show_without_salary = v))),
    ),
    section("Tecnologías", "Toca el peso para cambiarlo. Suman puntos, no filtran.", skillList, h("div", { class: "add-row" }, newSkill, h("button", { type: "button", class: "btn btn-icon", onclick: addSkill, "aria-label": "Agregar" }, icon("plus", 18)))),
    section(
      "Avisos",
      "ntfy solo te avisa de ofertas nuevas con este encaje o más.",
      h("label", { class: "field" }, h("span", {}, "Encaje mínimo para avisar"), num(p.notify_threshold, { min: "30", max: "100", step: "5" }, (v) => (p.notify_threshold = v))),
      h("label", { class: "field" }, h("span", {}, "Máximo de avisos por revisión"), num(p.max_notifications_per_run, { min: "1", max: "20" }, (v) => (p.max_notifications_per_run = v))),
      h("label", { class: "field" }, h("span", {}, "Encaje mínimo para mostrar en la app"), num(p.show_threshold, { min: "0", max: "90", step: "5" }, (v) => (p.show_threshold = v))),
    ),
    section("Empresas extra", "Empresas con tablero público. Usa el nombre que aparece en la dirección del tablero.", companyInputs),
    h("div", { class: "save-bar" }, save),
  );
}
