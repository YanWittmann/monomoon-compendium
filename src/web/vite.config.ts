import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

// https://vite.dev/config/
export default defineConfig({
    devtools: {
        apply: 'serve',
    },
    base: "/monomoon-compendium/",
    plugins: [
        react(),
        tailwindcss()
    ],
    build: {
        rollupOptions: {
            input: {
                main: resolve(import.meta.dirname, 'index.html'),
                about: resolve(import.meta.dirname, 'about/index.html'),
            },
        },
    },
})
