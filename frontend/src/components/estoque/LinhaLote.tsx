import type { ReactNode } from "react";
import { Pilula } from "@/components/ui/Pilula";
import { Tarja } from "@/components/ui/Tarja";
import { formatarData, formatarLocal } from "@/lib/formatos";
import { situacaoDoLote } from "@/lib/situacao";
import type { LocalEstoque } from "@/types/api";

/**
 * Grade da linha do lote no computador. O cabeçalho de colunas usa a mesma grade para alinhar.
 * Abaixo de 1024px a linha vira um card: código e quantidade, local e validade, situação e ação.
 */
export const GRADE_LOTE =
  "lg:grid-cols-[6px_minmax(7.5rem,1fr)_minmax(7rem,1fr)_6.5rem_minmax(10.5rem,1.2fr)_3.5rem_7.5rem]";

export const GRADE_LOTE_COM_PRODUTO =
  "lg:grid-cols-[6px_minmax(10rem,1.6fr)_7.5rem_minmax(7rem,1fr)_6.5rem_minmax(10.5rem,1.2fr)_3.5rem]";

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

export function LinhaLote({ codigo, local, validade, quantidade, diasParaVencer, prazo, produto, acao, destacada }: Props) {
  const situacao = situacaoDoLote({ quantidade, diasParaVencer }, prazo);
  const celula = "lg:py-3";

  return (
    <li
      className={`grid grid-cols-[6px_minmax(0,1fr)_auto] gap-x-3.5 gap-y-1 border-t border-linha py-3 pr-4 first:border-t-0 lg:min-h-14 lg:items-center lg:py-0 lg:pr-5 ${
        produto
          ? `${GRADE_LOTE_COM_PRODUTO} [grid-template-areas:'tarja_produto_qtd''tarja_cod_cod''tarja_det_det''tarja_sit_sit']`
          : `${GRADE_LOTE} [grid-template-areas:'tarja_cod_qtd''tarja_det_det''tarja_sit_acao']`
      } lg:[grid-template-areas:none] ${destacada ? "destaque" : ""}`}
    >
      <span className="[grid-area:tarja] lg:[grid-area:auto] flex">
        <Tarja tom={situacao.tom} />
      </span>

      {produto && (
        <span className={`font-bold [grid-area:produto] lg:pl-2 lg:font-normal lg:[grid-area:auto] ${celula}`}>
          {produto.nome}
          <small className="block text-[0.85rem] font-normal text-suave">{produto.codigo}</small>
        </span>
      )}

      <span className={`[grid-area:cod] lg:[grid-area:auto] ${produto ? "" : "font-bold lg:pl-2"} ${celula}`}>
        <span className="text-suave lg:hidden">Lote </span>
        <span className={produto ? "lg:font-bold" : ""}>{codigo}</span>
      </span>

      <span className="flex flex-wrap gap-x-5 [grid-area:det] lg:contents">
        <span className={celula}>
          <span className="text-suave lg:hidden">Local: </span>
          {formatarLocal(local)}
        </span>
        <span className={celula}>
          <span className="text-suave lg:hidden">Validade: </span>
          {formatarData(validade)}
        </span>
      </span>

      <span className={`mt-1 self-center [grid-area:sit] lg:mt-0 lg:[grid-area:auto] ${celula}`}>
        <Pilula {...situacao} />
      </span>

      <span className={`text-right text-xl font-bold tabular-nums [grid-area:qtd] lg:[grid-area:auto] ${celula}`}>
        <span className="sr-only">Quantidade: </span>
        {quantidade}
      </span>

      {!produto && <span className="mt-1 justify-self-end [grid-area:acao] lg:mt-0 lg:[grid-area:auto]">{acao}</span>}
    </li>
  );
}
