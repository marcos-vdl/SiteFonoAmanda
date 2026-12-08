/*
 * Gera PAINEL_SENHA_HASH e PAINEL_SEGREDO para o painel do blog.
 * Uso: node scripts/gerar-senha.js
 * A senha é digitada sem aparecer na tela e nunca é salva em arquivo.
 * Copie os dois valores para o Netlify (Environment variables) e não mande em chat nenhum.
 */
"use strict";
const crypto = require("crypto");

function perguntarOculto(pergunta) {
  return new Promise((resolve) => {
    const entrada = process.stdin;
    process.stdout.write(pergunta);
    let valor = "";
    if (!entrada.isTTY) {
      entrada.setEncoding("utf8");
      entrada.once("data", (d) => resolve(String(d).replace(/\r?\n$/, "")));
      return;
    }
    entrada.setRawMode(true);
    entrada.resume();
    entrada.setEncoding("utf8");
    const aoDigitar = (ch) => {
      for (const c of ch) {
        if (c === "\r" || c === "\n") {
          entrada.setRawMode(false); entrada.pause(); entrada.removeListener("data", aoDigitar);
          process.stdout.write("\n"); return resolve(valor);
        }
        if (c === "\u0003") { process.stdout.write("\n"); process.exit(1); }
        if (c === "\u007f" || c === "\b") { valor = valor.slice(0, -1); continue; }
        valor += c;
      }
    };
    entrada.on("data", aoDigitar);
  });
}

(async () => {
  const senha = await perguntarOculto("Nova senha do painel (mínimo 10 caracteres): ");
  if (senha.length < 10) { console.error("Senha curta demais. Use pelo menos 10 caracteres."); process.exit(1); }
  const repetida = await perguntarOculto("Repita a senha: ");
  if (senha !== repetida) { console.error("As senhas não são iguais."); process.exit(1); }

  const N = 16384, r = 8, p = 1;
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(senha, sal, 32, { N, r, p });
  const segredo = crypto.randomBytes(32).toString("base64url");

  console.log("\nCopie para o Netlify > Project configuration > Environment variables:\n");
  console.log("PAINEL_SENHA_HASH = scrypt$" + N + "$" + r + "$" + p + "$" + sal.toString("hex") + "$" + hash.toString("hex"));
  console.log("PAINEL_SEGREDO    = " + segredo);
  console.log("\nNão coloque esses valores no Git nem mande em chat.");
})();
