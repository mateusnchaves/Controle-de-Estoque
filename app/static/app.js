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

function mostrarAviso(texto, tipo = "sucesso") {
  const aviso = document.getElementById("aviso");
  aviso.textContent = texto;
  aviso.className = `aviso ${tipo}`;
  aviso.hidden = false;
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

  container.innerHTML = estado("Carregando estoque…");
  try {
    const produtos = await api(`/api/produtos?${parametros}`);
    container.innerHTML = desenharEstoque(produtos);
  } catch (erro) {
    container.innerHTML = estado(erro.message, "erro");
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
          <td data-rotulo="Produto">${esc(produto.nome)}<br><span class="texto-suave">${esc(produto.categoria)}</span></td>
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
  } catch (erro) {
    erroMovimentacao.textContent = erro.message; // sempre mostra a mensagem da API
  } finally {
    botao.disabled = false;
  }
}

// ---------- Inicialização ----------

async function recarregarTudo() {
  await carregarEstoque();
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

document.getElementById("lista-estoque").addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-movimentar]");
  if (botao) abrirDialogo(Number(botao.dataset.movimentar));
});

formMovimentacao.addEventListener("submit", enviarMovimentacao);
document.getElementById("cancelar-movimentacao").addEventListener("click", () => dialogo.close());

carregarLocais();
recarregarTudo();
