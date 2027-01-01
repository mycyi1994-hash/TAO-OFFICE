// Records SN13 working inside the product, from your own computer. One command:
//   node scripts/sn13-demo.mjs
// It installs what it needs once, starts the product on this computer only, asks SN13 for real posts
// through the product's own screen and adapter, and saves the recording as one file.
// The key comes from .dev.vars. It never goes into the page, the recording or the printed text.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { gzipSync } from 'node:zlib'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const stop = (text) => {
  console.log('\n' + text)
  process.exit(1)
}
const keys = existsSync('.dev.vars') ? parseEnv(readFileSync('.dev.vars', 'utf8')) : {}
if (!keys.MACROCOSMOS_API_KEY)
  stop('No SN13 key in .dev.vars. Run node scripts/check-subnets.mjs once and paste the key there.')
if (!existsSync('node_modules/playwright-core') || !existsSync('node_modules/esbuild')) {
  console.log('1/4 Installing once. This takes one or two minutes.')
  if (spawnSync('npm ci --no-audit --no-fund --loglevel=error', { stdio: 'inherit', shell: true }).status)
    stop('The installation failed. Please send the text above.')
} else console.log('1/4 Already installed.')
console.log('2/4 Building the page.')
const page13 = 'outputs/sn13-page.html'
if (spawnSync(process.execPath, ['scripts/offline.mjs', '--server', page13], { stdio: 'inherit' }).status)
  stop('The page could not be built. Please send the text above.')

const { http2Post } = await import('./http2-post.mjs')
const { community, publicProof, receipts } = await import('../lib/providers.ts')
const plainFetch = globalThis.fetch
const gateway = 'https://constellation.api.cloud.macrocosmos.ai'
const calls = []
globalThis.fetch = async (url, init = {}) => {
  if (new URL(url).origin !== gateway) return plainFetch(url, init)
  const started = Date.now()
  const target = String(url).replace(gateway, process.env.SN13_ORIGIN || gateway)
  try {
    const r = await http2Post(target, init.headers, init.body, { signal: init.signal })
    calls.push('HTTP ' + r.status + ' in ' + (Date.now() - started) + ' ms')
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json' } })
  } catch (e) {
    calls.push('no answer after ' + (Date.now() - started) + ' ms')
    throw e
  }
}
let office = null
let version = 0
const api = {
  'GET /api/state': () => ({ data: office, version, tools: { 13: true, 19: true }, models: [] }),
  'POST /api/state': (b) => ((office = b.data), { version: ++version }),
  'POST /api/tools': async (b) => {
    const started = Date.now()
    const info = {}
    const result =
      b.net === 13
        ? await community(keys, String(b.query), Number(b.days) || 7, info)
        : b.publicCheck
          ? await publicProof()
          : await receipts({}, b.hashes, b.sender, b.from, b.until)
    return { result, info, net: b.net, time: Date.now() - started, at: new Date().toISOString() }
  },
}
const html = readFileSync(page13)
const server = createServer(async (req, res) => {
  const send = (code, body, type = 'application/json') => res.writeHead(code, { 'content-type': type }).end(body)
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host || '')) return send(403, '{}')
  const handler = api[req.method + ' ' + req.url.split('?')[0]]
  if (!handler) return req.url.startsWith('/api/') ? send(404, '{}') : send(200, html, 'text/html; charset=utf-8')
  let text = ''
  for await (const chunk of req) text += chunk
  try {
    send(200, JSON.stringify(await handler(text ? JSON.parse(text) : {})))
  } catch (e) {
    send(502, JSON.stringify({ error: String(e?.message || e).slice(0, 200) }))
  }
})
await new Promise((ready) => server.listen(0, '127.0.0.1', ready))

const { chromium } = await import('playwright-core')
let browser
for (const choice of process.env.CHROME ? [{ executablePath: process.env.CHROME }] : [{ channel: 'msedge' }, { channel: 'chrome' }])
  browser ||= await chromium.launch(choice).catch(() => null)
if (!browser) stop('Neither Edge nor Chrome was found on this computer.')
console.log('3/4 Recording. SN13 usually takes 8 to 30 seconds to answer.')
const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, locale: 'en-US' })
await context.addInitScript(() =>
  addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div')
    dot.style.cssText =
      'position:fixed;z-index:2147483647;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(94,234,212,.35);border:2px solid #5eead4;pointer-events:none;transition:transform .05s'
    document.documentElement.appendChild(dot)
    addEventListener('mousemove', (e) => (dot.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'), true)
  }),
)
const page = await context.newPage()
page.setDefaultTimeout(15000)
const dialog = page.getByRole('dialog')
const button = (name, root = page) => root.getByRole('button', { name, exact: typeof name === 'string' })
const sleep = (ms) => page.waitForTimeout(ms)
let mouse = { x: 800, y: 450 }
async function go(target, click = true) {
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  const to = { x: box.x + Math.min(box.width / 2, 220), y: box.y + box.height / 2 }
  for (let i = 1; i <= 16; i++) {
    await page.mouse.move(mouse.x + ((to.x - mouse.x) * i) / 16, mouse.y + ((to.y - mouse.y) * i) / 16)
    await sleep(16)
  }
  mouse = to
  await sleep(220)
  if (click) await page.mouse.click(to.x, to.y)
}
const frames = []
const marks = {}
let first = 0
let summary = ''
try {
  await page.goto('http://127.0.0.1:' + server.address().port + '/?lang=en')
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await button(/Demo mode/).first().click()
  await dialog.waitFor()
  await button('Live mode', dialog).click()
  await sleep(400)
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  const cdp = await context.newCDPSession(page)
  cdp.on('Page.screencastFrame', async (f) => {
    const t = f.metadata.timestamp
    first ||= t
    // Eight pictures a second are enough here and keep the file small.
    if (!frames.length || t - first - frames.at(-1).t >= 0.12) frames.push({ t: t - first, jpg: f.data })
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 1600, maxHeight: 900 })
  const mark = (name) => (marks[name] = first ? Date.now() / 1000 - first : 0)
  await sleep(900)
  await go(button(/Check a campaign payout/))
  await dialog.waitFor()
  await go(dialog.getByText('Check real records', { exact: true }))
  await sleep(400)
  await go(dialog.getByLabel(/I am allowed to review/))
  const word = dialog.getByLabel('Event keyword')
  await go(word)
  await word.pressSequentially('Bittensor', { delay: 70 })
  await sleep(300)
  mark('ask')
  await go(button(/SN13 question lookup/, dialog))
  const list = dialog.locator('summary', { hasText: 'SN13 · questions and posts' })
  await Promise.race([list.waitFor({ timeout: 45000 }), dialog.getByRole('alert').first().waitFor({ timeout: 45000 }).then(() => Promise.reject(Error('the screen reported an error')))])
  mark('answer')
  await sleep(500)
  await go(list)
  await sleep(5000)
  summary = (await list.innerText()).trim()
  await cdp.send('Page.stopScreencast')
} catch (e) {
  summary = 'The recording stopped: ' + String(e?.message || e).split('\n')[0]
  await page.screenshot({ path: 'outputs/sn13-stopped.png' }).catch(() => {})
}
await browser.close()
server.close()
mkdirSync('outputs', { recursive: true })
writeFileSync('outputs/sn13-demo.gz', gzipSync(JSON.stringify({ made: new Date().toISOString(), marks, calls, summary, frames })))
console.log('4/4 ' + (marks.answer ? 'Done.' : 'It did not finish.'))
console.log('\nSN13 requests · ' + (calls.join(' · ') || 'none') + '\nOn the screen · ' + summary)
console.log('\nPlease send this file: ' + fileURLToPath(new URL('../outputs/sn13-demo.gz', import.meta.url)))
process.exit(0)
