// Toda a comunicação com o back-end passa por aqui: um lugar só para URL, token e erros.
// As chamadas usam caminhos relativos (/api/...); o next.config.ts encaminha para a API Java.

import type {
  AlertasDeVencimento,
  FiltroHistorico,
  Indicadores,
  LocalEstoque,
  Movimentacao,
  NovaMovimentacao,
  Pagina,
  Produto,
  ProdutoAbaixoDoMinimo,
  Sessao,
  Usuario,
} from "@/types/api";

const MENSAGEM_GENERICA = "Não foi possível falar com o servidor. Tente novamente.";
// Na publicação gratuita, a API "dorme" sem uso e leva cerca de 1 minuto para acordar.
const MENSAGEM_ACORDANDO = "O servidor está iniciando (pode levar até 1 minuto). Tente novamente em instantes.";
const CHAVE_TOKEN = "estoque.token";

/** Erro devolvido pela API, já com a mensagem em português que vem do back-end. */
export class ErroApi extends Error {
  constructor(
    mensagem: string,
    readonly status: number,
    readonly campos?: Record<string, string>,
  ) {
    super(mensagem);
  }
}

/** Token no sessionStorage: some quando a aba é fechada. */
export const tokenSalvo = {
  ler: () => sessionStorage.getItem(CHAVE_TOKEN),
  salvar: (token: string) => sessionStorage.setItem(CHAVE_TOKEN, token),
  limpar: () => sessionStorage.removeItem(CHAVE_TOKEN),
};

let aoPerderSessao: ((mensagem: string) => void) | null = null;

/** A sessão (lib/sessao.tsx) se registra aqui para voltar ao login quando a API responde 401. */
export function quandoPerderSessao(callback: (mensagem: string) => void) {
  aoPerderSessao = callback;
}

async function requisitar<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  const token = tokenSalvo.ler();
  let resposta: Response;
  try {
    resposta = await fetch(caminho, {
      ...opcoes,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new ErroApi(MENSAGEM_GENERICA, 0);
  }

  const corpo = await resposta.json().catch(() => null);
  if ([502, 503, 504].includes(resposta.status) && !corpo?.erro) {
    throw new ErroApi(MENSAGEM_ACORDANDO, resposta.status);
  }
  if (resposta.status === 401 && caminho !== "/api/auth/login") {
    tokenSalvo.limpar();
    aoPerderSessao?.(corpo?.erro ?? "Faça login para continuar.");
  }
  if (!resposta.ok) {
    throw new ErroApi(corpo?.erro ?? MENSAGEM_GENERICA, resposta.status, corpo?.campos);
  }
  return corpo as T;
}

/** Monta a query string ignorando valores vazios. */
function query(parametros: Record<string, string | number | undefined | null>) {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== null && String(valor).trim() !== "") {
      busca.set(chave, String(valor).trim());
    }
  }
  const texto = busca.toString();
  return texto ? `?${texto}` : "";
}

export const api = {
  entrar: (login: string, senha: string) =>
    requisitar<Sessao>("/api/auth/login", { method: "POST", body: JSON.stringify({ login, senha }) }),

  usuarioLogado: () => requisitar<Usuario>("/api/auth/eu"),

  produtos: (busca?: string, local?: LocalEstoque | "") =>
    requisitar<Produto[]>(`/api/produtos${query({ busca, local })}`),

  locais: () => requisitar<LocalEstoque[]>("/api/locais"),

  indicadores: () => requisitar<Indicadores>("/api/indicadores"),

  vencimento: (dias: number) => requisitar<AlertasDeVencimento>(`/api/alertas/vencimento${query({ dias })}`),

  estoqueMinimo: () => requisitar<ProdutoAbaixoDoMinimo[]>("/api/alertas/estoque-minimo"),

  historico: (filtro: FiltroHistorico) =>
    requisitar<Pagina<Movimentacao>>(`/api/movimentacoes${query({ ...filtro })}`),

  registrarMovimentacao: (dados: NovaMovimentacao) =>
    requisitar<Movimentacao>("/api/movimentacoes", { method: "POST", body: JSON.stringify(dados) }),
};
