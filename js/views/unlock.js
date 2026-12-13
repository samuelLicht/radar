import { h } from "../dom.js";
import { icon } from "../ui.js";
import { unlock } from "../session.js";

export function unlockView(onDone) {
  const err = h("p", { class: "form-error", role: "alert" });
  const pass = h("input", { type: "password", id: "pass", autocomplete: "current-password", required: true, minlength: "12", placeholder: "Tu frase secreta" });
  const token = h("input", { type: "password", id: "token", autocomplete: "off", required: true, placeholder: "github_pat_…", spellcheck: "false" });
  const remember = h("input", { type: "checkbox", id: "remember", checked: true });
  const btn = h("button", { class: "btn btn-dark btn-lg", type: "submit" }, icon("lock", 18), "Entrar");

  const form = h(
    "form",
    {
      class: "unlock-card glass",
      "data-reveal": "",
      onsubmit: async (e) => {
        e.preventDefault();
        err.textContent = "";
        btn.disabled = true;
        btn.lastChild.textContent = "Abriendo…";
        try {
          await unlock(pass.value, token.value, remember.checked);
          pass.value = token.value = "";
          onDone();
        } catch (ex) {
          err.textContent = ex.message || "No se pudo entrar.";
        } finally {
          btn.disabled = false;
          btn.lastChild.textContent = "Entrar";
        }
      },
    },
    h("div", { class: "brand-mark" }, h("span", { class: "dot" }), "Radar"),
    h("h1", {}, "Tus vacantes, ", h("em", {}, "sin ruido.")),
    h("p", { class: "muted" }, "Las ofertas están cifradas. Escribe tu frase y tu token para abrirlas en este dispositivo."),
    h("label", { for: "pass" }, "Frase secreta"),
    pass,
    h("label", { for: "token" }, "Token de GitHub"),
    token,
    h("label", { class: "check" }, remember, h("span", {}, "Recordar en este dispositivo")),
    err,
    btn,
    h("p", { class: "fine" }, "La frase nunca sale de tu celular. El token solo tiene acceso al repo radar-datos."),
  );

  return h(
    "main",
    { class: "unlock" },
    h("div", { class: "blob b1" }),
    h("div", { class: "blob b2" }),
    h("div", { class: "blob b3" }),
    form,
  );
}
