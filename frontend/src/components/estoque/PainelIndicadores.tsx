import Link from "next/link";
import { formatarNumero, plural } from "@/lib/formatos";
import type { Indicadores } from "@/types/api";

type Item = { numero: number; rotulo: string; alerta?: "vencendo" | "vencido" };

/** Faixa única de indicadores; os que pedem atenção ganham cor, ícone e link para os alertas. */
export function PainelIndicadores({ dados }: { dados: Indicadores }) {
  const itens: Item[] = [
    { numero: dados.unidadesEmEstoque, rotulo: "unidades em estoque" },
    { numero: dados.lotesComSaldo, rotulo: `lotes com saldo em ${plural(dados.locais, "local", "locais")}` },
    { numero: dados.lotesVencidos, rotulo: dados.lotesVencidos === 1 ? "lote vencido" : "lotes vencidos", alerta: "vencido" },
    {
      numero: dados.lotesVencendo,
      rotulo: `${dados.lotesVencendo === 1 ? "lote vence" : "lotes vencem"} em ${dados.prazoVencimentoDias} dias`,
      alerta: "vencendo",
    },
    {
      numero: dados.produtosAbaixoDoMinimo,
      rotulo: `${dados.produtosAbaixoDoMinimo === 1 ? "produto" : "produtos"} abaixo do mínimo`,
      alerta: "vencido",
    },
    { numero: dados.saidasUltimos30Dias, rotulo: "unidades saíram nos últimos 30 dias" },
  ];

  return (
    <ul
      aria-label="Indicadores do estoque"
      className="m-0 grid list-none grid-cols-2 overflow-hidden rounded-xl border border-linha bg-superficie p-0 md:grid-cols-3 lg:grid-cols-6"
    >
      {itens.map((item) => {
        const emAlerta = item.alerta && item.numero > 0;
        const conteudo = (
          <>
            <strong
              className={`text-[1.6rem] leading-tight tabular-nums ${
                emAlerta ? (item.alerta === "vencido" ? "text-vermelho-texto" : "text-ambar-texto") : ""
              }`}
            >
              {emAlerta && <span aria-hidden="true">⚠︎ </span>}
              {formatarNumero(item.numero)}
            </strong>
            <span className={`text-[0.88rem] leading-snug text-suave ${emAlerta ? "underline underline-offset-4" : ""}`}>
              {item.rotulo}
            </span>
          </>
        );
        const tarjaSuperior = emAlerta
          ? item.alerta === "vencido"
            ? "shadow-[inset_0_4px_0_var(--color-tarja-vencido)]"
            : "shadow-[inset_0_4px_0_var(--color-tarja-vencendo)]"
          : "";
        return (
          <li key={item.rotulo} className={`-ml-px -mt-px border-l border-t border-linha ${tarjaSuperior}`}>
            {emAlerta ? (
              <Link href="/alertas" className="flex h-full flex-col gap-0.5 px-4 py-3.5 text-tinta no-underline hover:bg-[#f7fafa]">
                {conteudo}
              </Link>
            ) : (
              <div className="flex h-full flex-col gap-0.5 px-4 py-3.5">{conteudo}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
