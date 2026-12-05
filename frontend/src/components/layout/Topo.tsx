"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSessao } from "@/lib/sessao";

const SECOES = [
  { href: "/estoque", rotulo: "Estoque" },
  { href: "/alertas", rotulo: "Alertas" },
  { href: "/historico", rotulo: "Histórico" },
];

/** Topo verde-pinho: marca, menu das seções e usuário logado com o botão Sair. */
export function Topo() {
  const caminho = usePathname();
  const { usuario, sair } = useSessao();

  return (
    <header className="bg-pinho text-white">
      <div className="mx-auto grid min-h-16 max-w-[1120px] grid-cols-[1fr_auto] items-center gap-x-7 px-4 pt-2.5 [grid-template-areas:'marca_usuario''menu_menu'] md:grid-cols-[auto_1fr_auto] md:px-6 md:pt-0 md:[grid-template-areas:'marca_menu_usuario']">
        <p className="m-0 text-lg font-bold [grid-area:marca]">Controle de Estoque</p>

        <nav aria-label="Seções" className="-ml-3 flex self-stretch [grid-area:menu] md:ml-0 md:justify-self-end">
          {SECOES.map((secao) => {
            const atual = caminho.startsWith(secao.href);
            return (
              <Link
                key={secao.href}
                href={secao.href}
                aria-current={atual ? "page" : undefined}
                className={`flex items-center border-y-4 border-transparent px-3 py-2 no-underline focus-visible:outline-white ${
                  atual ? "border-b-menta font-bold text-white" : "text-pinho-claro hover:text-white"
                }`}
              >
                {secao.rotulo}
              </Link>
            );
          })}
        </nav>

        {usuario && (
          <div className="flex items-center gap-2.5 text-[0.94rem] [grid-area:usuario]">
            <span className="hidden text-pinho-claro sm:inline">{usuario.nome}</span>
            <span className="rounded-full border border-menta px-2.5 text-[0.85rem] font-bold">
              {usuario.papel === "OPERADOR" ? "Operador" : "Consulta"}
            </span>
            <button
              type="button"
              onClick={() => sair()}
              className="cursor-pointer rounded-[10px] border border-white/45 px-3 py-1 hover:bg-white/10 focus-visible:outline-white"
            >
              Sair
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
