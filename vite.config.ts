import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  environments: {
    client: {
      build: {
        rollupOptions: {
          input: {
            index: "virtual:tanstack-start-client-entry",
          },
        },
      },
    },
    ssr: {
      build: {
        rollupOptions: {
          input: "src/server.ts",
        },
      },
    },
  },
  plugins: [
    tsconfigPaths(),
    tailwindcss(),
    tanstackStart({
      server: {
        entry: "server",
      },
    }),
    viteReact(),
    nitro({
      preset: process.env.VERCEL ? "vercel" : "node-server",
    }),
  ],
});
