// The live film. Run npm run live:local with keys for SN22, SN64 and SN75, then
//   VIDEO_SET=live APP_URL=http://127.0.0.1:3100/ node --use-env-proxy scripts/demo-video/record.mjs
// SN13_CLIP is a folder with the frames of scripts/sn13-demo.mjs, recorded where SN13 can be reached.
import { findPayout, readTransfers } from '../../app/ledger.ts'

const brief = 'Find out why airdrop payouts get missed and write a short checklist for the operator'
const rule = 'Always show times in UTC and KST'
const pay = await findPayout()
const read = await readTransfers([pay.hash], pay.sender)
const kst = (t) => new Date((t + 9 * 3600) * 1000).toISOString().slice(0, 16)
const roster = pay.recipients.map((r) => r.to + ',' + r.amount / 1e6).join('\n')
const clip = process.env.SN13_CLIP
// The terms are read from the page of this hackathon.
const announcement = 'https://www.hackquest.io/hackathons/2026-Bittensor-Global-Hackathon'

export async function prepare({ page, dialog, button, sleep }) {
  await button(/Demo mode/).first().click()
  await dialog.waitFor()
  await button('Live mode', dialog).click()
  await sleep(400)
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
}
const field = (dialog, name) => dialog.getByLabel(name)
async function records(dialog) {
  await field(dialog, 'Start time · KST').fill(kst(read.times[0] - 120))
  await field(dialog, 'End time · KST').fill(kst(read.times[1] + 120))
  await field(dialog, 'Payer address · Transfer sender').fill(pay.sender)
  await field(dialog, 'Recipient roster · address or address,amount').fill(roster)
  await field(dialog, 'Transaction hashes · up to 12').fill(pay.hash)
}
const settled = async (dialog) => {
  await dialog.locator('.metrics').waitFor({ timeout: 45000 })
  await dialog.getByText(/SN22 · sources/).waitFor({ timeout: 45000 })
}
async function terms(dialog) {
  await dialog.locator('input[type=radio][name=source]:not(:disabled)').first().check()
  const reason = dialog.getByLabel(/Reason for choosing this announcement/)
  if (await reason.count()) await reason.fill('Test run with the official site.')
  await dialog.getByLabel(/I compared the payout period/).check()
}
const paper = (dialog) => dialog.locator('.results .paper').first()

const scenes = [
  [
    'intro',
    async ({ page, go, sleep }) => {
      await sleep(1500)
      await go(page.locator('.oh-worker').nth(1), { click: false })
      await sleep(1400)
      await go(page.locator('.oh-worker').nth(3), { click: false })
      await sleep(1400)
      await go(page.getByLabel('Request', { exact: true }), { click: false })
    },
  ],
  [
    'team',
    async ({ page, dialog, button, go, type, sleep, shorten }) => {
      await go(button('Team task'))
      await go(page.getByLabel('Request', { exact: true }))
      await type(page.getByLabel('Request', { exact: true }), brief)
      await go(button('Confirm run'))
      await dialog.waitFor()
      await sleep(900)
      await go(dialog.locator('.foot .primary'))
      await shorten(() => button('Review and approve', dialog).waitFor({ timeout: 100000 }), 9)
      const found = dialog.locator('.runRow', { hasText: 'SN22' }).locator('.runOut summary').first()
      await go(found)
      await sleep(3000)
    },
  ],
  [
    'approve',
    async ({ dialog, button, go, sleep }) => {
      await go(button('Review and approve', dialog))
      await dialog.getByRole('textbox').first().waitFor()
      await sleep(2600)
      await go(dialog.locator('.foot .primary'))
      await dialog.waitFor({ state: 'hidden' })
    },
  ],
  [
    'case',
    async ({ dialog, button, go, sleep }) => {
      await go(button(/Check a campaign payout/))
      await dialog.waitFor()
      await go(dialog.getByText('Try a sample', { exact: true }))
      const pick = dialog.getByLabel('Sample case', { exact: true })
      await go(pick, { click: false })
      await pick.selectOption({ label: 'Exact match' })
      await sleep(1200)
      await go(dialog.locator('.metrics'), { click: false })
    },
  ],
  [
    'double',
    async ({ dialog, go, sleep }) => {
      const pick = dialog.getByLabel('Sample case', { exact: true })
      await go(pick, { click: false })
      await pick.selectOption({ label: 'Double payment' })
      await sleep(1800)
      await go(dialog.locator('.reconBars').first(), { click: false })
      await sleep(3000)
      await go(dialog.locator('.heardBars > span').first(), { click: false })
      await sleep(3200)
    },
  ],
  [
    'voices',
    async ({ dialog, go, sleep, insert }) => {
      await go(dialog.getByText('Check real records', { exact: true }))
      await sleep(500)
      if (clip) insert(clip, { from: 3.6, to: 16.7, wait: [6.8, 15.7], keep: 2.5, skip: [34], hold: 1.5 })
    },
  ],
  [
    'check',
    async ({ dialog, button, go, sleep, shorten }) => {
      await dialog.getByLabel(/I am allowed to review/).check()
      await field(dialog, 'Event keyword').fill('2026 Bittensor Global Hackathon')
      await go(field(dialog, 'Official domain'))
      await field(dialog, 'Official domain').pressSequentially(announcement, { delay: 14 })
      await records(dialog)
      await go(button(/Look up all sources together/, dialog))
      await shorten(() => settled(dialog), 2.5)
      await dialog.locator('input[type=radio][name=source]:not(:disabled)').first().check()
      await go(button(/Read the payout terms with SN64/, dialog))
      await shorten(() => dialog.locator('.termsTable').waitFor({ timeout: 50000 }), 2)
      await dialog.locator('.termsTable').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'smooth' }))
      await sleep(900)
      // The film is about the prize table. A read that missed it is not worth showing.
      if ((await dialog.locator('.termsTable > span').count()) < 5) throw Error('The prize table was not read. Record again.')
      await go(dialog.locator('.termsTable > span').nth(3), { click: false })
      await sleep(2500)
    },
  ],
  [
    'gap',
    async ({ dialog, go, type, sleep }) => {
      await go(dialog.locator('.termsTable > span').last(), { click: false })
      await sleep(2600)
      const reason = dialog.getByLabel(/Reason for choosing this announcement/)
      await go(reason)
      await type(reason, 'Integration test. The roster is a public payout.')
      await go(dialog.getByLabel(/I wrote above why the roster differs/))
      await dialog.getByLabel(/I compared the payout period/).check()
      await sleep(300)
      await go(dialog.locator('.metrics'), { click: false })
      await sleep(1600)
    },
  ],
  [
    'notice',
    async ({ page, dialog, button, go, type, sleep, shorten }) => {
      await go(button(/Write the SN64 notice and FAQ/, dialog))
      await shorten(() => paper(dialog).waitFor({ timeout: 60000 }), 1.8)
      await go(paper(dialog), { click: false })
      await sleep(1800)
      await go(dialog.locator('.foot .primary'))
      await sleep(600)
      const note = dialog.locator('input').nth(1)
      await go(note)
      await type(note, rule)
      await go(dialog.locator('.foot .primary'))
      await sleep(700)
      if (!(await dialog.count())) await page.locator('.workQueue .jobLine button').first().click()
      await dialog.waitFor()
    },
  ],
  [
    'memory',
    async ({ page, dialog, button, go, sleep, shorten }) => {
      await go(dialog.getByRole('button', { name: /Save to Hippius/ }))
      await shorten(() => dialog.getByRole('button', { name: /Compare with the remote record/ }).waitFor({ timeout: 30000 }), 1)
      await sleep(500)
      for (let i = 0; i < 3 && (await dialog.count()); i++) await page.keyboard.press('Escape')
      await go(button(/Check a campaign payout/))
      await dialog.waitFor()
      await shorten(async () => {
        await dialog.getByText('Check real records', { exact: true }).click()
        await dialog.getByLabel(/I am allowed to review/).check()
        await field(dialog, 'Event keyword').fill('Bittensor')
        await field(dialog, 'Official domain').fill('bittensor.com')
        await records(dialog)
      }, 1.2)
      await go(button(/Fetch the rule from SN75/, dialog))
      await shorten(async () => {
        await dialog.getByText('Restored').waitFor({ timeout: 20000 })
        await button(/Look up all sources together/, dialog).click()
        await settled(dialog)
        await terms(dialog)
        await button(/Write the SN64 notice and FAQ/, dialog).click()
        await paper(dialog).waitFor({ timeout: 60000 })
      }, 2)
    },
  ],
  [
    'recall',
    async ({ dialog, go, sleep }) => {
      await go(paper(dialog), { click: false })
      await sleep(3200)
      await go(dialog.locator('summary', { hasText: 'Run record' }))
      await dialog.locator('.sheetBody').evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }))
      await sleep(2200)
    },
  ],
  [
    'office',
    async ({ page, dialog, button, go, sleep }) => {
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      await go(button('Pixel office'))
      await button('Luna seat').waitFor()
      await sleep(1200)
      await go(button('Noah seat'))
      await sleep(900)
      await go(button('Mint seat'))
    },
  ],
  [
    'close',
    async ({ page, button, go, sleep }) => {
      await sleep(2200)
      await go(button('Team home'))
      await sleep(2500)
      await go(page.locator('.workQueue .jobLine').first(), { click: false })
    },
  ],
]
export default scenes
