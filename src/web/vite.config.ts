import react from '@vitejs/plugin-react'
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite'
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

const sharedMetaTags: HtmlTagDescriptor[] = [
    { tag: 'link', attrs: { rel: 'icon', href: '/favicon.svg' }, injectTo: 'head' },
];

function sharedHead(): Plugin {
    return {
        name: 'shared-head',
        transformIndexHtml: () => sharedMetaTags,
    };
}

// https://vite.dev/config/
export default defineConfig({
    base: "/monomoon-compendium/",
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
            },
        },
    },
})
