import type { Situacao } from "@/lib/situacao";

type Tom = Situacao["tom"] | "entrada" | "saida";

const tons: Record<Tom, string> = {
  vencido: "bg-vermelho-fundo text-vermelho-texto font-bold px-3",
  vencendo: "bg-ambar-fundo text-ambar-texto font-bold px-3",
  ok: "text-suave",
  zerado: "text-suave",
  entrada: "bg-verde-fundo text-verde-texto font-bold px-3",
  saida: "bg-acao-fundo text-acao-escuro font-bold px-3",
};

/** Etiqueta de status: ícone + texto, para a informação não depender só da cor. */
export function Pilula({ tom, icone, texto }: { tom: Tom; icone: string; texto: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full py-0.5 text-[0.9rem] ${tons[tom]}`}>
      <span aria-hidden="true">{icone}</span>
      {texto}
    </span>
  );
}
