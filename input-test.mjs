// Run with node input-test.mjs against a dev server or a hosted build.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const url = process.env.URL || 'http://localhost:3000'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage', '--no-sandbox', '--autoplay-policy=document-user-activation-required']
})

function installProbe() {
  const taps = new Map()
  const connect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (destination, ...args) {
    const result = connect.call(this, destination, ...args)
    // Tap the very same signal sent to the speakers, after the master gain.
    // No extra destination, test oscillator, context creation or forced resume.
    if (destination === this.context.destination && !taps.has(this)) {
      const analyser = this.context.createAnalyser()
      analyser.fftSize = 2048
      connect.call(this, analyser)
      taps.set(this, analyser)
    }
    return result
  }
  const buffer = new Float32Array(2048)
  window.__inputProbe = {
    rms() {
      let peak = 0
      for (const analyser of taps.values()) {
        if (analyser.context.state !== 'running') continue
        analyser.getFloatTimeDomainData(buffer)
        let sum = 0
        for (const sample of buffer) sum += sample * sample
        peak = Math.max(peak, Math.sqrt(sum / buffer.length))
      }
      return peak
    },
    async interrupt() {
      const contexts = new Set([...taps.keys()].map(node => node.context))
      await Promise.all([...contexts].map(context => context.suspend()))
      return [...contexts].map(context => context.state)
    }
  }
}

async function checkSound(page, enabled, step) {
  const label = enabled ? '靜音' : '開啟音效'
  await page.locator('#audio[aria-label="' + label + '"]').waitFor()
  // Ignore the short button sound and gain ramp. Check multiple buffers so
  // a click, a stale buffer or a single quiet instant cannot pass the test.
  const samples = await page.evaluate(async () => {
    const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
    await delay(450)
    const levels = []
    for (let i = 0; i < 10; i++) {
      levels.push(window.__inputProbe.rms())
      await delay(50)
    }
    return levels
  })
  assert.equal(await page.locator('#audio').getAttribute('aria-label'), label, step)
  const passed = enabled ? samples.filter(v => v > 0.0001).length >= 5 : samples.every(v => v < 0.00001)
  assert.ok(passed, step + ' — master RMS ' + samples.map(v => v.toExponential(2)).join(', '))
  console.log('Passed', step)
}

async function checkZoom(page) {
  const scales = await page.evaluate(() => {
    window.__scales = [visualViewport.scale]
    visualViewport.addEventListener('resize', () => window.__scales.push(visualViewport.scale))
    return window.__scales
  })
  assert.equal(scales[0], 1)
  const title = await page.locator('#title').boundingBox()
  // Use actual touch input on the artwork, then the menu title. The delay
  // after each pair allows Chromium's animated viewport changes to finish.
  for (const [x, y] of [[290, 200], [title.x + title.width / 2, title.y + title.height / 2]]) {
    await page.touchscreen.tap(x, y)
    await page.waitForTimeout(70)
    await page.touchscreen.tap(x, y)
    await page.waitForTimeout(450)
  }
  const results = await page.evaluate(() => [...window.__scales, visualViewport.scale])
  assert.ok(results.every(scale => Math.abs(scale - 1) < 0.001), 'Unexpected viewport scales ' + results)
  await page.locator('.guide').tap()
  await page.locator('#overlay .touch-guide').waitFor()
  await page.locator('#back').tap()
  await page.locator('#overlay').waitFor({ state: 'hidden' })
  console.log('Passed double-tap zoom and menu actions')
}

async function freshPage(test) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1'
  })
  const errors = []
  page.on('pageerror', error => {
    errors.push(error.message)
    console.error(error.stack)
  })
  page.setDefaultTimeout(7000)
  try {
    await page.addInitScript(installProbe)
    await page.goto(url)
    await page.locator('body.mobile #audio').waitFor()
    assert.equal(await page.locator('#audio').getAttribute('aria-label'), '開啟音效', 'fresh speaker state')
    await test(page)
    assert.deepEqual(errors, [], 'page errors')
  } finally {
    await page.close()
  }
}

try {
  await freshPage(async page => {
    const speaker = page.locator('#audio')
    await speaker.tap()
    await checkSound(page, true, 'first speaker tap starts the score')
    await speaker.tap()
    await checkSound(page, false, 'speaker tap mutes')
    await checkZoom(page)
    await checkSound(page, false, 'other touches respect explicit mute')
    await speaker.tap()
    await checkSound(page, true, 'speaker tap unmutes')
  })
  await freshPage(async page => {
    await page.locator('.guide').tap()
    await page.locator('#overlay .touch-guide').waitFor()
    await checkSound(page, true, 'first menu tap unlocks audio')
    const states = await page.evaluate(() => window.__inputProbe.interrupt())
    assert.ok(states.length && states.every(state => state === 'suspended'), 'audio interruption')
    await page.locator('#back').tap()
    await checkSound(page, true, 'menu tap recovers after suspension')
  })
} finally {
  await browser.close()
}
