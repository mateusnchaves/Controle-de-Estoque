"use client";

import { useEffect, useReducer, useState } from "react";
import { FILTRO_VAZIO, FiltrosHistorico, type ValoresFiltro } from "@/components/historico/FiltrosHistorico";
import { TabelaHistorico } from "@/components/historico/TabelaHistorico";
import { Botao } from "@/components/ui/Botao";
import { EstadoLista } from "@/components/ui/EstadoLista";
import { useAtraso } from "@/hooks/useAtraso";
import { api, ErroApi } from "@/lib/api";
import { plural } from "@/lib/formatos";
import { validarPeriodo } from "@/lib/validacao";
import type { Movimentacao, Pagina } from "@/types/api";

const POR_PAGINA = 20;

/** Estado da lista: os itens já carregados, o total e em que página estamos. */
type Estado = {
  itens: Movimentacao[];
  total: number;
  pagina: number;
  situacao: "carregando" | "pronto" | "carregandoMais" | "erro";
  erro: string | null;
};

type Acao =
  | { tipo: "buscou"; resposta: Pagina<Movimentacao> } // primeira página de um filtro novo
  | { tipo: "carregouMais"; resposta: Pagina<Movimentacao> } // próxima página, somada à lista
  | { tipo: "pediuMais" }
  | { tipo: "falhou"; mensagem: string };

const INICIAL: Estado = { itens: [], total: 0, pagina: 0, situacao: "carregando", erro: null };

function reduzir(estado: Estado, acao: Acao): Estado {
  switch (acao.tipo) {
    case "buscou":
      return { itens: acao.resposta.itens, total: acao.resposta.total, pagina: 0, situacao: "pronto", erro: null };
    case "pediuMais":
      return { ...estado, situacao: "carregandoMais", erro: null };
    case "carregouMais":
      return {
        ...estado,
        itens: [...estado.itens, ...acao.resposta.itens],
        pagina: acao.resposta.pagina,
        situacao: "pronto",
      };
    case "falhou":
      return { ...estado, situacao: "erro", erro: acao.mensagem };
  }
}

function mensagemDe(falha: unknown) {
  return falha instanceof ErroApi ? falha.message : "Não foi possível carregar o histórico.";
}

export default function PaginaHistorico() {
  const [filtro, setFiltro] = useState<ValoresFiltro>(FILTRO_VAZIO);
  const filtroAtrasado = useAtraso(filtro); // espera parar de digitar
  const [estado, despachar] = useReducer(reduzir, INICIAL);

  // Filtro mudou: busca a primeira página de novo. Respostas de filtros antigos são ignoradas.
  useEffect(() => {
    let ativo = true;
    const problema = validarPeriodo(filtroAtrasado.de, filtroAtrasado.ate); // mesma regra do back-end
    const busca = problema
      ? Promise.reject(new ErroApi(problema, 400))
      : api.historico({ ...filtroAtrasado, pagina: 0, tamanho: POR_PAGINA });
    busca
      .then((resposta) => ativo && despachar({ tipo: "buscou", resposta }))
      .catch((falha) => ativo && despachar({ tipo: "falhou", mensagem: mensagemDe(falha) }));
    return () => {
      ativo = false;
    };
  }, [filtroAtrasado]);

  async function carregarMais() {
    despachar({ tipo: "pediuMais" });
    try {
      const resposta = await api.historico({ ...filtroAtrasado, pagina: estado.pagina + 1, tamanho: POR_PAGINA });
      despachar({ tipo: "carregouMais", resposta });
    } catch (falha) {
      despachar({ tipo: "falhou", mensagem: mensagemDe(falha) });
    }
  }

  const { itens, total, situacao, erro } = estado;

  return (
    <section aria-labelledby="titulo">
      <h1 id="titulo" className="mb-1 text-3xl font-bold">
        Histórico
      </h1>
      <p className="mb-4 text-[0.94rem] text-suave">Da movimentação mais recente para a mais antiga.</p>

      <FiltrosHistorico valores={filtro} aoMudar={setFiltro} />

      <p role="status" aria-live="polite" className="text-[0.94rem] text-suave">
        {total > 0 && `Mostrando ${itens.length} de ${plural(total, "movimentação", "movimentações")}.`}
      </p>

      {situacao === "carregando" && <EstadoLista>Carregando histórico…</EstadoLista>}
      {erro && <EstadoLista tipo="erro">{erro}</EstadoLista>}
      {situacao === "pronto" && total === 0 && (
        <EstadoLista>Nenhuma movimentação encontrada com esses filtros.</EstadoLista>
      )}
      {itens.length > 0 && <TabelaHistorico itens={itens} />}

      {itens.length > 0 && itens.length < total && (
        <div className="mt-4 flex justify-center">
          <Botao variante="contorno" onClick={carregarMais} disabled={situacao === "carregandoMais"}>
            {situacao === "carregandoMais" ? "Carregando…" : "Carregar mais"}
          </Botao>
        </div>
      )}
    </section>
  );
}
