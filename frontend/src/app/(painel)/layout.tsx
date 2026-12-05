"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Topo } from "@/components/layout/Topo";
import { useSessao } from "@/lib/sessao";

/** Área logada: só mostra o conteúdo para quem tem sessão; senão, manda para o login. */
export default function LayoutPainel({ children }: { children: React.ReactNode }) {
  const { status } = useSessao();
  const router = useRouter();

  useEffect(() => {
    if (status === "anonimo") router.replace("/login");
  }, [status, router]);

  return (
    <>
      <a
        href="#conteudo"
        className="absolute -top-12 left-3 z-10 rounded-[10px] bg-superficie px-3.5 py-2 focus:top-3"
      >
        Pular para o conteúdo
      </a>
      <Topo />
      <main id="conteudo" className="mx-auto max-w-[1120px] px-4 pb-16 pt-6 md:px-6 md:pt-8">
        {status !== "logado" && <p className="text-suave">Carregando…</p>}
        {/* Sempre renderizado (o Next valida a navegação instantânea de cada rota);
            só aparece depois que a sessão é confirmada. */}
        <div hidden={status !== "logado"}>{children}</div>
      </main>
    </>
  );
}
