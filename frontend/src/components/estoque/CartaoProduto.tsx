import type { ReactNode } from "react";
import { BarraMinimo } from "./BarraMinimo";

type Props = {
  nome: string;
  codigo: string;
  categoria?: string;
  saldoTotal: number;
  estoqueMinimo: number;
  /** Lotes do produto (LinhaLote). */
  children?: ReactNode;
  tituloComo?: "h2" | "h3";
};

/** Bloco de um produto: nome, código, barra de saldo x mínimo e, abaixo, os lotes. */
export function CartaoProduto({ nome, codigo, categoria, saldoTotal, estoqueMinimo, children, tituloComo: Titulo = "h2" }: Props) {
  return (
    <article className="mb-4 overflow-hidden rounded-xl border border-linha bg-superficie">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2.5 px-4 py-3.5 md:px-5 md:py-4">
        <div>
          <Titulo className="m-0 text-[1.2rem] font-bold">{nome}</Titulo>
          <p className="m-0 mt-0.5 flex gap-3.5 text-[0.94rem] text-suave">
            <span>{codigo}</span>
            {categoria && <span>{categoria}</span>}
          </p>
        </div>
        <BarraMinimo saldo={saldoTotal} minimo={estoqueMinimo} />
      </div>
      {children && (
        <ul aria-label={`Lotes de ${nome}`} className="m-0 list-none border-t border-linha p-0">
          {children}
        </ul>
      )}
    </article>
  );
}
