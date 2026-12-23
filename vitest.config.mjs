import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname),
            'server-only': path.resolve(import.meta.dirname, 'tests/empty.js'),
        },
    },
    test: { environment: 'node', fileParallelism: false, testTimeout: 30000, hookTimeout: 60000, globalSetup: './tests/global-setup.js', setupFiles: ['./tests/setup-env.js'] },
})
