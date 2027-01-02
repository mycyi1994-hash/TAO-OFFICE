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
const input = p.getByLabel('요청 내용')
const recipient = p.getByLabel('요청할 팀원')
const jobs = p.locator('.workQueue [data-job]')
const waiting = btn(/^검토 대기/)
const chooseTask = () => btn('업무 지시').click()
const draft = '팀의 리서치 요청'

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
    if (weight('.lineTitle strong') <= weight('.lineOwner .oh-names'))
      throw Error('Review title lost emphasis')
    if (getComputedStyle(document.querySelector('.oh-row time')).fontVariantNumeric !== 'tabular-nums')
      throw Error('Uneven table digits')
    if (document.querySelector('.oh-window, .oh-wall')) throw Error('Decorative header returned')
    if (document.querySelectorAll('.oh-face svg').length < 5) throw Error('Missing pixel faces')
    for (const icon of document.querySelectorAll('.oh-mark, .oh-face svg')) {
      if (getComputedStyle(icon).shapeRendering !== 'crispedges')
        throw Error('Non-pixel icon: ' + icon.outerHTML.slice(0, 150))
    }
  })
  assert(await input.isVisible())
  assert(await btn('보내기').isDisabled())
  assert.equal(await btn('대화').getAttribute('aria-pressed'), 'true')
  assert.equal(await jobs.count(), 5)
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
          'html,.oh-area,.oh-panel,.oh-links,.oh-scroll,.entryDesk,.requestArea,.requestBox,.composeFoot,.requestModes,.indexBar,.oh-req,.oh-row,.oh-top,.oh-meta small,.lineStatus,.jobLine time',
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
    const composer = await p.locator('.requestBox').boundingBox()
    const queue = await p.locator('.workQueue').boundingBox()
    assert(
      composer.y >= 0 && composer.y + composer.height < h && composer.y + composer.height <= queue.y,
      w + 'px first request without scrolling',
    )
    assert(Math.abs(composer.x - queue.x) < 3, w + 'px composer and queue alignment')
    if (w >= 941 && h >= 768)
      assert(
        await p.locator('.oh-links').evaluate((e) => e.scrollHeight <= e.clientHeight + 2),
        w + 'px default tools cropped',
      )
    if (w >= 1024) {
      const a = await p.locator('.oh-req .lineTitle strong').first().boundingBox()
      const c = await p.locator('.oh-row strong').first().boundingBox()
      assert(Math.abs(a.x - c.x) < 3, w + ' text columns')
    }
  }
  console.log(
    'PASS readable type, tabular time, request before queue, pixel portraits, 18 sizes, no horizontal overflow, desktop alignment and sidebar',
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
  await input.waitFor()
  console.log('PASS search focus, arrows, empty results, Korean IME, enter and return')
  await p.locator('.oh-fold').click()
  assert(!(await p.locator('#member-list').isVisible()))
  await p.locator('.oh-fold').click()
  await p.keyboard.press('Control+Backslash')
  await btn('사이드바 펼치기').waitFor()
  await p.keyboard.press('Control+Backslash')
  await waiting.click()
  assert.equal(await waiting.getAttribute('aria-pressed'), 'true')
  assert.equal(await jobs.count(), 2)
  await p.locator('.oh-req').first().focus()
  await p.keyboard.press('Space')
  assert.match(await p.locator('.jobExcerpt').innerText(), /A10/)
  await p.keyboard.press('ArrowDown')
  assert.match(await p.locator('.jobExcerpt').innerText(), /지갑/)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('.jobExcerpt').count(), 0)
  await open(btn('검토 요청 모두 보기'), '결재함')
  await btn('최근 업무').click()
  assert.equal(await jobs.count(), 5)
  await btn('필터').click()
  const filter = p.getByLabel('최근 업무 상태')
  await filter.selectOption('진행 중')
  assert.equal(await p.locator('.oh-row').count(), 1)
  const owner = p.getByLabel('최근 업무 담당자')
  await owner.selectOption({ label: '루나' })
  assert.equal(await jobs.count(), 0)
  await btn('필터 초기화').click()
  assert.equal(await filter.inputValue(), '')
  assert.equal(await owner.inputValue(), '')
  assert.equal(await p.locator('.oh-row').count(), 3)
  assert.equal(await jobs.count(), 5)
  await btn('필터').click()
  await input.fill('초안')
  await chooseTask()
  await btn('새 업무').click()
  const question = dialog.getByLabel('업무 요청')
  assert.equal(await question.inputValue(), '초안')
  await question.fill(draft)
  await p.keyboard.press('Escape')
  assert.equal(await input.inputValue(), draft)
  await btn('새 업무').click()
  assert.equal(await question.inputValue(), draft)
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
  assert.equal(await input.inputValue(), draft)
  console.log(
    'PASS employee queue, source disclosure, follow-up with context, separate drafts and co-owner route',
  )
  await open(p.locator('.oh-req').first(), 'Orbit Days 캠페인 결과 보고서')
  await open(p.locator('.oh-req').last(), '커뮤니티 FAQ 업데이트')
  await open(p.locator('.oh-row').nth(1), '주간 마케팅 전략 회의록')
  await chooseTask()
  await open(btn('새 업무'), '업무 배정')
  await open(btn('팀 회의'), '회의실')
  await open(btn('체험 모드'), '서브넷 설정')
  await open(btn('팀 관리'), '팀 관리')
  await open(btn('업무 모두 보기'), '업무 보드')
  await open(btn(/^결재함/), '결재함')
  await p.locator('.oh-worker').first().hover()
  await open(btn(/^루나 .* · 바로 대화$/), '루나')
  await btn('루나 프로필').click()
  await p.locator('.personBack').click()
  await btn('픽셀 오피스').click()
  await p.locator('.pf-home').click()
  await btn('사이드바 접기').click()
  await btn('사이드바 펼치기').click()
  console.log('PASS dialogs, profile, office and sidebar controls')

  // Switching threads must keep both unsent messages separate from the
  // workspace request. Reopening a thread should never submit its draft.
  await btn(/^루나 .* · 바로 대화$/).click()
  const luna = dialog.getByLabel('루나에게 메시지 보내기')
  const mint = dialog.getByLabel('민트에게 메시지 보내기')
  await luna.fill('루나에게 보낼 초안')
  await btn(/^민트 .* · 바로 대화$/).click()
  assert.equal(await mint.inputValue(), '')
  await mint.fill('민트에게 보낼 초안')
  await btn(/^루나 .* · 바로 대화$/).click()
  assert.equal(await luna.inputValue(), '루나에게 보낼 초안')
  assert.equal(await dialog.locator('.chatRow').count(), 0)
  await p.keyboard.press('Escape')
  assert.equal(await input.inputValue(), draft)
  await btn(/^민트 .* · 바로 대화$/).click()
  assert.equal(await mint.inputValue(), '민트에게 보낼 초안')
  assert.equal(await dialog.locator('.chatRow').count(), 0)
  await btn('닫기').click()
  assert.equal(await input.inputValue(), draft)
  console.log('PASS inline conversation switching, separate teammate drafts and return to workspace')

  // A home submission is a single user action. Opening the returned thread
  // after reloading must not submit a new turn or repeat the previous one.
  const chat = '다음 주 계획을 세워 줘'
  await btn('대화').click()
  await recipient.selectOption({ index: 1 })
  await input.fill(chat)
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })
  await input.dispatchEvent('keydown', { key: 'Enter', repeat: true, bubbles: true })
  assert.equal(await dialog.count(), 0)
  await input.press('End')
  await input.press('Shift+Enter')
  assert.equal(await input.inputValue(), chat + '\n')
  await input.press('Enter')
  await dialog.locator('.chatRow:not(.mine)').waitFor()
  assert.equal(await dialog.getAttribute('aria-label'), '레오')
  assert.equal(await dialog.locator('.chatRow').count(), 2)
  assert.equal(await dialog.locator('.chatRow.mine .bubble').innerText(), chat)
  await btn('닫기').click()
  assert.equal(await input.inputValue(), '')
  await p.reload()
  const recent = p.locator('.recentThreads').getByRole('button', { name: chat })
  await recent.click()
  assert.equal(await dialog.getAttribute('aria-label'), '레오')
  assert.equal(await dialog.locator('.chatRow').count(), 2)
  await btn('닫기').click()
  console.log('PASS composer IME, Shift+Enter, single 1:1 request and restored recent conversation')

  const task = 'FAQ 수정 사항을 정리해 줘'
  await recipient.selectOption({ index: 2 })
  await input.fill(task)
  await btn('팀 회의').click()
  assert.equal(await dialog.getByLabel('진행자').inputValue(), '민트')
  assert.equal(await dialog.getByLabel('회의 안건').inputValue(), task)
  await btn('취소').click()
  await chooseTask()
  await btn('업무 시작').click()
  await dialog.locator('.chatRow:not(.mine)').waitFor()
  assert.equal(await dialog.locator('.chatRow').count(), 2)
  await btn('기록 후 닫기').click()
  assert.equal(await input.inputValue(), '')
  const taskRow = jobs.filter({ hasText: task })
  assert.equal(await taskRow.count(), 1)
  assert.equal(await taskRow.locator('.lineOwner').innerText(), '민트')
  assert.equal(await taskRow.locator('.lineStatus').innerText(), '진행 중')
  assert.equal(await jobs.count(), 5)
  await open(btn('전체 6건 보기'), '업무 보드')
  console.log('PASS meeting owner and agenda, one-step demo task without approval, queue limit')
  await p.setViewportSize({ width: 390, height: 844 })
  await btn('메뉴').click()
  await open(btn('설정'), '오피스 설정')
  await btn('메뉴').click()
  await btn('탐색 닫기').click()
  await chooseTask()
  await open(btn('새 업무'), '업무 배정')
  await input.fill('모바일 초안')
  await recipient.selectOption('group')
  assert.equal(await question.inputValue(), '모바일 초안')
  await btn('취소').click()
  assert.equal(await input.inputValue(), '모바일 초안')
  // Hold the demo response while switching threads, without a timing race
  // against the real clock or depending on the simulated response delay.
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.clock.install({ time: new Date('2026-05-01T09:00:00Z') })
  await p.clock.pauseAt(new Date('2026-05-01T09:01:00Z'))
  await btn('대화').click()
  await recipient.selectOption({ index: 0 })
  await input.fill('회신 전 중복 전송 방지')
  await btn('보내기').click()
  await btn(/^민트 .* · 바로 대화$/).click()
  const threadInput = dialog.locator('textarea')
  await threadInput.fill('다른 대화의 초안')
  assert(await dialog.locator('.send').isEnabled())
  await btn(/^루나 .* · 바로 대화$/).click()
  await threadInput.fill('두 번째 요청')
  assert(await dialog.locator('.send').isDisabled())
  assert.equal(await dialog.locator('.chatRow').count(), 1)
  await threadInput.press('Enter')
  assert.equal(await threadInput.inputValue(), '두 번째 요청')
  await btn('업무 공간').click()
  await input.fill('답변을 기다리면서 작성한 홈 초안')
  await btn('보내기').click()
  assert.equal(await dialog.count(), 0)
  await p.clock.runFor(2000)
  assert.equal(await input.inputValue(), '답변을 기다리면서 작성한 홈 초안')
  await btn(/^루나 .* · 바로 대화$/).click()
  assert.equal(await dialog.locator('.chatRow').count(), 2)
  assert(await dialog.locator('.send').isEnabled())
  assert.equal(await threadInput.inputValue(), '두 번째 요청')
  await p.clock.resume()
  console.log(
    'PASS pending reply follows teammate across switches, duplicate sends blocked and lock released',
  )

  // The standalone file has no server, so team work must finish inside the page.
  await btn('업무 공간').click()
  await btn('팀 업무').click()
  await input.fill('경쟁 서비스 세 곳을 조사해 줘')
  await btn('팀에 맡기기').click()
  await dialog.getByRole('button', { name: '검토하고 결재하기' }).waitFor({ timeout: 15000 })
  assert.equal(await dialog.locator('.runRow[data-state="통과"]').count(), 1)
  assert.match(await dialog.locator('.runResult').innerText(), /단계별 요약/)
  await dialog.getByLabel('닫기', { exact: true }).click()
  console.log('PASS team work runs to review in the standalone file')

  assert.deepEqual(errors, [])
  console.log('PASS mobile navigation, no uncaught exceptions or network requests')
} catch (e) {
  await p.screenshot({ path: 'outputs/checks/issue.png' })
  throw e
} finally {
  await b.close()
}
