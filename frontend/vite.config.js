import { defineConfig } from "vite";

export default defineConfig({
  server: {
    // Solo esta máquina. Para probar desde un teléfono: npm run dev -- --host
    port: 5173,
  },
});
