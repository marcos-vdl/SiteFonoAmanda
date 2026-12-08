# Site da Amanda Gomes, Fonoaudióloga Infantil

Site estático (sem banco de dados) publicado no Netlify a partir deste repositório.

## Como funciona

- `index.html`, `css/`, `js/`, `fontes/` e `imagens/`: a página inicial.
- `conteudo/blog/*.md`: os textos do blog, um arquivo por texto.
- `scripts/gerar.js`: monta o site na pasta `publico/`. Gera as páginas do blog, os 3 textos mais recentes da página inicial, o `sitemap.xml`, o `robots.txt` e os dados que o Google lê.
- `admin/`: o painel do blog, em `/admin`. Entra com usuário e senha próprios.
- `netlify/functions/painel.mjs`: confere a senha e grava os textos e imagens no GitHub. A senha nunca fica no código.
- `netlify.toml`: comando de build, pasta publicada, segurança do painel e redirecionamentos dos endereços antigos.

## Rodar no computador

```
npm install
```

```
npm run dev
```

Abre em http://localhost:8080. O Live Server abrindo o `index.html` direto não mostra as páginas do blog, porque elas só existem depois do build.
O painel só funciona com o site publicado no Netlify.

## Painel do blog

Variáveis no Netlify (Project configuration > Environment variables):

| Variável | O que é |
| --- | --- |
| `PAINEL_USUARIO` | usuário de acesso, ex.: `amanda` |
| `PAINEL_SENHA_HASH` | gerado por `npm run senha` |
| `PAINEL_SEGREDO` | gerado por `npm run senha` |
| `GITHUB_TOKEN` | token fine-grained só deste repositório, com "Contents: Read and write" |
| `GITHUB_REPO` | `marcos-vdl/SiteFonoAmanda` |

Para trocar a senha: rode `npm run senha`, troque `PAINEL_SENHA_HASH` e `PAINEL_SEGREDO` no Netlify e faça um novo deploy. Trocar o `PAINEL_SEGREDO` desconecta quem estiver logado.

O token do GitHub expira. Quando vencer, o painel avisa "O GitHub recusou o acesso"; gere outro e troque no Netlify.

Cada texto salvo vira um commit `Blog: ...` e o Netlify publica sozinho em 1 ou 2 minutos.
Texto excluído sai do site, mas continua no histórico do GitHub.

## Endereço do consultório

Rua C-135, nº 60, Qd. 532, Lt. 05, Jardim América, Goiânia - GO, 74275-040.
Se mudar, troque em `index.html` (topo, contato, rodapé, botões de rota e o bloco `application/ld+json`) e também na ficha do Google Maps. Os dois precisam estar iguais.
