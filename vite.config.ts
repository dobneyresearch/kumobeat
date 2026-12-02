import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import { openPlugin } from './tools/publish-open';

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
 * Development only: the author's own recordings, of their voice (the syllable bench) into private/voice/ and of their
 * guitar (the guitar listening page) into private/guitar/ (ignored by git: they stay on this computer and are never
 * committed).
 */
function ownSave(what: 'voice' | 'guitar'): Plugin {
  return {
    name: `kumobeat-${what}-save`,
    configureServer(server) {
      server.middlewares.use(`/__lab/${what}/`, (req, res) => {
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
          const dir = join(process.cwd(), 'private', what);
          mkdirSync(dir, { recursive: true });
          writeFileSync(join(dir, name), Buffer.concat(chunks));
          res.statusCode = 200;
          res.end('saved');
        });
      });
    },
  };
}

/**
 * The speed meter's report sent from a phone on the home network (30 Nov, the author: no email on mobile devices; "can I use the local
 * wifi network as a private website so the phone uses that?"). `npm run phone` serves the built app to the network; the meter's "Send to
 * this computer" posts here, and the report is kept in private/perf/ (ignored by git: it names the phone). Development and preview only.
 */
function perfSave(): Plugin {
  const take = (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end();
      return;
    }
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
      if (body.length > 200_000) req.destroy();
    });
    req.on('end', () => {
      try {
        const data = JSON.parse(body) as object;
        const dir = join(process.cwd(), 'private', 'perf');
        mkdirSync(dir, { recursive: true });
        const name = `perf-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
        writeFileSync(join(dir, name), JSON.stringify(data, null, 1));
        res.statusCode = 200;
        res.end(name);
      } catch {
        res.statusCode = 400;
        res.end('bad report');
      }
    });
  };
  return {
    name: 'kumobeat-perf-save',
    configureServer: (server) => void server.middlewares.use('/__perf', take),
    configurePreviewServer: (server) => void server.middlewares.use('/__perf', take),
  };
}

/** Which commit this is, for Copy settings (a change not committed says so). */
function commit(): string {
  try {
    const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain', '--untracked-files=no') ? ' with changes' : '');
  } catch {
    return 'unknown';
  }
}

export default defineConfig(({ command, isPreview }) => ({
  // Shared from https://dobneyresearch.com/kumobeat/ (22 Nov): the build lives under that path; development at the root.
  // (The preview of the build too, for `npm run phone`: it had served the page at the top and its scripts nowhere, 30 Nov.)
  base: command === 'build' || isPreview ? '/kumobeat/' : '/',
  define: { __KUMOBEAT_BUILD__: JSON.stringify(commit()) },
  plugins: [labSave(), ownSave('voice'), ownSave('guitar'), perfSave(), openPlugin()],
  server: { port: 5180, strictPort: true },
  // Served to the home network over https (`npm run phone`): Firefox allows the audio worklets only on a secure page, and a phone on
  // the network isn't this computer (30 Nov: "e.audioWorklet is undefined"). The certificate is made for this computer and kept in
  // private/cert/ (ignored by git); the phone is asked once to accept it.
  preview: existsSync('private/cert/key.pem') ? { https: { key: readFileSync('private/cert/key.pem'), cert: readFileSync('private/cert/cert.pem') } } : {},
  build: { target: 'es2022' },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // (Some compose every style many times over: 5 s, the default, is close on a busy machine.)
    testTimeout: 20000,
  },
}));
