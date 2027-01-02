// The live campaign check in a browser, with every provider replaced by a local double.
// It follows one campaign: the announcement promises three payouts, the roster holds two, and two posts
// say a payout has not arrived. No request leaves the page.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { rowMark } from '../app/audit.ts'
const executablePath = process.env.CHROME || '/usr/bin/chromium'
const url = process.env.APP_URL || 'http://127.0.0.1:3000/'
const browser = await chromium.launch({ executablePath })
const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, locale: 'en-US' })
page.setDefaultTimeout(8000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wallets = ['0x' + '11'.repeat(20), '0x' + '22'.repeat(20)]
const payer = '0x' + '99'.repeat(20)
const hash = '0x' + 'ab'.repeat(32)
const terms = 'Orbit Days: 3 winners receive 10 USDC each, 30 USDC in total. Rewards are paid on Base.'
let saved = null,
  version = 0
const asked = []
await page.route('**/api/**', async (route) => {
  const path = new URL(route.request().url()).pathname
  const body = route.request().method() === 'POST' ? route.request().postDataJSON() : null
  const reply = (data, status = 200) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })
  const stamp = { time: 25, at: new Date().toISOString() }
  if (path === '/api/state') {
    if (!body)
      return reply({ data: saved, version, tools: { 13: true, 19: true, 22: true, 64: true, 75: true }, models: ['double'] })
    saved = body.data
    return reply({ version: ++version })
  }
  if (path === '/api/tools') {
    asked.push('SN' + body.net)
    if (body.net === 13)
      return reply({
        result: [
          { title: 'X · 2027-01-01', url: 'https://x.com/i/status/1', excerpt: 'I have not received my Orbit reward yet. Wallet [주소]', refs: [await rowMark(wallets[1])] },
          { title: 'X · 2027-01-01', url: 'https://x.com/i/status/2', excerpt: 'Still waiting for the Orbit payout' },
          { title: 'X · 2027-01-01', url: 'https://x.com/i/status/3', excerpt: 'When does Orbit Days end?' },
        ],
        info: {},
        net: 13,
        ...stamp,
      })
    if (body.net === 22)
      return reply({
        result: [{ title: 'Orbit Days rewards', url: 'https://orbit.example/terms', excerpt: terms, full: true }],
        info: { cost: 0.004 },
        net: 22,
        ...stamp,
      })
    return reply({
      result: {
        issues: [],
        logs: wallets.map((to, i) => ({ key: '8453:' + hash + ':' + i, to, amount: 10000000 })),
        finalized: 100,
        duplicates: 0,
        blocks: [90],
      },
      info: {},
      net: 19,
      ...stamp,
    })
  }
  if (path === '/api/ai') {
    const reading = /tiers/.test(body.query)
    asked.push(reading ? 'SN64 terms' : 'SN64 notice')
    if (reading) assert.equal(body.context, terms, 'the model reads the text the reviewer sees')
    return reply({
      text: reading
        ? JSON.stringify({
            tiers: [{ label: 'Winners', winners: 3, each: 10 }, { label: 'Invented', winners: 40, each: 77 }],
            total: 30,
            token: 'USDC',
            quote: '3 winners receive 10 USDC each, 30 USDC in total.',
          })
        : JSON.stringify({
            leadKo: '참여해 주신 분들께 안내드립니다.',
            leadEn: 'A note for everyone who took part.',
            faqKo: '보상은 어디서 확인하나요?\n참여한 지갑의 전송 기록을 확인해 주세요.',
            faqEn: 'Where can I check my reward?\nLook at the transfers of the wallet you entered with.',
            advice: 'Explain in the next notice how to check a transfer in a wallet.',
          }),
      model: 'double',
      tokens: 200,
      requestId: 'req',
      truncated: false,
      ...stamp,
    })
  }
  if (path === '/api/archive') {
    asked.push('SN75 ' + Object.keys(body)[0])
    return reply({ id: 'c'.repeat(64), record: { title: 'Earlier campaign', body: 'Approved text', rule: 'Always show times in UTC and KST' }, time: 31 })
  }
  return reply({ error: 'Not allowed in this test' }, 500)
})
const dialog = page.getByRole('dialog')
const button = (name, root = dialog) => root.getByRole('button', { name, exact: typeof name === 'string' })
const status = (text) => dialog.locator('.success b, .warning b').filter({ hasText: text }).waitFor()
try {
  await page.goto(url + '?lang=en')
  await page.getByText('Saved', { exact: true }).first().waitFor({ state: 'attached', timeout: 30000 })
  await button(/Demo mode/, page).first().click()
  await button('Live mode').click()
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  await button(/Check a campaign payout/, page).click()
  await dialog.getByText('Check real records', { exact: true }).click()
  await dialog.getByLabel(/I am allowed to review/).check()
  await dialog.getByLabel('Event keyword').fill('Orbit Days')
  await dialog.getByLabel('Official domain').fill('orbit.example')
  // The payout period is already the last 30 days.
  const from = await dialog.getByLabel('Start time · KST').inputValue()
  const until = await dialog.getByLabel('End time · KST').inputValue()
  assert.match(from, /^\d{4}-\d\d-\d\dT\d\d:\d\d$/)
  assert.ok(Date.parse(until) - Date.parse(from) > 29 * 86400000)
  assert.match(until, /T23:59$/, 'a payout sent after the dialog opened is still inside the period')
  await dialog.getByLabel('Payer address · Transfer sender').fill(payer)
  await dialog.getByLabel('Default promised amount · USDC').fill('5')
  await dialog.getByLabel('Recipient roster · address or address,amount').fill(wallets.join('\n'))
  await dialog.getByLabel('Transaction hashes · up to 12').fill(hash)
  await button(/Look up all sources together/).click()
  await dialog.locator('.metrics').waitFor()
  await dialog.getByText(/SN22 · sources/).waitFor()
  assert.deepEqual([...asked].sort(), ['SN13', 'SN19', 'SN22'])
  console.log('PASS three sources are looked up together and the period needs no typing')

  // SN64 reads the chosen announcement. The invented level is dropped because its figures are not in the text.
  await dialog.locator('input[type=radio][name=source]').check()
  await button(/Read the payout terms with SN64/).click()
  const table = dialog.locator('.termsTable')
  await table.waitFor()
  assert.match((await table.innerText()).replace(/\s+/g, ' '), /3 differences from the roster Winners 3 × 10 USDC Roster · 0 rows Total 30 USDC Roster · 10 USDC/)
  assert.doesNotMatch(await table.innerText(), /Invented|77|40/)
  assert.match(await table.innerText(), /3 winners receive 10 USDC each, 30 USDC in total\./)
  await button('Use 10 USDC as the default amount').click()
  assert.equal(await dialog.getByLabel('Default promised amount · USDC').inputValue(), '10')
  await button('Use 10 USDC as the default amount').waitFor({ state: 'detached' })
  console.log('PASS the announced terms are read, grounded in the text and applied to the form')

  // The roster has two rows and the announcement promised three, so the all-paid notice is held.
  await button('Reconcile SN19 only').click()
  await dialog.locator('.metrics').waitFor()
  const rows = await table.locator('> span').allInnerTexts()
  assert.equal(rows.length, 2)
  assert.match(rows[0].replace(/\s+/g, ' '), /Winners 3 × 10 USDC Roster · 2 rows/)
  assert.match(rows[1].replace(/\s+/g, ' '), /Total 30 USDC Roster · 20 USDC/)
  assert.match(await table.innerText(), /held until a reason is written above/)
  await dialog.getByLabel(/I compared the payout period/).check()
  await status('Hold the all-paid announcement')
  assert.match(await dialog.locator('.warning p').innerText(), /3 payouts of 10 USDC and the roster has 2 · The announcement totals 30 USDC and the roster 20 USDC/)
  // A reason alone does not release the notice. The reviewer also confirms that it explains the difference.
  const confirm = dialog.getByLabel(/I wrote above why the roster differs/)
  assert.ok(await confirm.isDisabled())
  await dialog.getByLabel(/Reason for choosing this announcement/).fill('One winner declined the reward.')
  await dialog.getByLabel(/I compared the payout period/).check()
  await status('Hold the all-paid announcement')
  await confirm.check()
  await status('Payout evidence confirmed for all')
  assert.match(await table.innerText(), /recorded with the reason written above/)
  console.log('PASS a roster that differs from the announcement holds the notice until a reason is written')

  // What people say, next to what the chain shows.
  const heard = dialog.locator('.heardBars')
  assert.match((await heard.locator('p').innerText()).replace(/\s+/g, ' '), /has not arrived · SN13 2/)
  assert.match((await heard.locator('> span').innerText()).replace(/\s+/g, ' '), /A02 Named in a post chain shows 10 USDC received/)
  console.log('PASS posts about a missing payout are counted and the named row shows its chain record')

  // This office holds no approved copy. The rule is restored from the newest record kept on SN75.
  assert.match(await dialog.locator('.note').first().innerText(), /This office holds no approved copy/)
  await button(/Fetch the rule from SN75/).click()
  await dialog.getByLabel(/Apply the handoff rule · Always show times in UTC and KST/).waitFor()
  assert.equal(asked.at(-1), 'SN75 latest')
  await dialog.getByLabel(/I compared the payout period/).check()
  await status('Payout evidence confirmed for all')
  console.log('PASS a rule is restored from SN75 into an office that holds no copy')

  await button(/Write the SN64 notice and FAQ/).click()
  await dialog.locator('.results .paper').first().waitFor()
  await dialog.locator('.foot .primary').click()
  for (let i = 0; i < 50 && !saved?.jobs?.some((j) => j.mode === '실시간'); i++) await page.waitForTimeout(100)
  const job = saved.jobs.find((j) => j.mode === '실시간')
  assert.ok(job, 'the check is sent for approval')
  assert.equal(job.locked, false)
  assert.deepEqual(job.run.team, [13, 22, 19, 64, 75])
  assert.equal(job.run.restoredRule, true)
  assert.match(job.run.steps[0], /\d{4}-\d\d-\d\d \d\d:\d\d UTC \/ \d{4}-\d\d-\d\d \d\d:\d\d KST$/)
  assert.match(job.proof.join('\n'), /Hippius · GET · 31ms · cccccccccccc · restored into an office with no copy/)
  assert.match(job.run.official, /Terms read by SN64 · Winners 3 × 10 USDC · total 30 USDC/)
  assert.match(job.run.official, /Differences from the roster · .*roster has 2/)
  assert.match(job.run.official, /Reason for the choice · One winner declined the reward\./)
  assert.match(job.run.notes, /Posts saying a payout has not arrived · 2\nA02 · named in a post · chain shows 10 USDC received/)
  assert.match(job.run.report, /2 posts say a payout has not arrived\. Read them before announcing\./)
  assert.match(job.proof.join('\n'), /SN64 · terms read from the announcement · Winners 3 × 10 USDC/)
  assert.doesNotMatch(JSON.stringify(saved), new RegExp(wallets[1], 'i'), 'the roster stays out of the saved office')
  assert.deepEqual(asked.slice(3), ['SN64 terms', 'SN19', 'SN75 latest', 'SN64 notice'])
  console.log('PASS the approved record keeps the read terms, the difference, its reason and the posts')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
