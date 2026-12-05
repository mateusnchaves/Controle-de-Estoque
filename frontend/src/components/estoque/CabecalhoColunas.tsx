import { GRADE_LOTE } from "./LinhaLote";

/** Títulos das colunas, só no computador (no celular cada lote é um card com rótulos). */
export function CabecalhoColunas() {
  return (
    <div aria-hidden="true" className={`hidden pb-1.5 pr-5 text-[0.85rem] text-suave lg:grid lg:gap-x-3.5 ${GRADE_LOTE}`}>
      <span />
      <span className="pl-2">Lote</span>
      <span>Local</span>
      <span>Validade</span>
      <span>Situação</span>
      <span className="text-right">Quantidade</span>
      <span />
    </div>
  );
}
