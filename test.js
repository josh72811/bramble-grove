import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 660 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/game.js', async (route) => {
    const source = await readFile('game.js', 'utf8')
    await route.fulfill({
      contentType: 'text/javascript',
      body:
        source +
        `
 window.sim={players,guards,keys,move,pads,dialog,renderer,scene,cam,crystals}
 `,
    })
  })
  await page.goto('http://127.0.0.1:5173')
  await page.waitForFunction(() => window.sim?.renderer.info.render.calls > 0)
  await page.screenshot({ path: 'check.jpg' })
  const result = await page.evaluate(() => {
    const { players, guards, keys, move, pads, dialog, renderer, crystals } =
      window.sim
    const pad = (index) => ({
      index,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    })
    const fake = [pad(0)]
    Object.defineProperty(navigator, 'getGamepads', { value: () => fake })
    pads()
    const p = players[0],
      g = fake[0]
    const tick = (n) => {
      for (let i = 0; i < n; i++) move(p, g, 1 / 120)
    }
    const jump = (frames) => {
      g.buttons[0].pressed = true
      let high = 0
      for (let i = 0; i < 135; i++) {
        if (i === frames) g.buttons[0].pressed = false
        tick(1)
        high = Math.max(high, p.y)
      }
      return high
    }
    const short = jump(4),
      full = jump(60)
    g.axes[0] = 0.1
    tick(16)
    const drift = p.x + 1
    g.axes[0] = 0.56
    tick(30)
    const walk = p.vx
    g.axes[0] = 1
    tick(34)
    const run = p.vx
    g.axes[0] = 0
    g.buttons[2].pressed = true
    tick(12)
    const hit = guards[0].hit
    g.buttons[2].pressed = false
    tick(25)
    g.buttons[2].pressed = true
    tick(3)
    const combo = p.combo
    p.x = -2.2
    p.z = 3.6
    tick(1)
    const collected = !crystals[0].o.visible
    fake.push(pad(1), pad(2), pad(3))
    fake.slice(1).forEach((g) => (g.buttons[9].pressed = true))
    pads()
    pads()
    g.buttons[9].pressed = true
    pads()
    const paused = dialog.open
    g.buttons[9].pressed = false
    pads()
    g.buttons[9].pressed = true
    pads()
    return {
      short,
      full,
      drift,
      walk,
      run,
      hit,
      combo,
      collected,
      paused,
      resumed: !dialog.open,
      ids: players.map((p) => p.id),
      calls: renderer.info.render.calls,
    }
  })
  console.log(result)
  assert.deepEqual(errors, [])
  assert.deepEqual(result.ids, [0, 1, 2, 3])
  assert(result.short < result.full && result.full > 1.9)
  assert(result.drift === 0 && result.walk > 0 && result.run > result.walk)
  assert(
    result.hit > 0 &&
      result.combo === 1 &&
      result.paused &&
      result.resumed &&
      result.collected,
  )
  await page.goto('http://127.0.0.1:5173/swordsman.html')
  await page.waitForSelector('canvas')
  for (const name of ['Slow motion', 'Walk', 'Run', 'Jump', 'Combo', 'Idle']) {
    const button = page.getByRole('button', { name, exact: true })
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
