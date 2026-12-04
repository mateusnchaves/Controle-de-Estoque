// Front-end em JavaScript puro: busca dados na API e monta a tela.

const MENSAGEM_GENERICA = "Não foi possível falar com o servidor. Tente novamente.";
const PRAZO_PADRAO = 90; // dias; o mesmo padrão da API de alertas

// =========================================================
// Utilitários
// =========================================================

/** Chama a API e devolve o JSON. Em caso de erro, lança a mensagem que veio da API. */
async function api(caminho, opcoes = {}) {
  let resposta;
  try {
    resposta = await fetch(caminho, {
      headers: { "Content-Type": "application/json" },
      ...opcoes,
    });
  } catch {
    throw new Error(MENSAGEM_GENERICA);
  }
  const corpo = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    throw new Error(corpo?.erro || MENSAGEM_GENERICA);
  }
  return corpo;
}

/** Escapa texto antes de colocar em HTML. */
function esc(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** "2027-03-31" -> "31/03/2027" (sem passar por Date, para não sofrer com fuso). */
function formatarData(iso) {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

function formatarDataHora(isoUtc) {
  return new Date(isoUtc).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
}

/** "FRACIONADOS" -> "Fracionados" */
function formatarLocal(local) {
  return local.charAt(0) + local.slice(1).toLowerCase();
}

function plural(n, singular, pluralTexto) {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

function mostrarAviso(texto, tipo = "sucesso") {
  const aviso = document.getElementById("aviso");
  aviso.className = `aviso ${tipo}`;
  aviso.textContent = texto;
}

function estado(texto, tipo = "") {
  return `<p class="estado ${tipo}">${esc(texto)}</p>`;
}

// =========================================================
// Peças de interface reaproveitadas
// =========================================================

/** Situação do lote: define a cor da tarja e o texto da etiqueta. */
function situacaoDoLote(lote, prazo = PRAZO_PADRAO) {
  const dias = lote.dias_para_vencer;
  if (lote.quantidade === 0) return { classe: "zerado", icone: "○", texto: "Sem saldo" };
  if (dias < 0) return { classe: "vencido", icone: "✕", texto: `Vencido há ${plural(-dias, "dia", "dias")}` };
  if (dias === 0) return { classe: "vencendo", icone: "⚠︎", texto: "Vence hoje" };
  if (dias <= prazo) return { classe: "vencendo", icone: "⚠︎", texto: `Vence em ${plural(dias, "dia", "dias")}` };
  return { classe: "ok", icone: "✓", texto: "No prazo" };
}

/** ["a", "b", "c"] -> "a, b e c" */
function juntarComE(partes) {
  return partes.length <= 1 ? partes.join("") : `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}`;
}

function pilula(situacao) {
  return `<span class="pilula ${situacao.classe}"><span aria-hidden="true">${situacao.icone}</span>${esc(situacao.texto)}</span>`;
}

/** Saldo x mínimo em texto + barra (o traço marca o mínimo). */
function blocoMinimo(produto) {
  const saldo = produto.saldo_total;
  const minimo = produto.estoque_minimo;
  const abaixo = saldo < minimo;
  const escala = Math.max(saldo, minimo * 1.5) || 1;
  const texto = abaixo
    ? `<strong>${saldo}</strong> de ${minimo} no mínimo, <span class="falta">faltam ${minimo - saldo}</span>`
    : `<strong>${saldo}</strong> no total, mínimo ${minimo}`;
  return `
    <div class="minimo">
      <p>${texto}</p>
      <div class="barra ${abaixo ? "baixo" : ""}" aria-hidden="true">
        <i style="width:${(saldo / escala) * 100}%"></i>
        <em style="left:${(minimo / escala) * 100}%"></em>
      </div>
    </div>`;
}

// =========================================================
// Navegação entre seções (#estoque, #alertas, #historico)
// As seções têm id "secao-..." para o navegador não rolar até elas sozinho.
// =========================================================

const SECOES = ["estoque", "alertas", "historico"];

function mostrarSecao(moverFoco) {
  const atual = SECOES.includes(location.hash.slice(1)) ? location.hash.slice(1) : "estoque";
  for (const id of SECOES) {
    document.getElementById(`secao-${id}`).hidden = id !== atual;
  }
  for (const link of document.querySelectorAll(".topo nav a")) {
    if (link.getAttribute("href") === `#${atual}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (moverFoco) {
    window.scrollTo(0, 0);
    document.querySelector(`#secao-${atual} h1`).focus(); // leitor de tela anuncia a nova seção
  }
}

// =========================================================
// Estoque
// =========================================================

const lotesPorId = new Map(); // usado pelo diálogo para saber o saldo do lote

async function carregarLocais() {
  const select = document.getElementById("filtro-local");
  try {
    for (const local of await api("/api/locais")) {
      select.add(new Option(formatarLocal(local), local));
    }
  } catch (erro) {
    mostrarAviso(erro.message, "erro");
  }
}

async function carregarResumo() {
  const resumo = document.getElementById("resumo-alertas");
  try {
    const [vencimento, abaixo] = await Promise.all([
      api(`/api/alertas/vencimento?dias=${PRAZO_PADRAO}`),
      api("/api/alertas/estoque-minimo"),
    ]);
    const partes = [];
    if (vencimento.vencidos.length) {
      partes.push(`<a href="#alertas">${plural(vencimento.vencidos.length, "lote vencido", "lotes vencidos")}</a>`);
    }
    if (vencimento.a_vencer.length) {
      partes.push(`<a href="#alertas">${plural(vencimento.a_vencer.length, "lote vence", "lotes vencem")} nos próximos ${PRAZO_PADRAO} dias</a>`);
    }
    if (abaixo.length) {
      partes.push(`<a href="#alertas">${plural(abaixo.length, "produto está", "produtos estão")} abaixo do mínimo</a>`);
    }
    resumo.innerHTML = partes.length
      ? `Atenção: ${juntarComE(partes)}.`
      : "Nenhum alerta: todos os lotes estão no prazo e os produtos acima do mínimo.";
  } catch {
    resumo.textContent = ""; // o resumo é um atalho; o erro aparece na seção de alertas
  }
}

async function carregarEstoque() {
  const container = document.getElementById("lista-estoque");
  const resumoBusca = document.getElementById("resumo-busca");
  const busca = document.getElementById("busca").value.trim();
  const local = document.getElementById("filtro-local").value;

  const parametros = new URLSearchParams();
  if (busca) parametros.set("busca", busca);
  if (local) parametros.set("local", local);

  container.innerHTML = estado("Carregando estoque…");
  try {
    const produtos = await api(`/api/produtos?${parametros}`);
    container.innerHTML = desenharEstoque(produtos);
    const total = lotesPorId.size;
    resumoBusca.textContent = `${plural(total, "lote encontrado", "lotes encontrados")} em ${plural(produtos.length, "produto", "produtos")}.`;
  } catch (erro) {
    container.innerHTML = estado(erro.message, "erro");
    resumoBusca.textContent = "";
  }
}

function linhaDeLote(lote, produto) {
  const situacao = situacaoDoLote(lote);
  return `
    <li class="lote" data-lote="${lote.id}">
      <span class="tarja ${situacao.classe}" aria-hidden="true"></span>
      <span class="lote-cod"><span class="rot">Lote </span>${esc(lote.lote)}</span>
      <span class="lote-local"><span class="rot">Local: </span>${esc(formatarLocal(lote.local))}</span>
      <span class="lote-validade"><span class="rot">Validade: </span>${formatarData(lote.validade)}</span>
      <span class="lote-status">${pilula(situacao)}</span>
      <span class="lote-qtd"><span class="rot visualmente-oculto">Quantidade: </span>${lote.quantidade}</span>
      <button type="button" class="botao botao-contorno botao-pequeno" data-movimentar="${lote.id}">
        Movimentar<span class="visualmente-oculto"> lote ${esc(lote.lote)} de ${esc(produto.nome)}</span>
      </button>
    </li>`;
}

function desenharEstoque(produtos) {
  lotesPorId.clear();
  const blocos = [];
  for (const produto of produtos) {
    for (const lote of produto.lotes) lotesPorId.set(lote.id, { ...lote, produto });
    blocos.push(`
      <article class="produto">
        <div class="produto-cab">
          <div>
            <h2>${esc(produto.nome)}</h2>
            <p class="produto-meta"><span>${esc(produto.codigo)}</span><span>${esc(produto.categoria)}</span></p>
          </div>
          ${blocoMinimo(produto)}
        </div>
        <ul class="lotes" aria-label="Lotes de ${esc(produto.nome)}">
          ${produto.lotes.map((lote) => linhaDeLote(lote, produto)).join("")}
        </ul>
      </article>`);
  }

  if (blocos.length === 0) {
    return estado("Nenhum produto encontrado. Confira a busca ou escolha outro local.");
  }
  const cabecalho = `
    <div class="cabecalho-colunas" aria-hidden="true">
      <span></span><span>Lote</span><span>Local</span><span>Validade</span><span>Situação</span><span>Quantidade</span><span></span>
    </div>`;
  return cabecalho + blocos.join("");
}

// =========================================================
// Alertas
// =========================================================

async function carregarVencimento() {
  const container = document.getElementById("lista-vencimento");
  const diasTexto = document.getElementById("dias").value.trim();
  const dias = Number(diasTexto);
  if (diasTexto === "" || !Number.isInteger(dias) || dias < 1 || dias > 3650) {
    container.innerHTML = estado("O prazo deve ser um número inteiro de dias entre 1 e 3650.", "erro");
    return;
  }

  container.innerHTML = estado("Carregando alertas de vencimento…");
  try {
    const alertas = await api(`/api/alertas/vencimento?dias=${dias}`);
    const itens = [...alertas.vencidos, ...alertas.a_vencer];
    if (itens.length === 0) {
      container.innerHTML = estado(`Nenhum lote vencido ou vencendo nos próximos ${dias} dias.`);
      return;
    }
    container.innerHTML = `
      <ul class="lista-lotes lotes" aria-label="Lotes vencidos ou vencendo em até ${dias} dias">
        ${itens.map((lote) => {
          const situacao = situacaoDoLote(lote, dias); // usa o prazo escolhido na tela
          return `
            <li class="lote">
              <span class="tarja ${situacao.classe}" aria-hidden="true"></span>
              <span class="lote-produto">${esc(lote.produto_nome)}<small>${esc(lote.produto_codigo)}</small></span>
              <span class="lote-cod"><span class="rot">Lote </span>${esc(lote.lote)}</span>
              <span class="lote-local"><span class="rot">Local: </span>${esc(formatarLocal(lote.local))}</span>
              <span class="lote-validade"><span class="rot">Validade: </span>${formatarData(lote.validade)}</span>
              <span class="lote-status">${pilula(situacao)}</span>
              <span class="lote-qtd"><span class="rot visualmente-oculto">Quantidade: </span>${lote.quantidade}</span>
            </li>`;
        }).join("")}
      </ul>`;
  } catch (erro) {
    container.innerHTML = estado(erro.message, "erro");
  }
}

async function carregarEstoqueMinimo() {
  const container = document.getElementById("lista-minimo");
  container.innerHTML = estado("Carregando produtos abaixo do mínimo…");
  try {
    const produtos = await api("/api/alertas/estoque-minimo");
    if (produtos.length === 0) {
      container.innerHTML = estado("Todos os produtos estão com saldo igual ou acima do mínimo.");
      return;
    }
    container.innerHTML = `
      <div class="produto lista-minimo">
        ${produtos.map((p) => `
          <div class="produto-cab">
            <div>
              <h3>${esc(p.nome)}</h3>
              <p class="produto-meta"><span>${esc(p.codigo)}</span></p>
            </div>
            ${blocoMinimo(p)}
          </div>`).join("")}
      </div>`;
  } catch (erro) {
    container.innerHTML = estado(erro.message, "erro");
  }
}

// =========================================================
// Histórico
// =========================================================

async function carregarHistorico() {
  const container = document.getElementById("lista-historico");
  container.innerHTML = estado("Carregando histórico…");
  try {
    const movimentacoes = await api("/api/movimentacoes?limite=100");
    if (movimentacoes.length === 0) {
      container.innerHTML = estado("Nenhuma movimentação registrada ainda.");
      return;
    }
    container.innerHTML = `
      <table class="tabela-responsiva">
        <caption class="visualmente-oculto">Histórico de movimentações</caption>
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">Tipo</th>
            <th scope="col">Produto</th>
            <th scope="col">Lote</th>
            <th scope="col">Local</th>
            <th scope="col" class="numero">Quantidade</th>
            <th scope="col">Observação</th>
          </tr>
        </thead>
        <tbody>
          ${movimentacoes.map((m) => {
            const entrada = m.tipo === "ENTRADA";
            const tipo = entrada
              ? { classe: "entrada", icone: "▲", texto: "Entrada" }
              : { classe: "saida", icone: "▼", texto: "Saída" };
            return `
              <tr>
                <td data-rotulo="Data">${formatarDataHora(m.data)}</td>
                <td data-rotulo="Tipo">${pilula(tipo)}</td>
                <td data-rotulo="Produto">${esc(m.produto_nome)}</td>
                <td data-rotulo="Lote">${esc(m.lote)}</td>
                <td data-rotulo="Local">${esc(formatarLocal(m.local))}</td>
                <td data-rotulo="Quantidade" class="numero">${entrada ? "+" : "−"}${m.quantidade}</td>
                <td data-rotulo="Observação">${esc(m.observacao) || '<span class="texto-suave">Sem observação</span>'}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>`;
  } catch (erro) {
    container.innerHTML = estado(erro.message, "erro");
  }
}

// =========================================================
// Diálogo de movimentação
// =========================================================

const dialogo = document.getElementById("dialogo-movimentacao");
const formMovimentacao = document.getElementById("form-movimentacao");
const erroMovimentacao = document.getElementById("erro-movimentacao");
const previa = document.getElementById("previa");
let loteSelecionado = null;

function abrirDialogo(loteId) {
  loteSelecionado = lotesPorId.get(loteId);
  formMovimentacao.reset();
  erroMovimentacao.textContent = "";
  previa.textContent = "";
  document.getElementById("info-lote").innerHTML =
    `${esc(loteSelecionado.produto.nome)}, lote <strong>${esc(loteSelecionado.lote)}</strong> ` +
    `em ${esc(formatarLocal(loteSelecionado.local))}. Saldo atual: <strong>${loteSelecionado.quantidade}</strong>.`;
  dialogo.showModal(); // modal nativo: prende o foco e fecha com Esc
  formMovimentacao.querySelector('input[name="tipo"]').focus();
}

/** Mesmas regras do back-end, para avisar antes de enviar. Retorna a mensagem de erro ou "". */
function validarMovimentacao(tipo, quantidadeTexto) {
  if (!tipo) return "Informe o tipo da movimentação: entrada ou saída.";
  const quantidade = Number(quantidadeTexto);
  if (quantidadeTexto.trim() === "" || !Number.isInteger(quantidade) || quantidade <= 0) {
    return "A quantidade deve ser um número inteiro maior que zero.";
  }
  if (tipo === "SAIDA" && quantidade > loteSelecionado.quantidade) {
    return `Saldo insuficiente: disponível ${loteSelecionado.quantidade}, solicitado ${quantidade}.`;
  }
  return "";
}

/** Mostra como o saldo vai ficar, enquanto a pessoa preenche. */
function atualizarPrevia() {
  const dados = new FormData(formMovimentacao);
  const tipo = dados.get("tipo");
  const quantidade = Number(dados.get("quantidade"));
  erroMovimentacao.textContent = "";
  if (!tipo || !Number.isInteger(quantidade) || quantidade <= 0) {
    previa.textContent = "";
    return;
  }
  const saldo = loteSelecionado.quantidade;
  const depois = tipo === "ENTRADA" ? saldo + quantidade : saldo - quantidade;
  previa.classList.toggle("insuficiente", depois < 0);
  previa.innerHTML = depois < 0
    ? `Saldo insuficiente: só há <strong>${saldo}</strong> no lote.`
    : `Saldo depois do registro: <strong>${depois}</strong>.`;
}

async function enviarMovimentacao(evento) {
  evento.preventDefault();
  const dados = new FormData(formMovimentacao);
  const tipo = dados.get("tipo");
  const quantidadeTexto = dados.get("quantidade");

  const mensagem = validarMovimentacao(tipo, quantidadeTexto);
  if (mensagem) {
    erroMovimentacao.textContent = mensagem;
    return;
  }

  const botao = formMovimentacao.querySelector('button[type="submit"]');
  botao.disabled = true;
  try {
    const movimentacao = await api("/api/movimentacoes", {
      method: "POST",
      body: JSON.stringify({
        lote_id: loteSelecionado.id,
        tipo,
        quantidade: Number(quantidadeTexto),
        observacao: dados.get("observacao"),
      }),
    });
    dialogo.close();
    const acao = tipo === "ENTRADA" ? "Entrada" : "Saída";
    mostrarAviso(
      `${acao} de ${movimentacao.quantidade} registrada no lote ${movimentacao.lote}. ` +
      `Novo saldo: ${movimentacao.saldo_atual_lote}.`
    );
    await recarregarTudo();
    // A lista foi redesenhada: destaca o lote alterado e devolve o foco ao botão dele.
    document.querySelector(`[data-lote="${movimentacao.lote_id}"]`)?.classList.add("atualizado");
    document.querySelector(`[data-movimentar="${movimentacao.lote_id}"]`)?.focus();
  } catch (erro) {
    erroMovimentacao.textContent = erro.message; // sempre mostra a mensagem da API
  } finally {
    botao.disabled = false;
  }
}

// =========================================================
// Inicialização
// =========================================================

async function recarregarTudo() {
  await Promise.all([
    carregarEstoque(),
    carregarResumo(),
    carregarVencimento(),
    carregarEstoqueMinimo(),
    carregarHistorico(),
  ]);
}

let esperaBusca;
document.getElementById("busca").addEventListener("input", () => {
  clearTimeout(esperaBusca);
  esperaBusca = setTimeout(carregarEstoque, 300); // espera o usuário parar de digitar
});
document.getElementById("filtro-local").addEventListener("change", carregarEstoque);
document.getElementById("form-filtros").addEventListener("submit", (evento) => {
  evento.preventDefault();
  carregarEstoque();
});
document.getElementById("form-vencimento").addEventListener("submit", (evento) => {
  evento.preventDefault();
  carregarVencimento();
});

document.getElementById("lista-estoque").addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-movimentar]");
  if (botao) abrirDialogo(Number(botao.dataset.movimentar));
});

formMovimentacao.addEventListener("submit", enviarMovimentacao);
formMovimentacao.addEventListener("input", atualizarPrevia);
document.getElementById("cancelar-movimentacao").addEventListener("click", () => dialogo.close());

window.addEventListener("hashchange", () => mostrarSecao(true));
mostrarSecao(false);
carregarLocais();
recarregarTudo();
