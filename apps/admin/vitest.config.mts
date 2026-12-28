import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // The app's tsconfig leaves JSX for Next.js to compile.
  esbuild: { jsx: "automatic" },
});
