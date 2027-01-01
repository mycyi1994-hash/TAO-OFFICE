// One scene per narration segment. Each receives helpers from record.mjs.
const request = "Prepare next week's beta launch announcement"
const scenes = [
  [
    'intro',
    async ({ page, go, sleep }) => {
      await sleep(1500)
      await go(page.locator('.oh-worker').nth(1), { click: false })
      await sleep(1400)
      await go(page.locator('.oh-worker').nth(3), { click: false })
      await sleep(1400)
      await go(page.locator('.workQueue .jobLine').first(), { click: false })
      await sleep(1600)
      await go(page.getByLabel('Request', { exact: true }), { click: false })
    },
  ],
  [
    'team',
    async ({ page, dialog, button, go, type, sleep }) => {
      await go(button('Team task'))
      await go(page.getByLabel('Request', { exact: true }))
      await type(page.getByLabel('Request', { exact: true }), request)
      await sleep(350)
      await go(button('Hand to team'))
      await dialog.waitFor()
      await button('Review and approve', dialog).waitFor({ timeout: 30000 })
    },
  ],
  [
    'live',
    async ({ dialog, go, sleep }) => {
      await go(dialog.locator('.runOut summary').first())
      await sleep(3600)
      await go(dialog.locator('.runOut summary').first())
      await sleep(500)
      await go(dialog.locator('.runOut summary').nth(1))
      await sleep(3200)
      await go(dialog.locator('.runOut summary').nth(1))
      await dialog.locator('.sheetBody').evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }))
    },
  ],
  [
    'approve',
    async ({ dialog, button, go, type, sleep }) => {
      await go(button('Review and approve', dialog))
      await dialog.getByRole('textbox').first().waitFor()
      await sleep(1700)
      const rule = dialog.locator('input').nth(1)
      await go(rule)
      await type(rule, 'Always show times in UTC and KST')
      await sleep(600)
      await go(dialog.locator('.foot .primary'))
      await dialog.waitFor({ state: 'hidden' })
    },
  ],
  [
    'case',
    async ({ dialog, button, go, sleep }) => {
      await go(button('Tools'))
      await go(button('Campaign check'))
      await dialog.waitFor()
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
      await sleep(1500)
      await go(dialog.locator('.reconBars, .ledgerD').first(), { click: false })
      await sleep(2600)
      await go(dialog.locator('summary', { hasText: 'Reconciliation by recipient address' }))
      await sleep(2600)
      await go(dialog.locator('.results .paper').first(), { click: false })
      await sleep(900)
    },
  ],
  [
    'real',
    async ({ dialog, button, go, sleep }) => {
      // The only scene that leaves the page: it reads Base through the public SN19 RPC.
      await go(button('Check real records', dialog), { hold: 200 })
      await go(button('Load a live payout from Base', dialog), { hold: 200 })
      await dialog.getByText('Payout evidence confirmed for all').waitFor({ timeout: 20000 })
      await go(dialog.locator('.metrics'), { click: false })
      await sleep(2600)
      await go(button('Add a winner who was not paid', dialog))
      await dialog.getByText('Hold the all-paid announcement').waitFor()
      await go(dialog.locator('.reconBars'), { click: false })
      await sleep(3000)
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
      await sleep(2500)
      await go(button('Team home'))
      await sleep(2500)
      await go(page.locator('.workQueue .jobLine').first(), { click: false })
      await sleep(3000)
      await go(button(/^Approvals/), { click: false })
    },
  ],
]
export default scenes
