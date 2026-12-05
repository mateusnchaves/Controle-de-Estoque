/** Títulos das colunas dos lotes, só no computador (no celular cada lote é um card com rótulos). */
export function CabecalhoColunas() {
  return (
    <div aria-hidden="true" className="cabecalho-lote">
      <span />
      <span>Lote</span>
      <span>Local</span>
      <span>Validade</span>
      <span>Situação</span>
      <span className="text-right">Quantidade</span>
      <span />
    </div>
  );
}
