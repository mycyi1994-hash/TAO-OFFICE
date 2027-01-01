import { build } from 'esbuild'
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
// With --server the same page talks to a local server on its own origin (see scripts/sn13-demo.mjs).
const server = process.argv.includes('--server')
const logo = 'data:image/svg+xml;base64,' + readFileSync('public/favicon.svg').toString('base64')
// The order and the layer match app/legacy.css. craft.css follows, outside the layer.
const style = [
  'globals',
  'workspace',
  'floor/office',
  'floor/workspace',
  'floor/frame',
  'studio',
  'floor/press',
  'auxiliary',
  'teamHome',
  'deskFinish',
  'employee',
  'collaboration',
  'entry',
]
  .map((name) => readFileSync('app/' + name + '.css', 'utf8'))
  .join('\n')
  .replace(
    /url\(['"]?\.\/([\w-]+\.webp)['"]?\)/g,
    (_m, file) =>
      'url(data:image/webp;base64,' + readFileSync('app/floor/' + file).toString('base64') + ')',
  )
  .replace(
    /url\(['"]?\/([\w.-]+\.(webp|woff2))['"]?\)/g,
    (_match, file, ext) =>
      'url(data:' +
      (ext === 'woff2' ? 'font/woff2' : 'image/webp') +
      ';base64,' +
      readFileSync('public/' + file).toString('base64') +
      ')',
  )
const built = await build({
  stdin: {
    contents:
      'import {createRoot} from "react-dom/client";import Page from "./app/page";createRoot(document.getElementById("office")).render(<Page/>)',
    loader: 'tsx',
    resolveDir: process.cwd(),
  },
  write: false,
  minify: true,
  bundle: true,
  format: 'iife',
  platform: 'browser',
  jsx: 'automatic',
  target: ['es2022'],
  define: { 'process.env.NODE_ENV': '"production"', OFFLINE_DEMO: String(!server) },
  legalComments: 'inline',
  plugins: [
    {
      name: 'local-img',
      setup(b) {
        b.onLoad({ filter: /app[\\/]page\.tsx$/ }, ({ path }) => ({
          contents: readFileSync(path, 'utf8').replaceAll('/favicon.svg', logo),
          loader: 'tsx',
        }))
      },
    },
  ],
})
const js = built.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const html =
  '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data:; font-src data:; connect-src ' +
  (server ? "'self' " : '') +
  'https://rpc-base.blockmachine.io; base-uri \'none\'; form-action \'none\'"><link rel="icon" href="' +
  logo +
  '"><title>TAO Office · Offline Studio</title><style>' +
  '@layer legacy{' +
  style +
  '}' +
  readFileSync('app/craft.css', 'utf8') +
  '</style><!-- ' +
  readFileSync('public/Pretendard-LICENSE.txt', 'utf8') +
  ' --></head><body><div id="office"></div><noscript>Open this file in a browser with JavaScript enabled.</noscript><script>' +
  js +
  '</script></body></html>'
const file = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'outputs/TAO_Office_Demo.html'
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, html)
console.log('Offline build', file, Buffer.byteLength(html), 'bytes')
