// Front-end em JavaScript puro: busca dados na API e monta a tela.

const MENSAGEM_GENERICA = "Não foi possível falar com o servidor. Tente novamente.";
const PRAZO_PADRAO = 90; // dias; o mesmo padrão da API de alertas

// =========================================================
// Utilitários
// =========================================================

// Sessão: o token fica no sessionStorage (some ao fechar a aba).
const CHAVE_TOKEN = "estoque.token";
const sessao = { token: sessionStorage.getItem(CHAVE_TOKEN), usuario: null };

function podeMovimentar() {
  return sessao.usuario?.papel === "operador";
}

/** Chama a API e devolve o JSON. Em caso de erro, lança a mensagem que veio da API. */
async function api(caminho, opcoes = {}) {
  const cabecalhos = { "Content-Type": "application/json" };
  if (sessao.token) cabecalhos.Authorization = `Bearer ${sessao.token}`;
  let resposta;
  try {
    resposta = await fetch(caminho, { ...opcoes, headers: cabecalhos });
  } catch {
    throw new Error(MENSAGEM_GENERICA);
  }
  const corpo = await resposta.json().catch(() => null);
  if (resposta.status === 401 && caminho !== "/api/auth/login") {
    // token ausente, expirado ou inválido: volta para o login explicando o motivo
    encerrarSessao(corpo?.erro || "Faça login para continuar.");
  }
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
  aviso.className = texto ? `aviso ${tipo}` : "aviso";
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
  const logado = Boolean(sessao.usuario);
  document.querySelector(".topo nav").hidden = !logado;
  document.getElementById("usuario-topo").hidden = !logado;
  document.getElementById("secao-login").hidden = logado;
  if (!logado) {
    for (const id of SECOES) document.getElementById(`secao-${id}`).hidden = true;
    if (moverFoco) document.getElementById("titulo-login").focus();
    return;
  }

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
  select.length = 1; // mantém só "Todos os locais" (evita duplicar ao entrar de novo)
  try {
    for (const local of await api("/api/locais")) {
      select.add(new Option(formatarLocal(local), local));
    }
  } catch (erro) {
    mostrarAviso(erro.message, "erro");
  }
}

async function carregarIndicadores() {
  const area = document.getElementById("indicadores");
  try {
    const i = await api("/api/indicadores");
    // Cada indicador: número, rótulo e, quando pede atenção, o tom e o link para os alertas.
    const itens = [
      { numero: i.unidades_em_estoque.toLocaleString("pt-BR"), rotulo: "unidades em estoque" },
      { numero: i.lotes_com_saldo, rotulo: `lotes com saldo em ${plural(i.locais, "local", "locais")}` },
      { numero: i.lotes_vencidos, rotulo: i.lotes_vencidos === 1 ? "lote vencido" : "lotes vencidos", tom: "vencido" },
      { numero: i.lotes_vencendo, rotulo: `${i.lotes_vencendo === 1 ? "lote vence" : "lotes vencem"} em ${i.prazo_vencimento_dias} dias`, tom: "vencendo" },
      { numero: i.produtos_abaixo_do_minimo, rotulo: `${i.produtos_abaixo_do_minimo === 1 ? "produto" : "produtos"} abaixo do mínimo`, tom: "vencido" },
      { numero: i.saidas_ultimos_30_dias, rotulo: "unidades saíram nos últimos 30 dias" },
    ];
    area.innerHTML = `
      <ul class="indicadores">
        ${itens.map((item) => {
          const alerta = item.tom && item.numero > 0;
          const conteudo = `<strong>${item.numero}</strong><span>${esc(item.rotulo)}</span>`;
          return `<li class="${alerta ? `alerta ${item.tom}` : ""}">${
            alerta ? `<a href="#alertas">${conteudo}</a>` : `<div>${conteudo}</div>`
          }</li>`;
        }).join("")}
      </ul>`;
  } catch {
    area.innerHTML = ""; // os indicadores são um resumo; os erros aparecem nas listas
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

/** Local e validade juntos: viram colunas no computador e uma linha só no card do celular. */
function detalhesDoLote(lote) {
  return `
    <span class="lote-detalhes">
      <span class="lote-local"><span class="rot">Local: </span>${esc(formatarLocal(lote.local))}</span>
      <span class="lote-validade"><span class="rot">Validade: </span>${formatarData(lote.validade)}</span>
    </span>`;
}

function linhaDeLote(lote, produto) {
  const situacao = situacaoDoLote(lote);
  return `
    <li class="lote" data-lote="${lote.id}">
      <span class="tarja ${situacao.classe}" aria-hidden="true"></span>
      <span class="lote-cod"><span class="rot">Lote </span>${esc(lote.lote)}</span>
      ${detalhesDoLote(lote)}
      <span class="lote-status">${pilula(situacao)}</span>
      <span class="lote-qtd"><span class="visualmente-oculto">Quantidade: </span>${lote.quantidade}</span>
      ${podeMovimentar() ? `
      <button type="button" class="botao botao-contorno botao-pequeno" data-movimentar="${lote.id}">
        Movimentar<span class="visualmente-oculto"> lote ${esc(lote.lote)} de ${esc(produto.nome)}</span>
      </button>` : ""}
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
              ${detalhesDoLote(lote)}
              <span class="lote-status">${pilula(situacao)}</span>
              <span class="lote-qtd"><span class="visualmente-oculto">Quantidade: </span>${lote.quantidade}</span>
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

const POR_PAGINA = 20;
let historicoCarregado = 0; // quantas movimentações já estão na tela

function filtrosDoHistorico() {
  const dados = new FormData(document.getElementById("form-historico"));
  const filtros = new URLSearchParams();
  for (const campo of ["busca", "tipo", "de", "ate"]) {
    const valor = String(dados.get(campo) || "").trim();
    if (valor) filtros.set(campo, valor);
  }
  return filtros;
}

function linhaDoHistorico(m) {
  const entrada = m.tipo === "ENTRADA";
  const tipo = entrada
    ? { classe: "entrada", icone: "▲", texto: "Entrada" }
    : { classe: "saida", icone: "▼", texto: "Saída" };
  return `
    <tr>
      <td class="h-data">${formatarDataHora(m.data)}</td>
      <td class="h-tipo">${pilula(tipo)}</td>
      <td class="h-produto">${esc(m.produto_nome)}<small>Lote ${esc(m.lote)} em ${esc(formatarLocal(m.local))}</small></td>
      <td class="h-qtd numero">${entrada ? "+" : "−"}${m.quantidade}</td>
      <td class="h-obs">${esc(m.observacao) || '<span class="texto-suave">Sem observação</span>'}<small>por ${esc(m.usuario)}</small></td>
    </tr>`;
}

/** Carrega a primeira página (recomeçar = true) ou a próxima ("Carregar mais"). */
async function carregarHistorico(recomecar = true) {
  const container = document.getElementById("lista-historico");
  const resumo = document.getElementById("resumo-historico");
  const botaoMais = document.getElementById("carregar-mais");
  const filtros = filtrosDoHistorico();

  // Mesma regra do back-end, avisada antes de enviar.
  if (filtros.get("de") && filtros.get("ate") && filtros.get("de") > filtros.get("ate")) {
    container.innerHTML = estado("A data inicial deve ser anterior ou igual à data final.", "erro");
    resumo.textContent = "";
    botaoMais.hidden = true;
    return;
  }

  if (recomecar) {
    historicoCarregado = 0;
    container.innerHTML = estado("Carregando histórico…");
  }
  filtros.set("limite", POR_PAGINA);
  filtros.set("deslocamento", historicoCarregado);
  botaoMais.disabled = true;

  try {
    const pagina = await api(`/api/movimentacoes?${filtros}`);
    if (pagina.total === 0) {
      container.innerHTML = estado("Nenhuma movimentação encontrada com esses filtros.");
      resumo.textContent = "";
      botaoMais.hidden = true;
      return;
    }
    const linhas = pagina.itens.map(linhaDoHistorico).join("");
    if (recomecar) {
      container.innerHTML = `
        <table class="tabela-historico">
          <caption class="visualmente-oculto">Histórico de movimentações</caption>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Tipo</th>
              <th scope="col">Produto e lote</th>
              <th scope="col" class="numero">Quantidade</th>
              <th scope="col">Observação</th>
            </tr>
          </thead>
          <tbody>${linhas}</tbody>
        </table>`;
    } else {
      container.querySelector("tbody").insertAdjacentHTML("beforeend", linhas);
    }
    historicoCarregado += pagina.itens.length;
    resumo.textContent = `Mostrando ${historicoCarregado} de ${plural(pagina.total, "movimentação", "movimentações")}.`;
    botaoMais.hidden = historicoCarregado >= pagina.total;
  } catch (erro) {
    if (recomecar) container.innerHTML = estado(erro.message, "erro");
    else mostrarAviso(erro.message, "erro");
  } finally {
    botaoMais.disabled = false;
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
    carregarIndicadores(),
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
const formHistorico = document.getElementById("form-historico");
let esperaHistorico;
formHistorico.addEventListener("input", (evento) => {
  clearTimeout(esperaHistorico);
  // texto: espera parar de digitar; listas e datas: aplica na hora
  esperaHistorico = setTimeout(() => carregarHistorico(), evento.target.type === "search" ? 300 : 0);
});
formHistorico.addEventListener("submit", (evento) => {
  evento.preventDefault();
  carregarHistorico();
});
formHistorico.addEventListener("reset", () => setTimeout(() => carregarHistorico(), 0));
document.getElementById("carregar-mais").addEventListener("click", () => carregarHistorico(false));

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

// =========================================================
// Login e sessão
// =========================================================

function mostrarUsuario() {
  document.getElementById("usuario-nome").textContent = sessao.usuario.nome;
  document.getElementById("usuario-papel").textContent =
    sessao.usuario.papel === "operador" ? "Operador" : "Consulta";
  document.getElementById("aviso-perfil").hidden = podeMovimentar();
}

/** Depois de um login válido: mostra o usuário e carrega os dados. */
async function entrar(usuario, token) {
  sessao.usuario = usuario;
  if (token) {
    sessao.token = token;
    sessionStorage.setItem(CHAVE_TOKEN, token);
  }
  mostrarUsuario();
  mostrarSecao(true);
  carregarLocais();
  await recarregarTudo();
}

function encerrarSessao(mensagem) {
  const estavaLogado = Boolean(sessao.usuario);
  sessao.token = null;
  sessao.usuario = null;
  sessionStorage.removeItem(CHAVE_TOKEN);
  if (dialogo.open) dialogo.close();
  mostrarSecao(true);
  if (estavaLogado || mensagem) mostrarAviso(mensagem || "Você saiu.", mensagem ? "erro" : "sucesso");
}

document.getElementById("form-login").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const form = evento.target;
  const erro = document.getElementById("erro-login");
  const dados = new FormData(form);
  const login = String(dados.get("login")).trim();
  const senha = String(dados.get("senha"));
  if (!login || !senha) {
    erro.textContent = !login ? "Informe o usuário." : "Informe a senha.";
    return;
  }
  const botao = form.querySelector('button[type="submit"]');
  botao.disabled = true;
  erro.textContent = "";
  try {
    const resposta = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ login, senha }),
    });
    form.reset();
    mostrarAviso(""); // limpa avisos da sessão anterior
    await entrar(resposta.usuario, resposta.token);
  } catch (falha) {
    erro.textContent = falha.message;
    form.querySelector("#login-senha").select();
  } finally {
    botao.disabled = false;
  }
});

document.getElementById("sair").addEventListener("click", () => encerrarSessao());

window.addEventListener("hashchange", () => mostrarSecao(true));

/** Ao abrir a página: se já existe um token desta aba, confere se ainda vale. */
async function iniciar() {
  if (!sessao.token) {
    mostrarSecao(false);
    return;
  }
  try {
    await entrar(await api("/api/auth/eu"));
  } catch {
    // api() já voltou para o login com a mensagem certa
  }
}

iniciar();
