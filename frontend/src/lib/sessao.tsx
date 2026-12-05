"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, quandoPerderSessao, tokenSalvo } from "@/lib/api";
import type { Usuario } from "@/types/api";

type Status = "verificando" | "anonimo" | "logado";

type ValorSessao = {
  status: Status;
  usuario: Usuario | null;
  podeMovimentar: boolean;
  /** Mensagem mostrada na tela de login (ex.: "Sua sessão expirou."). */
  aviso: string | null;
  entrar: (login: string, senha: string) => Promise<void>;
  sair: (aviso?: string) => void;
};

const SessaoContexto = createContext<ValorSessao | null>(null);

export function SessaoProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("verificando");
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const sair = useCallback(
    (mensagem?: string) => {
      tokenSalvo.limpar();
      setUsuario(null);
      setStatus("anonimo");
      setAviso(mensagem ?? "Você saiu.");
      router.replace("/login");
    },
    [router],
  );

  // Se a API responder 401 (token expirado ou inválido), volta para o login explicando o motivo.
  useEffect(() => quandoPerderSessao((mensagem) => sair(mensagem)), [sair]);

  // Ao abrir a aplicação: se já existe um token nesta aba, confere se ainda vale.
  useEffect(() => {
    const verificar = tokenSalvo.ler() ? api.usuarioLogado() : Promise.reject(null);
    verificar
      .then((dados) => {
        setUsuario(dados);
        setStatus("logado");
      })
      .catch(() => setStatus("anonimo"));
  }, []);

  const entrar = useCallback(async (login: string, senha: string) => {
    const sessao = await api.entrar(login, senha);
    tokenSalvo.salvar(sessao.token);
    setUsuario(sessao.usuario);
    setStatus("logado");
    setAviso(null);
  }, []);

  const valor = useMemo(
    () => ({ status, usuario, aviso, entrar, sair, podeMovimentar: usuario?.papel === "OPERADOR" }),
    [status, usuario, aviso, entrar, sair],
  );

  return <SessaoContexto.Provider value={valor}>{children}</SessaoContexto.Provider>;
}

export function useSessao() {
  const sessao = useContext(SessaoContexto);
  if (!sessao) throw new Error("useSessao precisa estar dentro de <SessaoProvider>");
  return sessao;
}
