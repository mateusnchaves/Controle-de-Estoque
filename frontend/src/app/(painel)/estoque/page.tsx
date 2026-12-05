"use client";

import { useState } from "react";
import { CabecalhoColunas } from "@/components/estoque/CabecalhoColunas";
import { CartaoProduto } from "@/components/estoque/CartaoProduto";
import { DialogoMovimentacao } from "@/components/estoque/DialogoMovimentacao";
import { FiltrosEstoque } from "@/components/estoque/FiltrosEstoque";
import { LinhaLote } from "@/components/estoque/LinhaLote";
import { PainelIndicadores } from "@/components/estoque/PainelIndicadores";
import { Aviso } from "@/components/ui/Aviso";
import { Botao } from "@/components/ui/Botao";
import { EstadoLista } from "@/components/ui/EstadoLista";
import { useAtraso } from "@/hooks/useAtraso";
import { useConsulta } from "@/hooks/useConsulta";
import { api } from "@/lib/api";
import { plural } from "@/lib/formatos";
import { useSessao } from "@/lib/sessao";
import type { LocalEstoque, Lote, Movimentacao } from "@/types/api";

type LoteSelecionado = Lote & { produtoNome: string };

export default function PaginaEstoque() {
  const { podeMovimentar } = useSessao();
  const [busca, setBusca] = useState("");
  const [local, setLocal] = useState<LocalEstoque | "">("");
  const buscaAtrasada = useAtraso(busca); // espera parar de digitar

  const [versao, setVersao] = useState(0); // muda a cada movimentação, para recarregar os dados
  const [selecionado, setSelecionado] = useState<LoteSelecionado | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [destacado, setDestacado] = useState<number | null>(null);

  const indicadores = useConsulta(() => api.indicadores(), [versao]);
  const locais = useConsulta(() => api.locais(), []);
  const produtos = useConsulta(() => api.produtos(buscaAtrasada, local), [buscaAtrasada, local, versao]);

  const totalLotes = produtos.dados?.reduce((soma, p) => soma + p.lotes.length, 0) ?? 0;

  function aposRegistrar(mov: Movimentacao) {
    const acao = mov.tipo === "ENTRADA" ? "Entrada" : "Saída";
    setAviso(`${acao} de ${mov.quantidade} registrada no lote ${mov.loteCodigo}. Novo saldo: ${mov.saldoAtualLote}.`);
    setDestacado(mov.loteId);
    setVersao((v) => v + 1);
  }

  return (
    <section aria-labelledby="titulo">
      <Aviso mensagem={aviso} />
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

      {!podeMovimentar && (
        <p className="mb-3 rounded-[10px] bg-acao-fundo px-3.5 py-2.5 text-[0.94rem] text-acao-escuro">
          <span aria-hidden="true">👁︎ </span>
          Você está no perfil de consulta: pode ver tudo, mas só um operador registra movimentações.
        </p>
      )}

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
                <LinhaLote
                  key={lote.id}
                  {...lote}
                  destacada={destacado === lote.id}
                  acao={
                    podeMovimentar && (
                      <Botao
                        variante="contorno"
                        tamanho="pequeno"
                        onClick={() => setSelecionado({ ...lote, produtoNome: produto.nome })}
                      >
                        Movimentar<span className="sr-only"> lote {lote.codigo} de {produto.nome}</span>
                      </Botao>
                    )
                  }
                />
              ))}
            </CartaoProduto>
          ))}
        </>
      )}

      <DialogoMovimentacao lote={selecionado} aoFechar={() => setSelecionado(null)} aoRegistrar={aposRegistrar} />
    </section>
  );
}
