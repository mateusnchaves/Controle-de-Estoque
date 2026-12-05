/** Mensagem para os estados de uma lista: carregando, vazia ou com erro. */
export function EstadoLista({ tipo = "info", children }: { tipo?: "info" | "erro"; children: React.ReactNode }) {
  const estilo =
    tipo === "erro"
      ? "border-solid border-vermelho-texto bg-vermelho-fundo text-vermelho-texto"
      : "border-dashed border-borda-campo text-suave";
  return (
    <p role={tipo === "erro" ? "alert" : undefined} className={`m-0 rounded-[10px] border px-5 py-4 ${estilo}`}>
      {children}
    </p>
  );
}
