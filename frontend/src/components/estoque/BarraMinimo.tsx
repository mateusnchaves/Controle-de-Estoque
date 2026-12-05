/** Saldo x mínimo em texto e em barra: o preenchimento é o saldo, o traço marca o mínimo. */
export function BarraMinimo({ saldo, minimo }: { saldo: number; minimo: number }) {
  const abaixo = saldo < minimo;
  const escala = Math.max(saldo, minimo * 1.5) || 1;

  return (
    <div className="w-full sm:w-64">
      <p className="m-0 mb-1.5 text-[0.94rem] text-suave">
        {abaixo ? (
          <>
            <strong className="text-[1.05rem] text-tinta">{saldo}</strong> de {minimo} no mínimo,{" "}
            <span className="font-bold text-vermelho-texto">faltam {minimo - saldo}</span>
          </>
        ) : (
          <>
            <strong className="text-[1.05rem] text-tinta">{saldo}</strong> no total, mínimo {minimo}
          </>
        )}
      </p>
      <div aria-hidden="true" className="relative h-2 rounded bg-[#e2ebea]">
        <i
          className={`block h-full rounded ${abaixo ? "bg-tarja-vencido" : "bg-acao"}`}
          style={{ width: `${(saldo / escala) * 100}%` }}
        />
        <em className="absolute -top-1 h-4 w-0.5 bg-tinta" style={{ left: `${(minimo / escala) * 100}%` }} />
      </div>
    </div>
  );
}
