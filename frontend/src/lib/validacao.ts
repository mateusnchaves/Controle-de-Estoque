import type { TipoMovimentacao } from "@/types/api";

/**
 * Mesmas regras do back-end, para avisar antes de enviar. Retorna a mensagem de erro ou null.
 * O back-end continua sendo quem decide: se ele recusar, a tela mostra a mensagem dele.
 */
export function validarMovimentacao(
  tipo: TipoMovimentacao | "",
  quantidadeTexto: string,
  saldoAtual: number,
): string | null {
  if (!tipo) return "Informe o tipo da movimentação: entrada ou saída.";
  const quantidade = Number(quantidadeTexto);
  if (quantidadeTexto.trim() === "" || !Number.isInteger(quantidade) || quantidade <= 0) {
    return "A quantidade deve ser um número inteiro maior que zero.";
  }
  if (tipo === "SAIDA" && quantidade > saldoAtual) {
    return `Saldo insuficiente: disponível ${saldoAtual}, solicitado ${quantidade}.`;
  }
  return null;
}

export function validarPrazo(diasTexto: string): string | null {
  const dias = Number(diasTexto);
  if (diasTexto.trim() === "" || !Number.isInteger(dias) || dias < 1 || dias > 3650) {
    return "O prazo deve ser um número inteiro de dias entre 1 e 3650.";
  }
  return null;
}

export function validarPeriodo(de?: string, ate?: string): string | null {
  if (de && ate && de > ate) return "A data inicial deve ser anterior ou igual à data final.";
  return null;
}
