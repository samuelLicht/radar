import { h } from "../dom.js";
import { icon, toast, sourceCredits } from "../ui.js";
import { store, refresh } from "../data.js";
import { session, forget, updateToken } from "../session.js";
import { ago } from "../format.js";

export function settingsView(onLock) {
  const health = store.health;
  const runInfo = h("p", { class: "muted small" }, "Consultando la última revisión…");
  session.gh
    .latestRun()
    .then((run) => {
      runInfo.textContent = run
        ? `Última ejecución ${ago(run.created_at)}: ${run.status === "completed" ? (run.conclusion === "success" ? "terminó bien" : `terminó con ${run.conclusion}`) : "en curso"}.`
        : "Todavía no hay ejecuciones.";
    })
    .catch((e) => (runInfo.textContent = e.message));

  const sources = Object.entries(health?.sources || {}).map(([name, st]) =>
    h(
      "li",
      { class: `src ${st.ok ? "ok" : "bad"}` },
      h("span", { class: "src-dot" }),
      h("span", { class: "src-name" }, store.meta?.sources?.[name]?.label || name),
      h("span", { class: "muted small" }, st.ok ? `${st.count ?? 0} ofertas` : `Falló ${st.fails} ${st.fails === 1 ? "vez" : "veces"}`),
    ),
  );

  const run = (dry) => async () => {
    try {
      await session.gh.dispatch({ dry_run: dry ? "true" : "false" });
      toast(dry ? "Prueba lanzada. Mira el resultado en GitHub Actions." : "Revisión lanzada. Tarda un par de minutos.");
    } catch (e) {
      toast(e.message, "bad");
    }
  };

  const tokenInput = h("input", { type: "password", class: "input", placeholder: "Nuevo token github_pat_…", autocomplete: "off" });
  const saveToken = async () => {
    try {
      await updateToken(tokenInput.value);
      tokenInput.value = "";
      toast("Token actualizado.");
    } catch (e) {
      toast(e.message, "bad");
    }
  };

  return h(
    "main",
    { class: "page" },
    h("section", { class: "page-head" }, h("h1", { "data-reveal": "" }, "Ajustes"), h("p", { class: "muted", "data-reveal": "" }, "Estado del recolector y de este dispositivo.")),
    h(
      "section",
      { class: "form-card glass", "data-reveal": "" },
      h("h2", {}, "Recolector"),
      health ? h("p", {}, `Revisó ${ago(health.last_run)}: ${health.kept} ofertas guardadas, ${health.new} nuevas, ${health.notified} avisos.`) : h("p", {}, "Aún no ha hecho su primera revisión."),
      runInfo,
      sources.length ? h("ul", { class: "src-list" }, sources) : null,
      h(
        "div",
        { class: "btn-row" },
        h("button", { class: "btn btn-dark", onclick: run(false) }, icon("refresh", 16), "Revisar ofertas ahora"),
        h("button", { class: "btn btn-ghost", onclick: async () => (await refresh(), toast("Datos recargados.")) }, "Recargar datos"),
      ),
    ),
    h(
      "section",
      { class: "form-card glass", "data-reveal": "" },
      h("h2", {}, "Avisos al celular"),
      h("p", { class: "muted small" }, "Los avisos llegan por la app ntfy al tema secreto que guardaste en GitHub. Si no te llegan, revisa que la app tenga permiso de notificaciones y que el tema sea idéntico."),
    ),
    h(
      "section",
      { class: "form-card glass", "data-reveal": "" },
      h("h2", {}, "Token de GitHub"),
      h("p", { class: "muted small" }, "Cuando venza, crea otro con acceso solo a radar-datos y pégalo aquí."),
      h("div", { class: "add-row" }, tokenInput, h("button", { class: "btn btn-icon", onclick: saveToken, "aria-label": "Guardar token" }, icon("check", 18))),
    ),
    h(
      "section",
      { class: "form-card glass", "data-reveal": "" },
      h("h2", {}, "Este dispositivo"),
      h("p", { class: "muted small" }, "Borra la clave y el token guardados en este celular. Tus datos siguen en GitHub."),
      h(
        "div",
        { class: "btn-row" },
        h("button", { class: "btn btn-danger", onclick: async () => (await forget(), onLock()) }, icon("lock", 16), "Cerrar sesión aquí"),
      ),
    ),
    sourceCredits(store.meta),
  );
}
