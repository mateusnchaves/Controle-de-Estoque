"use client";

import { useEffect, useRef, useState } from "react";
import { Botao } from "@/components/ui/Botao";
import { estiloCampo } from "@/components/ui/Campo";
import { api, ErroApi } from "@/lib/api";
import { formatarLocal } from "@/lib/formatos";
import { validarMovimentacao } from "@/lib/validacao";
import type { Lote, Movimentacao, TipoMovimentacao } from "@/types/api";

type Props = {
  /** Lote a movimentar; null fecha o diálogo. */
  lote: (Lote & { produtoNome: string }) | null;
  aoFechar: () => void;
  aoRegistrar: (movimentacao: Movimentacao) => void;
};

/**
 * Registro de entrada ou saída. Usa o <dialog> nativo: prende o foco, fecha com Esc e
 * devolve o foco para quem abriu. Valida antes de enviar, mas sempre mostra a mensagem da API.
 */
export function DialogoMovimentacao({ lote, aoFechar, aoRegistrar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [tipo, setTipo] = useState<TipoMovimentacao | "">("");
  const [quantidade, setQuantidade] = useState("");
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (lote && !elemento.open) elemento.showModal();
    if (!lote && elemento.open) elemento.close();
  }, [lote]);

  if (!lote) return <dialog ref={dialogo} />;

  // Prévia: como o saldo vai ficar depois do registro
  const numero = Number(quantidade);
  const quantidadeValida = Number.isInteger(numero) && numero > 0;
  const saldoDepois = tipo === "ENTRADA" ? lote.quantidade + numero : lote.quantidade - numero;
  const mostrarPrevia = tipo !== "" && quantidadeValida;

  function limparEFechar() {
    setTipo("");
    setQuantidade("");
    setObservacao("");
    setErro(null);
    aoFechar();
  }

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    const problema = validarMovimentacao(tipo, quantidade, lote!.quantidade);
    if (problema) {
      setErro(problema);
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const registrada = await api.registrarMovimentacao({
        loteId: lote!.id,
        tipo: tipo as TipoMovimentacao,
        quantidade: numero,
        observacao,
      });
      limparEFechar();
      aoRegistrar(registrada);
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : "Não foi possível registrar. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <dialog
      ref={dialogo}
      onClose={limparEFechar}
      aria-labelledby="titulo-dialogo"
      className="m-auto w-[min(460px,calc(100%-32px))] rounded-[14px] p-0 text-tinta shadow-[0_24px_60px_rgba(15,61,54,0.35)] backdrop:bg-pinho/55"
    >
      <form onSubmit={enviar} noValidate className="p-6">
        <h2 id="titulo-dialogo" className="m-0 mb-1 text-[1.25rem] font-bold">
          Registrar movimentação
        </h2>
        <p className="mb-5 text-suave">
          {lote.produtoNome}, lote <strong className="text-tinta">{lote.codigo}</strong> em{" "}
          {formatarLocal(lote.local)}. Saldo atual: <strong className="text-tinta">{lote.quantidade}</strong>.
        </p>

        <fieldset className="mb-4 border-0 p-0">
          <legend className="mb-1.5 font-bold">
            Tipo <span className="font-normal text-suave">(obrigatório)</span>
          </legend>
          <div className="grid grid-cols-2 gap-2.5">
            {(["ENTRADA", "SAIDA"] as const).map((opcao) => (
              <label key={opcao} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="tipo"
                  value={opcao}
                  checked={tipo === opcao}
                  onChange={() => {
                    setTipo(opcao);
                    setErro(null);
                  }}
                  className="peer absolute opacity-0"
                />
                <span className="block rounded-[10px] border border-borda-campo p-2.5 text-center peer-checked:border-2 peer-checked:border-acao peer-checked:bg-acao-fundo peer-checked:p-[9px] peer-checked:font-bold peer-checked:text-acao-escuro peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-acao">
                  <span aria-hidden="true">{opcao === "ENTRADA" ? "▲" : "▼"}</span>{" "}
                  {opcao === "ENTRADA" ? "Entrada" : "Saída"}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mb-4">
          <label htmlFor="quantidade" className="mb-1.5 block font-bold">
            Quantidade <span className="font-normal text-suave">(obrigatório)</span>
          </label>
          <input
            id="quantidade"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            required
            aria-describedby="previa erro-movimentacao"
            className={`w-full ${estiloCampo}`}
            value={quantidade}
            onChange={(e) => {
              setQuantidade(e.target.value);
              setErro(null);
            }}
          />
        </div>

        <div className="mb-4">
          <label htmlFor="observacao" className="mb-1.5 block font-bold">
            Observação <span className="font-normal text-suave">(opcional)</span>
          </label>
          <input
            id="observacao"
            type="text"
            maxLength={200}
            placeholder="Ex.: separação do pedido 1234"
            className={`w-full ${estiloCampo}`}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
          />
        </div>

        <p
          id="previa"
          aria-live="polite"
          className={`mb-2 text-[0.94rem] ${saldoDepois < 0 ? "text-vermelho-texto" : "text-suave"}`}
        >
          {mostrarPrevia &&
            (saldoDepois < 0 ? (
              <>
                Saldo insuficiente: só há <strong>{lote.quantidade}</strong> no lote.
              </>
            ) : (
              <>
                Saldo depois do registro: <strong className="text-tinta">{saldoDepois}</strong>.
              </>
            ))}
        </p>
        <p id="erro-movimentacao" role="alert" className="mb-2 font-bold text-vermelho-texto empty:hidden">
          {erro}
        </p>

        <div className="mt-2 flex justify-end gap-2.5">
          <Botao variante="contorno" onClick={() => dialogo.current?.close()}>
            Cancelar
          </Botao>
          <Botao type="submit" disabled={enviando}>
            {enviando ? "Registrando…" : "Registrar"}
          </Botao>
        </div>
      </form>
    </dialog>
  );
}
