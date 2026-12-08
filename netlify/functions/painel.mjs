/*
 * Painel do blog: login com usuário e senha próprios e gravação dos textos no GitHub.
 * Roda como Netlify Function; o site continua estático e sem banco de dados.
 *
 * Variáveis de ambiente (Netlify > Project configuration > Environment variables):
 *   PAINEL_USUARIO     usuário de acesso (ex.: amanda)
 *   PAINEL_SENHA_HASH  gerado por: node scripts/gerar-senha.js
 *   PAINEL_SEGREDO     texto aleatório longo, gerado pelo mesmo script
 *   GITHUB_TOKEN       token fine-grained só com "Contents: Read and write" no repositório do site
 *   GITHUB_REPO        marcos-vdl/SiteFonoAmanda
 *   GITHUB_BRANCH      main (opcional)
 */
import crypto from "node:crypto";

const PASTA_TEXTOS = "conteudo/blog";
const PASTA_IMAGENS = "imagens/blog";
const COOKIE = "__Host-painel";
const DURACAO_SESSAO = 8 * 60 * 60; // 8 horas
const LIMITE_IMAGEM = 4 * 1024 * 1024;
const tentativas = new Map(); // ip -> { n, ate }

export const config = { path: "/api/painel/*" };

/* ---------- utilidades ---------- */
function resposta(status, corpo, extras = {}) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extras },
  });
}
const erro = (status, mensagem) => resposta(status, { erro: mensagem });
const b64url = (buf) => Buffer.from(buf).toString("base64url");
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function ambiente() {
  const env = {
    usuario: process.env.PAINEL_USUARIO,
    hash: process.env.PAINEL_SENHA_HASH,
    segredo: process.env.PAINEL_SEGREDO,
    token: process.env.GITHUB_TOKEN,
    repo: process.env.GITHUB_REPO,
    branch: process.env.GITHUB_BRANCH || "main",
  };
  const faltando = [
    ["PAINEL_USUARIO", env.usuario], ["PAINEL_SENHA_HASH", env.hash], ["PAINEL_SEGREDO", env.segredo],
    ["GITHUB_TOKEN", env.token], ["GITHUB_REPO", env.repo],
  ].filter(([, v]) => !v).map(([k]) => k);
  return { env, faltando };
}

function iguais(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function conferirSenha(senha, guardado) {
  // formato: scrypt$N$r$p$salHex$hashHex
  const partes = String(guardado).split("$");
  if (partes.length !== 6 || partes[0] !== "scrypt") return false;
  const [, N, r, p, sal, hash] = partes;
  const calc = crypto.scryptSync(String(senha), Buffer.from(sal, "hex"), hash.length / 2, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024,
  });
  return iguais(calc.toString("hex"), hash);
}

function assinar(dados, segredo) {
  const corpo = b64url(JSON.stringify(dados));
  const assinatura = b64url(crypto.createHmac("sha256", segredo).update(corpo).digest());
  return corpo + "." + assinatura;
}
function lerSessao(req, segredo) {
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(new RegExp("(?:^|;\\s*)" + COOKIE.replace(/[$]/g, "\\$") + "=([^;]+)"));
  if (!m) return null;
  const [corpo, assinatura] = m[1].split(".");
  if (!corpo || !assinatura) return null;
  const esperado = b64url(crypto.createHmac("sha256", segredo).update(corpo).digest());
  if (!iguais(assinatura, esperado)) return null;
  try {
    const dados = JSON.parse(Buffer.from(corpo, "base64url").toString());
    return dados.exp > Date.now() / 1000 ? dados : null;
  } catch { return null; }
}

/* ---------- texto (front matter simples) ---------- */
export function slugificar(t) {
  return String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-+$/, "");
}
export function lerFrontMatter(md) {
  const m = String(md).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { dados: {}, corpo: md };
  const dados = {};
  for (const linha of m[1].split(/\r?\n/)) {
    const k = linha.match(/^([a-z_]+):\s*(.*)$/);
    if (!k) continue;
    let v = k[2].trim();
    if (v.startsWith('"')) { try { v = JSON.parse(v); } catch { v = v.slice(1, -1); } }
    else if (v.startsWith("'")) v = v.slice(1, -1).replace(/''/g, "'");
    else if (v === "true" || v === "false") v = v === "true";
    dados[k[1]] = v;
  }
  return { dados, corpo: m[2].replace(/^\n/, "") };
}
export function montarMarkdown(t) {
  const q = (s) => JSON.stringify(String(s || ""));
  return `---
titulo: ${q(t.titulo)}
data: ${t.data}
resumo: ${q(t.resumo)}
capa: ${q(t.capa)}
capa_descricao: ${q(t.capa_descricao)}
publicado: ${t.publicado ? "true" : "false"}
---

${String(t.corpo || "").replace(/\r\n/g, "\n").trim()}
`;
}
export function validarTexto(t) {
  if (!t || typeof t !== "object") return "Dados inválidos.";
  if (!String(t.titulo || "").trim()) return "Escreva um título.";
  if (String(t.titulo).length > 150) return "O título passou de 150 caracteres.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(t.data || ""))) return "Escolha uma data.";
  if (String(t.resumo || "").length > 300) return "O resumo passou de 300 caracteres.";
  if (t.capa && !/^\/imagens\/blog\/[a-z0-9._-]+$/i.test(t.capa)) return "Imagem de capa inválida.";
  if (String(t.capa_descricao || "").length > 200) return "A descrição da imagem passou de 200 caracteres.";
  if (!String(t.corpo || "").trim()) return "O texto está vazio.";
  if (String(t.corpo).length > 100000) return "O texto está grande demais.";
  if (t.slug && !/^[a-z0-9-]+$/.test(t.slug)) return "Endereço do texto inválido.";
  return null;
}

/* ---------- GitHub ---------- */
function github(env) {
  const base = `https://api.github.com/repos/${env.repo}/contents/`;
  const cab = {
    authorization: `Bearer ${env.token}`,
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "user-agent": "painel-site-fono-amanda",
  };
  async function chamar(caminho, opcoes = {}) {
    const url = base + caminho.split("/").map(encodeURIComponent).join("/") +
      (opcoes.method && opcoes.method !== "GET" ? "" : `?ref=${encodeURIComponent(env.branch)}`);
    const r = await fetch(url, { ...opcoes, headers: { ...cab, ...(opcoes.body ? { "content-type": "application/json" } : {}) } });
    if (r.status === 404) return null;
    if (!r.ok) {
      const t = await r.text();
      const e = new Error(`GitHub respondeu ${r.status}`);
      e.status = r.status; e.detalhe = t.slice(0, 300);
      throw e;
    }
    return r.json();
  }
  return {
    listar: (pasta) => chamar(pasta),
    ler: (caminho) => chamar(caminho),
    gravar: (caminho, conteudoB64, mensagem, sha) => chamar(caminho, {
      method: "PUT",
      body: JSON.stringify({ message: mensagem, content: conteudoB64, branch: env.branch, ...(sha ? { sha } : {}) }),
    }),
    apagar: (caminho, sha, mensagem) => chamar(caminho, {
      method: "DELETE",
      body: JSON.stringify({ message: mensagem, sha, branch: env.branch }),
    }),
  };
}

/* ---------- rotas ---------- */
export default async function handler(req, context) {
  const { env, faltando } = ambiente();
  if (faltando.length) return erro(500, "Painel não configurado. Faltam as variáveis: " + faltando.join(", "));

  const url = new URL(req.url);
  const rota = url.pathname.replace(/^\/api\/painel\/?/, "").replace(/\/$/, "");
  const metodo = req.method;
  const ip = (context && context.ip) || req.headers.get("x-nf-client-connection-ip") || "?";

  // Pedidos que mudam algo precisam deste cabeçalho (bloqueia envio por outros sites)
  if (metodo !== "GET" && req.headers.get("x-painel") !== "1") return erro(403, "Pedido recusado.");

  if (rota === "entrar" && metodo === "POST") {
    const t = tentativas.get(ip);
    if (t && t.n >= 5 && t.ate > Date.now()) return erro(429, "Muitas tentativas. Espere 15 minutos e tente de novo.");
    let dados = {};
    try { dados = await req.json(); } catch { /* vazio */ }
    const ok = iguais(String(dados.usuario || "").trim().toLowerCase(), String(env.usuario).trim().toLowerCase())
      & conferirSenha(dados.senha || "", env.hash);
    if (!ok) {
      const atual = t && t.ate > Date.now() ? t : { n: 0, ate: 0 };
      tentativas.set(ip, { n: atual.n + 1, ate: Date.now() + 15 * 60 * 1000 });
      await esperar(900);
      return erro(401, "Usuário ou senha incorretos.");
    }
    tentativas.delete(ip);
    const token = assinar({ u: env.usuario, exp: Math.floor(Date.now() / 1000) + DURACAO_SESSAO }, env.segredo);
    return resposta(200, { ok: true, usuario: env.usuario }, {
      "set-cookie": `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DURACAO_SESSAO}`,
    });
  }

  if (rota === "sair" && metodo === "POST") {
    return resposta(200, { ok: true }, { "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` });
  }

  const sessao = lerSessao(req, env.segredo);
  if (!sessao) return erro(401, "Sua sessão terminou. Entre de novo.");
  if (rota === "eu") return resposta(200, { usuario: sessao.u });

  const gh = github(env);
  try {
    if (rota === "textos" && metodo === "GET") {
      const itens = (await gh.listar(PASTA_TEXTOS)) || [];
      const mds = itens.filter((i) => i.type === "file" && i.name.endsWith(".md"));
      const textos = await Promise.all(mds.map(async (i) => {
        const arq = await gh.ler(i.path);
        const { dados } = lerFrontMatter(Buffer.from(arq.content, "base64").toString("utf8"));
        return {
          slug: i.name.replace(/\.md$/, ""), titulo: dados.titulo || i.name,
          data: String(dados.data || ""), publicado: dados.publicado !== false, capa: dados.capa || "",
        };
      }));
      textos.sort((a, b) => (a.data < b.data ? 1 : -1));
      return resposta(200, { textos });
    }

    if (rota === "texto" && metodo === "GET") {
      const slug = url.searchParams.get("slug") || "";
      if (!/^[a-z0-9-]+$/.test(slug)) return erro(400, "Texto inválido.");
      const arq = await gh.ler(`${PASTA_TEXTOS}/${slug}.md`);
      if (!arq) return erro(404, "Texto não encontrado.");
      const { dados, corpo } = lerFrontMatter(Buffer.from(arq.content, "base64").toString("utf8"));
      return resposta(200, {
        slug, sha: arq.sha, titulo: dados.titulo || "", data: String(dados.data || ""), resumo: dados.resumo || "",
        capa: dados.capa || "", capa_descricao: dados.capa_descricao || "", publicado: dados.publicado !== false, corpo,
      });
    }

    if (rota === "texto" && metodo === "PUT") {
      let t;
      try { t = await req.json(); } catch { return erro(400, "Dados inválidos."); }
      const problema = validarTexto(t);
      if (problema) return erro(400, problema);
      let slug = t.slug;
      if (!slug) {
        slug = slugificar(t.titulo) || "texto";
        if (await gh.ler(`${PASTA_TEXTOS}/${slug}.md`)) slug = `${slug}-${t.data.replace(/-/g, "")}`;
        if (await gh.ler(`${PASTA_TEXTOS}/${slug}.md`)) return erro(409, "Já existe um texto com esse título.");
      }
      const conteudo = Buffer.from(montarMarkdown(t), "utf8").toString("base64");
      const r = await gh.gravar(`${PASTA_TEXTOS}/${slug}.md`, conteudo,
        `Blog: ${t.slug ? "atualiza" : "novo texto"} "${String(t.titulo).slice(0, 60)}"`, t.slug ? t.sha : undefined);
      return resposta(200, { ok: true, slug, sha: r.content.sha });
    }

    if (rota === "texto" && metodo === "DELETE") {
      const slug = url.searchParams.get("slug") || "";
      const sha = url.searchParams.get("sha") || "";
      if (!/^[a-z0-9-]+$/.test(slug) || !/^[a-f0-9]{40}$/.test(sha)) return erro(400, "Texto inválido.");
      await gh.apagar(`${PASTA_TEXTOS}/${slug}.md`, sha, `Blog: remove "${slug}"`);
      return resposta(200, { ok: true });
    }

    if (rota === "imagem" && metodo === "POST") {
      let d;
      try { d = await req.json(); } catch { return erro(400, "Imagem inválida."); }
      const tipos = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
      const ext = tipos[d.tipo];
      if (!ext) return erro(400, "Envie uma imagem JPG, PNG ou WEBP.");
      const bytes = Buffer.from(String(d.base64 || ""), "base64");
      if (!bytes.length) return erro(400, "Imagem vazia.");
      if (bytes.length > LIMITE_IMAGEM) return erro(413, "Imagem grande demais (máximo 4 MB).");
      const nome = `${slugificar(d.nome || "imagem").slice(0, 40) || "imagem"}-${Date.now().toString(36)}.${ext}`;
      await gh.gravar(`${PASTA_IMAGENS}/${nome}`, bytes.toString("base64"), `Blog: envia imagem ${nome}`);
      return resposta(200, { ok: true, caminho: `/${PASTA_IMAGENS}/${nome}` });
    }
  } catch (e) {
    console.error("painel:", e.message, e.detalhe || "");
    if (e.status === 409 || e.status === 422) return erro(409, "O texto foi alterado em outro lugar. Recarregue e tente de novo.");
    if (e.status === 401 || e.status === 403) return erro(502, "O GitHub recusou o acesso. Confira o GITHUB_TOKEN.");
    return erro(502, "Não consegui falar com o GitHub agora. Tente de novo em instantes.");
  }

  return erro(404, "Ação não encontrada.");
}
