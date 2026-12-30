import react from '@vitejs/plugin-react'
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite'
import tailwindcss from "@tailwindcss/vite";
import { dirname, relative, resolve } from "node:path";

const base = "/monomoon-compendium/";
const siteUrl = `https://yanwittmann.github.io${base}`;
const siteName = "MONOMOON Compendium";

interface PageHead {
    path: string;
    title: string;
    description: string;
}

const pages: Record<string, PageHead> = {
    'index.html': {
        path: '',
        title: "MONOMOON Compendium",
        description: "View an interactive map of every screen and every book page from the game MONOMOON.",
    },
    'map/index.html': {
        path: 'map/',
        title: "MONOMOON Interactive Map",
        description: "Interactive map of every screen in MONOMOON, solved and unsolved, with layer toggles for all your needs. Full PNGs to download the entire map.",
    },
    'book/index.html': {
        path: 'book/',
        title: "MONOMOON Book Pages",
        description: "Every page of the MONOMOON book with all color layers, in solved and unsolved states.",
    },
};

function headTags({ path, title, description }: PageHead): HtmlTagDescriptor[] {
    const url = siteUrl + path;
    const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'meta', attrs, injectTo: 'head' });

    return [
        { tag: 'title', children: title, injectTo: 'head' },
        meta({ name: 'description', content: description }),
        { tag: 'link', attrs: { rel: 'canonical', href: url }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'icon', type: 'image/png', href: `${base}textures/moon/moon_1_bright.png` }, injectTo: 'head' },
        meta({ property: 'og:type', content: 'website' }),
        meta({ property: 'og:site_name', content: siteName }),
        meta({ property: 'og:title', content: title }),
        meta({ property: 'og:description', content: description }),
        meta({ property: 'og:url', content: url }),
        meta({ property: 'og:image', content: `${siteUrl}banner.png` }),
        meta({ name: 'twitter:card', content: 'summary_large_image' }),
    ];
}

function pageHead(): Plugin {
    return {
        name: 'page-head',
        transformIndexHtml: (_html, ctx) => {
            const file = relative(import.meta.dirname, ctx.filename).replaceAll('\\', '/');
            const page = pages[file];
            if (!page) throw new Error(`No head defined in vite.config.ts for ${file}`);
            return headTags(page);
        },
    };
}

// https://vite.dev/config/
export default defineConfig({
    base,
    plugins: [
        react(),
        tailwindcss(),
        pageHead()
    ],
    build: {
        rollupOptions: {
            input: Object.fromEntries(Object.keys(pages).map(file =>
                [dirname(file) === '.' ? 'main' : dirname(file), resolve(import.meta.dirname, file)])),
        },
    },
})
