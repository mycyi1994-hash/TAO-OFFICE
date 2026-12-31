// Run against a fresh browser context. Uses only the anonymous workspace.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const executablePath = process.env.CHROME || '/usr/bin/chromium'
const url = process.env.APP_URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({ executablePath })
const errors = []
const dir = 'outputs/checks'
mkdirSync(dir, { recursive: true })
const page = await browser.newPage({
  viewport: { width: 1440, height: 1040 },
  locale: 'ko-KR',
  reducedMotion: 'reduce',
})
page.setDefaultTimeout(8000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  if (r.method() === 'POST' && r.url().includes('/api/')) errors.push('Unexpected POST ' + r.url())
})
const btn = (name, root = page) => root.getByRole('button', { name, exact: typeof name === 'string' })
const dialog = page.getByRole('dialog')
const click = (name) => btn(name).click()
const press = (name) => btn(name, dialog).click()
const ready = async (link) => {
  await page.goto(link)
  await page
    .getByText('이 기기 저장', { exact: true })
    .first()
    .waitFor({ state: 'attached', timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
}
const capture = async (name) => {
  await page.mouse.move(1, 1)
  await page.screenshot({ path: dir + '/' + name + '.png', animations: 'disabled' })
}
const layout = async () => {
  const bad = await page
    .locator(
      'html,main,.ink-options,.ink-mast,.ink-brief,.ink-tabs,.ink-view,.directory,.jobTable,.pf-header,.pf-tools,.pf-row,.pf-office,.pageScroll,.sheetWrap,.sheetBody,.studioBar,.railBody,.pf-layout,.pf-details,.personHero,.personFocus',
    )
    .evaluateAll((items) =>
      items
        .filter((e) => e.scrollWidth > e.clientWidth + 2)
        .map((e) => [e.className, e.scrollWidth, e.clientWidth]),
    )
  assert.deepEqual(bad, [])
}
try {
  await ready(url)
  await capture('home')
  await click('검토 대기 2')
  assert.equal(await page.locator('.jobTable .taskRow').count(), 2)
  await click('전체')
  const brief = page.getByLabel('업무 지시', { exact: true })
  await page.getByLabel('업무 담당자').selectOption({ index: 2 })
  await brief.fill('리서치 초안')
  await click('업무 지시하기')
  assert.match(await dialog.innerText(), /레오/)
  await press('닫기')
  assert.equal(await brief.inputValue(), '리서치 초안')
  await click('회의 소집')
  assert.equal(await dialog.getByLabel('회의 안건').inputValue(), '리서치 초안')
  await dialog.getByLabel('회의 안건').fill('수정한 안건')
  await press('닫기')
  assert.equal(await brief.inputValue(), '수정한 안건')
  await brief.clear()
  console.log('PASS home filter, assignee, cancelled draft and agenda handoff')
  await click('픽셀 오피스')
  await btn('루나 좌석').waitFor()
  assert.equal(await page.locator('.pf-desk').count(), 5)
  await page.waitForLoadState('networkidle')
  await capture('pixel-office')
  await click('레오 좌석')
  assert.match(await page.locator('.pf-member').innerText(), /레오/)
  assert.match(await brief.getAttribute('placeholder'), /레오/)
  await brief.fill('레오의 초안')
  await page.locator('.pf-chat').click()
  assert.match(await dialog.innerText(), /레오/)
  await press('닫기')
  await click('공간 설정')
  await page.getByLabel('창밖 풍경').selectOption('2')
  await click('확대')
  assert.equal(await page.locator('.pf-percent').innerText(), '125%')
  await click('화면에 맞추기')
  await click('공간 설정')
  await click('민트 좌석')
  assert.equal(await brief.inputValue(), '')
  assert.match(await page.locator('.pf-member').innerText(), /민트/)
  await page.getByLabel('업무 지시', { exact: true }).fill('소셜 채널 의견을 정리해 줘')
  await click('업무 지시하기')
  assert.match(await dialog.innerText(), /민트/)
  await press('닫기')
  assert.equal(await brief.inputValue(), '소셜 채널 의견을 정리해 줘')
  await click('레오 좌석')
  assert.equal(await brief.inputValue(), '레오의 초안')
  await ready(url + '?office=1')
  await btn('루나 좌석').waitFor()
  await click('업무 패널')
  assert.equal(await page.locator('.pf-details').count(), 0)
  await click('민트 좌석')
  await page.locator('.pf-member').click()
  await page.locator('.personBack').click()
  assert.match(await page.locator('.pf-member').innerText(), /민트/)
  await click('공간 설정')
  assert.equal(await page.getByLabel('창밖 풍경').inputValue(), '2')
  await page.getByLabel('창밖 풍경').selectOption('0')
  await page.locator('.pf-home').click()
  console.log('PASS pixel office, deep link, chat, task, lighting, zoom and fit')
  await click('루나 프로필')
  await capture('profile')
  await click('직원 설정')
  await press('외형')
  await press('프로필 8')
  await press('헤어스타일 2')
  await press('색상 3')
  await press('기본 정보')
  await dialog.getByLabel('성격').selectOption('도전적인')
  await press('AI 설정')
  await dialog.getByLabel('행동 지침').fill('확인한 문서를 먼저 인용합니다.')
  await press('저장')
  await page.reload()
  await page.getByText('이 기기 저장', { exact: true }).waitFor({ state: 'attached' })
  await click('루나 프로필')
  assert.match(await page.locator('.resume').innerText(), /도전적인/)
  await page.locator('.ink-bio summary').click()
  assert.match(await page.locator('.resume').innerText(), /먼저 인용/)
  await click('1:1 대화')
  await press('역할을 소개해 줘')
  await press('업무 위임')
  assert.match(await dialog.innerText(), /루나의 답변/)
  await press('업무 시작')
  await press('결재 요청')
  await dialog.getByLabel('수정 요청 또는 검토 의견').fill('비교표를 추가합니다.')
  await press('수정 요청')
  await click('TAO Office 홈')
  await click('업무 보드')
  await press('수정 요청')
  await dialog.locator('button.job').first().click()
  await press('다시 배정')
  await press('업무 시작')
  await press('결재 요청')
  await press('승인')
  console.log('PASS profile, appearance, reload, chat, delegation, revision and approval')
  await click('TAO Office 홈')
  await click('회의 소집')
  await press('전체 해제')
  await press(/루나/)
  await press(/레오/)
  await dialog.getByLabel('진행자').selectOption('레오')
  await dialog.getByLabel('회의 안건').fill('주간 캠페인 회의')
  await press('회의 시작')
  await dialog.locator('.chatRow').nth(1).waitFor()
  await press('픽셀 보기')
  await press('루나 진행자 선택')
  assert.equal(await btn('루나 진행자 선택', dialog).getAttribute('aria-pressed'), 'true')
  await press('레오 진행자 선택')
  await dialog.getByLabel('결정 사항과 다음 할 일').fill('레오가 목요일까지 대조합니다.')
  await capture('pixel-meeting')
  await press('접기')
  await capture('meeting')
  await press('회의록 결재')
  assert.match(
    await dialog.getByLabel(/결과물 · 직접 교정/).inputValue(),
    /레오가 목요일까지 대조합니다/,
  )
  await press('승인')
  await page.keyboard.press('Control+k')
  await dialog.getByRole('searchbox').fill('주간 캠페인 회의')
  await press(/주간 캠페인 회의/)
  assert.match(await dialog.innerText(), /레오가 목요일까지 대조합니다/)
  await press('확인')
  console.log('PASS meeting, speaker selection, minutes and search')
  for (let i = 0; i < 5; i++) {
    await click('직원 채용')
    await press('채용하기')
  }
  await click('팀 관리')
  assert.equal(await dialog.locator('.teamCard').count(), 10)
  assert(await btn('직원 채용', dialog).isDisabled())
  await press('닫기')
  await click('픽셀 오피스')
  assert.equal(await page.locator('.pf-desk').count(), 10)
  await click('민트 좌석')
  await brief.fill('민트만 수신')
  await click('공간 설정')
  await click('자리 배치')
  const first = btn('루나 자리 선택')
  const before = await first.getAttribute('style')
  await first.click()
  await click('레오 자리 선택')
  assert.notEqual(await first.getAttribute('style'), before)
  await click('배치 완료')
  await click('공간 설정')
  assert.match(await brief.getAttribute('placeholder'), /민트/)
  assert.equal(await brief.inputValue(), '민트만 수신')
  await page.locator('.peopleDrop summary').click()
  assert(
    await page
      .locator('.railPeople .railItem')
      .last()
      .evaluate((el) => {
        const list = el.closest('.peopleDrop > div')
        return (
          el.getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom &&
          list.scrollTop === 0
        )
      }),
  )
  await page.keyboard.press('Escape')
  await capture('ten-seats')
  await page.locator('.roomBar').getByText('팀 홈').click()
  await click('팀 관리')
  await press('템플릿')
  await press(/빈 오피스/)
  await press('템플릿 적용')
  await press('직원 교체 확정')
  assert.equal(await page.locator('.workerLink').count(), 0)
  await click('되돌리기')
  assert.equal(await page.locator('.workerLink').count(), 10)
  console.log('PASS ten staff, seat swap, capacity, template and undo')
  await click('캠페인 점검')
  for (const [name, want] of [
    ['정상 지급', ['100 USDC', '100 USDC', '10 / 10']],
    ['영수증 중복', ['90 USDC', '90 USDC', '9 / 10']],
    ['중복 지급', ['100 USDC', '90 USDC', '8 / 10']],
  ]) {
    await dialog.getByLabel('예시 사례').selectOption({ label: name })
    assert.deepEqual(await dialog.locator('.metrics b').allTextContents(), want)
  }
  for (const delta of [1, -1])
    assert.equal(await dialog.locator('.reconBars [data-delta="' + delta + '"]').count(), 1)
  await capture('campaign')
  await dialog.locator('.ink-agents summary').click()
  await press(/SN19/)
  assert(await btn('결재 요청', dialog).isDisabled())
  await press(/SN19/)
  await press('진행 안내 결재 요청')
  assert.equal(await btn('승인', dialog).count(), 0)
  await dialog.getByLabel('다음 업무에도 적용할 회사 규칙').fill('UTC와 KST를 함께 표기')
  await press('진행 안내 승인')
  await page.locator('.ink-more summary').click()
  await click('회사 기억')
  assert.match(await dialog.innerText(), /UTC와 KST/)
  await press('실시간 규칙')
  assert(!(await dialog.innerText()).includes('UTC와 KST'))
  await press('닫기')
  await click('캠페인 점검')
  assert.match(await dialog.locator('.paper').innerText(), /UTC.*KST/)
  await press('닫기')
  await click('English tour')
  await press('Check transfers')
  await press('Exact match')
  await press('Double payment')
  await press('SN19')
  assert(await btn('Review draft', dialog).isDisabled())
  await press('SN19')
  await press('Review draft')
  await press('Approve update')
  assert.match(await dialog.innerText(), /KST/)
  await press('Return to office')
  console.log('PASS reconciliation, no SN19, hold, memory isolation, EN walkthrough')
  const mobile = 'http://offline.invalid/'
  await page.route('**/*', (r) =>
    r.request().url() === mobile
      ? r.fulfill({ path: 'outputs/TAO_Office_Demo.html', contentType: 'text/html' })
      : r.abort(),
  )
  await ready(mobile)
  if (await btn('메뉴').isVisible()) await click('메뉴')
  await click('픽셀 오피스')
  for (const width of [1024, 861, 800, 670, 620, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await layout()
    if (width === 390) {
      await capture('pixel-phone')
      await page.locator('.pf-roster').getByText('민트').click()
      assert.equal(await btn('민트 좌석').getAttribute('aria-pressed'), 'true')
      await click('공간 설정')
      await click('화면에 맞추기')
      assert(await page.locator('.pf-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    }
  }
  await page.locator('.pf-home').click()
  for (const width of [1440, 1024, 861, 820, 640, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await layout()
    if (width === 390) await capture('phone')
  }
  await click('메뉴')
  await click('직원 채용')
  await press('외형')
  await layout()
  await press('닫기')
  await click('메뉴')
  await click('팀 관리')
  await press('루나 1:1 대화')
  await press('역할을 소개해 줘')
  await btn('업무 위임', dialog).waitFor()
  await layout()
  await press('닫기')
  await click('메뉴')
  await click('캠페인 점검')
  await layout()
  await press('닫기')
  await click('체험 모드')
  assert(await btn('오프라인 체험판', dialog).isDisabled())
  await layout()
  assert.deepEqual(errors, [])
  console.log(
    'PASS offline file, responsive widths 320–1440, mobile chat and campaign, zero provider POSTs',
  )
} catch (e) {
  await capture('failure')
  console.error(
    (
      await page
        .locator('dialog')
        .first()
        .textContent({ timeout: 500 })
        .catch(() => '')
    )?.slice(0, 240),
  )
  throw e
} finally {
  await browser.close()
}
