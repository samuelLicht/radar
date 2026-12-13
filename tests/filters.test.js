import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyFilters, DEFAULT_FILTERS, mergeStates, techsOf, perDay, isNew, seriesFromDates, weekDelta } from "../js/filters.js";
import { DEFAULT_PROFILE, mergeProfile } from "../js/profile-defaults.js";
import { salaryText, placeText, cop } from "../js/format.js";

const job = (o) => ({ id: o.id, title: "Developer", company: "Acme", score: 50, level: "junior", modality: "remote", remote_scope: "latam", lang: "es", tags: [], reasons: [], first_seen: "2026-12-10T12:00:00+00:00", ...o });
const jobs = [
  job({ id: "a", title: "Java Developer Jr", score: 90, reasons: ["✓ Junior", "✓ Remoto LatAm", "✓ Java, Spring"], salary: { cop_month_min: 3000000, cop_month_max: 4000000 } }),
  job({ id: "b", title: "Frontend Semi", level: "semi", score: 60, lang: "en", modality: "hybrid", remote_scope: "colombia", location: "Bogotá" }),
  job({ id: "c", title: "Python Trainee", level: "trainee", score: 40, reasons: ["✓ Python"], first_seen: "2026-12-12T12:00:00+00:00" }),
  job({ id: "d", title: "Old", score: 80, closed: true }),
];
const f = (o) => ({ ...structuredClone(DEFAULT_FILTERS), ...o });
const ids = (list) => list.map((j) => j.id);

test("activas oculta cerradas y descartadas, ordena por encaje", () => {
  const state = { jobs: { c: { status: "descartada" } } };
  assert.deepEqual(ids(applyFilters(jobs, f({}), state)), ["a", "b"]);
});

test("filtros combinados", () => {
  assert.deepEqual(ids(applyFilters(jobs, f({ levels: ["junior", "trainee"] }), {})), ["a", "c"]);
  assert.deepEqual(ids(applyFilters(jobs, f({ modalities: ["hybrid"] }), {})), ["b"]);
  assert.deepEqual(ids(applyFilters(jobs, f({ langs: ["en"] }), {})), ["b"]);
  assert.deepEqual(ids(applyFilters(jobs, f({ minSalary: 3500000 }), {})), ["a"]);
  assert.deepEqual(ids(applyFilters(jobs, f({ minScore: 50 }), {})), ["a", "b"]);
  assert.deepEqual(ids(applyFilters(jobs, f({ techs: ["spring"] }), {})), ["a"]);
  assert.deepEqual(ids(applyFilters(jobs, f({ q: "pythón" }), {})), ["c"]);
});

test("estados guardada, nuevas y todas", () => {
  const state = { jobs: { b: { status: "guardada" }, a: { status: "vista" } } };
  assert.deepEqual(ids(applyFilters(jobs, f({ status: "guardada" }), state)), ["b"]);
  assert.deepEqual(ids(applyFilters(jobs, f({ status: "nuevas" }), state)), ["d", "c"]);
  assert.equal(applyFilters(jobs, f({ status: "todas" }), state).length, 4);
});

test("orden por recientes y salario", () => {
  assert.equal(applyFilters(jobs, f({ sort: "recent" }), {})[0].id, "c");
  assert.equal(applyFilters(jobs, f({ sort: "salary" }), {})[0].id, "a");
});

test("tecnologías salen de las razones", () => {
  assert.deepEqual(techsOf(jobs[0]), ["Java", "Spring"]);
  assert.deepEqual(techsOf(jobs[2]), ["Python"]);
});

test("unir estados gana el cambio más reciente", () => {
  const phone = { jobs: { a: { status: "guardada", updatedAt: 5 }, b: { status: "vista", updatedAt: 1 } } };
  const pc = { jobs: { a: { status: "aplicada", updatedAt: 3 }, b: { status: "descartada", updatedAt: 9 }, c: { note: "x", updatedAt: 2 } } };
  const merged = mergeStates(phone, pc);
  assert.equal(merged.jobs.a.status, "guardada");
  assert.equal(merged.jobs.b.status, "descartada");
  assert.equal(merged.jobs.c.note, "x");
});

test("nuevas desde la última visita", () => {
  assert.ok(isNew(jobs[2], {}, "2026-12-11"));
  assert.ok(!isNew(jobs[0], {}, "2026-12-11"));
  assert.ok(!isNew(jobs[2], { jobs: { c: { status: "vista" } } }, null));
});

test("serie por día", () => {
  const days = perDay(jobs, 5, new Date("2026-12-12T20:00:00Z"));
  assert.equal(days.length, 5);
  assert.equal(days.at(-1).count, 1);
  assert.equal(days.reduce((s, d) => s + d.count, 0), 4);
});

test("formatos", () => {
  assert.equal(cop(2500000), "$2,5 M");
  assert.equal(salaryText({ cop_month_min: 3000000, cop_month_max: 4000000 }), "$3 M – $4 M /mes");
  assert.equal(placeText(jobs[0]), "Remoto · LatAm");
  assert.equal(placeText(jobs[1]), "Híbrido · Bogotá");
});

test("el perfil por defecto coincide con el del recolector", () => {
  const py = JSON.parse(readFileSync(new URL("./fixtures/profile.json", import.meta.url), "utf8"));
  assert.deepEqual(DEFAULT_PROFILE, py);
});

test("mezclar perfil conserva lo que no se cambió", () => {
  const p = mergeProfile({ max_years: 1, accept: { onsite_colombia: false } });
  assert.equal(p.max_years, 1);
  assert.equal(p.accept.onsite_colombia, false);
  assert.equal(p.accept.remote_worldwide, true);
  assert.equal(p.notify_threshold, 70);
});

test("weekDelta compara la última semana con la anterior", () => {
  assert.equal(weekDelta([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 0);
  assert.equal(weekDelta([0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]), null);
  assert.equal(weekDelta([1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0]), 50);
  assert.equal(weekDelta([2, 2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]), -75);
});

test("seriesFromDates cuenta por día e ignora vacíos", () => {
  const now = new Date("2026-12-13T15:00:00Z");
  const s = seriesFromDates(["2026-12-13T12:00:00Z", "2026-12-13T13:00:00Z", "2026-12-12T12:00:00Z", null], 3, now);
  assert.equal(s.length, 3);
  assert.equal(s.at(-1), 2);
  assert.equal(s.at(-2), 1);
});
