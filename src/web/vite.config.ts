import react from '@vitejs/plugin-react'
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite'
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

const sharedMetaTags: HtmlTagDescriptor[] = [
    { tag: 'link', attrs: { rel: 'icon', href: '/favicon.svg' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'preconnect', href: 'https://fonts.googleapis.com' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: true }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Jersey+10&family=Pixelify+Sans:wght@400..700&display=swap' }, injectTo: 'head' },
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
                "map-v1": resolve(import.meta.dirname, 'map-v1/index.html'),
                map: resolve(import.meta.dirname, 'map/index.html'),
            },
        },
    },
})
