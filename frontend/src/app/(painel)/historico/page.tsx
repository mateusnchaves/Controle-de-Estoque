"use client";

import { useState } from "react";
import { FILTRO_VAZIO, FiltrosHistorico, type ValoresFiltro } from "@/components/historico/FiltrosHistorico";
import { TabelaHistorico } from "@/components/historico/TabelaHistorico";
import { Botao } from "@/components/ui/Botao";
import { EstadoLista } from "@/components/ui/EstadoLista";
import { useAtraso } from "@/hooks/useAtraso";
import { useConsulta } from "@/hooks/useConsulta";
import { api, ErroApi } from "@/lib/api";
import { plural } from "@/lib/formatos";
import { validarPeriodo } from "@/lib/validacao";
import type { Movimentacao } from "@/types/api";

const POR_PAGINA = 20;

export default function PaginaHistorico() {
  const [filtro, setFiltro] = useState<ValoresFiltro>(FILTRO_VAZIO);
  const filtroAtrasado = useAtraso(filtro); // espera parar de digitar
  const chave = JSON.stringify(filtroAtrasado);
  const problemaPeriodo = validarPeriodo(filtroAtrasado.de, filtroAtrasado.ate); // mesma regra do back-end

  // Primeira página: recarrega quando os filtros mudam.
  const primeira = useConsulta(
    () =>
      problemaPeriodo
        ? Promise.reject(new ErroApi(problemaPeriodo, 400))
        : api.historico({ ...filtroAtrasado, pagina: 0, tamanho: POR_PAGINA }),
    [chave],
  );

  // Páginas seguintes ("Carregar mais"), sempre ligadas aos filtros que as geraram.
  const [mais, setMais] = useState<{ chave: string; pagina: number; itens: Movimentacao[] }>({
    chave: "",
    pagina: 0,
    itens: [],
  });
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erroMais, setErroMais] = useState<string | null>(null);
  const extras = mais.chave === chave ? mais : { chave, pagina: 0, itens: [] };

  const itens = [...(primeira.dados?.itens ?? []), ...extras.itens];
  const total = primeira.dados?.total ?? 0;

  async function carregarMais() {
    setCarregandoMais(true);
    setErroMais(null);
    try {
      const proxima = extras.pagina + 1;
      const pagina = await api.historico({ ...filtroAtrasado, pagina: proxima, tamanho: POR_PAGINA });
      setMais({ chave, pagina: proxima, itens: [...extras.itens, ...pagina.itens] });
    } catch (falha) {
      setErroMais(falha instanceof ErroApi ? falha.message : "Não foi possível carregar mais.");
    } finally {
      setCarregandoMais(false);
    }
  }

  return (
    <section aria-labelledby="titulo">
      <h1 id="titulo" className="mb-1 text-3xl font-bold">
        Histórico
      </h1>
      <p className="mb-4 text-[0.94rem] text-suave">Da movimentação mais recente para a mais antiga.</p>

      <FiltrosHistorico valores={filtro} aoMudar={setFiltro} />

      <p role="status" aria-live="polite" className="text-[0.94rem] text-suave">
        {primeira.dados && total > 0 && `Mostrando ${itens.length} de ${plural(total, "movimentação", "movimentações")}.`}
      </p>

      {primeira.carregando && <EstadoLista>Carregando histórico…</EstadoLista>}
      {primeira.erro && <EstadoLista tipo="erro">{primeira.erro}</EstadoLista>}
      {primeira.dados && total === 0 && <EstadoLista>Nenhuma movimentação encontrada com esses filtros.</EstadoLista>}
      {!primeira.erro && itens.length > 0 && <TabelaHistorico itens={itens} />}

      {!primeira.erro && itens.length < total && (
        <div className="mt-4 flex flex-col items-center gap-2">
          <Botao variante="contorno" onClick={carregarMais} disabled={carregandoMais}>
            {carregandoMais ? "Carregando…" : "Carregar mais"}
          </Botao>
          {erroMais && <p role="alert" className="m-0 font-bold text-vermelho-texto">{erroMais}</p>}
        </div>
      )}
    </section>
  );
}
