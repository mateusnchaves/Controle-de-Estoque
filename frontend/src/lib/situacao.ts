import { plural } from "./formatos";

/** Situação de um lote: define a cor da tarja e o texto da etiqueta (nunca só a cor). */
export type Situacao = {
  tom: "ok" | "vencendo" | "vencido" | "zerado";
  icone: string;
  texto: string;
};

export const PRAZO_PADRAO_DIAS = 90; // o mesmo padrão da API

export function situacaoDoLote(
  lote: { quantidade: number; diasParaVencer: number },
  prazo = PRAZO_PADRAO_DIAS,
): Situacao {
  const dias = lote.diasParaVencer;
  if (lote.quantidade === 0) return { tom: "zerado", icone: "○", texto: "Sem saldo" };
  if (dias < 0) return { tom: "vencido", icone: "✕", texto: `Vencido há ${plural(-dias, "dia", "dias")}` };
  if (dias === 0) return { tom: "vencendo", icone: "⚠︎", texto: "Vence hoje" };
  if (dias <= prazo) return { tom: "vencendo", icone: "⚠︎", texto: `Vence em ${plural(dias, "dia", "dias")}` };
  return { tom: "ok", icone: "✓", texto: "No prazo" };
}
