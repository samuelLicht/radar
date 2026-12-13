import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deriveKey, decryptJson, encryptJson, encryptText, decryptText, saltFor } from "../js/crypto.js";

const fx = JSON.parse(readFileSync(new URL("./fixtures/crypto.json", import.meta.url), "utf8"));

test("descifra lo que cifró el recolector en Python", async () => {
  const key = await deriveKey(fx.passphrase, fx.repo, fx.iterations);
  assert.deepEqual(await decryptJson(fx.envelope, key), fx.expected);
});

test("ida y vuelta en el navegador", async () => {
  const key = await deriveKey(fx.passphrase, fx.repo, fx.iterations);
  const data = { jobs: { a: { status: "guardada", note: "llamar ñandú", updatedAt: 1 } } };
  const text = await encryptJson(data, key, fx.iterations);
  const env = JSON.parse(text);
  assert.equal(env.v, 1);
  assert.equal(env.alg, "A256GCM");
  assert.deepEqual(await decryptJson(text, key), data);
});

test("frase incorrecta da un error claro", async () => {
  const key = await deriveKey("otra frase distinta", fx.repo, fx.iterations);
  await assert.rejects(decryptJson(fx.envelope, key), /frase no coincide/);
});

test("frase corta se rechaza", async () => {
  await assert.rejects(deriveKey("corta", fx.repo), /12 caracteres/);
});

test("la sal depende del repo sin importar mayúsculas", async () => {
  assert.deepEqual(await saltFor("samuelLicht/radar-datos"), await saltFor("samuellicht/RADAR-DATOS"));
});

test("token cifrado en el dispositivo", async () => {
  const key = await deriveKey(fx.passphrase, fx.repo, fx.iterations);
  const enc = await encryptText("github_pat_ejemplo", key);
  assert.ok(!enc.includes("github_pat_ejemplo"));
  assert.equal(await decryptText(enc, key), "github_pat_ejemplo");
});
