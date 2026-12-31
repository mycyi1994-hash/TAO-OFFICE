// npm run offline && node tests/office-seats.mjs
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = 'http://office-seats.invalid/'
const html = process.argv[2] || 'outputs/TAO_Office_Demo.html'
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium' })
const page = await browser.newPage({
  locale: 'ko-KR',
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
})
page.setDefaultTimeout(8000)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
await page.route('**/*', (route) => {
  if (route.request().url() === url) return route.fulfill({ path: html, contentType: 'text/html' })
  errors.push('Unexpected request ' + route.request().url().slice(0, 80))
  return route.abort()
})
const dialog = page.getByRole('dialog')
const button = (name, root = page) => root.getByRole('button', { name, exact: typeof name === 'string' })

async function checkWidth(width) {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  const failures = await page
    .locator(
      'html,.oh-top,.pf-tools,.pf-layout,.pf-office,.pf-scroll,.pf-contact,.pf-work,.pf-action,.pf-reviews,.pf-filter,.pf-reviews .jobTable',
    )
    .evaluateAll((nodes) =>
      nodes
        .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
        .map((e) => e.className || e.tagName),
    )
  assert.deepEqual(failures, [], width + 'px overflow: ' + failures)
  const clipped = await page.locator('.pf-scroll').evaluate((view) => {
    const bounds = view.getBoundingClientRect()
    return Array.from(view.querySelectorAll('.pf-label'))
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return (
          r.left < bounds.left - 1 ||
          r.right > bounds.right + 1 ||
          r.top < bounds.top - 1 ||
          r.bottom > bounds.bottom + 1
        )
      })
      .map((el) => el.textContent)
  })
  assert.deepEqual(clipped, [], width + 'px clipped seats: ' + clipped)
}

try {
  await page.goto(url)
  await page.locator('.oh-area').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await button('픽셀 오피스').click()
  await button('루나 좌석').waitFor()
  assert.equal(await page.locator('.pf-desk').count(), 5)
  // Spatial order differs from employee order. Arrow keys move focus and selection together.
  await button('루나 좌석').focus()
  for (const [key, person] of [
    ['ArrowLeft', '레오'],
    ['ArrowDown', '노아'],
    ['End', '로지'],
    ['Home', '노아'],
  ]) {
    await page.keyboard.press(key)
    const selected = button(person + ' 좌석')
    assert.equal(await selected.getAttribute('aria-pressed'), 'true', key)
    assert(await selected.evaluate((el) => el === document.activeElement), key)
    assert((await page.locator('.pf-member').innerText()).includes(person))
  }
  await button('루나 좌석').click()

  const draft = page.getByLabel('업무 지시', { exact: true })
  const memo = 'Orbit Days 지급 내역을 확인해 주세요.'
  await draft.fill(memo)
  const seat = button('루나 좌석')
  assert(await seat.locator('.pf-pencil').isVisible())
  assert.match(
    await seat.evaluate(
      (el) => document.getElementById(el.getAttribute('aria-describedby')).textContent,
    ),
    /보내지 않은 초안/,
  )
  const jobs = page.locator('.pf-reviews .taskRow')
  assert.equal(await jobs.count(), 2)
  await button(/루나 담당 1/).click()
  assert.equal(await jobs.count(), 1)
  assert.match(await jobs.innerText(), /Orbit Days/)
  await button('노아 좌석').click()
  assert.equal(await draft.inputValue(), '')
  assert.match(await jobs.innerText(), /Orbit Days/)
  await button('민트 좌석').click()
  assert.match(await jobs.innerText(), /커뮤니티 FAQ/)
  await button('레오 좌석').click()
  assert.equal(await jobs.count(), 0)
  await button('팀 전체 보기').click()
  assert.equal(await jobs.count(), 2)
  await seat.click()
  assert.equal(await draft.inputValue(), memo)
  await page.locator('.pf-assignment button').click()
  await dialog.waitFor()
  assert.match(await dialog.innerText(), /Orbit Days/)
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(await draft.inputValue(), memo)
  await draft.fill('')
  assert.equal(await seat.locator('.pf-pencil').count(), 0)
  console.log('PASS member drafts, current work, shared tasks, empty filter and team reset')

  await button('공간 설정').click()
  await button('자리 배치').click()
  const luna = button('루나 자리 선택')
  const leo = button('레오 자리 선택')
  const position = (el) => el.evaluate((node) => [node.style.left, node.style.top])
  const first = await position(luna),
    second = await position(leo)
  await luna.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowLeft')
  assert.deepEqual(await position(luna), first, 'changing focus must not commit a swap')
  await page.keyboard.press('Enter')
  assert.deepEqual(await position(luna), second)
  assert.deepEqual(await position(leo), first)
  const undo = button('자리 교환 되돌리기')
  await undo.click()
  assert.deepEqual(await position(luna), first)
  assert.deepEqual(await position(leo), second)
  assert.equal(await undo.count(), 0)
  await button('배치 완료').click()
  console.log('PASS spatial keyboard navigation, explicit swap, undo')

  for (const width of [
    1440, 1280, 1180, 1050, 941, 940, 880, 760, 690, 625, 560, 480, 414, 390, 360, 320,
  ]) {
    await checkWidth(width)
  }
  const roster = page.locator('.pf-roster')
  const physicalOrder = await page.locator('.pf-desk').evaluateAll((nodes) =>
    nodes
      .map((button) => ({
        x: button.offsetLeft,
        y: button.offsetTop,
        name: button.getAttribute('aria-label').replace(/ 좌석$/, ''),
      }))
      .sort((a, b) => (Math.abs(a.y - b.y) < 10 ? a.x - b.x : a.y - b.y))
      .map((item) => item.name),
  )
  assert.deepEqual(
    await roster.locator('button').allInnerTexts(),
    physicalOrder,
    'phone roster follows the seats',
  )
  await roster.getByText('민트', { exact: true }).click()
  assert.equal(await button('민트 좌석').getAttribute('aria-pressed'), 'true')
  await button('루나 좌석').click()
  assert.deepEqual(errors, [])
  console.log('PASS 16 widths, full room fit, phone seat selection, no network')
} finally {
  await browser.close()
}
