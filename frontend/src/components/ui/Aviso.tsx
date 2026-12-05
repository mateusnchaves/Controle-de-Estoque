/**
 * Mensagem de sucesso ou erro no topo da página. Fica sempre no DOM (vazia quando não há
 * aviso) porque é uma região aria-live: leitores de tela anunciam quando o texto muda.
 */
export function Aviso({ mensagem, tipo = "sucesso" }: { mensagem: string | null; tipo?: "sucesso" | "erro" }) {
  const estilo = tipo === "erro" ? "bg-vermelho-fundo text-vermelho-texto" : "bg-verde-fundo text-verde-texto";
  return (
    <div role="status" aria-live="polite" className={mensagem ? `mb-5 rounded-[10px] px-4 py-3 ${estilo}` : ""}>
      {mensagem}
    </div>
  );
}
