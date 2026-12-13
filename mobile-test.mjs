// Run against a local dev server with: node mobile-test.mjs
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = process.env.URL || 'http://localhost:3000'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--no-sandbox']
})
const phone = {
  viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1'
}
// Safari on iPadOS can report a Mac desktop user agent.
const tablet = {
  viewport: { width: 1180, height: 820 }, isMobile: false, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15'
}
const desktop = { viewport: { width: 1366, height: 768 }, hasTouch: false }
const snap = (page, name) => page.screenshot({ path: '/tmp/skyrift-' + name + '.jpg', quality: 88 })
async function atSpawn(page) {
  await page.locator('#armorState').filter({ hasText: /高度\s*14\s*m/ }).waitFor({ state: 'attached' })
  // The HUD is populated before WebGL submits the first frame.
  await page.locator('#load').waitFor({ state: 'hidden' })
}

async function overlay(page, enabled) {
  await page.waitForSelector(enabled ? 'body.mobile' : 'body:not(.mobile)', { state: 'attached', timeout: 5000 })
  for (const selector of ['#joy', '#touch [data-key="KeyJ"]', '#touch [data-key="Space"]']) {
    assert.equal(await page.locator(selector).isVisible(), enabled, selector + ' visibility')
  }
  if (!enabled) return
  // A rendered button can still be clipped or covered by a sibling in a narrow viewport.
  const blocked = await page.evaluate(() => {
    const errors = []
    for (const el of document.querySelectorAll('#joy, #touch button, #skills button, #pause, #mapBtn, #inputMode')) {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height || r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
        errors.push((el.id || el.dataset.key) + ' outside viewport')
      } else if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) {
        errors.push((el.id || el.dataset.key) + ' covered')
      }
    }
    return errors
  })
  assert.deepEqual(blocked, [], 'unreachable controls')
}

async function twoFingers(page) {
  const cdp = await page.context().newCDPSession(page)
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  async function contact(selector, id) {
    const r = await page.locator(selector).boundingBox()
    assert.ok(r, selector)
    return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }
  const stick = await contact('#joy', 1)
  const ascend = await contact('#touch [data-key="Space"]', 2)
  try {
    await send('touchStart', [stick])
    await send('touchStart', [stick, ascend])
    await send('touchMove', [{ ...stick, y: stick.y - 31 }, ascend])
    // Check the live flight HUD and displaced joystick at the same time.
    await page.waitForFunction(() => {
      const joy = document.querySelector('#joy').getBoundingClientRect()
      const knob = document.querySelector('#joy b').getBoundingClientRect()
      const altitude = document.querySelector('#armorState').textContent.match(/高度\s*(\d+)/)
      return joy.y + joy.height / 2 - knob.y - knob.height / 2 > 12 && Number(altitude?.[1]) > 16
    }, null, { timeout: 12000 })
    await snap(page, 'two-fingers')
  } finally {
    await send('touchEnd', [])
    await cdp.detach()
  }
  await page.waitForFunction(() => !document.querySelector('#joy b').style.transform)
}

async function test(name, options, actions) {
  console.log('Checking ' + name)
  const page = await browser.newPage(options)
  const errors = []
  page.setDefaultTimeout(30000)
  page.on('pageerror', error => errors.push(error.stack))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  try {
    await page.goto(url)
    await page.locator('#start').waitFor()
    const activate = selector => options.hasTouch ? page.locator(selector).tap() : page.locator(selector).click()
    await activate('#start')
    await page.locator('#hud:not([hidden])').waitFor()
    await atSpawn(page)
    await overlay(page, options.hasTouch)
    await snap(page, name)
    await actions(page)
    await activate('#pause')
    await page.locator('#heading').filter({ hasText: '戰鬥暫停' }).waitFor()
    await activate('#actions button:last-child')
    await page.locator('body[data-mode="menu"] #start').waitFor()
    assert.equal(await page.locator('#joy').isVisible(), false)
    assert.deepEqual(errors, [], 'browser errors')
    console.log('Passed ' + name)
  } catch (error) {
    await snap(page, name + '-failed').catch(() => {})
    if (errors.length) console.error(errors)
    throw error
  } finally {
    await page.close()
  }
}

try {
  await test('iphone', phone, async page => {
    await twoFingers(page)
    await page.setViewportSize({ width: 844, height: 390 })
    await page.waitForFunction(() => innerWidth > innerHeight)
    await overlay(page, true)
    await snap(page, 'iphone-landscape')
    await page.locator('#pause').tap()
    await page.locator('#actions button').filter({ hasText: '重新開始' }).tap()
    await page.waitForSelector('#overlay', { state: 'hidden' })
    await atSpawn(page)
    await overlay(page, true)
    assert.equal(await page.locator('#joy b').evaluate(knob => knob.style.transform), '')
  })
  await test('ipad', tablet, async page => {
    await page.keyboard.press('w')
    await overlay(page, false)
    await snap(page, 'ipad-keyboard')
    await page.touchscreen.tap(590, 410)
    await overlay(page, true)
    await page.locator('#skills [data-key="KeyR"]').tap()
    await page.waitForFunction(() => document.querySelector('#equipped').textContent.includes('流星'))
    await snap(page, 'ipad-restored')
  })
  await test('desktop', desktop, async page => {
    await page.keyboard.press('w')
    await overlay(page, false)
    await page.locator('#inputMode').click()
    await overlay(page, true)
    await snap(page, 'desktop-override')
    await page.locator('#inputMode').click()
    await overlay(page, false)
    await page.locator('#inputMode').click()
    await page.keyboard.press('w')
    await overlay(page, false)
  })
} finally {
  await browser.close()
}
