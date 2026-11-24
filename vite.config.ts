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

/**
 * Development only: the syllable bench's recordings of the author's own voice, saved into private/voice/ (ignored by
 * git: they stay on this computer and are never committed).
 */
function voiceSave(): Plugin {
  return {
    name: 'kumobeat-voice-save',
    configureServer(server) {
      server.middlewares.use('/__lab/voice/', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        const name = decodeURIComponent((req.url ?? '').replace(/^\//, '')).replace(/[^\w.-]/g, '_');
        if (!/^[\w-]+\.(ogg|webm|wav)$/.test(name)) {
          res.statusCode = 400;
          res.end('bad name');
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const dir = join(process.cwd(), 'private/voice');
          mkdirSync(dir, { recursive: true });
          writeFileSync(join(dir, name), Buffer.concat(chunks));
          res.statusCode = 200;
          res.end('saved');
        });
      });
    },
  };
}

export default defineConfig(({ command }) => ({
  // Shared from https://dobneyresearch.com/kumobeat/ (22 Nov): the build lives under that path; development at the root.
  base: command === 'build' ? '/kumobeat/' : '/',
  plugins: [labSave(), voiceSave()],
  server: { port: 5180, strictPort: true },
  build: { target: 'es2022' },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // (Some compose every style many times over: 5 s, the default, is close on a busy machine.)
    testTimeout: 20000,
  },
}));
