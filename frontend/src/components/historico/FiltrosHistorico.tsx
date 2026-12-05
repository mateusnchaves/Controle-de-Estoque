import { Botao } from "@/components/ui/Botao";
import { Campo, CampoSelecao } from "@/components/ui/Campo";
import type { TipoMovimentacao } from "@/types/api";

export type ValoresFiltro = { busca: string; tipo: TipoMovimentacao | ""; de: string; ate: string };

export const FILTRO_VAZIO: ValoresFiltro = { busca: "", tipo: "", de: "", ate: "" };

type Props = { valores: ValoresFiltro; aoMudar: (valores: ValoresFiltro) => void };

export function FiltrosHistorico({ valores, aoMudar }: Props) {
  const mudar = (campo: keyof ValoresFiltro) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    aoMudar({ ...valores, [campo]: e.target.value });

  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-3 flex flex-wrap gap-x-4 gap-y-3">
      <Campo
        className="min-w-0 flex-[1_1_100%] md:flex-[1_1_240px]"
        rotulo="Produto ou lote"
        id="historico-busca"
        type="search"
        autoComplete="off"
        placeholder="Ex.: dipirona, PAR-C2312"
        value={valores.busca}
        onChange={mudar("busca")}
      />
      <CampoSelecao
        className="min-w-0 flex-[1_1_100%] md:flex-[0_1_170px]"
        rotulo="Tipo"
        id="historico-tipo"
        value={valores.tipo}
        onChange={mudar("tipo")}
      >
        <option value="">Todos</option>
        <option value="ENTRADA">Só entradas</option>
        <option value="SAIDA">Só saídas</option>
      </CampoSelecao>
      <Campo
        className="min-w-0 flex-[1_1_calc(50%-8px)] md:flex-[0_1_170px]"
        rotulo="De"
        id="historico-de"
        type="date"
        value={valores.de}
        onChange={mudar("de")}
      />
      <Campo
        className="min-w-0 flex-[1_1_calc(50%-8px)] md:flex-[0_1_170px]"
        rotulo="Até"
        id="historico-ate"
        type="date"
        value={valores.ate}
        onChange={mudar("ate")}
      />
      <div className="flex-none self-end">
        <Botao variante="contorno" onClick={() => aoMudar(FILTRO_VAZIO)}>
          Limpar filtros
        </Botao>
      </div>
    </form>
  );
}
