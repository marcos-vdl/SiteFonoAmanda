(function () {
  "use strict";
  var WHATS = "5562986213535";

  /* ---------- Abas ---------- */
  document.querySelectorAll("[data-abas]").forEach(function (grupo) {
    var abas = Array.prototype.slice.call(grupo.querySelectorAll('[role="tab"]'));
    function ativar(aba, focar) {
      abas.forEach(function (a) {
        var sel = a === aba;
        a.setAttribute("aria-selected", sel ? "true" : "false");
        a.tabIndex = sel ? 0 : -1;
        document.getElementById(a.getAttribute("aria-controls")).hidden = !sel;
      });
      if (focar) aba.focus();
    }
    abas.forEach(function (aba, i) {
      aba.addEventListener("click", function () { ativar(aba); });
      aba.addEventListener("keydown", function (e) {
        var prox = null;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") prox = abas[(i + 1) % abas.length];
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") prox = abas[(i - 1 + abas.length) % abas.length];
        if (e.key === "Home") prox = abas[0];
        if (e.key === "End") prox = abas[abas.length - 1];
        if (prox) { e.preventDefault(); ativar(prox, true); }
      });
    });
  });

  /* ---------- Marcos da fala por idade ---------- */
  var MARCOS = {
    "1": [
      "Balbucia sílabas repetidas, como \"mamama\" e \"bababa\"",
      "Olha quando chamam pelo nome",
      "Aponta ou faz gestos, como dar tchau",
      "Fala de 1 a 3 palavras, como \"mamã\" e \"papá\"",
      "Entende o \"não\" e para por um instante"
    ],
    "2": [
      "Fala mais ou menos 50 palavras",
      "Junta duas palavras, como \"qué água\"",
      "Mostra partes do corpo quando você pede",
      "Segue pedidos simples, como \"pega a bola\"",
      "Tenta imitar palavras novas"
    ],
    "3": [
      "Fala frases com 3 palavras ou mais",
      "A família entende quase tudo o que ela fala",
      "Faz perguntas como \"o que é?\" e \"cadê?\"",
      "Fala o próprio nome",
      "Segue pedidos com duas etapas, como \"pega o sapato e põe na caixa\""
    ],
    "4": [
      "Pessoas de fora da família entendem quase tudo",
      "Conta o que aconteceu na escola ou num passeio",
      "Usa plural e passado, como \"as bolas\" e \"eu caí\"",
      "Faz muitas perguntas de \"por quê?\"",
      "Responde perguntas simples sobre uma história"
    ],
    "5": [
      "Conta uma história com começo, meio e fim",
      "Fala quase todos os sons da língua",
      "Fala sem travar ou repetir sílabas com frequência",
      "Percebe rimas e o primeiro som das palavras",
      "Mantém uma conversa trocando ideias"
    ]
  };

  var lista = document.getElementById("lista-marcos");
  var resultado = document.querySelector(".resultado");
  var resTitulo = document.getElementById("res-titulo");
  var resTexto = document.getElementById("res-texto");
  var resBotao = document.getElementById("res-botao");
  var idades = Array.prototype.slice.call(document.querySelectorAll(".idades [role=radio]"));
  var idadeAtual = "1";
  var medidor;

  function montar(idade) {
    idadeAtual = idade;
    lista.innerHTML = "";
    MARCOS[idade].forEach(function (texto, i) {
      var id = "m-" + idade + "-" + i;
      var rotulo = document.createElement("label");
      rotulo.className = "marco";
      rotulo.setAttribute("for", id);
      var caixa = document.createElement("input");
      caixa.type = "checkbox";
      caixa.id = id;
      caixa.addEventListener("change", avaliar);
      var span = document.createElement("span");
      span.textContent = texto;
      rotulo.appendChild(caixa);
      rotulo.appendChild(span);
      lista.appendChild(rotulo);
    });
    resultado.removeAttribute("data-nivel");
    resTitulo.textContent = "Marque o que a criança já faz";
    resTexto.textContent = "Conforme você marca, aparece aqui uma orientação.";
    resBotao.hidden = true;
    if (medidor) medidor.remove();
    medidor = null;
  }

  function avaliar() {
    var caixas = lista.querySelectorAll("input");
    var marcadas = lista.querySelectorAll("input:checked").length;
    var faltam = caixas.length - marcadas;

    if (!medidor) {
      medidor = document.createElement("div");
      medidor.className = "medidor";
      medidor.setAttribute("aria-hidden", "true");
      medidor.appendChild(document.createElement("span"));
      resTitulo.after(medidor);
    }
    medidor.firstChild.style.width = (marcadas / caixas.length * 100) + "%";

    if (faltam === 0) {
      resultado.dataset.nivel = "ok";
      resTitulo.textContent = "Parece estar dentro do esperado";
      resTexto.textContent = "Ótimo sinal. Se mesmo assim algo te preocupa, uma conversa tira a dúvida.";
    } else if (faltam === 1) {
      resultado.dataset.nivel = "observar";
      resTitulo.textContent = "Vale observar de perto";
      resTexto.textContent = "Cada criança tem seu ritmo, mas um item faltando já merece atenção. Se continuar assim nas próximas semanas, procure uma avaliação.";
    } else {
      resultado.dataset.nivel = "atencao";
      resTitulo.textContent = "Vale conversar com uma fonoaudióloga";
      resTexto.textContent = "Faltam " + faltam + " itens para essa idade. Uma avaliação ajuda a entender o motivo, e começar cedo faz diferença.";
    }
    resBotao.hidden = false;
    resBotao.textContent = faltam === 0 ? "Tirar uma dúvida" : "Conversar com a Amanda";
  }

  function escolherIdade(botao, focar) {
    idades.forEach(function (b) {
      var sel = b === botao;
      b.setAttribute("aria-checked", sel ? "true" : "false");
      b.tabIndex = sel ? 0 : -1;
    });
    if (focar) botao.focus();
    montar(botao.dataset.idade);
  }

  if (lista) {
    idades.forEach(function (b, i) {
      b.addEventListener("click", function () { escolherIdade(b); });
      b.addEventListener("keydown", function (e) {
        var prox = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") prox = idades[(i + 1) % idades.length];
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") prox = idades[(i - 1 + idades.length) % idades.length];
        if (prox) { e.preventDefault(); escolherIdade(prox, true); }
      });
    });
    montar("1");

    resBotao.addEventListener("click", function () {
      var botaoIdade = document.querySelector('.idades [aria-checked="true"]');
      var campoIdade = document.getElementById("f-idade");
      if (campoIdade && !campoIdade.value) campoIdade.value = botaoIdade.textContent;
    });
  }

  /* ---------- Formulário para WhatsApp ---------- */
  var form = document.getElementById("form-agenda");
  if (form) {
    var erro = document.getElementById("form-erro");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var obrig = ["f-resp", "f-crianca", "f-idade"];
      var faltando = [];
      obrig.forEach(function (id) {
        var c = document.getElementById(id);
        var vazio = !c.value.trim();
        c.setAttribute("aria-invalid", vazio ? "true" : "false");
        if (vazio) faltando.push(c);
      });
      if (faltando.length) {
        erro.textContent = "Preencha seu nome, o nome e a idade da criança.";
        faltando[0].focus();
        return;
      }
      erro.textContent = "";
      var d = new FormData(form);
      var texto =
        "Olá, Amanda! Vim pelo site e quero agendar uma avaliação.\n\n" +
        "Responsável: " + d.get("responsavel").trim() + "\n" +
        "Criança: " + d.get("crianca").trim() + "\n" +
        "Idade: " + d.get("idade").trim() + "\n" +
        "Motivo: " + d.get("motivo") + "\n" +
        "Melhor período: " + d.get("periodo");
      var msg = (d.get("mensagem") || "").trim();
      if (msg) texto += "\n\n" + msg;
      window.open("https://wa.me/" + WHATS + "?text=" + encodeURIComponent(texto), "_blank", "noopener");
    });
  }
})();

/* ---------- Menu "Traçar rota" (um aberto por vez) ---------- */
(function () {
  "use strict";
  var menus = Array.prototype.slice.call(document.querySelectorAll("[data-rota]"));
  function fechar(menu, focar) {
    var b = menu.querySelector(".rota");
    b.setAttribute("aria-expanded", "false");
    menu.querySelector(".rota-opcoes").hidden = true;
    if (focar) b.focus();
  }
  menus.forEach(function (menu) {
    var botao = menu.querySelector(".rota");
    var lista = menu.querySelector(".rota-opcoes");
    botao.addEventListener("click", function () {
      var abrir = botao.getAttribute("aria-expanded") !== "true";
      menus.forEach(function (m) { fechar(m); });
      if (abrir) {
        botao.setAttribute("aria-expanded", "true");
        lista.hidden = false;
      }
    });
    menu.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !lista.hidden) { e.preventDefault(); fechar(menu, true); }
    });
    lista.addEventListener("click", function (e) { if (e.target.closest("a")) fechar(menu); });
  });
  document.addEventListener("click", function (e) {
    menus.forEach(function (m) { if (!m.contains(e.target)) fechar(m); });
  });
})();

/* ---------- Dúvidas: abrir uma fecha as outras ---------- */
(function () {
  "use strict";
  var itens = Array.prototype.slice.call(document.querySelectorAll(".faq details"));
  itens.forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (d.open) itens.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });
})();

/* ---------- Ano do copyright ---------- */
document.querySelectorAll("[data-ano]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
