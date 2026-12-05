import type { Metadata } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import { SessaoProvider } from "@/lib/sessao";
import "./globals.css";

// Fonte criada pelo Braille Institute para máxima legibilidade
const atkinson = Atkinson_Hyperlegible({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--fonte-atkinson",
});

export const metadata: Metadata = {
  title: "Controle de Estoque",
  description: "Controle de estoque por produto, lote e local.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={atkinson.variable}>
      <body className="min-h-screen">
        <SessaoProvider>{children}</SessaoProvider>
      </body>
    </html>
  );
}
