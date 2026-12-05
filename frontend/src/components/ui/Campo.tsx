import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

/** Aparência padrão dos campos (sem largura: quem usa decide). */
export const estiloCampo = "rounded-[10px] border border-borda-campo bg-superficie px-3.5 py-2.5 text-tinta";

type Rotulo = { rotulo: ReactNode; id: string; className?: string };

/** Campo de texto com label sempre associado (acessibilidade). */
export function Campo({ rotulo, id, className = "", ...props }: Rotulo & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-bold">
        {rotulo}
      </label>
      <input id={id} className={`w-full ${estiloCampo}`} {...props} />
    </div>
  );
}

export function CampoSelecao({
  rotulo,
  id,
  className = "",
  children,
  ...props
}: Rotulo & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-bold">
        {rotulo}
      </label>
      <select id={id} className={`w-full ${estiloCampo}`} {...props}>
        {children}
      </select>
    </div>
  );
}
