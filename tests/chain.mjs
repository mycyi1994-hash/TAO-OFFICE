// Real-transfer check without a key, in the preview and in the standalone file.
// The public RPC is replaced by tests/fake-base.mjs, so the run is repeatable. Nothing else may leave the page.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fakeBase, wallet, txHash } from './fake-base.mjs'

const executablePath = process.env.CHROME || '/usr/bin/chromium'
const app = process.env.APP_URL || 'http://127.0.0.1:3000/'
const file = resolve(process.env.OFFLINE_FILE || 'outputs/TAO_Office_Demo.html')
const rpc = 'https://rpc-base.blockmachine.io'
const payer = wallet(900)
const usd = (n) => n * 1e6
const browser = await chromium.launch({ executablePath })

async function open(target, locale, { broken = false } = {}) {
  const base = fakeBase()
  // A payout of six times 10 USDC that just happened, and an older one with a double payment.
  base.add({
    hash: txHash(1),
    at: base.tip - 40,
    transfers: Array.from({ length: 6 }, (_, i) => ({ from: payer, to: wallet(i + 1), amount: usd(10) })),
  })
  base.add({
    hash: txHash(2),
    at: base.tip - 200000,
    transfers: [
      { from: payer, to: wallet(11), amount: usd(25) },
      { from: payer, to: wallet(11), amount: usd(25) },
    ],
  })
  base.add({ hash: txHash(7), at: base.tip, transfers: [{ from: payer, to: wallet(1), amount: usd(3) }] })
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, locale })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const errors = []
  const origin = target.startsWith('file:') ? 'file:' : new URL(target).origin
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    const u = r.url()
    if (u.startsWith(rpc)) return
    if (r.method() === 'POST' && u.includes('/api/')) errors.push('Unexpected POST ' + u)
    if (/^https?:/.test(u) && !u.startsWith(origin)) errors.push('Unexpected host ' + u)
  })
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
  await page.route(rpc + '/**', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (broken) return route.fulfill({ status: 503, headers: cors, body: 'down' })
    return route.fulfill({
      status: 200,
      headers: cors,
      contentType: 'application/json',
      body: JSON.stringify(await base.answer(request.postDataJSON())),
    })
  })
  await page.goto(target + (target.includes('?') ? '&' : '?') + 'lang=' + (locale === 'ko-KR' ? 'ko' : 'en'))
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  return { page, base, errors, dialog: page.getByRole('dialog'), close: () => context.close() }
}
const hangul = (dialog) =>
  dialog.evaluate((el) => {
    const found = []
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    while (walker.nextNode())
      if (/[\uac00-\ud7a3]/.test(walker.currentNode.nodeValue)) found.push(walker.currentNode.nodeValue.trim())
    for (const n of el.querySelectorAll('[aria-label],[placeholder],[title]'))
      for (const a of ['aria-label', 'placeholder', 'title'])
        if (/[\uac00-\ud7a3]/.test(n.getAttribute(a) || '')) found.push(n.getAttribute(a))
    return found
  })
const saved = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)

async function english(target, label, storage) {
  const { page, base, errors, dialog, close } = await open(target, 'en-US')
  await page.getByRole('button', { name: /Check real transfers on Base/ }).click()
  await dialog.waitFor()
  assert.equal(await dialog.getAttribute('aria-label'), 'Campaign check')
  assert(await dialog.locator('.foot .primary').isDisabled(), 'nothing can be sent before a check')
  assert.deepEqual(base.calls, [], 'opening the tab reads nothing')
  // Leaving a field must not play the opening animation of the sheet again.
  await page.waitForTimeout(400)
  await dialog.evaluate((el) => {
    window.replayed = 0
    el.addEventListener('animationstart', (e) => e.target === el && window.replayed++)
  })
  await dialog.getByLabel('Payer address · Transfer sender').focus()
  await page.keyboard.press('a')
  await page.keyboard.press('Backspace')
  await dialog.locator('h2').first().click()
  await page.waitForTimeout(150)
  assert.equal(await page.evaluate(() => window.replayed), 0)

  await dialog.getByRole('button', { name: 'Load a live payout from Base' }).click()
  await dialog.getByText('Payout evidence confirmed for all').waitFor()
  assert.match(await dialog.locator('.metrics').innerText(), /60 USDC[\s\S]*60 USDC[\s\S]*6 \/ 6/)
  assert.match(await dialog.locator('.chainExample').innerText(), /Live chain example · block 499,960/)
  assert.equal(
    await dialog.locator('.chainExample a').getAttribute('href'),
    'https://basescan.org/tx/' + txHash(1) + '#eventlog',
  )
  assert.match(await dialog.locator('.paper').first().innerText(), /promised amount for all 6|6 of 6|all 6 addresses/i)
  assert.deepEqual(await hangul(dialog), [])

  await dialog.getByRole('button', { name: 'Add a winner who was not paid' }).click()
  await dialog.getByText('Hold the all-paid announcement').waitFor()
  assert.match(await dialog.locator('.reconBars').innerText(), /6 \/ 7[\s\S]*A07[\s\S]*No receipt record[\s\S]*10 USDC/)
  assert.match(await dialog.locator('.paper').first().innerText(), /6 of 7 addresses/)
  assert.match(await dialog.locator('.metrics').innerText(), /60 USDC[\s\S]*60 USDC[\s\S]*6 \/ 7/)
  assert.equal(base.calls.filter((m) => m === 'eth_getTransactionReceipt').length, 1, 'the roster is checked in the browser')
  assert.deepEqual(await hangul(dialog), [])

  await dialog.locator('.foot .primary').click()
  await dialog.getByText('On-chain payout check · Hold the all-paid announcement').first().waitFor()
  assert.deepEqual(await hangul(dialog), [])
  const job = (await saved(page, storage)).jobs[0]
  assert.equal(job.mode, '온체인 대조')
  assert.equal(job.stage, '검토 대기')
  assert.equal(job.locked, true, 'a held notice cannot be approved as all paid')
  assert.deepEqual(job.run.team, [19])
  assert.equal(job.run.logIds.length, 6)
  assert.match(job.proof.join('\n'), /SN19 · Blockmachine · Base 8453 · public RPC without a key/)
  assert.match(job.proof.join('\n'), /finalized 500000 · blocks 499960/)
  await dialog.getByLabel('Close', { exact: true }).first().click()
  await dialog.waitFor({ state: 'hidden' })
  assert.match(await page.locator('.workQueue .jobLine').first().innerText(), /On-chain payout check/)
  console.log('PASS ' + label + ' · a live payout is loaded, a missed winner is caught and the held notice goes to approval')

  // A team task that names a transaction. The on-chain teammate reads it on Base, in demo mode too.
  await page.getByRole('button', { name: 'Team task', exact: true }).click()
  await page.getByLabel('Request', { exact: true }).fill('Check that this payout went out ' + txHash(1))
  await page.getByRole('button', { name: 'Hand to team', exact: true }).click()
  await dialog.getByRole('button', { name: 'Review and approve' }).waitFor({ timeout: 20000 })
  const run = await dialog.locator('.runList').innerText()
  assert.match(run, /Read the transfers of the named transactions on Base/)
  assert.match(run, /SN19 · reads Base for real through the public RPC/)
  assert.match(run, /read for real through the public SN19 RPC/)
  const result = await dialog.locator('.runResult').innerText()
  assert.match(
    result,
    /Read on Base · SN19\n\[1\] 0xeeeeeeee…eeeee1 · block 499,960, finalized · 6 USDC transfers to 6 addresses · total 60 USDC · payer 0xc0000000…000384/,
  )
  assert.deepEqual(await hangul(dialog), [])
  const teamJob = (await saved(page, storage)).jobs[0]
  assert.equal(teamJob.flow.steps.find((s) => s.tool === 19).query, txHash(1))
  assert(teamJob.proof.some((v) => v.includes('https://basescan.org/tx/' + txHash(1))))
  assert(teamJob.proof.some((v) => v.includes('SN19 · Blockmachine · Base 8453 · public RPC without a key')))
  await dialog.getByLabel('Close', { exact: true }).first().click()
  await dialog.waitFor({ state: 'hidden' })
  console.log('PASS ' + label + ' · in a team task the on-chain teammate reads the named transaction on Base')

  // Own records. The second transaction is older than the keyless range and pays one address twice.
  await page.getByRole('button', { name: /Check real transfers on Base/ }).click()
  await dialog.waitFor()
  await dialog.getByLabel('Payer address · Transfer sender').fill(payer)
  await dialog.getByLabel('Recipient roster · address or address,amount').fill(wallet(11) + ',25\n' + wallet(12) + ',25')
  await dialog.getByLabel('Transaction hashes · up to 12').fill(txHash(2) + '\n' + txHash(5))
  await dialog.getByRole('button', { name: /Reconcile on-chain/ }).click()
  await dialog.getByText('Hold the all-paid announcement').waitFor()
  const text = await dialog.locator('.auditEvidence').innerText()
  assert.match(text, /Transaction 2 · waiting for finality/)
  assert.match(text, /A01[\s\S]*Overpaid[\s\S]*25 USDC/)
  assert.match(text, /A02[\s\S]*No receipt record/)
  assert.match(await dialog.locator('.metrics').innerText(), /50 USDC[\s\S]*25 USDC[\s\S]*0 \/ 2/)
  await dialog.locator('summary', { hasText: 'Run record' }).click()
  assert.match(await dialog.innerText(), /block time not read for 1 older than the keyless range/)
  assert.deepEqual(await hangul(dialog), [])
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  console.log('PASS ' + label + ' · own records: a double payment is caught in an older transaction')

  // Two checks of the same payout are sent for approval. Once one is approved, the other cannot be.
  for (let round = 0; round < 2; round++) {
    await page.getByRole('button', { name: /Check real transfers on Base/ }).click()
    await dialog.getByRole('button', { name: 'Load a live payout from Base' }).click()
    await dialog.getByText('Payout evidence confirmed for all').waitFor()
    await dialog.locator('.foot .primary').click()
    await dialog.getByText('On-chain payout check · Payout evidence confirmed for all').first().waitFor()
    if (round === 0) {
      await dialog.getByLabel('Close', { exact: true }).first().click()
      await dialog.waitFor({ state: 'hidden' })
    }
  }
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
  const twins = (await saved(page, storage)).jobs.filter((j) => j.mode === '온체인 대조' && j.run.terminal)
  assert.deepEqual(twins.map((j) => j.stage), ['승인 완료', '검토 대기'])
  await page.locator('button[data-job="' + twins[1].id + '"]').first().click()
  await dialog.getByText('Another approved campaign already includes the same logs. Run a new check.').waitFor()
  assert(await dialog.getByRole('button', { name: 'Approve', exact: true }).isDisabled())
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  console.log('PASS ' + label + ' · the same transfers cannot be approved twice')
  assert.deepEqual(errors, [])
  await close()
}

async function korean(target, label) {
  const { page, errors, dialog, close } = await open(target, 'ko-KR')
  await page.getByRole('button', { name: /실제 거래 대조/ }).click()
  await dialog.waitFor()
  await dialog.getByRole('button', { name: '방금 일어난 실제 지급 불러오기' }).click()
  await dialog.getByText('전원 지급 근거 확인').waitFor()
  await dialog.getByRole('button', { name: '못 받은 당첨자 추가해 보기' }).click()
  await dialog.getByText('전원 완료 공지 보류').waitFor()
  assert.match(await dialog.locator('.reconBars').innerText(), /A07[\s\S]*수령 기록 없음/)
  await dialog.locator('.foot .primary').click()
  await dialog.getByText('온체인 지급 대조 · 전원 완료 공지 보류').first().waitFor()
  assert.deepEqual(errors, [])
  await close()
  console.log('PASS ' + label + ' · the same check in Korean')
}

async function unreachable(target, label, storage) {
  const { page, errors, dialog, close } = await open(target, 'en-US', { broken: true })
  await page.getByRole('button', { name: /Check real transfers on Base/ }).click()
  await dialog.getByRole('button', { name: 'Load a live payout from Base' }).click()
  await dialog.getByText('Could not reach the public RPC. Please try again shortly.').waitFor()
  assert(await dialog.locator('.foot .primary').isDisabled())
  assert.equal((await saved(page, storage))?.jobs?.some((j) => j.mode === '온체인 대조') ?? false, false)
  assert.deepEqual(errors, [])
  await close()
  console.log('PASS ' + label + ' · an unreachable RPC is reported and nothing is saved')
}

try {
  await english(app, 'preview', 'tao-local-en-1')
  await korean(app, 'preview')
  await unreachable(app, 'preview', 'tao-local-en-1')
  if (existsSync(file)) {
    const url = pathToFileURL(file).href
    await english(url, 'standalone file', 'tao-judge-en-1')
    // The standalone file has no server, so the connection check in Subnet settings also reads directly.
    const { page, base, errors, dialog, close } = await open(url, 'en-US')
    await page.getByRole('button', { name: /Demo mode/ }).first().click()
    await dialog.locator('details.verify summary').click()
    await dialog.getByRole('button', { name: 'Run live RPC check' }).click()
    await dialog.getByText('New response').waitFor()
    assert.match(await dialog.locator('details.verify').innerText(), /500,000[\s\S]*3 USDC[\s\S]*Matched/)
    assert(base.calls.includes('eth_getLogs'))
    assert.deepEqual(errors, [])
    await close()
    console.log('PASS standalone file · the SN19 connection check runs without a server')
  } else console.log('SKIP standalone file · run npm run offline first')
} finally {
  await browser.close()
}
