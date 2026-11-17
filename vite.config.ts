import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';

/**
 * Development only: lets lab pages save listening-test results into docs/feasibility/listening/,
 * so they can be read back without copying and pasting.
 */
function labSave(): Plugin {
  return {
    name: 'kumobeat-lab-save',
    configureServer(server) {
      server.middlewares.use('/__lab/save', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = '';
        req.on('data', (chunk: Buffer) => (body += chunk.toString()));
        req.on('end', () => {
          try {
            const data = JSON.parse(body) as { name?: string };
            const name = String(data.name ?? 'result').replace(/[^\w.-]/g, '_');
            const dir = join(process.cwd(), 'docs/feasibility/listening');
            mkdirSync(dir, { recursive: true });
            writeFileSync(join(dir, `${name}.json`), JSON.stringify(data, null, 1));
            res.statusCode = 200;
            res.end('saved');
          } catch {
            res.statusCode = 400;
            res.end('bad request');
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [labSave()],
  server: { port: 5180, strictPort: true },
  build: { target: 'es2022' },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
