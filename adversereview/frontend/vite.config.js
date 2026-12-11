import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
export default defineConfig(({ mode }) => {
  const backendDir = fileURLToPath(new URL("../backend/", import.meta.url));
  const env = loadEnv(mode, backendDir, "PORT");
  const target = "http://localhost:" + (env.PORT || 3000);
  return {
    server: {
      host: "localhost",
      port: 5173,
      strictPort: true,
      proxy: { "/api": target, "/r/": target, "/health": target },
    },
  };
});
