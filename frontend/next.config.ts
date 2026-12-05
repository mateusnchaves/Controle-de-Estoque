import type { NextConfig } from "next";

// Endereço da API Java. O navegador só fala com o Next (mesma origem, sem CORS);
// o Next encaminha /api/* para o back-end.
const API_URL = process.env.API_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone", // imagem Docker enxuta
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:caminho*", destination: `${API_URL}/api/:caminho*` }];
  },
};

export default nextConfig;
