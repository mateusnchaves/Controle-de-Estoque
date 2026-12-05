"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import { ErroApi } from "@/lib/api";
import { useSessao } from "@/lib/sessao";

export default function PaginaLogin() {
  const { status, aviso, entrar } = useSessao();
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (status === "logado") router.replace("/estoque");
  }, [status, router]);

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const login = String(dados.get("login") ?? "").trim();
    const senha = String(dados.get("senha") ?? "");
    if (!login || !senha) {
      setErro(!login ? "Informe o usuário." : "Informe a senha.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await entrar(login, senha);
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : "Não foi possível entrar. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <header className="bg-pinho text-white">
        <div className="mx-auto flex min-h-16 max-w-[1120px] items-center px-4 md:px-6">
          <p className="m-0 text-lg font-bold">Controle de Estoque</p>
        </div>
      </header>

      <main className="mx-auto mt-6 max-w-[420px] px-4">
        <h1 className="mb-1.5 text-3xl font-bold">Entrar</h1>
        <p className="text-[0.94rem] text-suave">
          Use um dos usuários de demonstração: <strong>operador</strong>, que registra entradas e saídas,
          ou <strong>consulta</strong>, que só visualiza. As senhas ficam no arquivo{" "}
          <code className="rounded bg-acao-fundo px-1.5">.env</code> (veja o README).
        </p>

        {aviso && (
          <p role="status" className="mt-4 rounded-[10px] bg-acao-fundo px-4 py-3 text-acao-escuro">
            {aviso}
          </p>
        )}

        <form
          onSubmit={enviar}
          noValidate
          className="mt-5 space-y-4 rounded-xl border border-linha bg-superficie p-6"
        >
          <Campo rotulo="Usuário" id="login" name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} />
          <Campo rotulo="Senha" id="senha" name="senha" type="password" autoComplete="current-password" />
          <p role="alert" className="m-0 font-bold text-vermelho-texto empty:hidden">
            {erro}
          </p>
          <Botao type="submit" disabled={enviando} className="w-full py-2.5">
            {enviando ? "Entrando…" : "Entrar"}
          </Botao>
        </form>
      </main>
    </>
  );
}
