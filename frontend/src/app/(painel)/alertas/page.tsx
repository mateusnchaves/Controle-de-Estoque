"use client";

import { useState } from "react";
import { ListaVencimento } from "@/components/alertas/ListaVencimento";
import { CartaoProduto } from "@/components/estoque/CartaoProduto";
import { Botao } from "@/components/ui/Botao";
import { estiloCampo } from "@/components/ui/Campo";
import { EstadoLista } from "@/components/ui/EstadoLista";
import { useConsulta } from "@/hooks/useConsulta";
import { api } from "@/lib/api";
import { PRAZO_PADRAO_DIAS } from "@/lib/situacao";
import { validarPrazo } from "@/lib/validacao";

export default function PaginaAlertas() {
  const [diasTexto, setDiasTexto] = useState(String(PRAZO_PADRAO_DIAS));
  const [dias, setDias] = useState(PRAZO_PADRAO_DIAS);
  const [erroPrazo, setErroPrazo] = useState<string | null>(null);

  const vencimento = useConsulta(() => api.vencimento(dias), [dias]);
  const minimo = useConsulta(() => api.estoqueMinimo(), []);

  function aplicarPrazo(evento: React.FormEvent) {
    evento.preventDefault();
    const problema = validarPrazo(diasTexto);
    setErroPrazo(problema);
    if (!problema) setDias(Number(diasTexto));
  }

  const lotes = vencimento.dados ? [...vencimento.dados.vencidos, ...vencimento.dados.aVencer] : [];

  return (
    <section aria-labelledby="titulo">
      <h1 id="titulo" className="mb-2 text-3xl font-bold">
        Alertas
      </h1>

      <h2 className="mb-3 mt-7 text-[1.25rem] font-bold">Vencimento</h2>
      <form onSubmit={aplicarPrazo} noValidate className="mb-5">
        <label htmlFor="dias" className="mb-1.5 block font-bold">
          Mostrar lotes que vencem em até
        </label>
        <div className="flex items-center gap-2.5">
          <input
            id="dias"
            type="number"
            min={1}
            max={3650}
            step={1}
            inputMode="numeric"
            aria-describedby="sufixo-dias erro-prazo"
            className={`${estiloCampo} w-26`}
            value={diasTexto}
            onChange={(e) => setDiasTexto(e.target.value)}
          />
          <span id="sufixo-dias">dias</span>
          <Botao type="submit" className="ml-1.5">
            Atualizar
          </Botao>
        </div>
        <p id="erro-prazo" role="alert" className="mt-2 font-bold text-vermelho-texto empty:hidden">
          {erroPrazo}
        </p>
      </form>

      {vencimento.carregando && <EstadoLista>Carregando alertas de vencimento…</EstadoLista>}
      {vencimento.erro && <EstadoLista tipo="erro">{vencimento.erro}</EstadoLista>}
      {vencimento.dados && lotes.length === 0 && (
        <EstadoLista>Nenhum lote vencido ou vencendo nos próximos {dias} dias.</EstadoLista>
      )}
      {lotes.length > 0 && <ListaVencimento lotes={lotes} prazo={dias} />}

      <h2 className="mb-2 mt-9 text-[1.25rem] font-bold">Abaixo do estoque mínimo</h2>
      <p className="text-[0.94rem] text-suave">O saldo de cada produto é a soma dos lotes em todos os locais.</p>

      {minimo.carregando && <EstadoLista>Carregando produtos abaixo do mínimo…</EstadoLista>}
      {minimo.erro && <EstadoLista tipo="erro">{minimo.erro}</EstadoLista>}
      {minimo.dados?.length === 0 && (
        <EstadoLista>Todos os produtos estão com saldo igual ou acima do mínimo.</EstadoLista>
      )}
      {minimo.dados?.map((produto) => (
        <CartaoProduto key={produto.id} tituloComo="h3" {...produto} />
      ))}
    </section>
  );
}
