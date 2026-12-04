// Front-end em JavaScript puro: busca dados na API e monta a tela.

const MENSAGEM_GENERICA = "Não foi possível falar com o servidor. Tente novamente.";

// ---------- Utilitários ----------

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

/** Mostra uma mensagem no topo. A área é uma região aria-live, lida por leitores de tela. */
function mostrarAviso(texto, tipo = "sucesso") {
  const aviso = document.getElementById("aviso");
  aviso.className = `aviso ${tipo}`;
  aviso.textContent = texto;
}

function estado(texto, tipo = "") {
  return `<p class="estado ${tipo}">${esc(texto)}</p>`;
}

// ---------- Estoque ----------

const lotesPorId = new Map(); // usado pelo diálogo para saber o saldo do lote

async function carregarLocais() {
  const select = document.getElementById("filtro-local");
  try {
    const locais = await api("/api/locais");
    for (const local of locais) {
      select.add(new Option(local, local));
    }
  } catch (erro) {
    mostrarAviso(erro.message, "erro");
  }
}

async function carregarEstoque() {
  const container = document.getElementById("lista-estoque");
  const busca = document.getElementById("busca").value.trim();
  const local = document.getElementById("filtro-local").value;

  const parametros = new URLSearchParams();
  if (busca) parametros.set("busca", busca);
  if (local) parametros.set("local", local);

  const resumo = document.getElementById("resumo-estoque");
  container.innerHTML = estado("Carregando estoque…");
  try {
    const produtos = await api(`/api/produtos?${parametros}`);
    container.innerHTML = desenharEstoque(produtos);
    const total = lotesPorId.size;
    resumo.textContent = `${total} ${total === 1 ? "lote encontrado" : "lotes encontrados"}.`;
  } catch (erro) {
    container.innerHTML = estado(erro.message, "erro");
    resumo.textContent = "";
  }
}

function desenharEstoque(produtos) {
  lotesPorId.clear();
  const linhas = [];
  for (const produto of produtos) {
    for (const lote of produto.lotes) {
      lotesPorId.set(lote.id, { ...lote, produto });
      linhas.push(`
        <tr>
          <td data-rotulo="Código">${esc(produto.codigo)}</td>
          <td data-rotulo="Produto"><div>${esc(produto.nome)}<br><span class="texto-suave">${esc(produto.categoria)}</span></div></td>
          <td data-rotulo="Lote">${esc(lote.lote)}</td>
          <td data-rotulo="Validade">${formatarData(lote.validade)}</td>
          <td data-rotulo="Local">${esc(lote.local)}</td>
          <td data-rotulo="Quantidade" class="numero">${lote.quantidade}</td>
          <td data-rotulo="Ações">
            <button type="button" class="botao pequeno" data-movimentar="${lote.id}">
              Movimentar<span class="visualmente-oculto"> lote ${esc(lote.lote)}</span>
            </button>
          </td>
        </tr>`);
    }
  }

  if (linhas.length === 0) {
    return estado("Nenhum produto encontrado para essa busca.");
  }

  return `
    <table class="tabela-responsiva">
      <caption class="visualmente-oculto">Produtos e lotes em estoque</caption>
      <thead>
        <tr>
          <th scope="col">Código</th>
          <th scope="col">Produto</th>
          <th scope="col">Lote</th>
          <th scope="col">Validade</th>
          <th scope="col">Local</th>
          <th scope="col" class="numero">Quantidade</th>
          <th scope="col"><span class="visualmente-oculto">Ações</span></th>
        </tr>
      </thead>
      <tbody>${linhas.join("")}</tbody>
    </table>`;
}

// ---------- Alertas ----------

/** Etiqueta com ícone + texto: o status não depende só da cor. */
function etiqueta(texto, tipo) {
  const icones = { perigo: "⛔", atencao: "⚠️", ok: "✔", entrada: "▲", saida: "▼" };
  return `<span class="etiqueta ${tipo}"><span aria-hidden="true">${icones[tipo]}</span> ${esc(texto)}</span>`;
}

function textoPrazo(dias) {
  if (dias < 0) return `Vencido há ${-dias} ${-dias === 1 ? "dia" : "dias"}`;
  if (dias === 0) return "Vence hoje";
  return `Vence em ${dias} ${dias === 1 ? "dia" : "dias"}`;
}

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
      <table class="tabela-responsiva">
        <caption class="visualmente-oculto">Lotes vencidos ou vencendo em até ${dias} dias</caption>
        <thead>
          <tr>
            <th scope="col">Situação</th>
            <th scope="col">Produto</th>
            <th scope="col">Lote</th>
            <th scope="col">Validade</th>
            <th scope="col">Local</th>
            <th scope="col" class="numero">Quantidade</th>
          </tr>
        </thead>
        <tbody>
          ${itens.map((lote) => `
            <tr class="${lote.dias_para_vencer < 0 ? "linha-perigo" : ""}">
              <td data-rotulo="Situação">${etiqueta(textoPrazo(lote.dias_para_vencer), lote.dias_para_vencer < 0 ? "perigo" : "atencao")}</td>
              <td data-rotulo="Produto"><div>${esc(lote.produto_nome)} <span class="texto-suave">(${esc(lote.produto_codigo)})</span></div></td>
              <td data-rotulo="Lote">${esc(lote.lote)}</td>
              <td data-rotulo="Validade">${formatarData(lote.validade)}</td>
              <td data-rotulo="Local">${esc(lote.local)}</td>
              <td data-rotulo="Quantidade" class="numero">${lote.quantidade}</td>
            </tr>`).join("")}
        </tbody>
      </table>`;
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
      <table class="tabela-responsiva">
        <caption class="visualmente-oculto">Produtos abaixo do estoque mínimo</caption>
        <thead>
          <tr>
            <th scope="col">Situação</th>
            <th scope="col">Produto</th>
            <th scope="col" class="numero">Saldo total</th>
            <th scope="col" class="numero">Mínimo</th>
            <th scope="col" class="numero">Falta</th>
          </tr>
        </thead>
        <tbody>
          ${produtos.map((p) => `
            <tr>
              <td data-rotulo="Situação">${etiqueta("Abaixo do mínimo", "atencao")}</td>
              <td data-rotulo="Produto"><div>${esc(p.nome)} <span class="texto-suave">(${esc(p.codigo)})</span></div></td>
              <td data-rotulo="Saldo total" class="numero">${p.saldo_total}</td>
              <td data-rotulo="Mínimo" class="numero">${p.estoque_minimo}</td>
              <td data-rotulo="Falta" class="numero"><strong>${p.falta}</strong></td>
            </tr>`).join("")}
        </tbody>
      </table>`;
  } catch (erro) {
    container.innerHTML = estado(erro.message, "erro");
  }
}

// ---------- Histórico ----------

function formatarDataHora(isoUtc) {
  return new Date(isoUtc).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
}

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
          ${movimentacoes.map((m) => `
            <tr>
              <td data-rotulo="Data">${formatarDataHora(m.data)}</td>
              <td data-rotulo="Tipo">${m.tipo === "ENTRADA" ? etiqueta("Entrada", "entrada") : etiqueta("Saída", "saida")}</td>
              <td data-rotulo="Produto">${esc(m.produto_nome)}</td>
              <td data-rotulo="Lote">${esc(m.lote)}</td>
              <td data-rotulo="Local">${esc(m.local)}</td>
              <td data-rotulo="Quantidade" class="numero">${m.tipo === "ENTRADA" ? "+" : "−"}${m.quantidade}</td>
              <td data-rotulo="Observação">${esc(m.observacao) || '<span class="texto-suave">—</span>'}</td>
            </tr>`).join("")}
        </tbody>
      </table>`;
  } catch (erro) {
    container.innerHTML = estado(erro.message, "erro");
  }
}

// ---------- Diálogo de movimentação ----------

const dialogo = document.getElementById("dialogo-movimentacao");
const formMovimentacao = document.getElementById("form-movimentacao");
const erroMovimentacao = document.getElementById("erro-movimentacao");
let loteSelecionado = null;

function abrirDialogo(loteId) {
  loteSelecionado = lotesPorId.get(loteId);
  formMovimentacao.reset();
  erroMovimentacao.textContent = "";
  document.getElementById("info-lote").textContent =
    `${loteSelecionado.produto.nome} — lote ${loteSelecionado.lote} (${loteSelecionado.local}). ` +
    `Saldo atual: ${loteSelecionado.quantidade}.`;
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
    // A tabela foi redesenhada: devolve o foco ao botão do mesmo lote.
    document.querySelector(`[data-movimentar="${movimentacao.lote_id}"]`)?.focus();
  } catch (erro) {
    erroMovimentacao.textContent = erro.message; // sempre mostra a mensagem da API
  } finally {
    botao.disabled = false;
  }
}

// ---------- Inicialização ----------

async function recarregarTudo() {
  await Promise.all([
    carregarEstoque(),
    carregarVencimento(),
    carregarEstoqueMinimo(),
    carregarHistorico(),
  ]);
}

document.getElementById("form-vencimento").addEventListener("submit", (evento) => {
  evento.preventDefault();
  carregarVencimento();
});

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

document.getElementById("lista-estoque").addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-movimentar]");
  if (botao) abrirDialogo(Number(botao.dataset.movimentar));
});

formMovimentacao.addEventListener("submit", enviarMovimentacao);
document.getElementById("cancelar-movimentacao").addEventListener("click", () => dialogo.close());

carregarLocais();
recarregarTudo();
