// Records the English demo from the production preview. Frames come from the browser's
// screencast with their own timestamps, so the picture stays sharp and in step with the narration.
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
// Run from the project root: node scripts/demo-video/record.mjs, then python3 scripts/demo-video/assemble.py
const here = new URL('.', import.meta.url).pathname
const dir = (process.env.VIDEO_DIR || 'outputs/video') + '/'
const url = process.env.APP_URL || 'http://127.0.0.1:3000/'
const only = process.argv[2] // optional: stop after this segment id
// assemble.py --voice writes the narration first, so each scene can last as long as its audio.
const narration = JSON.parse(readFileSync(here + 'narration.json', 'utf8'))
const timing = JSON.parse(readFileSync(dir + 'durations.json', 'utf8'))
const length = Object.fromEntries(narration.map((n) => [n.id, timing[n.id]]))
rmSync(dir + 'frames', { recursive: true, force: true })
mkdirSync(dir + 'frames', { recursive: true })
const W = 1600,
  H = 900
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium' })
const context = await browser.newContext({ viewport: { width: W, height: H }, locale: 'en-US' })
await context.addInitScript(() => {
  // Demo replies arrive in 420 ms. Slow them so each step is visible in the recording.
  const wait = window.setTimeout
  window.setTimeout = (fn, ms, ...rest) => wait(fn, ms === 420 ? 2300 : ms, ...rest)
  // The screencast has no pointer, so draw one.
  addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div')
    dot.style.cssText =
      'position:fixed;z-index:2147483647;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(94,234,212,.35);border:2px solid rgba(94,234,212,.95);pointer-events:none;transition:transform .12s ease,background .12s ease;transform:translate(-100px,-100px)'
    document.documentElement.appendChild(dot)
    let x = -100,
      y = -100
    const place = (scale) => (dot.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')')
    addEventListener('mousemove', (e) => ((x = e.clientX), (y = e.clientY), place(1)), true)
    addEventListener('mousedown', () => (place(0.7), (dot.style.background = 'rgba(94,234,212,.8)')), true)
    addEventListener('mouseup', () => (place(1), (dot.style.background = 'rgba(94,234,212,.35)')), true)
  })
})
const page = await context.newPage()
page.setDefaultTimeout(15000)
page.on('pageerror', (e) => console.log('PAGEERR', e.message))
await page.goto(url + '?lang=en')
await page.getByText('Saved on this device', { exact: true }).first().waitFor({ state: 'attached' })
await page.evaluate(() => document.fonts.ready)
const dialog = page.getByRole('dialog')
const button = (name, root = page) => root.getByRole('button', { name, exact: typeof name === 'string' })
const sleep = (ms) => page.waitForTimeout(ms)
// Move the pointer to an element in small steps, then click it.
async function go(locator, { click = true, hold = 250 } = {}) {
  const target = locator.first()
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 22 })
  await sleep(hold)
  if (click) await target.click()
}
const type = (locator, text) => locator.pressSequentially(text, { delay: 38 })

const client = await context.newCDPSession(page)
const frames = []
client.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  const name = 'f' + String(frames.length).padStart(5, '0') + '.jpg'
  writeFileSync(dir + 'frames/' + name, Buffer.from(data, 'base64'))
  frames.push({ name, at: metadata.timestamp })
  client.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
})
await page.mouse.move(W / 2, H / 2)
await client.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 })
const began = Date.now() / 1000
const marks = []
let current
// Starts a narration segment and returns a function that waits until its audio has ended.
function say(id) {
  current = { id, at: Date.now() / 1000 - began }
  marks.push(current)
  const until = Date.now() + (length[id] + 0.55) * 1000
  return async () => {
    const left = until - Date.now()
    if (left > 0) await sleep(left)
  }
}
const steps = (await import('./scenes.mjs')).default
try {
  await sleep(600)
  for (const [id, scene] of steps) {
    const done = say(id)
    await scene({ page, dialog, button, go, type, sleep })
    await done()
    if (only === id) break
  }
  await sleep(900)
} finally {
  await client.send('Page.stopScreencast').catch(() => {})
  await sleep(300)
  const end = Date.now() / 1000
  // Each frame lasts until the next one arrives.
  const lines = frames.map((f, i) => {
    const next = frames[i + 1]?.at ?? end
    return "file 'frames/" + f.name + "'\nduration " + Math.max(0.02, next - f.at).toFixed(3)
  })
  if (frames.length) lines.push("file 'frames/" + frames.at(-1).name + "'")
  writeFileSync(dir + 'frames.txt', lines.join('\n') + '\n')
  // Frame timestamps and marks share the machine clock.
  const first = frames[0]?.at ?? began
  writeFileSync(
    dir + 'marks.json',
    JSON.stringify({ length: end - first, marks: marks.map((m) => ({ id: m.id, at: m.at - (first - began) })) }, null, 1),
  )
  console.log('frames', frames.length, 'seconds', (end - first).toFixed(1), JSON.stringify(marks.map((m) => [m.id, +m.at.toFixed(1)])))
  await browser.close()
}
