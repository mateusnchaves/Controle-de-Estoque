import { Pilula } from "@/components/ui/Pilula";
import { formatarDataHora, formatarLocal } from "@/lib/formatos";
import type { Movimentacao } from "@/types/api";

/** Tabela no computador; abaixo de 768px cada linha vira um card de três linhas. */
export function TabelaHistorico({ itens }: { itens: Movimentacao[] }) {
  return (
    <table className="block w-full border-collapse md:table md:overflow-hidden md:rounded-xl md:border md:border-linha md:bg-superficie">
      <caption className="sr-only">Histórico de movimentações</caption>
      <thead className="hidden bg-[#f7fafa] text-left text-[0.85rem] text-suave md:table-header-group">
        <tr>
          <th scope="col" className="px-4 py-3 font-normal">Data</th>
          <th scope="col" className="px-4 py-3 font-normal">Tipo</th>
          <th scope="col" className="px-4 py-3 font-normal">Produto e lote</th>
          <th scope="col" className="px-4 py-3 text-right font-normal">Quantidade</th>
          <th scope="col" className="px-4 py-3 font-normal">Observação</th>
        </tr>
      </thead>
      <tbody className="block md:table-row-group">
        {itens.map((m) => {
          const entrada = m.tipo === "ENTRADA";
          return (
            <tr
              key={m.id}
              className="mb-2.5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 rounded-xl border border-linha bg-superficie px-4 py-3 [grid-template-areas:'tipo_data''produto_qtd''obs_obs'] md:mb-0 md:table-row md:rounded-none md:border-0 md:border-t md:p-0"
            >
              <td className="whitespace-nowrap text-right text-[0.9rem] text-suave [grid-area:data] md:px-4 md:py-3 md:text-left md:text-base">
                {formatarDataHora(m.dataHora)}
              </td>
              <td className="[grid-area:tipo] md:px-4 md:py-3">
                <Pilula
                  tom={entrada ? "entrada" : "saida"}
                  icone={entrada ? "▲" : "▼"}
                  texto={entrada ? "Entrada" : "Saída"}
                />
              </td>
              <td className="font-bold [grid-area:produto] md:px-4 md:py-3 md:font-normal">
                {m.produtoNome}
                <small className="block text-[0.85rem] font-normal text-suave">
                  Lote {m.loteCodigo} em {formatarLocal(m.local)}
                </small>
              </td>
              <td className="self-start text-right text-[1.05rem] font-bold tabular-nums [grid-area:qtd] md:self-auto md:px-4 md:py-3">
                {entrada ? "+" : "−"}
                {m.quantidade}
              </td>
              <td className="text-[0.94rem] text-suave [grid-area:obs] md:px-4 md:py-3 md:text-base md:text-tinta">
                {m.observacao || <span className="text-suave">Sem observação</span>}
                <small className="block text-[0.85rem] text-suave">por {m.usuario}</small>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
