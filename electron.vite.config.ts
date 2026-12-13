import { defineConfig } from 'electron-vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'path';

export default defineConfig({
    main: {
        build: {
            externalizeDeps: true
        }
    },
    preload: {
        build: {
            externalizeDeps: true
        }
    },
    renderer: {
        plugins: [
            svelte(),
            {
                name: 'inject-source-path',
                transform(code, id) {
                    return code.replace(/__SOURCE__/g, JSON.stringify(id));
                }
            }
        ],
        envPrefix: 'DW_',
        resolve: {
            alias: {
                $assets: resolve(__dirname, './src/renderer/src/assets'),
                $state: resolve(__dirname, './src/renderer/src/state'),
                $apps: resolve(__dirname, './src/renderer/src/apps'),
                $css: resolve(__dirname, './src/renderer/src/css'),
                $types: resolve(__dirname, './src/renderer/src/types'),
                $ts: resolve(__dirname, './src/renderer/src/ts'),
                $lib: resolve(__dirname, './src/renderer/src/lib'),
                $interfaces: resolve(__dirname, './src/renderer/src/interfaces')
            }
        },
        build: {
            minify: false
        },
        publicDir: resolve(__dirname, './src/renderer/public')
        // server: {
        //   fs: {
        //     allow: [resolve(__dirname, '../v7')]
        //   }
        // }
    }
});
