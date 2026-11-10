// Builds cPanel-ready upload packages for the backend (NestJS) and the web app (Next.js).
//
//   node scripts/build-cpanel.mjs --api https://api.yourdomain.com
//
// Output (git-ignored): cpanel-deploy/backend.zip and cpanel-deploy/web.zip
// See docs/DEPLOY-CPANEL.md for what to do with them.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const api = arg('--api');
if (!api || !/^https?:\/\//.test(api)) {
  console.error('Usage: node scripts/build-cpanel.mjs --api https://api.yourdomain.com');
  process.exit(1);
}
const apiUrl = api.replace(/\/+$/, '');

const run = (cmd, cwd = root, env = {}) =>
  execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
const rm = (p) => fs.rmSync(p, { recursive: true, force: true });
const cp = (from, to) =>
  fs.cpSync(from, to, { recursive: true, dereference: true });

const out = path.join(root, 'cpanel-deploy');
rm(out);
fs.mkdirSync(out, { recursive: true });

// ---- build ---------------------------------------------------------------
// DATABASE_URL is only needed so `prisma generate` can parse the schema.
run('pnpm --filter @atlantech-pos/types build');
run('pnpm --filter @atlantech-pos/backend exec prisma generate', root, {
  DATABASE_URL: 'mysql://build:build@localhost:3306/build',
});
run('pnpm --filter @atlantech-pos/backend build');
// BACKEND_URL is baked into Next's /api rewrites at build time.
run('npx next build', path.join(root, 'apps/web'), { BACKEND_URL: apiUrl });

// ---- backend package -----------------------------------------------------
const be = path.join(out, 'backend');
const beSrc = path.join(root, 'apps/backend');
cp(path.join(beSrc, 'dist'), path.join(be, 'dist'));
cp(path.join(beSrc, 'prisma/schema.prisma'), path.join(be, 'prisma/schema.prisma'));
cp(path.join(beSrc, 'prisma/migrations'), path.join(be, 'prisma/migrations'));
const types = path.join(root, 'packages/types');
cp(path.join(types, 'dist'), path.join(be, 'packages/types/dist'));
cp(path.join(types, 'package.json'), path.join(be, 'packages/types/package.json'));

const pkg = JSON.parse(fs.readFileSync(path.join(beSrc, 'package.json'), 'utf8'));
pkg.dependencies['@atlantech-pos/types'] = 'file:./packages/types';
// `prisma` (CLI) stays in dependencies so "Run NPM Install" on cPanel can
// generate the client and run migrations without dev dependencies.
const beOut = {
  name: pkg.name,
  version: pkg.version,
  private: true,
  license: pkg.license,
  scripts: {
    postinstall: 'prisma generate',
    start: 'node dist/src/main.js',
    migrate: 'prisma migrate deploy',
  },
  dependencies: pkg.dependencies,
  engines: { node: '>=22' },
};
fs.writeFileSync(path.join(be, 'package.json'), JSON.stringify(beOut, null, 2));
fs.writeFileSync(path.join(be, '.npmrc'), 'legacy-peer-deps=true\n');
// Passenger-friendly startup file.
fs.writeFileSync(path.join(be, 'app.js'), "require('./dist/src/main.js');\n");

// ---- web package ---------------------------------------------------------
const web = path.join(out, 'web');
const standalone = path.join(root, 'apps/web/.next/standalone');
cp(standalone, web);
const webApp = path.join(web, 'apps/web');
cp(path.join(root, 'apps/web/.next/static'), path.join(webApp, '.next/static'));
if (fs.existsSync(path.join(root, 'apps/web/public'))) {
  cp(path.join(root, 'apps/web/public'), path.join(webApp, 'public'));
}
// Startup file at the app root so cPanel can use "app.js".
fs.writeFileSync(path.join(web, 'app.js'), "require('./apps/web/server.js');\n");

// ---- zip -----------------------------------------------------------------
const tar = process.platform === 'win32' ? 'C:\\Windows\\System32\\tar.exe' : 'tar';
for (const name of ['backend', 'web']) {
  run(`"${tar}" -a -cf ${name}.zip -C ${name} .`, out);
  console.log(`-> cpanel-deploy/${name}.zip`);
}
