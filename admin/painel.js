(function () {
  "use strict";
  var API = "/api/painel/";
  var $ = function (id) { return document.getElementById(id); };
  var atual = null;          // texto aberto no editor (null = novo)
  var imagensLocais = {};    // caminho -> URL local, para a prévia antes do site atualizar
  var alterado = false;

  /* ---------- comunicação ---------- */
  function api(rota, opcoes) {
    opcoes = opcoes || {};
    var cab = { "x-painel": "1" };
    if (opcoes.corpo !== undefined) cab["content-type"] = "application/json";
    return fetch(API + rota, {
      method: opcoes.metodo || "GET",
      headers: cab,
      credentials: "same-origin",
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.status === 401 && rota !== "entrar") { mostrarEntrar(d.erro); throw new Error(d.erro || "Entre de novo."); }
        if (!r.ok) throw new Error(d.erro || "Algo deu errado (" + r.status + ").");
        return d;
      });
    });
  }

  function aviso(texto, tipo) {
    var el = $("aviso");
    el.textContent = texto;
    el.dataset.tipo = tipo || "ok";
    el.hidden = !texto;
    if (texto) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- telas ---------- */
  function mostrarEntrar(msg) {
    $("tela-painel").hidden = true;
    $("tela-entrar").hidden = false;
    $("entrar-erro").textContent = msg && msg.indexOf("sessão") >= 0 ? msg : "";
    $("e-usuario").focus();
  }
  function mostrarPainel() {
    $("tela-entrar").hidden = true;
    $("tela-painel").hidden = false;
    trocarAba("textos");
    carregarTextos();
  }

  function trocarAba(qual) {
    var textos = qual === "textos";
    $("aba-textos").setAttribute("aria-selected", textos);
    $("aba-editor").setAttribute("aria-selected", !textos);
    $("aba-textos").tabIndex = textos ? 0 : -1;
    $("aba-editor").tabIndex = textos ? -1 : 0;
    $("sec-textos").hidden = !textos;
    $("sec-editor").hidden = textos;
  }

  /* ---------- entrar / sair ---------- */
  $("form-entrar").addEventListener("submit", function (e) {
    e.preventDefault();
    var botao = e.target.querySelector("button");
    var usuario = $("e-usuario").value.trim();
    var senha = $("e-senha").value;
    if (!usuario || !senha) { $("entrar-erro").textContent = "Preencha usuário e senha."; return; }
    botao.disabled = true; botao.textContent = "Entrando…";
    api("entrar", { metodo: "POST", corpo: { usuario: usuario, senha: senha } })
      .then(function () { $("e-senha").value = ""; mostrarPainel(); })
      .catch(function (err) { $("entrar-erro").textContent = err.message; $("e-senha").select(); })
      .finally(function () { botao.disabled = false; botao.textContent = "Entrar"; });
  });

  $("sair").addEventListener("click", function () {
    if (alterado && !confirm("Você tem alterações não salvas. Sair mesmo assim?")) return;
    api("sair", { metodo: "POST" }).finally(function () { alterado = false; mostrarEntrar(); });
  });

  /* ---------- lista ---------- */
  function dataBr(iso) {
    var p = String(iso).split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : iso;
  }

  function carregarTextos() {
    var lista = $("lista-textos");
    $("textos-carregando").hidden = false;
    lista.innerHTML = "";
    api("textos").then(function (d) {
      $("textos-carregando").hidden = true;
      if (!d.textos.length) {
        var li = document.createElement("li");
        li.className = "vazio";
        li.textContent = "Nenhum texto ainda. Clique em \"Novo texto\" para escrever o primeiro.";
        lista.appendChild(li);
        return;
      }
      d.textos.forEach(function (t) {
        var li = document.createElement("li");
        var b = document.createElement("button");
        b.type = "button";
        var ti = document.createElement("span"); ti.className = "t-titulo"; ti.textContent = t.titulo;
        var da = document.createElement("span"); da.className = "t-data"; da.textContent = dataBr(t.data);
        var st = document.createElement("span");
        st.className = "t-status" + (t.publicado ? "" : " rascunho");
        st.textContent = t.publicado ? "Publicado" : "Rascunho";
        b.append(ti, st, da);
        b.addEventListener("click", function () { abrirTexto(t.slug); });
        li.appendChild(b);
        lista.appendChild(li);
      });
    }).catch(function (err) {
      $("textos-carregando").hidden = true;
      aviso(err.message, "erro");
    });
  }

  /* ---------- editor ---------- */
  function hoje() {
    var d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }

  function preencher(t) {
    atual = t;
    $("editor-titulo").textContent = t ? "Editar texto" : "Novo texto";
    $("t-titulo").value = t ? t.titulo : "";
    $("t-data").value = t ? t.data : hoje();
    $("t-publicado").checked = t ? t.publicado : true;
    $("t-resumo").value = t ? t.resumo : "";
    $("t-capa-desc").value = t ? t.capa_descricao : "";
    $("t-corpo").value = t ? t.corpo : "";
    definirCapa(t ? t.capa : "");
    $("excluir").hidden = !t;
    $("texto-erro").textContent = "";
    modo("escrever");
    ajustarAltura();
    alterado = false;
  }

  function novoTexto() {
    if (alterado && !confirm("Você tem alterações não salvas. Descartar?")) return;
    aviso("");
    preencher(null);
    trocarAba("editor");
    $("t-titulo").focus();
  }

  function abrirTexto(slug) {
    if (alterado && !confirm("Você tem alterações não salvas. Descartar?")) return;
    aviso("");
    api("texto?slug=" + encodeURIComponent(slug)).then(function (t) {
      preencher(t);
      trocarAba("editor");
    }).catch(function (err) { aviso(err.message, "erro"); });
  }

  $("novo").addEventListener("click", novoTexto);
  $("aba-editor").addEventListener("click", function () { trocarAba("editor"); if (!$("t-data").value) preencher(null); });
  $("aba-textos").addEventListener("click", function () { trocarAba("textos"); });
  $("cancelar").addEventListener("click", function () {
    if (alterado && !confirm("Você tem alterações não salvas. Descartar?")) return;
    alterado = false; trocarAba("textos"); carregarTextos();
  });
  $("form-texto").addEventListener("input", function () { alterado = true; });
  window.addEventListener("beforeunload", function (e) { if (alterado) { e.preventDefault(); e.returnValue = ""; } });

  // Caixa de texto cresce junto com o conteúdo (sem barra de rolagem interna)
  function ajustarAltura() {
    var c = $("t-corpo");
    c.style.height = "auto";
    c.style.height = Math.max(360, c.scrollHeight + 4) + "px";
  }
  $("t-corpo").addEventListener("input", ajustarAltura);

  /* Escrever / Ver como fica */
  function modo(qual) {
    var ver = qual === "ver";
    $("modo-escrever").setAttribute("aria-selected", !ver);
    $("modo-ver").setAttribute("aria-selected", ver);
    $("t-corpo").hidden = ver;
    $("ferramentas").hidden = ver;
    $("previa").hidden = !ver;
    if (ver) {
      var html = window.marked.parse($("t-corpo").value || "*Nada escrito ainda.*");
      Object.keys(imagensLocais).forEach(function (cam) { html = html.split(cam).join(imagensLocais[cam]); });
      $("previa").innerHTML = html;
    }
  }
  $("modo-escrever").addEventListener("click", function () { modo("escrever"); });
  $("modo-ver").addEventListener("click", function () { modo("ver"); });

  /* Ferramentas de formatação (Markdown) */
  function envolver(antes, depois, exemplo) {
    var c = $("t-corpo");
    var ini = c.selectionStart, fim = c.selectionEnd;
    var sel = c.value.slice(ini, fim) || exemplo;
    c.setRangeText(antes + sel + depois, ini, fim, "end");
    c.selectionStart = ini + antes.length;
    c.selectionEnd = ini + antes.length + sel.length;
    c.focus(); alterado = true; ajustarAltura();
  }
  function prefixarLinhas(fn, exemplo) {
    var c = $("t-corpo");
    var ini = c.value.lastIndexOf("\n", c.selectionStart - 1) + 1;
    var fim = c.selectionEnd;
    var trecho = c.value.slice(ini, fim) || exemplo;
    var novo = trecho.split("\n").map(fn).join("\n");
    c.setRangeText(novo, ini, fim, "end");
    c.focus(); alterado = true; ajustarAltura();
  }
  $("ferramentas").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-f]");
    if (!b) return;
    var f = b.dataset.f;
    if (f === "negrito") envolver("**", "**", "texto em negrito");
    if (f === "italico") envolver("*", "*", "texto em itálico");
    if (f === "titulo") prefixarLinhas(function (l) { return "## " + l.replace(/^#+\s*/, ""); }, "Subtítulo");
    if (f === "lista") prefixarLinhas(function (l) { return "- " + l.replace(/^[-*]\s+/, ""); }, "Item");
    if (f === "numerada") prefixarLinhas(function (l, i) { return (i + 1) + ". " + l.replace(/^\d+\.\s+/, ""); }, "Item");
    if (f === "link") {
      var url = prompt("Cole o endereço do link (começando com https://):", "https://");
      if (url && /^https?:\/\/\S+$/.test(url)) envolver("[", "](" + url + ")", "texto do link");
    }
  });

  /* ---------- imagens ---------- */
  // Reduz a imagem no navegador (até 1600 px) antes de enviar
  function prepararImagem(arquivo) {
    return new Promise(function (resolve, reject) {
      if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type)) return reject(new Error("Escolha uma imagem JPG, PNG ou WEBP."));
      var img = new Image();
      var url = URL.createObjectURL(arquivo);
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight;
        var escala = Math.min(1, max / Math.max(w, h));
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(w * escala); canvas.height = Math.round(h * escala);
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) {
          if (!blob) return reject(new Error("Não consegui ler a imagem."));
          var leitor = new FileReader();
          leitor.onload = function () {
            resolve({ base64: String(leitor.result).split(",")[1], tipo: "image/jpeg", local: URL.createObjectURL(blob) });
          };
          leitor.readAsDataURL(blob);
          URL.revokeObjectURL(url);
        }, "image/jpeg", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Não consegui abrir essa imagem.")); };
      img.src = url;
    });
  }

  function enviarImagem(arquivo) {
    var form = $("form-texto");
    form.classList.add("ocupado");
    aviso("Enviando imagem…");
    return prepararImagem(arquivo).then(function (p) {
      var nome = arquivo.name.replace(/\.[^.]+$/, "");
      return api("imagem", { metodo: "POST", corpo: { nome: nome, tipo: p.tipo, base64: p.base64 } }).then(function (d) {
        imagensLocais[d.caminho] = p.local;
        aviso("Imagem enviada.");
        return d.caminho;
      });
    }).catch(function (err) { aviso(err.message, "erro"); throw err; })
      .finally(function () { form.classList.remove("ocupado"); });
  }

  function definirCapa(caminho) {
    $("t-capa-desc").dataset.capa = caminho || "";
    var img = $("capa-previa");
    img.hidden = !caminho;
    $("capa-aguarde").hidden = true;
    img.onerror = caminho ? function () { img.hidden = true; $("capa-aguarde").hidden = false; } : null;
    img.src = caminho ? (imagensLocais[caminho] || caminho) : "";
    $("capa-remover").hidden = !caminho;
  }

  $("t-capa-arquivo").addEventListener("change", function (e) {
    var arq = e.target.files[0];
    e.target.value = "";
    if (!arq) return;
    enviarImagem(arq).then(function (cam) { definirCapa(cam); alterado = true; }).catch(function () {});
  });
  $("capa-remover").addEventListener("click", function () { definirCapa(""); alterado = true; });

  $("t-img-arquivo").addEventListener("change", function (e) {
    var arq = e.target.files[0];
    e.target.value = "";
    if (!arq) return;
    enviarImagem(arq).then(function (cam) {
      var desc = prompt("Descreva a imagem em poucas palavras (ajuda quem usa leitor de tela):", "") || "";
      envolver("\n![" + desc.replace(/[\[\]]/g, "") + "](" + cam + ")\n", "", "");
    }).catch(function () {});
  });

  /* ---------- salvar / excluir ---------- */
  $("form-texto").addEventListener("submit", function (e) {
    e.preventDefault();
    var dados = {
      slug: atual ? atual.slug : undefined,
      sha: atual ? atual.sha : undefined,
      titulo: $("t-titulo").value.trim(),
      data: $("t-data").value,
      publicado: $("t-publicado").checked,
      resumo: $("t-resumo").value.trim(),
      capa: $("t-capa-desc").dataset.capa || "",
      capa_descricao: $("t-capa-desc").value.trim(),
      corpo: $("t-corpo").value
    };
    if (!dados.titulo) { $("texto-erro").textContent = "Escreva um título."; $("t-titulo").focus(); return; }
    if (!dados.data) { $("texto-erro").textContent = "Escolha uma data."; $("t-data").focus(); return; }
    if (!dados.corpo.trim()) { $("texto-erro").textContent = "O texto está vazio."; modo("escrever"); $("t-corpo").focus(); return; }
    $("texto-erro").textContent = "";
    var botao = $("salvar");
    botao.disabled = true; botao.textContent = "Salvando…";
    api("texto", { metodo: "PUT", corpo: dados }).then(function (r) {
      atual = Object.assign({}, dados, { slug: r.slug, sha: r.sha });
      $("excluir").hidden = false;
      $("editor-titulo").textContent = "Editar texto";
      alterado = false;
      aviso(dados.publicado
        ? "Salvo. O site atualiza sozinho em 1 ou 2 minutos."
        : "Salvo como rascunho. Ele não aparece no site até você marcar \"Publicado no site\".");
    }).catch(function (err) {
      $("texto-erro").textContent = err.message;
    }).finally(function () { botao.disabled = false; botao.textContent = "Salvar"; });
  });

  $("excluir").addEventListener("click", function () {
    if (!atual) return;
    if (!confirm("Excluir o texto \"" + atual.titulo + "\"? Ele sai do site, mas continua guardado no histórico do GitHub.")) return;
    api("texto?slug=" + encodeURIComponent(atual.slug) + "&sha=" + encodeURIComponent(atual.sha), { metodo: "DELETE" })
      .then(function () {
        alterado = false;
        aviso("Texto excluído. O site atualiza em 1 ou 2 minutos.");
        trocarAba("textos"); carregarTextos();
      })
      .catch(function (err) { $("texto-erro").textContent = err.message; });
  });

  /* ---------- início ---------- */
  fetch(API + "eu", { credentials: "same-origin" }).then(function (r) {
    if (r.ok) mostrarPainel(); else r.json().catch(function () { return {}; }).then(function (d) {
      mostrarEntrar();
      if (r.status === 500 && d.erro) $("entrar-erro").textContent = d.erro;
    });
  }).catch(function () {
    mostrarEntrar();
    $("entrar-erro").textContent = "O painel só funciona com o site publicado no Netlify (ou rodando com netlify dev).";
  });
})();
