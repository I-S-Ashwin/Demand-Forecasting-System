// Production assets are served by the same ASGI app as the APIs.
import { defineConfig } from "vite";
export default defineConfig({build: {outDir: "dist"}});
