"use client";

import { useState } from "react";
import { CabecalhoColunas } from "@/components/estoque/CabecalhoColunas";
import { CartaoProduto } from "@/components/estoque/CartaoProduto";
import { FiltrosEstoque } from "@/components/estoque/FiltrosEstoque";
import { LinhaLote } from "@/components/estoque/LinhaLote";
import { PainelIndicadores } from "@/components/estoque/PainelIndicadores";
import { EstadoLista } from "@/components/ui/EstadoLista";
import { useAtraso } from "@/hooks/useAtraso";
import { useConsulta } from "@/hooks/useConsulta";
import { api } from "@/lib/api";
import { plural } from "@/lib/formatos";
import type { LocalEstoque } from "@/types/api";

export default function PaginaEstoque() {
  const [busca, setBusca] = useState("");
  const [local, setLocal] = useState<LocalEstoque | "">("");
  const buscaAtrasada = useAtraso(busca); // espera parar de digitar

  const indicadores = useConsulta(() => api.indicadores(), []);
  const locais = useConsulta(() => api.locais(), []);
  const produtos = useConsulta(() => api.produtos(buscaAtrasada, local), [buscaAtrasada, local]);

  const totalLotes = produtos.dados?.reduce((soma, p) => soma + p.lotes.length, 0) ?? 0;

  return (
    <section aria-labelledby="titulo">
      <h1 id="titulo" className="mb-3.5 text-3xl font-bold">
        Estoque
      </h1>

      <div className="mb-7">{indicadores.dados && <PainelIndicadores dados={indicadores.dados} />}</div>

      <FiltrosEstoque
        busca={busca}
        local={local}
        locais={locais.dados ?? []}
        aoMudarBusca={setBusca}
        aoMudarLocal={setLocal}
      />

      <p role="status" aria-live="polite" className="text-[0.94rem] text-suave">
        {produtos.dados &&
          `${plural(totalLotes, "lote encontrado", "lotes encontrados")} em ${plural(produtos.dados.length, "produto", "produtos")}.`}
      </p>

      {produtos.carregando && <EstadoLista>Carregando estoque…</EstadoLista>}
      {produtos.erro && <EstadoLista tipo="erro">{produtos.erro}</EstadoLista>}
      {produtos.dados?.length === 0 && (
        <EstadoLista>Nenhum produto encontrado. Confira a busca ou escolha outro local.</EstadoLista>
      )}

      {!!produtos.dados?.length && (
        <>
          <CabecalhoColunas />
          {produtos.dados.map((produto) => (
            <CartaoProduto key={produto.id} {...produto}>
              {produto.lotes.map((lote) => (
                <LinhaLote key={lote.id} {...lote} />
              ))}
            </CartaoProduto>
          ))}
        </>
      )}
    </section>
  );
}
