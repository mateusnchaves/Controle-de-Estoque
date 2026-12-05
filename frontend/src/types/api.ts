// Tipos das respostas da API (espelham os DTOs do back-end).

export type LocalEstoque = "CENTRAL" | "FRACIONADOS" | "CONTROLADOS" | "VOLUMOSOS";
export type TipoMovimentacao = "ENTRADA" | "SAIDA";
export type Papel = "OPERADOR" | "CONSULTA";

export interface Lote {
  id: number;
  codigo: string;
  validade: string; // AAAA-MM-DD
  local: LocalEstoque;
  quantidade: number;
  diasParaVencer: number; // negativo = vencido
}

export interface Produto {
  id: number;
  codigo: string;
  nome: string;
  categoria: string;
  estoqueMinimo: number;
  saldoTotal: number; // soma de todos os locais
  lotes: Lote[];
}

export interface Movimentacao {
  id: number;
  loteId: number;
  loteCodigo: string;
  local: LocalEstoque;
  produtoCodigo: string;
  produtoNome: string;
  tipo: TipoMovimentacao;
  quantidade: number;
  dataHora: string; // ISO 8601 em UTC
  observacao: string;
  usuario: string;
  saldoAtualLote: number;
}

export interface NovaMovimentacao {
  loteId: number;
  tipo: TipoMovimentacao;
  quantidade: number;
  observacao: string;
}

export interface Pagina<T> {
  itens: T[];
  total: number;
  pagina: number;
  tamanho: number;
  totalPaginas: number;
}

export interface LoteEmAlerta {
  id: number;
  codigo: string;
  validade: string;
  local: LocalEstoque;
  quantidade: number;
  produtoCodigo: string;
  produtoNome: string;
  diasParaVencer: number;
}

export interface AlertasDeVencimento {
  dataBase: string;
  dias: number;
  vencidos: LoteEmAlerta[];
  aVencer: LoteEmAlerta[];
}

export interface ProdutoAbaixoDoMinimo {
  id: number;
  codigo: string;
  nome: string;
  estoqueMinimo: number;
  saldoTotal: number;
  falta: number;
}

export interface Indicadores {
  unidadesEmEstoque: number;
  produtos: number;
  lotesComSaldo: number;
  locais: number;
  lotesVencidos: number;
  lotesVencendo: number;
  prazoVencimentoDias: number;
  produtosAbaixoDoMinimo: number;
  saidasUltimos30Dias: number;
}

export interface Usuario {
  login: string;
  nome: string;
  papel: Papel;
}

export interface Sessao {
  token: string;
  tipo: string;
  expiraEm: string;
  usuario: Usuario;
}

export interface FiltroHistorico {
  busca?: string;
  tipo?: TipoMovimentacao | "";
  de?: string;
  ate?: string;
  pagina: number;
  tamanho: number;
}
