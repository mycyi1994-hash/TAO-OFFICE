// npm run offline && node tests/team-home.mjs
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const url = 'http://team-home.invalid/'
const html = process.argv[2] || 'outputs/TAO_Office_Demo.html'
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium' })
const errors = []
const p = await b.newPage({
  viewport: { width: 1440, height: 900 },
  locale: 'ko-KR',
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
})
p.on('pageerror', (e) => errors.push(e.message))
p.setDefaultTimeout(5000)
await p.route('**/*', (r) => {
  if (r.request().url() === url) return r.fulfill({ path: html, contentType: 'text/html' })
  errors.push('Unexpected network request ' + r.request().url().slice(0, 60))
  return r.abort()
})
const btn = (name) => p.getByRole('button', { name, exact: typeof name === 'string' })
const dialog = p.getByRole('dialog')
async function open(action, name) {
  await action.click()
  await dialog.waitFor()
  if (name) assert.equal(await dialog.getAttribute('aria-label'), name)
  await p.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
}
try {
  await p.goto(url)
  await p.locator('.oh-area').waitFor()
  await p.getByText('이 기기 저장', { exact: true }).first().waitFor({ state: 'attached' })
  await p.evaluate(async () => {
    await document.fonts.ready
    const fonts = await document.fonts.load('500 15px "Pretendard Variable"', '팀 홈 10 USDC')
    if (!fonts.length || fonts[0].status !== 'loaded') throw Error('Missing Pretendard')
    const weight = (selector) => Number(getComputedStyle(document.querySelector(selector)).fontWeight)
    if (weight('.oh-doc strong') <= weight('.oh-doc span')) throw Error('Review title lost emphasis')
    if (getComputedStyle(document.querySelector('.oh-row time')).fontVariantNumeric !== 'tabular-nums')
      throw Error('Uneven table digits')
    const wall = document.querySelector('.oh-wall')
    if (wall.width < 500 || wall.height !== 120) throw Error('Incorrect canvas grid')
    const pixels = wall.getContext('2d').getImageData(0, 0, wall.width, wall.height)
    if (new Set(new Uint32Array(pixels.data.buffer)).size < 64) throw Error('Missing scene')
    if (document.querySelectorAll('.oh-face svg').length < 5) throw Error('Missing pixel faces')
    for (const icon of document.querySelectorAll('.oh-mark, .oh-face svg, .oh-enter svg:first-child')) {
      if (getComputedStyle(icon).shapeRendering !== 'crispedges')
        throw Error('Non-pixel icon: ' + icon.outerHTML.slice(0, 150))
    }
  })
  assert.equal(await p.locator('.oh-req').count(), 2)
  assert.equal(await p.locator('.oh-row').count(), 3)
  assert.match(await p.locator('.oh-req').first().innerText(), /루나.*노아/s)
  await p.mouse.move(1, 1)
  mkdirSync('outputs/checks', { recursive: true })
  await p.screenshot({ path: 'outputs/checks/Team-home.png', animations: 'disabled' })
  for (const [w, h] of [
    [320, 700],
    [360, 780],
    [390, 844],
    [540, 880],
    [620, 860],
    [700, 790],
    [800, 960],
    [935, 800],
    [941, 800],
    [1024, 768],
    [1130, 896],
    [1152, 800],
    [1280, 800],
    [1366, 768],
    [1440, 940],
    [1536, 960],
    [1920, 1080],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width: w, height: h })
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const faults = await p.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          'html,.oh-area,.oh-panel,.oh-links,.oh-scroll,.oh-body,.oh-req,.oh-row,.oh-top,.oh-requests,.oh-sign,.oh-names,.oh-meta small,.oh-row strong,.oh-row time',
        ),
      )
        .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2)
        .map((e) => e.className),
    )
    assert.deepEqual(faults, [], w + 'px overflow ' + faults)
    const wrongTypeface = await p.locator('.oh-area').evaluate((root) => {
      return Array.from(root.querySelectorAll('*'))
        .filter(
          (el) =>
            el.getClientRects().length &&
            [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim()) &&
            !getComputedStyle(el).fontFamily.startsWith('"Pretendard Variable"'),
        )
        .map((el) => el.className || el.nodeName)
    })
    assert.deepEqual(wrongTypeface, [], w + 'px unexpected font ' + wrongTypeface)
    // The title must sit completely on the dark wall, well clear of shelves and lights.
    const clearTitle = await p.locator('.oh-wall').evaluate((canvas) => {
      const glass = canvas.getBoundingClientRect()
      const title = document.querySelector('.oh-sign h1').getBoundingClientRect()
      const sx = canvas.width / glass.width,
        sy = canvas.height / glass.height
      const underTitle = canvas
        .getContext('2d')
        .getImageData(
          Math.floor((title.x - glass.x) * sx),
          Math.floor((title.y - glass.y) * sy),
          Math.ceil((title.width + 8) * sx),
          Math.ceil(title.height * sy),
        )
      return underTitle.data.every((value, i) => i % 4 === 3 || value <= 48)
    })
    assert(clearTitle, w + 'px artwork collides with the team title')
    if (w >= 941 && h >= 768)
      assert(
        await p.locator('.oh-links').evaluate((e) => e.scrollHeight <= e.clientHeight + 2),
        w + 'px default tools cropped',
      )
    if (w >= 1024) {
      const a = await p.locator('.oh-doc strong').first().boundingBox()
      const c = await p.locator('.oh-row strong').first().boundingBox()
      assert(Math.abs(a.x - c.x) < 3, w + ' text columns')
    }
  }
  console.log(
    'PASS readable type, tabular time, pixel scene and portraits, 18 sizes, no horizontal overflow, desktop alignment and sidebar',
  )

  await p.keyboard.press('Control+k')
  const searchField = dialog.getByRole('searchbox')
  await searchField.waitFor()
  await p.waitForFunction(() => document.activeElement?.getAttribute('type') === 'search')
  assert.equal(await dialog.evaluate((el) => getComputedStyle(el).animationName), 'none')
  await searchField.fill('검색결과없음xxxx')
  assert.equal(await p.locator('.commandItems button').count(), 0)
  await searchField.fill('')
  await p.keyboard.press('ArrowDown')
  assert.equal(await p.locator('.commandItems button').nth(1).getAttribute('data-current'), 'true')
  await p.keyboard.press('ArrowUp')
  await searchField.fill('루나')
  const matches = dialog.locator('.commandItems .ds-result')
  const nameStart = (await matches.first().locator('mark').first().boundingBox()).x
  const titleStarts = await matches
    .locator('.searchText')
    .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().left))
  assert(titleStarts.length >= 2 && titleStarts.every((x) => Math.abs(x - nameStart) < 2))
  await dialog.locator('.findScopes button').filter({ hasText: '업무' }).click()
  assert.equal(await matches.count(), titleStarts.length)
  await btn('검색어 지우기').click()
  assert.equal(await searchField.inputValue(), '')
  await searchField.fill('루나')
  await searchField.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })
  assert(await searchField.isVisible())
  await p.keyboard.press('Enter')
  await p.locator('.studioProfile').waitFor()
  assert.match(await p.locator('.personHero h1').innerText(), /루나/)
  await p.locator('.personBack').click()
  await p.locator('.oh-window').waitFor()
  console.log('PASS search focus, arrows, empty results, Korean IME, enter and return')
  await p.locator('.oh-fold').click()
  assert(!(await p.locator('#member-list').isVisible()))
  await p.locator('.oh-fold').click()
  await p.keyboard.press('Control+Backslash')
  await btn('사이드바 펼치기').waitFor()
  await p.keyboard.press('Control+Backslash')
  await p.locator('.oh-req').first().focus()
  await p.keyboard.press('Space')
  assert.match(await p.locator('.jobExcerpt').innerText(), /A10/)
  await p.keyboard.press('ArrowDown')
  assert.match(await p.locator('.jobExcerpt').innerText(), /지갑/)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('.jobExcerpt').count(), 0)
  const filter = p.getByLabel('최근 업무 상태')
  await filter.selectOption('진행 중')
  assert.equal(await p.locator('.oh-row').count(), 1)
  const owner = p.getByLabel('최근 업무 담당자')
  await owner.selectOption({ label: '루나' })
  assert.equal(await p.locator('.oh-row').count(), 0)
  await btn('필터 초기화').click()
  assert.equal(await filter.inputValue(), '')
  assert.equal(await owner.inputValue(), '')
  assert.equal(await p.locator('.oh-row').count(), 3)
  await btn('새 업무').click()
  const question = dialog.getByLabel('업무 요청')
  await question.fill('팀의 리서치 요청')
  await p.keyboard.press('Escape')
  await p.locator('.homeDraft').click()
  assert.equal(await question.inputValue(), '팀의 리서치 요청')
  await p.keyboard.press('Escape')
  console.log(
    'PASS roster, sidebar shortcuts, Space preview, arrows, Escape, status filter and draft resume',
  )
  await btn('루나 프로필').click()
  await p.locator('.deskJob').first().focus()
  await p.keyboard.press('ArrowDown')
  assert.match(await p.locator('#docTitle').innerText(), /회의록/)
  await btn('이전 문서').click()
  assert.match(await p.locator('#docTitle').innerText(), /Orbit Days/)
  assert(await btn('이전 문서').isDisabled())
  await btn('다음 문서').click()
  assert(await btn('다음 문서').isDisabled())
  await p.getByLabel('담당 업무 상태').selectOption('검토 대기')
  assert.equal(await p.locator('.deskJob').count(), 1)
  await p.locator('.docSources summary').click()
  assert(await p.locator('.docSources p').first().isVisible())
  await btn('후속 업무 맡기기').click()
  assert.match(await question.inputValue(), /Orbit Days[\s\S]*A10/)
  await question.fill('루나의 개인 초안')
  await p.keyboard.press('Escape')
  await btn('초안 이어쓰기').click()
  assert.equal(await question.inputValue(), '루나의 개인 초안')
  await p.keyboard.press('Escape')
  await p.locator('.relatedStaff button').first().click()
  assert.match(await p.locator('.personHero h1').innerText(), /노아/)
  await p.locator('.personBack').click()
  assert.match(await p.locator('.homeDraft').innerText(), /팀의 리서치 요청/)
  console.log(
    'PASS employee queue, source disclosure, follow-up with context, separate drafts and co-owner route',
  )
  await open(p.locator('.oh-req').first(), 'Orbit Days 캠페인 결과 보고서')
  await open(p.locator('.oh-req').last(), '커뮤니티 FAQ 업데이트')
  await open(p.locator('.oh-row').nth(1), '주간 마케팅 전략 회의록')
  await open(btn('새 업무'), '업무 배정')
  await open(btn('회의 소집'), '회의실')
  await open(btn('체험 모드'), '서브넷 설정')
  await open(btn('팀 관리'), '팀 관리')
  await open(btn('전체 보기'), '업무 보드')
  await open(p.locator('.oh-priority .oh-more'), '결재함')
  await p.locator('.oh-worker').first().hover()
  await open(btn('루나와 바로 대화'), '루나')
  await btn('루나 프로필').click()
  await p.locator('.personBack').click()
  await btn('픽셀 오피스').click()
  await p.locator('.pf-home').click()
  await btn('사이드바 접기').click()
  await btn('사이드바 펼치기').click()
  console.log('PASS 10 dialogs, profile, office and sidebar controls')
  await p.setViewportSize({ width: 390, height: 844 })
  await btn('메뉴').click()
  await open(btn('설정'), '오피스 설정')
  await btn('메뉴').click()
  await btn('탐색 닫기').click()
  await open(btn('새 업무'), '업무 배정')
  assert.deepEqual(errors, [])
  console.log('PASS mobile navigation, no uncaught exceptions or network requests')
} catch (e) {
  await p.screenshot({ path: 'outputs/checks/issue.png' })
  throw e
} finally {
  await b.close()
}
