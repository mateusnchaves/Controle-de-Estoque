import type { Situacao } from "@/lib/situacao";

const cores: Record<Situacao["tom"], string> = {
  ok: "bg-tarja-ok",
  vencendo: "bg-tarja-vencendo",
  vencido: "bg-tarja-vencido",
  zerado: "bg-tarja-zerado",
};

/** Faixa lateral colorida do lote, como a tarja de uma caixa de remédio. */
export function Tarja({ tom }: { tom: Situacao["tom"] }) {
  return <span aria-hidden="true" className={`self-stretch ${cores[tom]}`} />;
}
