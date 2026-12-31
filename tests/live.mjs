// Live mode in a browser with every provider replaced by a local double.
// No request leaves the page: /api/state, /api/ai and /api/tools are answered here.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const executablePath = process.env.CHROME || '/usr/bin/chromium'
const url = process.env.APP_URL || 'http://127.0.0.1:3000/'
const browser = await chromium.launch({ executablePath })
const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, locale: 'ko-KR' })
page.setDefaultTimeout(8000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
let saved = null,
  version = 0
const calls = []
// Each entry answers one /api/ai request. An empty plan means a normal reply.
const plan = []
await page.route('**/api/**', async (route) => {
  const path = new URL(route.request().url()).pathname
  const body = route.request().method() === 'POST' ? route.request().postDataJSON() : null
  const reply = (data, status = 200) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })
  if (path === '/api/state') {
    if (!body)
      return reply({
        data: saved,
        version,
        tools: { 13: true, 19: true, 22: true, 64: true, 75: true },
        models: ['double'],
      })
    saved = body.data
    return reply({ version: ++version })
  }
  if (path === '/api/ai') {
    const n = calls.push({ who: body.staff.name, context: body.context, query: body.query })
    const step = plan.shift() || {}
    if (step.fail) return reply({ error: '제공사 응답 429 · 요청 한도를 확인하세요.' }, 502)
    return reply({
      text: step.text ?? body.staff.name + ' 실시간 답변 ' + n,
      model: 'double',
      tokens: 120,
      requestId: 'req-' + n,
      time: 30,
      at: new Date().toISOString(),
      truncated: !!step.truncated,
    })
  }
  if (path === '/api/tools') {
    calls.push({ who: 'SN' + body.net, query: body.query })
    return reply({
      result: [
        { title: '공식 공고', url: 'https://example.org/terms', excerpt: '1인당 10 USDC를 지급합니다.' },
      ],
      info: {},
      net: body.net,
      time: 20,
      at: new Date().toISOString(),
    })
  }
  return reply({ error: '검사에서 허용하지 않은 요청입니다.' }, 500)
})
const dialog = page.getByRole('dialog')
const press = (name) => dialog.getByRole('button', { name, exact: true }).click()
const until = async (check, label) => {
  for (let i = 0; i < 80; i++) {
    if (await check()) return
    await page.waitForTimeout(100)
  }
  assert.fail('Timed out: ' + label)
}
const mode = async (name) => {
  await page
    .getByRole('button', { name: /^(체험|실시간) 모드/ })
    .first()
    .click()
  await press(name)
  await press('확인')
}
const approval = (name) => dialog.getByRole('button', { name, exact: true })
try {
  await page.goto(url)
  await page.getByText('저장됨', { exact: true }).first().waitFor({ state: 'attached', timeout: 30000 })
  for (const name of ['실시간 모드', '체험 모드', '실시간 모드']) {
    await mode(name)
    assert.equal(await page.locator('.requestBox').count(), 1, name + ' keeps one request box')
  }
  console.log('PASS mode switches keep a single request box')

  plan.push({ truncated: true })
  await page.getByLabel('요청 내용').fill('경쟁 서비스 세 곳의 비교표를 만들어 줘')
  await page.locator('.requestModes').getByRole('button', { name: '업무 지시', exact: true }).click()
  await page.getByLabel('요청할 팀원').selectOption({ index: 1 })
  await page.getByRole('button', { name: '배정 확인' }).click()
  await press('업무 시작')
  await until(async () => await approval('결재 요청').isEnabled(), 'task reply')
  await press('결재 요청')
  await until(() => saved?.jobs?.[0]?.stage === '검토 대기', 'task saved for review')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].who, '레오')
  assert.match(saved.jobs[0].body, /길이 한도로 잘림/)
  assert.match(saved.jobs[0].proof.join(' '), /길이 한도에서 중단/)
  await press('닫기')
  console.log('PASS live task marks an answer that stopped at the length limit')

  calls.length = 0
  plan.push({}, {}, { fail: true })
  await page.getByRole('button', { name: '회의 소집' }).click()
  await dialog.getByLabel('회의 안건').fill('베타 출시를 어떻게 알릴까요?')
  await press('회의 시작')
  await approval('민트부터 이어서 진행').waitFor()
  assert.equal(calls.length, 3)
  assert(await approval('회의록 결재').isDisabled())
  assert.equal(await dialog.locator('.speaker').count(), 2)
  await press('민트부터 이어서 진행')
  await until(async () => await approval('회의록 결재').isEnabled(), 'remaining speakers')
  assert.deepEqual(
    calls.map((c) => c.who),
    ['루나', '레오', '민트', '민트', '노아', '로지'],
  )
  assert.equal(await dialog.locator('.speaker').count(), 5)
  assert.match(calls[3].context, /루나 실시간 답변 1/)
  console.log('PASS a failed speaker resumes without repeating finished statements')

  plan.push({ fail: true })
  await press('회의록 결재')
  await approval('결과 다시 정리').waitFor()
  assert.equal(await approval('지금까지 내용으로 정리').count(), 0)
  await dialog.getByLabel('결정 사항과 다음 할 일').fill('금요일까지 초안을 공유합니다.')
  await press('결과 다시 정리')
  await until(
    () => saved?.jobs?.[0]?.stage === '검토 대기' && /회의/.test(saved.jobs[0].title),
    'minutes',
  )
  assert.equal(calls.length, 8)
  assert.match(saved.jobs[0].body, /금요일까지 초안을 공유합니다/)
  assert.equal((saved.jobs[0].body.match(/실시간 답변/g) || []).length >= 5, true)
  await press('닫기')
  console.log('PASS a failed summary retries with the latest notes and reaches review')

  calls.length = 0
  plan.push({}, { fail: true })
  await page.getByRole('button', { name: '회의 소집' }).click()
  await dialog.getByLabel('회의 안건').fill('한도에 걸린 회의')
  await press('회의 시작')
  await approval('지금까지 내용으로 정리').waitFor()
  await press('지금까지 내용으로 정리')
  assert(await approval('회의록 결재').isEnabled())
  assert.equal(await dialog.locator('.recoverRow').count(), 0)
  await press('기록 후 닫기')
  console.log('PASS partial statements can go to review after a failure')

  calls.length = 0
  plan.push(
    {
      text: '{"steps":[{"owner":"레오","task":"공식 지급 조건 조사","tool":"web","query":"Orbit Days 지급 조건"},{"owner":"루나","task":"종료 공지 초안 작성","tool":"none"}]}',
    },
    { text: '조건은 1인당 10 USDC입니다 [1]' },
    { fail: true },
    { text: '공지 초안 1차' },
    { text: '{"verdict":"rework","target":"레오","note":"지급 기한이 빠졌습니다."}' },
    { text: '조건과 지급 기한을 정리했습니다 [1]' },
    { text: '공지 초안 2차' },
    { text: '{"verdict":"pass","note":"요청 항목을 모두 다뤘습니다."}' },
  )
  await page.getByRole('button', { name: '팀 업무', exact: true }).click()
  await page.getByLabel('요청 내용').fill('Orbit Days 종료 공지를 준비해 줘')
  await page.getByLabel('요청할 팀원').selectOption({ index: 0 })
  await page.getByRole('button', { name: '진행 확인' }).click()
  assert.equal(await dialog.getAttribute('aria-label'), '팀에 맡기기')
  assert.equal(calls.length, 0, 'a live team run waits for an explicit start')
  await press('진행 시작')
  await dialog.locator('.runError').waitFor()
  assert.deepEqual(
    calls.map((c) => c.who),
    ['루나', 'SN22', '레오', '루나'],
  )
  assert.equal(calls[1].query, 'Orbit Days 지급 조건')
  assert.match(calls[2].context, /조회한 공개 자료\n\[1\] 공식 공고 1인당 10 USDC/)
  assert.equal(await dialog.locator('.runRow[data-state="완료"]').count(), 2)
  assert.equal(saved.jobs[0].stage, '진행 중')
  await press('이어서 진행')
  await approval('검토하고 결재하기').waitFor()
  assert.deepEqual(
    calls.map((c) => c.who),
    ['루나', 'SN22', '레오', '루나', '루나', '루나', 'SN22', '레오', '루나', '루나'],
  )
  assert.match(calls[7].query, /검수 의견은 「지급 기한이 빠졌습니다\.」/)
  assert.match(await dialog.locator('.runList').innerText(), /검수 의견 · 지급 기한이 빠졌습니다/)
  assert.match(await dialog.locator('.runResult').innerText(), /공지 초안 2차/)
  const run = saved.jobs[0]
  assert.equal(run.stage, '검토 대기')
  assert.equal(run.mode, '실시간')
  assert.match(run.body, /^공지 초안 2차/)
  assert.match(run.body, /1\. 레오 · 공식 지급 조건 조사 · 다시 작성/)
  assert.match(run.proof.join('\n'), /\[1\] 공식 공고 https:\/\/example\.org\/terms/)
  await press('검토하고 결재하기')
  assert.equal(await dialog.getAttribute('aria-label'), 'Orbit Days 종료 공지를 준비해 줘')
  await press('닫기')
  console.log('PASS live team run plans, searches, resumes after a failure and reworks once')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
