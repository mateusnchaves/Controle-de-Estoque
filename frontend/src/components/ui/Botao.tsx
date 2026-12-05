import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "primario" | "contorno";
  tamanho?: "normal" | "pequeno";
};

const variantes = {
  primario: "bg-acao text-white border-acao hover:bg-acao-escuro",
  contorno: "bg-transparent text-acao border-acao hover:bg-acao-fundo",
};

const tamanhos = {
  normal: "px-4 py-2 font-bold",
  pequeno: "px-3.5 py-1.5 text-[0.94rem]",
};

export function Botao({ variante = "primario", tamanho = "normal", className = "", ...props }: Props) {
  return (
    <button
      type="button"
      className={`rounded-[10px] border cursor-pointer disabled:cursor-wait disabled:opacity-60 ${variantes[variante]} ${tamanhos[tamanho]} ${className}`}
      {...props}
    />
  );
}
