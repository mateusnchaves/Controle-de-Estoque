import { LinhaLote } from "@/components/estoque/LinhaLote";
import type { LoteEmAlerta } from "@/types/api";

/** Lotes vencidos e vencendo, na mesma linha com tarja do estoque, com o produto na frente. */
export function ListaVencimento({ lotes, prazo }: { lotes: LoteEmAlerta[]; prazo: number }) {
  return (
    <ul
      aria-label={`Lotes vencidos ou vencendo em até ${prazo} dias`}
      className="m-0 list-none overflow-hidden rounded-xl border border-linha bg-superficie p-0"
    >
      {lotes.map((lote) => (
        <LinhaLote
          key={lote.id}
          {...lote}
          prazo={prazo}
          produto={{ nome: lote.produtoNome, codigo: lote.produtoCodigo }}
        />
      ))}
    </ul>
  );
}
