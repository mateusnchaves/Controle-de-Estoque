"use client";

import { useEffect, useState } from "react";

/** Devolve o valor só depois que ele para de mudar (ex.: esperar o usuário parar de digitar). */
export function useAtraso<T>(valor: T, milissegundos = 300) {
  const [atrasado, setAtrasado] = useState(valor);
  useEffect(() => {
    const espera = setTimeout(() => setAtrasado(valor), milissegundos);
    return () => clearTimeout(espera);
  }, [valor, milissegundos]);
  return atrasado;
}
