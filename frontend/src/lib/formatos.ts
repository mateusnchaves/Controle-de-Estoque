import type { LocalEstoque } from "@/types/api";

/** "2027-03-31" -> "31/03/2027" (sem passar por Date, para não sofrer com fuso). */
export function formatarData(iso: string) {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

/** Data/hora UTC da API exibida no horário de São Paulo. */
export function formatarDataHora(isoUtc: string) {
  return new Date(isoUtc).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
}

/** "FRACIONADOS" -> "Fracionados" */
export function formatarLocal(local: LocalEstoque) {
  return local.charAt(0) + local.slice(1).toLowerCase();
}

export function formatarNumero(valor: number) {
  return valor.toLocaleString("pt-BR");
}

/** plural(2, "dia", "dias") -> "2 dias" */
export function plural(quantidade: number, singular: string, pluralTexto: string) {
  return `${quantidade} ${quantidade === 1 ? singular : pluralTexto}`;
}
