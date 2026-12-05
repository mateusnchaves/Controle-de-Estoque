"use client";

import { useEffect, useState } from "react";
import { ErroApi } from "@/lib/api";

type Estado<T> = { dados: T | null; erro: string | null; carregando: boolean };

/**
 * Carrega dados da API e expõe os três estados de toda lista: carregando, erro e dados.
 * Refaz a busca quando alguma dependência muda.
 *
 * "carregando" só vale para a primeira carga. Quando um filtro muda, os dados atuais
 * continuam na tela até os novos chegarem (de propósito: a lista não pisca a cada letra
 * digitada na busca). Se a busca falhar, o erro substitui os dados.
 */
export function useConsulta<T>(buscar: () => Promise<T>, dependencias: unknown[]) {
  const [estado, setEstado] = useState<Estado<T>>({ dados: null, erro: null, carregando: true });

  useEffect(() => {
    let ativo = true; // ignora respostas antigas se os filtros mudarem no meio do caminho
    buscar()
      .then((dados) => ativo && setEstado({ dados, erro: null, carregando: false }))
      .catch(
        (erro) =>
          ativo &&
          setEstado({
            dados: null,
            erro: erro instanceof ErroApi ? erro.message : "Não foi possível carregar.",
            carregando: false,
          }),
      );
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as dependências vêm de quem chama
  }, dependencias);

  return estado;
}
