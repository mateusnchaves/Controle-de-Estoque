import type { ReactNode } from "react";
import { Pilula } from "@/components/ui/Pilula";
import { Tarja } from "@/components/ui/Tarja";
import { formatarData, formatarLocal } from "@/lib/formatos";
import { situacaoDoLote } from "@/lib/situacao";
import type { LocalEstoque } from "@/types/api";

type Props = {
  codigo: string;
  local: LocalEstoque;
  validade: string;
  quantidade: number;
  diasParaVencer: number;
  /** Prazo usado para classificar "vencendo" (padrão: 90 dias). */
  prazo?: number;
  /** Nome e código do produto: usado na lista de alertas, onde os lotes não estão agrupados. */
  produto?: { nome: string; codigo: string };
  /** Botão de ação (ex.: Movimentar). */
  acao?: ReactNode;
  destacada?: boolean;
};

/**
 * Um lote com sua tarja de status. O layout (colunas no computador, card no celular)
 * fica nas classes .linha-lote do globals.css; aqui só a estrutura.
 */
export function LinhaLote({ codigo, local, validade, quantidade, diasParaVencer, prazo, produto, acao, destacada }: Props) {
  const situacao = situacaoDoLote({ quantidade, diasParaVencer }, prazo);
  const classes = ["linha-lote", produto && "linha-lote--com-produto", destacada && "destaque"];

  return (
    <li className={classes.filter(Boolean).join(" ")}>
      <span className="ll-tarja">
        <Tarja tom={situacao.tom} />
      </span>

      {produto && (
        <span className="ll-produto">
          {produto.nome}
          <small>{produto.codigo}</small>
        </span>
      )}

      <span className="ll-codigo">
        <span className="ll-rotulo">Lote </span>
        {codigo}
      </span>

      <span className="ll-detalhes">
        <span>
          <span className="ll-rotulo">Local: </span>
          {formatarLocal(local)}
        </span>
        <span>
          <span className="ll-rotulo">Validade: </span>
          {formatarData(validade)}
        </span>
      </span>

      <span className="ll-situacao">
        <Pilula {...situacao} />
      </span>

      <span className="ll-quantidade">
        <span className="sr-only">Quantidade: </span>
        {quantidade}
      </span>

      {!produto && <span className="ll-acao">{acao}</span>}
    </li>
  );
}
