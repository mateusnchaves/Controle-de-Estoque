import { Campo, CampoSelecao } from "@/components/ui/Campo";
import { formatarLocal } from "@/lib/formatos";
import type { LocalEstoque } from "@/types/api";

type Props = {
  busca: string;
  local: LocalEstoque | "";
  locais: LocalEstoque[];
  aoMudarBusca: (valor: string) => void;
  aoMudarLocal: (valor: LocalEstoque | "") => void;
};

export function FiltrosEstoque({ busca, local, locais, aoMudarBusca, aoMudarLocal }: Props) {
  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-3 flex flex-wrap gap-x-4 gap-y-3">
      <Campo
        className="min-w-0 flex-[1_1_320px]"
        rotulo="Buscar por nome, código ou lote"
        id="busca"
        type="search"
        autoComplete="off"
        placeholder="Ex.: dipirona, MED-002, AMX-A2402"
        value={busca}
        onChange={(e) => aoMudarBusca(e.target.value)}
      />
      <CampoSelecao
        className="min-w-0 flex-[1_1_100%] sm:flex-[0_1_220px]"
        rotulo="Local"
        id="local"
        value={local}
        onChange={(e) => aoMudarLocal(e.target.value as LocalEstoque | "")}
      >
        <option value="">Todos os locais</option>
        {locais.map((l) => (
          <option key={l} value={l}>
            {formatarLocal(l)}
          </option>
        ))}
      </CampoSelecao>
    </form>
  );
}
