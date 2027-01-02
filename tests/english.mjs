// English interface on the anonymous workspace. A browser set to English gets it without a setting.
// Every main screen is scanned for leftover Korean in visible text and in the names assistive tools read.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const executablePath = process.env.CHROME || '/usr/bin/chromium'
const url = process.env.APP_URL || 'http://127.0.0.1:3000/'
const browser = await chromium.launch({ executablePath })
const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, locale: 'en-US' })
const page = await context.newPage()
page.setDefaultTimeout(8000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  if (r.method() === 'POST' && r.url().includes('/api/')) errors.push('Unexpected POST ' + r.url())
})
const dialog = page.getByRole('dialog')
const button = (name, root = page) => root.getByRole('button', { name, exact: typeof name === 'string' })
const primary = dialog.locator('.foot .primary')
const closeSheet = () => dialog.getByLabel('Close', { exact: true }).first().click()
const ready = () => page.getByText('Saved on this device', { exact: true }).first().waitFor({ state: 'attached' })
// The language switch names Korean in Korean on purpose.
const allowed = ['한국어', '한국어로 보기']
async function clean(where, root = 'body') {
  const left = await page
    .locator(root)
    .first()
    .evaluate((el) => {
      const korean = /[\uac00-\ud7a3]/
      const found = new Set()
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        if (!node.parentElement || node.parentElement.closest('script,style')) continue
        if (korean.test(node.nodeValue)) found.add(node.nodeValue.trim().slice(0, 70))
      }
      for (const n of el.querySelectorAll('[aria-label],[placeholder],[title]'))
        for (const a of ['aria-label', 'placeholder', 'title']) {
          const v = n.getAttribute(a)
          if (v && korean.test(v)) found.add(a + '=' + v.slice(0, 70))
        }
      return [...found]
    })
  assert.deepEqual(
    left.filter((text) => !allowed.includes(text)),
    [],
    'Korean left on ' + where,
  )
}
try {
  await page.goto(url)
  await ready()
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en')
  assert.match(await page.title(), /AI workspace/)
  assert(await page.getByRole('heading', { name: 'What should the team work on?' }).isVisible())
  assert.match(await page.locator('.workQueue').innerText(), /Orbit Days campaign results report/)
  assert.match(await page.locator('.workQueue').innerText(), /In review/)
  await clean('home')
  console.log('PASS an English browser opens the English office with sample tasks')

  await button(/^Leo .* · chat$/).click()
  const thread = dialog.locator('textarea')
  await thread.fill('Introduce your role')
  await thread.press('Enter')
  await dialog.getByText(/I am Leo, Researcher/).waitFor()
  await clean('chat', 'dialog')
  await button('Workspace').click()
  console.log('PASS a teammate answers in English')

  await button('Team task').click()
  await page.getByLabel('Request', { exact: true }).fill("Prepare next week's beta launch announcement")
  await button('Hand to team').click()
  assert.equal(await dialog.getAttribute('aria-label'), 'Team task progress')
  await button('Review and approve', dialog).waitFor({ timeout: 15000 })
  assert.match(await dialog.locator('.runList').innerText(), /Research the sources and evidence/)
  assert.match(await dialog.locator('.runList').innerText(), /Passed/)
  await clean('team task', 'dialog')
  await button('Review and approve', dialog).click()
  await dialog.getByText(/Progress record/).first().waitFor({ state: 'attached' })
  await clean('review', 'dialog')
  await primary.click()
  await dialog.waitFor({ state: 'hidden' })
  assert.match(await page.locator('.workQueue .jobLine').first().innerText(), /Approved/)
  await clean('home after approval')
  console.log('PASS a team task runs, is reviewed and approved in English')

  await button('Assign').click()
  await page.getByLabel('Request', { exact: true }).fill('Compare three competitor products')
  await page.getByLabel('Teammate', { exact: true }).selectOption({ index: 1 })
  await button('Start task').click()
  await dialog.waitFor()
  await primary.waitFor()
  for (let i = 0; i < 80 && !(await primary.isEnabled()); i++) await page.waitForTimeout(100)
  await clean('task', 'dialog')
  await primary.click()
  await dialog.getByRole('textbox').first().waitFor()
  await clean('task review', 'dialog')
  await closeSheet()
  console.log('PASS a single task is assigned and sent for approval in English')

  await button('Team meeting').click()
  await dialog.locator('textarea').first().fill('How should we announce the beta?')
  await clean('meeting setup', 'dialog')
  await primary.click()
  await dialog.locator('.speaker').nth(4).waitFor({ timeout: 15000 })
  for (let i = 0; i < 80 && !(await primary.isEnabled()); i++) await page.waitForTimeout(100)
  await clean('meeting', 'dialog')
  await primary.click()
  await dialog.getByRole('textbox').first().waitFor()
  await clean('minutes review', 'dialog')
  await closeSheet()
  console.log('PASS a team meeting produces English minutes')

  const tool = async (name) => {
    await button('Tools').click()
    await button(name).click()
  }
  const fromDirectory = async (name) => {
    await button('Manage team').click()
    await button(name, dialog).click()
  }
  for (const [open, name] of [
    [() => button(/^Approvals/).click(), 'approvals'],
    [() => button('Manage team').click(), 'team directory'],
    [() => page.keyboard.press('Control+k'), 'search'],
    [() => button('Settings').click(), 'settings'],
    [() => button('Add member').first().click(), 'add member'],
    [() => fromDirectory('Edit teammate Leo'), 'edit teammate'],
    [() => fromDirectory('Team templates'), 'templates'],
    [() => tool('Team activity'), 'team activity'],
    [() => tool('Company memory'), 'company memory'],
    [() => button(/Demo mode/).first().click(), 'subnet settings'],
  ]) {
    await open()
    await dialog.waitFor()
    await clean(name, 'dialog')
    await page.keyboard.press('Escape')
    if (await dialog.count()) await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
  await tool('Campaign check')
  for (const name of ['Exact match', 'Repeated receipt', 'Pending finality', 'Off-roster payment', 'Double payment']) {
    await dialog.getByLabel('Sample case', { exact: true }).selectOption({ label: name })
    await clean('campaign check · ' + name, 'dialog')
  }
  assert.match(await dialog.innerText(), /Hold the all-paid announcement/)
  assert.match(await dialog.innerText(), /90 USDC/)
  await dialog.locator('summary', { hasText: 'Owners and subnets' }).click()
  await dialog.locator('.subnets button').nth(2).click()
  assert(await primary.isDisabled(), 'review is blocked without the SN19 evidence')
  await clean('campaign check without SN19', 'dialog')
  await dialog.locator('.subnets button').nth(2).click()
  await primary.click()
  await dialog.getByText(/Orbit Days/).first().waitFor()
  await clean('campaign review', 'dialog')
  await closeSheet()
  console.log('PASS the campaign check compares the sample cases and sends a held notice for approval')

  await button('Leo profile').click()
  await page.locator('.personHero, .pf-details, .resume').first().waitFor()
  await clean('teammate workspace')
  await button('Pixel office').click()
  await button('Luna seat').waitFor()
  await clean('pixel office')
  await button('Team home').first().click()
  console.log('PASS approvals, directory, search, settings, team forms, tools, teammate workspace and pixel office')

  await button('Settings').click()
  await dialog.getByLabel('Language', { exact: true }).selectOption('ko')
  await page.getByRole('heading', { name: '어떤 일을 맡길까요?' }).waitFor()
  await page.getByText('이 기기 저장', { exact: true }).first().waitFor({ state: 'attached' })
  assert.match(await page.locator('.workQueue').innerText(), /Orbit Days 캠페인 결과 보고서/)
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'ko')
  await page.reload()
  await page.getByRole('heading', { name: '어떤 일을 맡길까요?' }).waitFor()
  await page.goto(url + '?lang=en')
  await ready()
  assert.match(
    await page.locator('.workQueue').innerText(),
    /Prepare next week's beta launch announcement/,
    'the English office kept its own tasks',
  )
  console.log('PASS the language switch keeps a separate office per language and survives a reload')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
