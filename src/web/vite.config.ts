import react from '@vitejs/plugin-react'
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite'
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

const base = "/monomoon-compendium/";

const sharedMetaTags: HtmlTagDescriptor[] = [
    { tag: 'link', attrs: { rel: 'icon', type: 'image/png', href: `${base}textures/moon/moon_1_bright.png` }, injectTo: 'head' },
];

function sharedHead(): Plugin {
    return {
        name: 'shared-head',
        transformIndexHtml: () => sharedMetaTags,
    };
}

// https://vite.dev/config/
export default defineConfig({
    base,
    plugins: [
        react(),
        tailwindcss(),
        sharedHead()
    ],
    build: {
        rollupOptions: {
            input: {
                main: resolve(import.meta.dirname, 'index.html'),
                map: resolve(import.meta.dirname, 'map/index.html'),
                book: resolve(import.meta.dirname, 'book/index.html'),
            },
        },
    },
})
