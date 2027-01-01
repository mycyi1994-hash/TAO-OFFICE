// Records the English demo from the production preview. Frames come from the browser's
// screencast with their own timestamps, so the picture stays sharp and in step with the narration.
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
// Run from the project root: node scripts/demo-video/record.mjs, then python3 scripts/demo-video/assemble.py
const here = new URL('.', import.meta.url).pathname
const dir = (process.env.VIDEO_DIR || 'outputs/video') + '/'
const url = process.env.APP_URL || 'http://127.0.0.1:3000/'
const only = process.argv[2] // optional: stop after this segment id
// VIDEO_SET=live uses live-scenes.mjs and live-narration.json against npm run live:local.
const set = process.env.VIDEO_SET ? process.env.VIDEO_SET + '-' : ''
// assemble.py --voice writes the narration first, so each scene can last as long as its audio.
const narration = JSON.parse(readFileSync(here + set + 'narration.json', 'utf8'))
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
await page.getByText(set ? 'Saved' : 'Saved on this device', { exact: true }).first().waitFor({ state: 'attached' })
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
if (set) await (await import('./' + set + 'scenes.mjs')).prepare({ page, dialog, button, sleep })
// Waiting for a provider is shown shorter than it was. Each cut moves later frames and marks forward,
// and an inserted clip moves them back. The film clock runs on what the viewer sees.
const cuts = []
const now = () => Date.now() / 1000
const film = (t) => t - cuts.reduce((sum, c) => sum + (t >= c.to ? c.to - c.from - c.keep : t > c.from ? (t - c.from) * (1 - c.keep / (c.to - c.from)) : 0), 0)
async function shorten(work, keep = 3) {
  const from = now()
  const value = await work()
  const to = now()
  if (to - from > keep) cuts.push({ from, to, keep })
  return value
}
const clips = []
// Shows frames recorded elsewhere, from one of their seconds to another, with one wait inside made shorter.
function insert(folder, { from, to, wait, keep = 3, skip = [], hold = 0 }) {
  const info = JSON.parse(readFileSync(folder + '/info.json', 'utf8'))
  const at = now()
  const clock = (t) => (t <= wait[0] ? t : t >= wait[1] ? t - (wait[1] - wait[0]) + keep : wait[0] + ((t - wait[0]) * keep) / (wait[1] - wait[0])) - from
  const pictures = info.t.flatMap((t, i) => (t >= from && t <= to && !skip.includes(i) ? [{ file: folder + '/' + String(i).padStart(4, '0') + '.jpg', t: clock(t) }] : []))
  const length = clock(to) + hold
  clips.push({ at, pictures, length })
  // The clip takes no real time, so the film clock jumps ahead by its length.
  cuts.push({ from: at, to: at, keep: length })
}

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
const began = now()
const marks = []
let current
// Starts a narration segment and returns a function that waits until its audio has ended.
function say(id) {
  current = { id, at: film(now()) - began }
  marks.push(current)
  const until = film(now()) + length[id] + 0.55
  return async () => {
    const left = (until - film(now())) * 1000
    if (left > 0) await sleep(left)
  }
}
const steps = (await import('./' + set + 'scenes.mjs')).default
try {
  await sleep(600)
  for (const [id, scene] of steps) {
    const done = say(id)
    await scene({ page, dialog, button, go, type, sleep, shorten, insert })
    await done()
    if (only === id) break
  }
  await sleep(900)
} finally {
  await client.send('Page.stopScreencast').catch(() => {})
  await sleep(300)
  // Every picture on the film clock, recorded ones and inserted ones. Each lasts until the next one.
  const end = film(now())
  const shown = [
    ...frames.map((f) => ({ file: 'frames/' + f.name, at: film(f.at) })),
    ...clips.flatMap((c) => c.pictures.map((p) => ({ file: p.file, at: film(c.at) - c.length + p.t }))),
  ]
    .filter((f) => f.file[0] !== 'f' || !clips.some((c) => f.at > film(c.at) - c.length && f.at < film(c.at)))
    .sort((a, b) => a.at - b.at)
  const lines = shown.map((f, i) => "file '" + f.file + "'\nduration " + Math.max(0.02, (shown[i + 1]?.at ?? end) - f.at).toFixed(3))
  if (shown.length) lines.push("file '" + shown.at(-1).file + "'")
  writeFileSync(dir + 'frames.txt', lines.join('\n') + '\n')
  // Frame timestamps and marks share the machine clock.
  const first = shown[0]?.at ?? began
  writeFileSync(
    dir + 'marks.json',
    JSON.stringify({ length: end - first, marks: marks.map((m) => ({ id: m.id, at: m.at - (first - began) })) }, null, 1),
  )
  console.log('waits', cuts.map((c) => (c.to - c.from).toFixed(1) + '>' + c.keep.toFixed(1)).join(' '))
  console.log('frames', frames.length, 'seconds', (end - first).toFixed(1), JSON.stringify(marks.map((m) => [m.id, +m.at.toFixed(1)])))
  await browser.close()
}
