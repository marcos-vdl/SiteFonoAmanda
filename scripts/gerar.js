/*
 * Gera o site estático na pasta "publico".
 * - Copia os arquivos fixos (index, css, js, fontes, imagens, admin, PDF).
 * - Transforma cada texto de conteudo/blog/*.md em uma página /blog/<nome>/.
 * - Monta a lista do blog, os 3 textos mais recentes na página inicial,
 *   o sitemap.xml, o robots.txt e os dados estruturados (FAQ e artigos).
 * Nada de banco de dados: tudo vira HTML na hora do build.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const matter = require("gray-matter");
const { marked } = require("marked");

const RAIZ = path.join(__dirname, "..");
const SAIDA = path.join(RAIZ, "publico");
const SITE = "https://fonoamandagomes.com.br";
const PASTA_BLOG = path.join(RAIZ, "conteudo", "blog");
const COPIAR = ["css", "js", "fontes", "imagens", "admin", "folder-conscientizacao-caa.pdf"];

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function esc(t) {
  return String(t == null ? "" : t)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function dataISO(d) {
  const x = d instanceof Date ? d : new Date(String(d) + "T12:00:00");
  return isNaN(x) ? null : x.toISOString().slice(0, 10);
}
function dataExtenso(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  return d + " de " + MESES[m - 1] + " de " + a;
}
function urlAbs(u) {
  if (!u) return "";
  return /^https?:\/\//.test(u) ? u : SITE + (u.startsWith("/") ? u : "/" + u);
}

/* ---------- Textos do blog ---------- */
function lerPosts() {
  if (!fs.existsSync(PASTA_BLOG)) return [];
  return fs.readdirSync(PASTA_BLOG)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const bruto = fs.readFileSync(path.join(PASTA_BLOG, f), "utf8");
      const { data, content } = matter(bruto);
      const slug = f.replace(/\.md$/, "").toLowerCase();
      const iso = dataISO(data.data);
      if (!data.titulo || !iso) {
        console.warn("Ignorado (sem título ou data válida):", f);
        return null;
      }
      return {
        slug,
        titulo: String(data.titulo).trim(),
        resumo: String(data.resumo || "").trim(),
        capa: data.capa ? String(data.capa).trim() : "",
        capaDescricao: String(data.capa_descricao || "").trim(),
        publicado: data.publicado !== false,
        data: iso,
        html: marked.parse(content),
        url: "/blog/" + slug + "/",
      };
    })
    .filter((p) => p && p.publicado)
    .sort((a, b) => (a.data < b.data ? 1 : -1));
}

/* ---------- Pedaços reaproveitados da página inicial ---------- */
const indexOriginal = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
function trecho(html, abre, fecha) {
  const i = html.indexOf(abre);
  const j = html.indexOf(fecha, i);
  return i < 0 || j < 0 ? "" : html.slice(i, j + fecha.length);
}
// Nas páginas internas, os links "#secao" apontam para a página inicial
const absolutizar = (h) => h.replace(/href="#/g, 'href="/#').replace(/src="imagens\//g, 'src="/imagens/');
// Nas páginas do blog, uma engrenagem discreta ao lado do "Agendar" leva ao painel
const ENGRENAGEM = `<a class="engrenagem" href="/admin/" rel="nofollow" aria-label="Painel do blog" title="Painel do blog">
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 1.7-1l2.4 1 2-3.4-2-1.6Z"/><circle cx="12" cy="12" r="3"/></svg>
    </a>
    `;
const TOPO = absolutizar(trecho(indexOriginal, '<header class="topo">', "</header>"))
  .replace('<a class="botao botao-p"', ENGRENAGEM + '<a class="botao botao-p"');
const RODAPE = absolutizar(trecho(indexOriginal, '<footer class="rodape">', "</footer>"))
  .replace(/<span data-ano>\d{4}<\/span>/, "<span data-ano>" + new Date().getFullYear() + "</span>");
const WHATS = trecho(indexOriginal, '<a class="whats-flutuante"', "</a>");

function cardPost(p) {
  const capa = p.capa
    ? `<img src="${esc(p.capa)}" alt="" width="1000" height="667" loading="lazy">`
    : "";
  return `<a class="leitura${p.capa ? "" : " leitura-sem-foto"}" href="${p.url}">
      ${capa}
      <span class="leitura-tipo"><time datetime="${p.data}">${dataExtenso(p.data)}</time></span>
      <h3>${esc(p.titulo)}</h3>
      <p>${esc(p.resumo)}</p>
    </a>`;
}

function pagina({ titulo, descricao, canonical, imagem, conteudo, schema, tipo }) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="index, follow">
<meta property="og:type" content="${tipo || "website"}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Amanda Gomes, Fonoaudióloga Infantil">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descricao)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${imagem || SITE + "/imagens/amanda-dinossauro.jpg"}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="/imagens/favicon.png">
<link rel="apple-touch-icon" href="/imagens/apple-touch-icon.png">
<link rel="preload" href="/fontes/fraunces-latin-full-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fontes/figtree-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/style.css">
${schema ? `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n</script>` : ""}
</head>
<body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
${TOPO}
<main id="conteudo" class="pagina">
${conteudo}
</main>
${RODAPE}
${WHATS}
</body>
</html>
`;
}

/* ---------- Dados estruturados do FAQ a partir do HTML ---------- */
function schemaFAQ(html) {
  const perguntas = [];
  const re = /<details[^>]*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g;
  let m;
  const limpar = (t) => t.replace(/<li>/g, "\n• ").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  while ((m = re.exec(html))) {
    perguntas.push({
      "@type": "Question",
      name: limpar(m[1]),
      acceptedAnswer: { "@type": "Answer", text: limpar(m[2]) },
    });
  }
  if (!perguntas.length) return "";
  return `<script type="application/ld+json">\n${JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: perguntas }, null, 2)}\n</script>`;
}

/* ---------- Build ---------- */
function copiar(origem, destino) {
  const st = fs.statSync(origem);
  if (st.isDirectory()) {
    fs.mkdirSync(destino, { recursive: true });
    for (const f of fs.readdirSync(origem)) copiar(path.join(origem, f), path.join(destino, f));
  } else {
    fs.copyFileSync(origem, destino);
  }
}
function escrever(rel, conteudo) {
  const destino = path.join(SAIDA, rel);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, conteudo);
}

fs.rmSync(SAIDA, { recursive: true, force: true });
fs.mkdirSync(SAIDA, { recursive: true });
for (const item of COPIAR) {
  const origem = path.join(RAIZ, item);
  if (fs.existsSync(origem)) copiar(origem, path.join(SAIDA, item));
}

// Leitor de Markdown usado na prévia do painel
const markedUmd = path.join(path.dirname(require.resolve("marked")), "marked.umd.js");
fs.copyFileSync(markedUmd, path.join(SAIDA, "admin", "marked.umd.js"));

const posts = lerPosts();
const hoje = new Date().toISOString().slice(0, 10);

// Página inicial: 3 textos mais recentes + FAQ estruturado
const recentes = posts.slice(0, 3).map(cardPost).join("\n    ");
let index = indexOriginal
  .replace(/<!--BLOG:INICIO-->[\s\S]*?<!--BLOG:FIM-->/, `<div class="leituras">\n    ${recentes || "<p>Em breve, novos textos.</p>"}\n  </div>`)
  .replace("<!--FAQ:SCHEMA-->", schemaFAQ(indexOriginal));
escrever("index.html", index);

// Lista do blog
escrever("blog/index.html", pagina({
  titulo: "Blog sobre fala e linguagem infantil | Amanda Gomes, Fonoaudióloga em Goiânia",
  descricao: "Textos da fonoaudióloga Amanda Gomes sobre desenvolvimento da fala, apraxia, gagueira, autismo e comunicação alternativa.",
  canonical: SITE + "/blog/",
  schema: {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Blog da Amanda Gomes, Fonoaudióloga Infantil",
    url: SITE + "/blog/",
    inLanguage: "pt-BR",
    blogPost: posts.map((p) => ({ "@type": "BlogPosting", headline: p.titulo, url: SITE + p.url, datePublished: p.data })),
  },
  conteudo: `<p class="trilha"><a href="/">Início</a> / Blog</p>
<h1>Blog</h1>
<p class="intro">Textos para entender melhor a fala e a comunicação das crianças.</p>
<div class="lista-blog">
  ${posts.map(cardPost).join("\n  ") || "<p>Em breve, novos textos.</p>"}
</div>`,
}));

// Um arquivo por texto
for (const p of posts) {
  const capa = p.capa
    ? `<img class="artigo-capa" src="${esc(p.capa)}" alt="${esc(p.capaDescricao)}" width="1000" height="667">`
    : "";
  escrever(`blog/${p.slug}/index.html`, pagina({
    titulo: `${p.titulo} | Amanda Gomes, Fonoaudióloga em Goiânia`,
    descricao: p.resumo || p.titulo,
    canonical: SITE + p.url,
    imagem: p.capa ? urlAbs(p.capa) : "",
    tipo: "article",
    schema: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BlogPosting",
          headline: p.titulo,
          description: p.resumo,
          datePublished: p.data,
          dateModified: p.data,
          inLanguage: "pt-BR",
          mainEntityOfPage: SITE + p.url,
          image: p.capa ? urlAbs(p.capa) : SITE + "/imagens/amanda-dinossauro.jpg",
          author: { "@type": "Person", name: "Amanda Gomes", jobTitle: "Fonoaudióloga", url: SITE + "/#sobre" },
          publisher: { "@id": SITE + "/#consultorio" },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Início", item: SITE + "/" },
            { "@type": "ListItem", position: 2, name: "Blog", item: SITE + "/blog/" },
            { "@type": "ListItem", position: 3, name: p.titulo, item: SITE + p.url },
          ],
        },
      ],
    },
    conteudo: `<article class="artigo">
  <p class="trilha"><a href="/">Início</a> / <a href="/blog/">Blog</a></p>
  <h1>${esc(p.titulo)}</h1>
  <p class="artigo-meta">Por Amanda Gomes, fonoaudióloga · <time datetime="${p.data}">${dataExtenso(p.data)}</time></p>
  ${capa}
  <div class="artigo-corpo">
${p.html}
  </div>
  <aside class="artigo-cta">
    <h2>Ficou com alguma dúvida sobre o seu filho?</h2>
    <p>Atendo no Jardim América, em Goiânia. Me chame no WhatsApp e a gente conversa.</p>
    <a class="botao" href="https://wa.me/5562986213535?text=${encodeURIComponent("Olá, Amanda! Li o texto \"" + p.titulo + "\" no site e queria conversar.")}" target="_blank" rel="noopener">Conversar no WhatsApp</a>
  </aside>
</article>`,
  }));
}

// Página 404
escrever("404.html", pagina({
  titulo: "Página não encontrada | Amanda Gomes",
  descricao: "Página não encontrada.",
  canonical: SITE + "/",
  conteudo: `<h1>Essa página não existe mais</h1>
<p>Ela pode ter mudado de endereço. Volte para o <a href="/">início</a> ou veja o <a href="/blog/">blog</a>.</p>`,
}).replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex">'));

// Sitemap e robots
const urls = [
  { loc: SITE + "/", lastmod: hoje, prioridade: "1.0" },
  { loc: SITE + "/blog/", lastmod: posts[0] ? posts[0].data : hoje, prioridade: "0.8" },
  ...posts.map((p) => ({ loc: SITE + p.url, lastmod: p.data, prioridade: "0.7" })),
];
escrever("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.prioridade}</priority></url>`).join("\n")}
</urlset>
`);
escrever("robots.txt", `User-agent: *
Allow: /
Disallow: /admin/

Sitemap: ${SITE}/sitemap.xml
`);

console.log(`Site gerado em publico/ com ${posts.length} texto(s) no blog.`);
