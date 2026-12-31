// Team work in demo mode on the anonymous workspace. No provider request is allowed.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const executablePath = process.env.CHROME || '/usr/bin/chromium'
const url = process.env.APP_URL || 'http://127.0.0.1:3000/'
const browser = await chromium.launch({ executablePath })
const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, locale: 'ko-KR' })
page.setDefaultTimeout(8000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  if (r.method() === 'POST' && r.url().includes('/api/')) errors.push('Unexpected POST ' + r.url())
})
const dialog = page.getByRole('dialog')
const press = (name) => dialog.getByRole('button', { name, exact: true }).click()
const ready = () =>
  page.getByText('이 기기 저장', { exact: true }).first().waitFor({ state: 'attached' })
const row = (title) => page.locator('.workQueue .jobLine', { hasText: title })
const office = () => page.evaluate(() => JSON.parse(localStorage.getItem('tao-local-1')))
const entrust = async (text) => {
  await page.getByRole('button', { name: '팀 업무', exact: true }).click()
  await page.getByLabel('요청 내용').fill(text)
  await page.getByRole('button', { name: '팀에 맡기기', exact: true }).click()
  await dialog.waitFor()
}
try {
  await page.goto(url)
  await ready()
  const title = '다음 주 베타 출시 공지를 준비해 줘'
  await entrust(title)
  assert.equal(await dialog.getAttribute('aria-label'), '팀 업무 진행')
  await press('닫고 계속 진행')
  await dialog.waitFor({ state: 'hidden' })
  await page.getByText('팀 업무가 결재함에 올라왔어요.').waitFor()
  assert.match(await row(title).locator('.lineStatus').innerText(), /검토 대기/)
  assert.equal(await page.getByLabel('요청 내용').inputValue(), '')
  console.log('PASS team work keeps running after its panel closes and reaches review')

  await row(title).locator('[data-job]').click()
  assert.equal(await dialog.getAttribute('aria-label'), title)
  const body = await dialog.getByRole('textbox').first().inputValue()
  assert.match(body, /단계별 요약\n레오 · /)
  assert.match(body, /─ 진행 기록 ─\n1\. 레오 · 관련 자료와 근거를 조사해 정리/)
  assert.match(
    body,
    /검수 · 루나 · 통과 · 계획한 3단계가 모두 끝났습니다\. 체험 모드에서는 외부 자료를 조회하지 않았습니다\./,
  )
  await dialog.getByLabel('수정 요청 또는 검토 의견').fill('일정표를 추가해 주세요.')
  await press('수정 요청')
  await row(title).locator('[data-job]').click()
  await press('다시 배정')
  assert.equal(await dialog.getAttribute('aria-label'), '팀 업무 진행')
  await dialog.getByRole('button', { name: '검토하고 결재하기' }).waitFor()
  await press('검토하고 결재하기')
  assert.equal(await dialog.getAttribute('aria-label'), title)
  await dialog.locator('summary', { hasText: '변경 이력' }).click()
  assert.match(await dialog.innerText(), /다시 배정/)
  await press('승인')
  assert.match(await row(title).locator('.lineStatus').innerText(), /승인 완료/)
  const kept = (await office()).jobs.filter((j) => j.title === title)
  assert.equal(kept.length, 1, 'a reassigned run keeps one record')
  console.log('PASS a revision request sends the work back to the team and keeps its history')

  // A run saved halfway, as after closing the tab, continues from the next unfinished step.
  const steps = await page.evaluate((title) => {
    const db = JSON.parse(localStorage.getItem('tao-local-1'))
    const job = db.jobs.find((j) => j.title === title)
    const flow = job.flow
    flow.phase = 'work'
    flow.review = undefined
    flow.reviews = 0
    for (const s of flow.steps.slice(1))
      Object.assign(s, { status: '대기', output: undefined, tries: 0 })
    Object.assign(job, { stage: '진행 중', body: '팀 업무 진행 중', rule: undefined })
    localStorage.setItem('tao-local-1', JSON.stringify(db))
    return flow.steps.length
  }, title)
  await page.reload()
  await ready()
  assert.equal((await row(title).locator('.lineStatus').innerText()).trim(), '멈춤 1/' + steps)
  await row(title).locator('[data-job]').click()
  assert.equal(await dialog.getAttribute('aria-label'), '팀 업무 진행')
  assert.equal(await dialog.locator('.runRow[data-state="완료"]').count(), 2)
  await press('이어서 진행')
  await dialog.getByRole('button', { name: '검토하고 결재하기' }).waitFor()
  assert.equal(await dialog.locator('.runRow[data-state="완료"]').count(), steps + 1)
  assert.equal(await dialog.locator('.runRow[data-state="통과"]').count(), 1)
  await dialog.getByLabel('닫기', { exact: true }).click()
  console.log('PASS a half-finished run resumes after a reload')

  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 800 })
    await row(title).locator('[data-job]').click()
    await dialog.waitFor()
    await dialog.getByLabel('닫기', { exact: true }).click()
    for (const name of ['대화', '업무 지시', '팀 업무']) {
      await page.getByRole('button', { name, exact: true }).click()
      const [full, shown] = await page
        .locator('.composeFoot')
        .evaluate((e) => [e.scrollWidth, e.clientWidth])
      assert(full <= shown + 1, name + ' composer overflows at ' + width)
    }
    await page.getByLabel('요청 내용').fill('경쟁 서비스 세 곳을 조사해 줘')
    await page.getByRole('button', { name: '팀에 맡기기', exact: true }).click()
    await dialog.getByRole('button', { name: '검토하고 결재하기' }).waitFor()
    const [full, shown] = await dialog
      .locator('.sheetBody')
      .evaluate((e) => [e.scrollWidth, e.clientWidth])
    assert(full <= shown + 1, 'run panel overflows at ' + width)
    await dialog.getByLabel('닫기', { exact: true }).click()
  }
  console.log('PASS composer modes and the run panel fit 320, 390 and 768 px')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
