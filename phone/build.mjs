// Builds dist/: the web app, and core.js for the native app. node build.mjs
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
const root = import.meta.dirname, dist = `${root}/dist`
rmSync(dist, { recursive: true, force: true }); mkdirSync(dist)
execFileSync(process.execPath, [`${root}/tools/build-art.mjs`])
cpSync(`${root}/public`, dist, { recursive: true })
cpSync(`${root}/node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2`, `${dist}/lilita.woff2`)
execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', `${root}/tools/icon.ts`, dist])
const common = { bundle: true, minify: true, target: 'safari16.4', legalComments: 'none', format: 'iife', tsconfigRaw: {} }
await build({ ...common, entryPoints: [`${root}/src/main.ts`], outfile: `${dist}/game.js` })
await build({ ...common, entryPoints: [`${root}/src/core-js.ts`], globalName: 'TouchBass', outfile: `${dist}/core.js` })
const version = createHash('sha256').update(['game.js', 'style.css', 'index.html'].map(f => readFileSync(`${dist}/${f}`)).join('')).digest('hex').slice(0, 10)
writeFileSync(`${dist}/sw.js`, readFileSync(`${dist}/sw.js`, 'utf8').replaceAll('VERSION', version))
// One file with everything inside, for places that take a single page.
const read = f => readFileSync(`${dist}/${f}`, 'utf8'), font = readFileSync(`${dist}/lilita.woff2`).toString('base64')
writeFileSync(`${root}/touch-bass.html`, read('index.html').replace(/<link rel="(manifest|apple-touch-icon|icon)".*\n/g, '')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>${read('style.css').replace('url(lilita.woff2)', `url(data:font/woff2;base64,${font})`)}</style>`)
  .replace('<script src="game.js"></script>', () => `<script>${read('game.js').replace(/<\/script/g, '<\\/script')}</script>`))
console.log(`dist/ ready, version ${version}, game.js ${Math.round(readFileSync(`${dist}/game.js`).length / 1024)} KB`)
