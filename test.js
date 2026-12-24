import { Group, Vector3 } from 'three'
import { createSwordsman } from './swordsman.js'
import { createHero } from './heroes.js'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { classes, contains, castArea, contact, drawStage } from './classes.js'
import { clearance, createNavigation } from './navigation.js'

// A moving hero changes sides behind a pair of overlapping boulders.
{
  const rocks = [{ x: 3, z: 0, r: 1 }, { x: 3.5, z: 1, r: 0.8 }]
  const shore = [[-5,-5],[10,-5],[10,5],[-5,5]].map(([x,z]) => ({ x,z }))
  const steer = createNavigation(rocks, shore, () => 0)
  const enemy = { x: 0, z: 0 }, hero = { x: 6, z: 1 }
  for (let i = 0; i < 300; i++) {
    if (i === 25) hero.z = -1
    const next = steer(enemy, hero, i / 60)
    const dx = next.x - enemy.x, dz = next.z - enemy.z
    const step = Math.min(1, 0.04 / Math.hypot(dx, dz))
    enemy.x += dx * step
    enemy.z += dz * step
    for (const rock of rocks)
      assert(Math.hypot(enemy.x - rock.x, enemy.z - rock.z) >= rock.r + clearance)
    if (Math.hypot(enemy.x - hero.x, enemy.z - hero.z) < 0.1) break
  }
  assert(Math.hypot(enemy.x - hero.x, enemy.z - hero.z) < 0.1, 'Lost moving hero behind rocks')
}

for (const hero of Object.values(classes)) {
  assert.equal(hero.specialCD, 8)
  assert.equal(hero.ultimateCD, 20)
}

assert.deepEqual(
  [0.149, 0.15, 0.299, 0.30, 0.38, 0.381, 1].map(drawStage),
  ['drawing', 'ready', 'ready', 'perfect', 'perfect', 'late', 'late'],
)

// Check a rotated rectangle, including the rear and both lateral boundaries.
const area = castArea(
  { x: 2, z: 3, y: 0, angle: Math.PI / 2 },
  classes.swordsman.casts.special,
)
const elevated = { x: 4, z: 3, bodyOffset: 2.32, hitHeight: 1.2 }
assert(!contains(area, elevated))
assert(contains({ ...area, y: 1 }, elevated))
assert(contains(area, { x: 7.79, z: 1.31 }))
assert(contains(area, { x: 2.01, z: 4.69 }))
for (const [x, z] of [
  [2.01, 4.71],
  [7.79, 5.31],
  [1.99, 3],
  [7.81, 3],
  [4, 1.29],
  [4, 4.71],
]) {
  assert(!contains(area, { x, z }))
}
// Backpedaling after firing can run the Archer's stride through zero in reverse.
{
  const root = new Group()
  const pose = createHero(root, 0xff5422, 'archer')
  const player = { ground: true, vy: 0, angle: 0, combo: 0 }
  for (let frame = 0; frame <= 120; frame++) {
    player.phase = -frame * 17 / 120
    pose(player, 1, 0, false, frame / 120)
    root.updateMatrixWorld()
    root.traverse(part => assert(part.matrixWorld.elements.every(Number.isFinite)))
  }
}
// The Wizard draws the grip inward gradually, then releases straight ahead.
{
  const root = new Group()
  const pose = createHero(root, 0xff5422, 'wizard')
  const crystal = root.getObjectByName('Staff crystal')
  const player = { kind: 'wizard', ground: true, vy: 0, phase: 1, angle: 0 }
  let height = Infinity, previousGrip
  for (const t of [0.11, 0.15, 0.2, classes.wizard.release, 0.27, 0.39]) {
    player.angle += 0.4
    pose(player, 1, t, true, t * classes.wizard.primaryTime)
    const tip = crystal.getWorldPosition(new Vector3())
    const grip = crystal.parent.getWorldPosition(new Vector3())
    if (t === 0.11) assert(grip.x < -0.15, 'Wizard snapped to center too early')
    if (t <= classes.wizard.release) {
      assert(tip.y < height)
      if (previousGrip) assert(grip.x > previousGrip.x && grip.distanceTo(previousGrip) < 0.25)
    }
    if (t === 0.39) assert(tip.y < grip.y, 'Missing follow-through')
    previousGrip = grip
    height = tip.y
    if (t === classes.wizard.release || t === 0.27) {
      assert(Math.abs(tip.x) < 1e-6 && Math.abs(grip.x) < 1e-6)
      assert(Math.abs(tip.y - grip.y) < 1e-6 && tip.z > grip.z)
    }
  }
}
// Check the animated blade in hero space, including its diamond cross-section.
{
  const root = new Group()
  const pose = createSwordsman(root, 0xff5422)
  const blade = root.getObjectByName('Blade')
  function heightAt(progress, x, z) {
    pose(
      {
        cast: { type: 'special', progress },
        phase: 0,
        ground: true,
        vy: 0,
        angle: 0,
      },
      0,
      0,
      false,
      progress,
    )
    return blade.localToWorld(new Vector3(x, 0, z - 0.245)).y
  }
  const raised = heightAt(0.54, 0, 1.72)
  assert(
    heightAt(0.64, 0, 1.72) > raised + 0.65,
    'Smash should rise on takeoff',
  )
  const edge = heightAt(contact, 0.148, 1.34)
  assert(Math.abs(edge) < 0.06, 'Lower cutting edge misses ground')
  assert(heightAt(contact, -0.148, 1.34) > edge + 0.8, 'Sword lands flat')
  assert(heightAt(contact, 0, 1.72) > edge, 'Tip hits before edge')
}
{
  const root = new Group()
  const pose = createSwordsman(root, 0xff5422)
  const blade = root.getObjectByName('Blade')
  const spec = classes.swordsman.casts.ultimate
  const tip = new Vector3()
  for (let n = 0; n <= spec.turns * 4; n++) {
    const time = spec.windup + (spec.turnTime * n) / 4
    pose(
      {
        cast: { type: 'ultimate', progress: time / spec.duration },
        phase: 0,
        ground: true,
        vy: 0,
        angle: 0,
      },
      0,
      0,
      false,
      time,
    )
    blade.localToWorld(tip.set(0, 0, 1.72 - 0.245))
    const angle = spec.startAngle + (n * Math.PI) / 2
    assert(
      Math.hypot(
        tip.x - spec.radius * Math.sin(angle),
        tip.z - spec.radius * Math.cos(angle),
      ) < 0.16,
      'Spin tip and sweep misaligned',
    )
  }
}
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
 window.sim={steps,floor,upgrades,defense,players,guards,keys,move,pads,dialog,renderer,scene,cam,crystals,updateArchery,shot,arrow,aimLine,context:()=>sound,tone,combat,hud,setClass}
 `,
    })
  })
  await page.goto('http://127.0.0.1:5173/?practice')
  await page.waitForFunction(() => window.sim?.renderer.info.render.calls > 0)
  await page.screenshot({ path: 'check.jpg' })
  const result = await page.evaluate(() => {
    const { players, guards, keys, move, pads, dialog, renderer, crystals } =
      window.sim
    const pad = (index) => ({
      index,
      axes: [0, 0, 0, 0],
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
    const { shot, arrow, aimLine, updateArchery } = window.sim
    const meter = document.querySelector('.resource.swordsman i')
    if (!meter || meter.offsetHeight !== meter.parentElement.offsetHeight)
      throw Error('Shield Dash meter exceeds the HUD')
    const before = p.hp
    shot.delay = 1
    shot.remaining = 0
    let aimed = false, fired = false
    for (let i = 0; i < 240 && p.hp === before; i++) {
      tick(1)
      updateArchery(1 / 120)
      aimed ||= aimLine.visible
      fired ||= arrow.visible
    }
    if (!aimed || !fired || p.hp !== before - 1) throw Error('Practice arrow missed')

    const start = { x: p.x, z: p.z, angle: p.angle }
    const dummy = guards[0]
    p.angle = Math.atan2(dummy.x - p.x, dummy.z - p.z)
    keys.add('KeyK')
    shot.delay = 1
    for (let i = 0; i < 240 && !p.shieldImpact; i++) {
      tick(1)
      updateArchery(1 / 120)
    }
    if (!p.blocking || !p.sector.visible || !p.shieldImpact || p.hp !== before - 1 ||
        p.energy !== 1 || p.x !== start.x) throw Error('Base guard failed to catch arrow')
    keys.clear()
    tick(1)
    if (p.blocking || p.sector.visible) throw Error('Guard remained on release')
    Object.assign(p, { x: 1.3, z: 0.6, angle: Math.PI / 2 })
    p.upgrades.agility = 3
    keys.add('KeyK')
    tick(27)
    if (!p.blocking || p.evade || Math.abs(p.x - 2.83) > 0.01 || dummy.stun < 0.79 ||
        dummy.hp !== dummy.maxHp || p.energy >= 1) throw Error('Keyboard shield dash')
    updateArchery(1 / 120)
    if (aimLine.visible || shot.delay !== 1.35) throw Error('Stunned dummy aimed')
    p.upgrades.agility = 0
    keys.clear()
    tick(1)
    Object.assign(p, start)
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
    g.buttons[2].pressed = false
    tick(35)
    g.buttons[2].pressed = true
    tick(22)
    const finisher = p.combo === 2 && p.struck
    g.buttons[2].pressed = false
    tick(55)
    p.x = -1
    p.z = 0
    g.axes[0] = 1
    tick(24)
    const releaseX = p.x
    g.axes[0] = 0
    tick(10)
    const coast = p.x - releaseX
    const stopped = p.vx === 0
    g.axes[0] = 1
    tick(24)
    g.axes[0] = -1
    tick(8)
    const reversed = p.vx < 0
    g.axes[0] = 0
    tick(10)
    const checkReach = (strike, distance, facing) => {
      const target = guards[0]
      target.hit = 0
      target.hp = target.maxHp
      target.respawn = 0
      p.x = target.x - distance
      p.z = target.z
      p.angle = (facing * Math.PI) / 2
      p.chain = strike ? 0.5 : 0
      p.combo = strike - 1
      g.buttons[2].pressed = true
      tick(21)
      g.buttons[2].pressed = false
      tick(48)
      if (target.hit && target.maxHp - target.hp !== (strike === 2 ? 2 : 1))
        throw Error('Wrong sword damage')
      return target.hit > 0
    }
    const reach = [0, 1, 2].map((strike) => [
      checkReach(strike, 3.7, 1),
      checkReach(strike, 4, 1),
      checkReach(strike, 2.6, -1),
    ])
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
      finisher,
      coast,
      stopped,
      reversed,
      reach,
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
  assert.deepEqual(result.reach, [
    [true, false, false],
    [true, false, false],
    [true, false, true],
  ])
  assert(result.short < result.full && result.full > 1.9)
  assert(result.drift === 0 && result.walk > 0 && result.run > result.walk)
  assert(result.finisher && result.stopped && result.reversed)
  assert(result.coast >= 0 && result.coast < 0.22)
  assert(
    result.hit > 0 &&
      result.combo === 1 &&
      result.paused &&
      result.resumed &&
      result.collected,
  )
  await page.mouse.click(400, 300)
  await page.waitForFunction(() => window.sim.context()?.state === 'running')
  await page.evaluate(async () => {
    const { context, dialog, pads } = window.sim
    const menu = navigator.getGamepads()[0].buttons[9]
    menu.pressed = false
    pads()
    Object.defineProperty(document, 'hasFocus', {
      configurable: true,
      value: () => false,
    })
    window.dispatchEvent(new Event('blur'))
    await context().suspend()
    if (!dialog.open) throw Error('Game did not pause on blur')
    delete document.hasFocus
    window.dispatchEvent(new Event('focus'))
    menu.pressed = true
    pads()
  })
  await page.waitForFunction(
    () => !window.sim.dialog.open && window.sim.context().state === 'running',
  )
  const peak = await page.evaluate(async () => {
    const { context, tone } = window.sim
    const ctx = context()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 8192
    const gain = ctx.createGain.bind(ctx)
    ctx.createGain = () => {
      const node = gain()
      node.connect(analyser)
      return node
    }
    tone(440, 0.5)
    delete ctx.createGain
    await new Promise((done) => setTimeout(done, 80))
    const data = new Float32Array(analyser.fftSize)
    analyser.getFloatTimeDomainData(data)
    return Math.max(...data)
  })
  assert(peak > 0.001, 'Silent tone after controller resume')
  console.log('Audio peak after resume', peak)
  await page.evaluate(() => {
    const { combat, guards, scene, cam } = window.sim
    const sparks = () => scene.getObjectsByProperty('name', 'Gold sparks')
    combat.draw(0.3, cam)
    for (const g of guards) Object.assign(g, { hp: g.maxHp, respawn: 0 })
    combat.damage(guards[0], 1)
    combat.damage(guards[1], 1, { heavy: true })
    combat.draw(0.05, cam)
    if (guards[0].bar.textContent || guards[0].bar.children.length !== 1)
      throw Error('Enemy health must be fill only')
    const [light, heavy] = sparks()
    if (!light || !heavy || heavy.scale.x <= light.scale.x)
      throw Error('Missing or undersized heavy hit effect')
    combat.draw(0.22, cam)
    if (sparks().length !== 1 || sparks()[0] !== heavy) throw Error('Spark timing')
    combat.draw(0.1, cam)
    if (sparks().length) throw Error('Lingering sparks')
  })
  const results = await page.evaluate((contact) => {
    const { combat, hud, players, move, guards, pads, setClass } = window.sim
    const p = players[0],
      pad = navigator.getGamepads()[0]
    const check = (v, message) => {
      if (!v) throw Error(message)
    }
    const step = (n) => {
      for (let i = 0; i < n; i++) {
        move(p, pad, 1 / 120, i === n - 1)
        combat.step(1 / 120)
      }
    }
    function tap(...buttons) {
      for (const b of buttons) pad.buttons[b].pressed = true
      step(1)
      for (const b of buttons) pad.buttons[b].pressed = false
      step(1)
    }
    function reset() {
      Object.assign(p, {
        x: 1.3,
        z: 0.6,
        y: 0.03,
        angle: Math.PI / 2,
        ground: true,
        attack: 0,
        chain: 0,
        specialCD: 0,
        ultimateCD: 0,
      })
      for (const t of guards)
        Object.assign(t, {
          hp: t.maxHp,
          respawn: 0,
          rise: 0,
          altitude: 0,
          freeze: 0,
          hit: 0,
        })
    }
    function select(button) {
      pad.buttons[button].pressed = true
      pads()
      pad.buttons[button].pressed = false
      pads()
    }
    const out = []
    for (const kind of ['swordsman', 'archer', 'wizard']) {
      if (p.kind !== kind) {
        select(8)
        check(hud.picking, 'Class picker did not open')
        select(15)
        select(0)
        check(p.kind === kind && !hud.picking, 'Picker did not select ' + kind)
      }
      reset()
      if (kind === 'archer') {
        const path = () => window.sim.scene.getObjectByName('Arrow path')
        pad.axes[2] = 0.18
        pad.buttons[2].pressed = true
        step(40)
        check(!path() && !p.draw, 'X or stick drift started a draw')
        pad.buttons[2].pressed = false
        pad.axes[2] = 1
        pad.axes[0] = -1
        const beforeAim = p.x
        step(40)
        check(!p.draw && !path() && p.x < beforeAim && p.angle === Math.PI / 2, 'RS alone should aim while moving')
        pad.axes[0] = pad.axes[2] = 0
        step(40)
        check(p.attack <= 0 && guards[0].hp === 3, 'RS release fired Quick Shot')
        reset()
        pad.axes[2] = 1
        pad.buttons[7].pressed = true
        step(10)
        pad.buttons[7].pressed = false
        pad.axes[2] = 0
        step(40)
        check(!path() && !p.draw && guards[0].hp === 3, 'Early RT release fired')
        // A deliberate turn at full extension followed by an opposite rebound.
        pad.buttons[7].pressed = true
        pad.axes[2] = -1
        step(23)
        check(p.angle === -Math.PI / 2, 'Initial bow aim')
        pad.axes[2] = 1
        step(12)
        check(p.angle === Math.PI / 2, 'Intentional reversal ignored')
        pad.axes[2] = 0.52
        pad.axes[3] = 0.32
        step(2)
        pad.axes[2] = -0.48
        pad.axes[3] = 0
        step(3)
        check(path().rotation.y === Math.PI / 2 && p.draw.stage === 'perfect',
          'Stick rebound redirected the guide or reset timing')
        pad.axes[2] = 0
        step(1)
        check(p.draw?.stage === 'perfect', 'Centering RS fired before RT release')
        pad.buttons[7].pressed = false
        step(1)
        pad.axes[2] = -0.42
        step(3)
        check(!p.draw && p.angle === Math.PI / 2, 'Post-release rebound changed aim')
        pad.axes[2] = 0
        step(40)
        check(guards[0].hp === 0, 'Remembered perfect arrow missed')
        reset()
        pad.buttons[7].pressed = true
        pad.axes[3] = -0.55
        step(6)
        check(p.angle === Math.PI || p.angle === -Math.PI, 'Stale aim on partial draw')
        pad.axes[3] = 0
        pad.buttons[7].pressed = false
        step(1)
        reset()
        const start = { x: p.x, z: p.z }
        p.vx = 6.7
        pad.axes[0] = -1
        pad.axes[2] = 1
        pad.buttons[7].pressed = true
        step(17)
        check(p.x === start.x && p.z === start.z && !p.vx, 'Moved while drawing')
        check(p.label.dataset.draw === 'drawing' && path()?.children[0].scale.y < 1.3,
          'Missing charge or path through target')
        step(1)
        check(p.label.dataset.draw === 'ready', 'Draw should take 0.15 seconds')
        pad.axes[2] = 0
        pad.axes[3] = 1
        step(12)
        check(p.x === start.x && p.z === start.z && Math.abs(p.angle) < 0.2, 'Aim in place')
        pad.axes[3] = 0
        pad.axes[2] = 1
        step(52)
        pad.axes[0] = 0
        check(p.label.dataset.draw === 'late' && guards[0].hp === 3, 'Auto-fired while aiming')
        pad.buttons[0].pressed = true
        step(42)
        check(path().position.y > 2.4 && path().children[0].scale.y > 3,
          'Jump did not raise the path above the dummy')
        pad.buttons[0].pressed = false
        step(65)
        pad.axes[2] = 0.25
        step(1)
        check(p.draw && p.angle === Math.PI / 2, 'Stick release hysteresis')
        pad.axes[2] = 0
        pad.axes[0] = -1
        pad.buttons[7].pressed = false
        step(1)
        pad.axes[0] = 0
        check(p.angle === Math.PI / 2, 'Left stick redirected released arrow')
        check(!path() && !p.draw && !p.label.dataset.draw, 'Arrow guide after release')
        pad.axes[0] = -1
        const phase = p.phase
        step(23)
        check(p.phase < phase && Math.sin(p.angle) > 0.99, 'Archer backpedal after shot')
        step(2)
        check(Math.sin(p.angle) < 0.99, 'Archer did not start turning after 0.2 seconds')
        step(20)
        check(guards[0].hp === 2, 'Late arrow damage')
        check(Math.sin(p.angle) < -0.98, 'Archer did not turn to follow movement')
        pad.axes[0] = 0
        step(12)
        reset()
        pad.buttons[7].pressed = true
        step(18)
        check(p.draw && guards[0].hp === 3, 'RT did not draw the bow')
        pad.buttons[7].pressed = false
        step(45)
        check(!p.draw && guards[0].hp === 2, 'RT release without stick aim')
        reset()
        p.angle = 0
        pad.axes[2] = 1
        pad.buttons[7].pressed = true
        step(36)
        pad.buttons[7].pressed = false
        step(45)
        check(!p.draw && !guards[0].hp, 'RT perfect release with stick held')
        pad.axes[2] = 0
        step(1)
        check(p.attack <= 0, 'Stick release fired again after RT')
        for (const frames of [18, 35, 46, 36, 45]) {
          reset()
          combat.draw(1, window.sim.cam)
          pad.axes[2] = 1
          pad.buttons[7].pressed = true
          step(frames)
          const perfect = frames >= 36 && frames <= 45
          check((p.label.dataset.draw === 'perfect') === perfect, 'Perfect meter window')
          pad.axes[2] = 0
          pad.buttons[7].pressed = false
          step(1)
          check(!!window.sim.scene.getObjectByName('Perfect release') === perfect,
            'Perfect release flash')
          step(42)
          check(guards[0].hp === (perfect ? 0 : 2), 'Shot damage at frame ' + frames)
          const label = document.querySelector('.damage-number.critical')
          check(perfect ? label?.textContent === '3' : !label, 'Critical label')
        }
      } else if (kind === 'wizard') {
        p.angle = 0
        pad.axes[0] = 1
        pad.axes[2] = -1
        step(18)
        check(p.attack <= 0 && p.x > 1.3 && Math.abs(p.angle - Math.PI / 2) < 0.03,
          'Wizard should face left-stick movement')
        pad.axes[0] = 0
        const facing = p.angle
        tap(2)
        step(4)
        pad.axes[2] = 0
        check(p.attack > 0 && p.angle === facing, 'Right stick redirected Firebolt')
        pad.axes[1] = -1
        step(6)
        check(!p.struck && p.angle === Math.PI, 'Firebolt windup did not turn')
        pad.axes[1] = 0
        pad.axes[0] = 1
        step(6)
        check(p.struck && p.angle === Math.PI / 2, 'Firebolt release timing or aim')
        pad.axes[0] = 0
      } else tap(2)
      step(95)
      const primary = guards[0].maxHp - guards[0].hp
      check(primary === { swordsman: 1, archer: 3, wizard: 2 }[kind], kind + ' primary')
      reset()
      tap(3)
      if (kind === 'swordsman') {
        check(
          !p.cast && Math.abs(p.specialCD - 0.6) < 0.001,
          'Missing cancel cooldown',
        )
        tap(3)
        check(!p.cast, 'Recast during cancel cooldown')
        step(72)
        pad.buttons[3].pressed = true
        step(1)
      }
      const aim = p.angle,
        origin = p.x
      if (kind === 'wizard')
        check(p.cast.area.x === p.x && p.cast.area.z === p.z, 'Nova origin')
      pad.axes[0] = kind === 'wizard' ? 1 : -1
      step(50)
      if (kind === 'wizard')
        check(p.cast.area.x > origin + 3 && p.cast.marker.root.position.x === p.cast.area.x,
          'Frost Nova steering')
      check(
        p.cast?.type === 'special' &&
          p.angle === aim &&
          (kind === 'swordsman'
            ? p.x < origin - 1.4 &&
              p.x > origin - 1.7 &&
              Math.abs(p.vx + 6.7 * 0.6) < 0.001 &&
              !p.blocking &&
              p.cast.area.x === p.x &&
              p.cast.marker.root.position.x === p.x
            : p.x === origin) &&
          guards[0].hp === 3,
        kind + ' locked charge',
      )
      pad.axes[0] = 0
      if (kind === 'archer') {
        const marker = p.cast.marker.root
        pad.axes[3] = -1
        step(8)
        check(p.angle === Math.PI && marker.rotation.y === p.angle &&
          p.cast.area.angle === p.angle && p.x === origin, 'Fan steering')
        pad.axes[3] = 0
        step(3)
        check(p.angle === Math.PI && !p.draw, 'Centered fan lost aim')
        pad.axes[2] = 1
        step(6)
        check(p.angle === aim && marker.rotation.y === aim, 'Fan re-aim')
      }
      step(
        Math.ceil(
          (p.cast.area.duration * contact -
            p.cast.progress * p.cast.area.duration) *
            120,
        ) + 7,
      )
      pad.buttons[3].pressed = false
      if (kind === 'archer') {
        const arrows = window.sim.scene.getObjectsByProperty('name', 'Arrow')
        check(arrows.length === 7, 'Fan did not launch seven arrows')
        arrows.forEach((arrow, i) => check(
          Math.abs(arrow.rotation.y - aim - (i - 3) * Math.PI / 30) < 1e-6,
          'Fan angle or spread'))
        step(50)
        check(!p.draw && !p.cast, 'Holding fan aim started Quick Shot')
        pad.axes[2] = 0
        step(1)
      }
      const special = guards[0].maxHp - guards[0].hp
      check(special === (kind === 'wizard' ? 2 : 3) &&
        guards[1].hp === 3, kind + ' special shape')
      if (kind === 'archer') check(!guards[2].hp, 'Fan missed outer target')
      if (kind === 'swordsman') check(guards[0].altitude > 0, 'No knockup')
      if (kind === 'wizard') check(guards[0].freeze > 0, 'No freeze')
      step(110)
      tap(3)
      check(
        !p.cast && p.specialCD > 0 && guards[0].hp === 3 - special,
        'Special cooldown or duplicate hit',
      )
      reset()
      tap(4)
      check(!p.cast, 'Single bumper activated ultimate')
      if (kind === 'swordsman') {
        // Durable targets should take one hit per sweep, even across frame boundaries.
        for (const t of guards) t.hp = t.maxHp = 30
        tap(4, 5)
        step(73)
        check(p.cast?.charging && !p.ultimateCD, 'Tap did not start ultimate windup')
        check(
          guards[0].hp === 30 && guards[1].hp === 30,
          'Windup dealt damage',
        )
        // Face east. The second target starts beyond the four-unit radius.
        step(3)
        check(!p.cast.charging && p.ultimateCD > 0 && p.cast.area.radius === 4 && p.cast.area.duration === 4.8,
          'Spin did not start at full charge')
        pad.axes[0] = 1
        pad.axes[1] = -1
        step(16)
        check(p.x > 1.6 && p.z < 0.3 && p.cast.area.x === p.x && p.cast.area.z === p.z,
          'Spin did not follow movement')
        check(
          guards[0].hp === 27 && guards[1].hp === 30,
          'Blade sweep timing',
        )
        step(44)
        pad.axes[0] = pad.axes[1] = 0
        // Stop just before turn three begins (0.64s + 2 × 0.49s).
        step(56)
        check(
          guards[0].hp === 24 && guards[1].hp === 27,
          'Second sweep timing ' + guards.map(t => t.hp),
        )
        step(369)
        check(p.cast && p.cast.progress < 1, 'Extended spin ended early')
        step(25)
        check(
          !p.cast &&
            guards[0].hp === 6 &&
            guards[1].hp === 9 &&
            guards[2].hp === 30,
          'Spin reach or hit count',
        )
      } else if (kind === 'archer') {
        p.angle = -Math.PI / 2
        tap(4, 5)
        hud.update()
        check(p.rapid > 4.9 && !p.cast && !players[1].rapid, 'Rapid Fire activation')
        combat.draw(1 / 60, window.sim.cam)
        const icon = document.querySelector('.rapid-target')
        check(icon && !icon.hidden, 'Missing Rapid Fire target')
        const cam = window.sim.cam
        const center = guards[0].center.getWorldPosition(guards[0].g.position.clone()).project(cam)
        const box = icon.getBoundingClientRect()
        check(Math.abs(box.left + box.width / 2 - (1 + center.x) * innerWidth / 2) < 1 &&
          Math.abs(box.top + box.height / 2 - (1 - center.y) * innerHeight / 2) < 1 &&
          box.width === 48 && box.height === 48 &&
          getComputedStyle(icon).color === 'rgb(255, 48, 55)', 'Rapid Fire target appearance')
        const zoomed = cam.clone()
        zoomed.zoom *= 1.5
        zoomed.updateProjectionMatrix()
        combat.draw(1 / 60, zoomed)
        check(icon.getBoundingClientRect().width === box.width, 'Rapid Fire target resized with zoom')
        combat.draw(1 / 60, cam)
        const firstX = parseFloat(icon.style.left)
        pad.axes[2] = -1
        step(1)
        pad.axes[2] = 0
        step(19)
        check(guards[0].hp === 2 && !p.draw, 'Nearest target or rapid damage')
        tap(7)
        step(11)
        check(!window.sim.scene.getObjectByName('Arrow'), 'Rapid shot before delay')
        step(3)
        check(window.sim.scene.getObjectByName('Arrow'), 'Buffered rapid shot missing')
        step(30)
        tap(2)
        step(19)
        check(!guards[0].hp && guards[1].hp === 3, 'Repeated rapid shots')
        combat.draw(1 / 60, window.sim.cam)
        const midX = parseFloat(icon.style.left)
        combat.draw(0.3, window.sim.cam)
        check(firstX < midX && midX < parseFloat(icon.style.left), 'Target did not interpolate')
        tap(2)
        step(70)
        check(guards[1].hp === 2 && guards[2].hp === 3, 'Rapid Fire retarget')
        pad.axes[0] = -1
        const before = p.x
        step(20)
        pad.axes[0] = 0
        check(p.x < before - 0.5, 'Rapid movement locked')
        step(Math.round(p.rapid * 120) - 1)
        check(p.rapid > 0, 'Rapid Fire ended early')
        step(1)
        check(!p.rapid && !icon.isConnected && p.ultimateCD > 0, 'Rapid Fire expiration')
        pad.axes[2] = 1
        pad.buttons[7].pressed = true
        step(8)
        check(p.draw?.stage === 'drawing', 'Normal draw did not return')
        pad.axes[2] = 0
        pad.buttons[7].pressed = false
        step(2)
        out.push({ kind, primary, special, rapidDamage: 1 })
        continue
      } else {
        tap(4, 5)
        const cast = p.cast
        check(cast?.remaining === 7 && cast.area.x === p.x && cast.area.z === p.z,
          'Starfall origin or ammo')
        step(225)
        check(cast.remaining === 7 && guards[0].hp === 3, 'Starfall fired without input')
        pad.buttons[2].pressed = true
        step(1)
        const meteor = cast.falling[0].fx.root
        pad.axes[1] = -1
        step(38)
        hud.update()
        check(cast.remaining === 6 && meteor.position.z === p.z && cast.area.z < p.z - 2 &&
          guards[0].hp === 3 && document.querySelectorAll('.hero:first-child .shots i:not(.spent)').length === 6,
          'Starfall tracking, delay or repeated input')
        pad.buttons[2].pressed = false
        pad.axes[1] = 0
        pad.axes[0] = 1
        step(63)
        pad.axes[0] = 0
        check(!meteor.parent && !guards[0].hp && guards[1].hp === 3, 'First meteor impact')
        for (let i = 0; i < 6; i++) tap(2)
        check(!cast.marker && !cast.remaining && cast.falling.length === 6, 'Seven meteor limit')
        tap(2)
        step(45)
        check(!p.cast && p.attack <= 0 && !window.sim.scene.getObjectByName('Falling meteor'),
          'Starfall recovery or extra shot')
      }
      const ultimate = guards[0].maxHp - guards[0].hp
      check(
        ultimate === (kind === 'swordsman' ? 24 : 3) &&
          guards[1].hp === guards[1].maxHp - (kind === 'swordsman' ? 21 : 3) && p.ultimateCD > 0,
        kind + ' area ultimate',
      )
      out.push({ kind, primary, special, ultimate })
      for (const t of guards) t.maxHp = 3
    }
    reset()
    const neighbor = guards[1]
    const saved = { x: neighbor.x, z: neighbor.z }
    Object.assign(neighbor, { x: guards[0].x, z: guards[0].z + 1.8 })
    p.z = guards[0].z + 0.7
    combat.launch(p)
    step(35)
    check(guards[0].hp === 1, 'Firebolt missed a glancing hit')
    check(neighbor.hp === 2, 'Firebolt splash damage')
    for (const bolts of [0, 1]) {
      reset()
      p.upgrades.agility = bolts
      p.z = guards[0].z + 0.7
      Object.assign(neighbor, { x: guards[0].x, z: p.z + 1.7 })
      combat.launch(p)
      step(35)
      check(neighbor.hp === 3 - bolts, 'Firebolt upgraded splash boundary')
    }
    p.upgrades.agility = 0
    Object.assign(neighbor, saved)
    reset()
    p.x = -5.5
    combat.launch(p)
    step(92)
    const bolt = window.sim.scene.getObjectByName('Firebolt')
    check(bolt && Math.abs(bolt.position.x - 2.45) < 0.001, 'Firebolt range')
    combat.draw(0.08, window.sim.cam)
    check(bolt.scale.x > 0 && bolt.scale.x < 1, 'Missing Firebolt fizzle')
    combat.draw(0.1, window.sim.cam)
    step(35)
    check(!bolt.parent && guards[0].hp === 3, 'Expired Firebolt dealt damage')
    reset()
    Object.assign(p, { x: -5.5, z: 0.6, angle: Math.PI / 2, vx: 0, vz: 0 })
    pad.buttons[2].pressed = true
    move(p, pad, 1 / 120, false)
    pad.buttons[2].pressed = false
    for (let i = 0; i < 30 && !p.struck; i++) move(p, pad, 1 / 120, false)
    const castBolt = window.sim.scene.getObjectByName('Firebolt')
    const releaseX = p.x
    const tip = p.root.getObjectByName('Staff crystal').getWorldPosition(p.root.position.clone())
    check(castBolt && castBolt.position.distanceTo(tip) < 1e-6, 'Firebolt missed staff on release')
    combat.step(0.05)
    check(Math.abs(castBolt.position.x - tip.x - 0.5) < 1e-6 &&
      Math.abs(castBolt.position.z - tip.z) < 1e-6, 'Firebolt drifted off aim')
    step(90)
    check(Math.abs(castBolt.position.x - releaseX - 7.95) < 0.001, 'Staff changed Firebolt range')
    combat.damage(guards[0], 3)
    combat.hurt(p, p.hp)
    check(p.downed && guards[0].respawn > 0, 'Death')
    step(428)
    check(p.fall === 1 && p.root.rotation.x < -1.5, 'Hero settled on ground')
    check(!p.hp && p.downed && guards[0].hp === 3 && p.root.visible, 'Only dummies respawn')
    const ally = players[1]
    const other = navigator.getGamepads()[1]
    const fallenX = p.x
    Object.assign(ally, { x: p.x + 1, y: p.y, z: p.z, ground: true, attack: 0 })
    other.buttons[2].pressed = true
    const help = n => { for (let i = 0; i < n; i++) move(ally, other, 1 / 120) }
    help(90)
    check(p.downed && Math.abs(p.reviveProgress - 0.5) < 0.001, 'Hold to revive')
    other.buttons[2].pressed = false
    help(1)
    check(!p.reviveProgress && !p.reviver && !ally.reviving, 'Interrupted revive')
    other.buttons[2].pressed = true
    help(179)
    check(p.downed, 'Early revive')
    help(2)
    check(p.root.rotation.x === 0 && p.shadow.scale.z === 0.34, 'Revive restored upright pose')
    check(!p.downed && p.hp === p.maxHp && p.invulnerable && p.x === fallenX && ally.attack <= 0, 'Revive in place')
    other.buttons[2].pressed = false
    help(1)
    check(
      players[1].kind === 'swordsman' && players[1].ultimateCD === 0,
      'Co-op independence',
    )
    reset()
    Object.assign(ally, {
      x: 2,
      z: 0.6,
      angle: Math.PI / 2,
      ground: true,
      attack: 0,
    })
    const hp = ally.hp
    setClass(ally, 'archer')
    other.buttons[3].pressed = true
    pad.buttons[3].pressed = true
    for (let i = 0; i < 168; i++) {
      move(p, pad, 1 / 120, i % 3 === 0)
      move(ally, other, 1 / 120, i % 3 === 0)
      combat.step(1 / 120)
    }
    check(
      guards[0].hp === 0 && ally.specialCD > 0 && p.specialCD > 0,
      'Concurrent fan and frost',
    )
    check(
      ally.hp === ally.maxHp && hp === 15 && p.hp === p.maxHp,
      'Friendly fire',
    )
    other.buttons[3].pressed = pad.buttons[3].pressed = false
    step(2)
    reset()
    setClass(p, 'archer')
    hud.update()
    select(8)
    pad.buttons[1].pressed = true
    pads()
    step(1)
    check(!hud.picking && !p.evade && p.energy === 3, 'Picker cancel spent stamina')
    pad.buttons[1].pressed = false
    pads()
    step(1)
    check(document.querySelectorAll('.hero:first-child .resource i.full').length === 3, 'Stamina HUD')
    pad.axes[2] = 1
    pad.buttons[7].pressed = true
    step(40)
    pad.buttons[1].pressed = true
    step(1)
    check(!p.draw && !window.sim.scene.getObjectByName('Arrow path'), 'Roll left aim active')
    pad.axes[2] = 0
    pad.buttons[7].pressed = false
    const beforeRoll = p.hp
    combat.hurt(p, 1)
    check(p.evade && p.hp === beforeRoll && p.energy === 2, 'Roll protection')
    step(40)
    check(p.evade, 'Roll ended before 0.35 seconds')
    step(1)
    check(!p.evade && Math.abs(p.x - 2.83) < 0.01 && p.energy > 2, 'Roll collision or repeat')
    pad.buttons[1].pressed = false
    step(1)
    const rollStart = p.x
    pad.axes[0] = -1
    tap(1)
    pad.axes[0] = 0
    step(40)
    check(!p.evade && Math.abs(rollStart - p.x - 6) < 0.01, 'Unobstructed roll distance')
    tap(1)
    step(40)
    tap(1)
    check(!p.evade && p.energy < 1, 'Empty stamina')
    setClass(p, 'wizard')
    setClass(p, 'archer')
    check(p.energy < 1, 'Class switch refilled stamina')
    step(120)
    tap(1)
    check(p.evade && p.energy < 1, 'Stamina recovery')
    setClass(p, 'wizard')
    reset()
    p.energy = 100
    pad.axes[0] = -1
    tap(1)
    pad.axes[0] = 0
    check(p.x < -2 && Math.floor(p.energy) === 75, 'Directed blink')
    step(30)
    p.energy = 20
    tap(1)
    tap(3)
    tap(4, 5)
    hud.update()
    check(!p.evade && !p.cast && !p.specialCD && !p.ultimateCD &&
      document.querySelector('.hero:first-child .skill-timer[data-low]'), 'Low mana')
    for (const [type, cost] of [['special', 35], ['ultimate', 60]]) {
      p.energy = cost
      check(combat.startCast(p, type) && p.energy === 0, type + ' mana cost')
      combat.endCast(p)
    }
    p.angle = Math.PI / 2
    pad.axes[2] = -1
    other.axes[3] = 1
    other.buttons[7].pressed = true
    for (let i = 0; i < 20; i++) {
      move(p, pad, 1 / 120)
      move(ally, other, 1 / 120)
    }
    check(p.angle === Math.PI / 2 && !p.draw && ally.angle === 0 && ally.draw,
      'Co-op stick aim crossed players')
    pad.axes[2] = other.axes[3] = 0
    other.buttons[7].pressed = false
    move(ally, other, 1 / 120)
    check(!ally.draw && ally.attack > 0, 'P2 release')
    reset()
    setClass(p, 'archer')
    window.sim.keys.add('KeyJ')
    step(36)
    check(p.draw?.stage === 'perfect', 'Keyboard draw')
    window.sim.keys.delete('KeyJ')
    step(1)
    check(!p.draw && p.attack > 0, 'Keyboard release')
    setClass(p, 'wizard')
    window.sim.keys.add('KeyJ')
    step(1)
    window.sim.keys.delete('KeyJ')
    check(p.attack > 0, 'Keyboard Firebolt')
    reset()
    p.energy = 100
    const sendKey = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }))
    sendKey('keydown', 'Semicolon')
    step(1)
    sendKey('keyup', 'Semicolon')
    sendKey('keydown', 'KeyA')
    step(140)
    sendKey('keyup', 'KeyA')
    check(p.x === 1.3 && Math.abs(p.x - p.cast.area.x - 8) < 0.001,
      'Keyboard Starfall range or player movement')
    sendKey('keydown', 'KeyJ')
    step(2)
    sendKey('keyup', 'KeyJ')
    check(p.cast.remaining === 6, 'Keyboard meteor')
    sendKey('keydown', 'KeyK')
    step(1)
    sendKey('keyup', 'KeyK')
    check(!p.cast.marker && p.cast.falling.length === 1, 'Cancel discarded a falling meteor')
    step(45)
    check(!p.cast && !p.evade && p.ultimateCD > 0, 'Starfall cancellation triggered Blink')
    reset()
    p.energy = 100
    tap(4, 5)
    tap(2)
    const pending = p.cast.falling[0].fx.root
    const circle = p.cast.marker.root
    setClass(p, 'swordsman')
    check(!pending.parent && !circle.parent, 'Starfall survived class switch')
    for (const [code, type] of [['KeyL', 'special'], ['Semicolon', 'ultimate']]) {
      reset()
      window.dispatchEvent(new KeyboardEvent('keydown', { code }))
      step(1)
      check(p.cast?.type === type && p.cast.charging, 'Keyboard ' + type)
      window.dispatchEvent(new KeyboardEvent('keyup', { code }))
      step(1)
      check(type === 'ultimate' ? p.cast?.charging : !p.cast, 'Keyboard release ' + type)
    }
    return out
  }, contact)
  console.log('Combat', results)
  await page.goto('http://127.0.0.1:5173/?keyboard-test')
  await page.waitForFunction(() => window.sim?.players.length === 3)
  await page.evaluate(() => {
    const { players, pads, move, keys } = window.sim
    const pad = {
      index: 0,
      axes: [1, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
    pads()
    const [one, two, three] = players
    if (one.id !== 0 || two.id !== null || three.id !== null)
      throw Error('Controller routing')
    const press = (code) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { code }))
    const tick = () =>
      players.forEach((p) => move(p, p === one ? pad : null, 1 / 120))
    press('KeyA')
    press('KeyU')
    for (let i = 0; i < 12; i++) tick()
    if (!(one.x > one.startX && two.x < two.startX && three.z < three.startZ))
      throw Error('Simultaneous movement')
    keys.clear()
    press('KeyE')
    press('KeyL')
    tick()
    if (!(
      two.attack > 0 &&
      two.ground &&
      three.vy > 0 &&
      three.attack <= 0 &&
      one.attack <= 0 &&
      one.ground
    ))
      throw Error('Independent attack and jump')
    for (const [a, b, action] of [
      ['KeyQ', 'KeyY', 'special'],
      ['Digit2', 'Digit7', 'ultimate'],
    ]) {
      press(a)
      if (two.queued !== action || three.queued || one.queued)
        throw Error('P2 ' + action)
      press(b)
      if (three.queued !== action || one.queued) throw Error('P3 ' + action)
      two.queued = three.queued = null
    }
  })
  await page.evaluate(() => {
    const { players, move, keys, combat } = window.sim
    const [, two, three] = players
    keys.clear()
    for (const p of [two, three]) {
      Object.assign(p, { attack: 0, ground: true, y: 0.03, vy: 0, jump: 0 })
    }
    function send(type, code) {
      window.dispatchEvent(new KeyboardEvent(type, { code }))
    }
    const tick = (n) => {
      for (let i = 0; i < n; i++) {
        for (const p of [two, three]) move(p, null, 1 / 120)
        combat.step(1 / 120)
      }
    }
    send('keydown', 'KeyQ')
    send('keydown', 'KeyY')
    tick(65)
    if (!two.cast?.marker || !three.cast?.marker)
      throw Error('Independent charges')
    send('keyup', 'KeyQ')
    tick(1)
    if (two.cast || !two.specialCD || !three.cast?.marker)
      throw Error('Charge cancellation')
    tick(10)
    if (!three.cast?.marker || three.cast.charging) throw Error('Leap failed')
    send('keyup', 'KeyY')
    tick(36)
    if (!three.specialCD || three.cast?.marker)
      throw Error('Release during leap cancelled hit')
    send('keydown', 'Digit2')
    tick(1)
    send('keyup', 'Digit2')
    tick(79)
    send('keydown', 'KeyD')
    const startX = two.x
    tick(20)
    send('keyup', 'KeyD')
    if (two.cast?.type !== 'ultimate' || two.cast.charging || two.x <= startX)
      throw Error('Keyboard ultimate movement after release')
  })
  await page.goto('http://127.0.0.1:5173/?keyboard-test')
  await page.waitForFunction(() => window.sim?.defense.ready)
  await page.evaluate(() => {
    const { defense, guards, players, combat, move, setClass } = window.sim
    const [p, ally, third] = players
    defense.start()
    for (let i = 0; i < 50; i++) defense.step(1 / 30)
    const e = guards[0]
    const tick = () => {
      // Isolate the scripted attacker from randomly spawned reinforcements.
      for (const other of guards) if (other !== e) other.freeze = 10
      defense.step(1 / 120)
    }
    const dashPad = { axes: [0, 0, 0, 0], buttons: [{}, { pressed: true }] }
    Object.assign(p, { x: -5, z: 2, angle: Math.PI / 2, ground: true, y: 0.03 })
    Object.assign(e, { x: -3.6, z: 2, timer: 0 })
    const extra = [
      { x: -2.6, z: 2.5 }, { x: -2.6, z: 3.1 },
      { x: -3, z: 2, bodyOffset: 2.32 }, { x: -5.4, z: 2 },
    ].map(t => ({ hp: 3, altitude: 0, stun: 0, ...t }))
    guards.push(...extra)
    const dashStep = n => {
      for (let i = 0; i < n; i++) move(p, dashPad, 1 / 120)
    }
    for (const bolts of [1, 2]) {
      p.upgrades.agility = bolts
      dashStep(27)
      if (!p.blocking || Math.abs(p.x + 2) > 0.01 || e.stun || extra[0].stun)
        throw Error('Dash before stun unlock')
      dashPad.buttons[1].pressed = false
      dashStep(1)
      Object.assign(p, { x: -5, energy: 1 })
      dashPad.buttons[1].pressed = true
    }
    p.upgrades.agility = 3
    dashStep(27)
    guards.splice(-extra.length)
    if (Math.abs(p.x + 2) > 0.01 || p.evade || !e.stun || !extra[0].stun ||
        extra.slice(1).some(t => t.stun) || e.hp !== e.maxHp) throw Error('Dash path or stun')
    combat.step(0.1)
    if (!e.stars?.visible || !e.g.rotation.z) throw Error('Missing stun animation')
    const star = e.stars.children[0]
    // Measure the orbit relative to its moving center, independent of the head tilt.
    const offset = () => star.getWorldPosition(e.g.position.clone())
      .sub(e.stars.getWorldPosition(e.g.position.clone()))
    const first = offset()
    const tilt = e.g.rotation.z
    combat.step(0.1)
    const second = offset()
    if (first.distanceTo(second) < 0.3 || Math.abs(e.g.rotation.z - tilt) < 0.15)
      throw Error('Stars or wobble did not move')
    const position = e.x
    tick()
    if (e.x !== position || e.timer !== 0) throw Error('Stunned enemy acted')
    for (let i = 0; i < 73; i++) combat.step(1 / 120)
    if (e.stars.visible || e.g.rotation.x || e.g.rotation.z)
      throw Error('Stun animation remained after recovery')
    tick()
    if (e.stun || !e.strike) throw Error('Enemy failed to resume')
    if (e.strike.warning) throw Error('Unexpected Thumper indicator')
    e.stun = 0.1
    tick()
    if (e.strike) throw Error('Stun did not interrupt windup')
    combat.step(0.11)
    dashPad.buttons[1].pressed = false
    dashStep(1)
    dashPad.buttons[1].pressed = true
    dashStep(140)
    if (!p.blocking || p.evade || Math.abs(p.x + 2) > 0.01) throw Error('Dash repeated or guard dropped')
    dashPad.buttons[1].pressed = false
    dashStep(1)
    dashPad.buttons[1].pressed = true
    dashStep(1)
    if (!p.evade) throw Error('Dash failed to recharge')
    dashStep(27)
    dashPad.buttons[1].pressed = false
    dashStep(1)
    p.upgrades.agility = 0
    Object.assign(e, { x: 2, z: 0, timer: 0.3 })
    Object.assign(p, { x: 7.9, z: 0 })
    Object.assign(ally, { x: 2, z: 2 })
    Object.assign(third, { x: 2, z: -1, downed: true })
    tick()
    if (e.z <= 0) throw Error('Did not chase nearest living player')
    ally.z = 9
    tick()
    if (e.x <= 2) throw Error('Failed to redirect before tree attack')
    Object.assign(e, { x: 2, z: 0 })
    Object.assign(p, { x: 4.51, z: 0 })
    e.timer = 0
    const advance = n => { for (let i = 0; i < n; i++) tick() }
    tick()
    if (e.strike) throw Error('Thumper charged beyond 2.5 units')
    p.x = e.x + 2.5
    advance(12)
    combat.damage(e, 1)
    advance(34)
    if (p.hp !== p.maxHp || !e.strike?.locked || e.strike.warning || e.limbs[1].position.z >= 0)
      throw Error('Missing Thumper punch windup')
    p.z = 0.9
    Object.assign(ally, { x: e.strike.x, z: -1.01 })
    advance(29)
    if (e.x < 3.6 || e.limbs[1].position.z < 0.9) throw Error('Missing punch dash')
    if (p.hp !== p.maxHp - 1 || defense.hp !== 20 || e.strike) throw Error('Player melee')
    const { hud, cam, scene } = window.sim
    const marker = () => document.querySelector('.enemy-hit-marker')
    const checkFeedback = () => {
      combat.draw(1 / 60, cam)
      hud.update()
      const flashing = hero => {
        hero.pose(hero, 0, 0, false, 1)
        let red = false
        hero.root.traverse(o => { if (o.material?.emissive?.r > 1) red = true })
        return red
      }
      if (!flashing(p) || flashing(ally)) throw Error('Incorrect co-op hit tint')
      if (marker() || !p.hurtTime || ally.hurtTime ||
          document.querySelectorAll('.hero[data-hurt]').length !== 1 ||
          !document.querySelector('.hero:first-child[data-hurt]') ||
          ![...document.querySelectorAll('.damage-number')].some(n => n.textContent === '-1'))
        throw Error('Missing or misdirected player hit feedback')
      combat.updateHero(p, 0.5)
      combat.draw(0.5, cam)
      hud.update()
      if (marker() || flashing(p) || document.querySelector('.hero[data-hurt]'))
        throw Error('Hit flash persisted')
    }
    checkFeedback()
    // The punch lands at the hero's feet. Guard against the attacker, not the landing point.
    dashPad.buttons[1].pressed = true
    for (const facing of [-1, 1]) {
      Object.assign(e, { x: 2, z: 0, timer: 0 })
      Object.assign(p, { x: 4, z: 0, angle: facing * Math.PI / 2, shieldImpact: false })
      dashStep(1)
      const hp = p.hp
      advance(75)
      if (p.hp !== hp - (facing === 1 ? 1 : 0) || p.shieldImpact !== (facing === -1))
        throw Error('Directional guard against punch')
      p.hp = hp
    }
    dashPad.buttons[1].pressed = false
    dashStep(1)
    Object.assign(e, { x: 2, z: 0, timer: 0 })
    Object.assign(p, { x: 4, z: 0 })
    Object.assign(ally, { x: 4, z: 2 })
    advance(46)
    ally.z = -0.9
    advance(29)
    if (p.hp !== p.maxHp - 2 || ally.hp !== ally.maxHp - 1)
      throw Error('Thumper punch should hit both heroes within one unit')
    combat.updateHero(ally, 0.5)
    combat.updateHero(p, 0.5)
    p.hp++
    ally.z = 9
    Object.assign(p, { x: 7.1, z: 0 })
    Object.assign(e, { x: 1.04, z: 0, timer: 0 })
    advance(98)
    p.x = 1.9
    e.timer = 0
    advance(98)
    if (defense.hp !== 18 || p.hp !== p.maxHp - 1) throw Error('Sapling lock')

    Object.assign(e, { type: 'S', lockedOnTree: false, x: 4, z: 0, timer: 0 })
    Object.assign(p, { x: 4, z: 2 })
    combat.damage(e, 1)
    tick()
    const glob = scene.getObjectByName('Spitter glob')
    if (glob?.scale.x !== 0.44 || glob.position.z < 0.05 || e.timer !== 1.85 || marker())
      throw Error('Spitter projectile, fire rate or early hit marker')
    advance(49)
    if (p.hp !== p.maxHp - 2 || e.lockedOnTree) throw Error('Spitter aim')
    checkFeedback()
    p.z = 7
    e.timer = 0
    tick()
    p.z = 2
    e.timer = 0
    tick()
    if (!e.lockedOnTree || Math.cos(e.g.rotation.y) > 0.01)
      throw Error('Spitter did not commit at launch')

    Object.assign(e, { type: 'F', x: 4, z: 0, hp: 100, lockedOnTree: false, timer: 0 })
    advance(50)
    if (!e.strike?.locked || e.bodyOffset < 3.6) throw Error('Missing Swoop windup')
    const landing = e.strike.z
    p.z += 2
    advance(10)
    if (e.strike.z !== landing) throw Error('Swoop tracked through dodge')
    advance(21)
    if (e.strike || p.hp !== p.maxHp - 2 || marker() || p.hurtTime)
      throw Error('Swoop hit outside marker')
    Object.assign(e, { x: 4, z: 0 })
    tick()
    if (e.bodyOffset < 2.1 || Math.abs(e.body.position.y + 0.2 - e.bodyOffset) > 0.001)
      throw Error('Flyer body and collision height disagree')
    third.x = -8 // Keep the downed teammate outside revive range during attacks.
    Object.assign(p, { x: 2.5, z: 0, angle: Math.PI / 2 })
    const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) }
    function swing(jump) {
      pad.buttons[0].pressed = jump
      pad.buttons[2].pressed = true
      for (let i = 0; i < 45; i++) {
        move(p, pad, 1 / 120, false)
        pad.buttons[2].pressed = false
      }
    }
    swing(false)
    if (e.hp !== 100 || e.freeze) throw Error('Ground attack hit flyer')
    swing(true)
    if (e.hp === 100) throw Error('Jump attack missed flyer')
    for (const kind of ['wizard', 'archer']) {
      setClass(p, kind)
      // Only Quick Shot adjusts elevation to meet the flyer.
      for (const [y, ground, hit] of [[0.03, true, false], [0.3, false, false],
        [3, false, false], [1.55, true, true], [2, false, true]]) {
        const hp = e.hp
        Object.assign(p, { x: 2, ground, y })
        combat.launch(p)
        p.ground = true
        p.y = 0.03
        for (let i = 0; i < 40; i++) combat.step(1 / 120)
        if ((e.hp < hp) !== (kind === 'archer' || hit)) throw Error(kind + ' shot height ' + y)
      }
    }
    pad.buttons[0].pressed = false
    Object.assign(p, { vx: 0, vy: 0, vz: 0, jump: 0, y: 0.03, ground: true })
    const aim = n => {
      for (let i = 0; i < n; i++) {
        move(p, pad, 1 / 120)
        combat.step(1 / 120)
      }
      combat.draw(1 / 60, window.sim.cam)
    }
    const hp = e.hp
    e.x = 7
    e.z = 1.5
    pad.axes[2] = 1
    pad.buttons[7].pressed = true
    aim(10)
    if (p.draw.pitch || p.draw.flyer) throw Error('Assist changed horizontal aim')
    e.z = 0.25
    aim(4)
    const icon = document.querySelector('.bow-target')
    if (!icon || icon.hidden || p.draw.pitch <= 0 || p.angle !== Math.PI / 2)
      throw Error('Missing Swoop guide')
    guards.push({ enemy: true, type: 'T', hp: 3, x: 3, z: 0.7, altitude: 0 })
    combat.aimBow(p)
    guards.pop()
    if (p.draw.flyer || p.draw.pitch) throw Error('Ignored closer ground enemy')
    aim(23)
    pad.axes[2] = 0
    pad.buttons[7].pressed = false
    aim(50)
    if (icon.isConnected || e.hp !== hp - 3) throw Error('Grounded perfect shot missed')
    pad.axes[2] = 1
    pad.buttons[7].pressed = true
    aim(20)
    pad.axes[2] = 0
    pad.buttons[7].pressed = false
    aim(1)
    e.z = 1.6
    aim(100)
    if (e.hp !== hp - 3) throw Error('Quick Shot tracked after release')
    e.x = 4
    e.z = 0
    const before = e.hp
    if (!combat.startCast(p, 'ultimate')) throw Error('Rapid Fire unavailable')
    pad.buttons[2].pressed = true
    move(p, pad, 1 / 120)
    for (let i = 0; i < 40; i++) {
      e.z += 0.02
      combat.step(1 / 120)
    }
    if (!p.ground || e.hp !== before - 1) throw Error('Grounded Rapid Fire missed Swoop')
    setClass(p, 'wizard')
    if (document.querySelector('.rapid-target')) throw Error('Target survived class switch')
    setClass(p, 'archer')
    Object.assign(e, { type: 'T', x: 4, bodyOffset: 0.04, hitHeight: 1.2 })
    Object.assign(p, { x: 2, z: 0, angle: Math.PI / 2 })
    for (const [offset, height, hit] of [[0.7, 0.25, true], [0.85, 0.03, false], [0, 0.4, false]]) {
      e.z = offset
      p.y = height
      const hp = e.hp
      combat.launch(p)
      for (let i = 0; i < 80; i++) combat.step(1 / 120)
      if ((e.hp < hp) !== hit) throw Error('Ground shoulder collision ' + [offset, height])
    }
  })
  await page.goto('http://127.0.0.1:5173/?keyboard-test')
  await page.waitForFunction(() => window.sim?.defense.ready)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.sim.defense.wave === 1)
  await page.evaluate(() => {
    const { players, guards, defense, combat, cam } = window.sim
    const types = new Set()
    const seen = new Set()
    if (getComputedStyle(document.querySelector('footer')).display !== 'none')
      throw Error('Controls footer visible in defense')
    let wave = defense.wave
    for (let i = 0; i < 6000 && !defense.ended; i++) {
      defense.step(1 / 30)
      if (defense.wave !== wave) {
        wave = defense.wave
        defense.draw()
        if (!document.querySelector('#wave').hidden || /wave/i.test(document.querySelector('#top').textContent))
          throw Error('Unexpected wave announcement')
        defense.step(1 / 30)
        if (!guards.length) throw Error('Delayed next wave')
      }
      combat.step(1 / 30)
      for (const enemy of guards) {
        if (!enemy.hp) continue
        if (!seen.has(enemy)) {
          if (enemy.maxHp !== (enemy.type === 'F' ? 1 : 3)) throw Error('Enemy health')
          types.add(enemy.type)
          seen.add(enemy)
          const point = enemy.g.position.clone().project(cam)
          if (
            enemy.type === 'F' &&
            Math.max(Math.abs(point.x), Math.abs(point.y)) < 1
          )
            throw Error('Flyer spawned in view')
          if (enemy.type !== 'F' && Math.hypot(enemy.x, enemy.z) < 6)
            throw Error('Ground spawn away from rim')
        }
        if (Math.hypot(enemy.x, enemy.z) < 4 || enemy.type === 'S' ||
            players.some(p => Math.hypot(p.x - enemy.x, p.z - enemy.z) < 2))
          combat.damage(enemy, 3)
      }
    }
    if (
      !defense.ended ||
      !defense.hp ||
      defense.wave !== 5 ||
      types.size !== 4 ||
      seen.size !== 39
    )
      throw Error('Three-player wave sequence')
    if (!players.every(p => p.upgrades.pending === 1)) throw Error('Expected one choice after 39 kills')
    if (!document.querySelector('#wave').hidden) throw Error('Victory skipped slow motion')
  })
  await page.waitForSelector('#wave strong:text("Sapling saved!")', { timeout: 5000 })
  await page.evaluate(() => window.sim.setClass(window.sim.players[1], 'archer'))
  for (const level of [2, 3]) {
    await page.keyboard.press('Enter')
    await page.waitForURL('**level=' + level)
    await page.waitForFunction(() => window.sim?.defense.ready)
    await page.evaluate(level => {
      const { players, guards, defense, combat, scene } = window.sim
      if (players.length !== 3 || players[1].kind !== 'archer') throw Error('Lost party')
      if (level === 2) {
        window.sim.upgrades.step(1 / 60)
        if (window.sim.upgrades.nearby().length !== 9 || players.some(p => p.upgrades.pending !== 1))
          throw Error('Unclaimed choices did not respawn on the next map')
      }
      const [p, ally, far] = players
      Object.assign(p, { x: 3, z: 3 })
      Object.assign(ally, { x: 3, z: 4 })
      Object.assign(far, { x: 7, z: -5 })
      defense.start()
      const tick = () => {
        defense.step(1 / 60)
        guards.forEach(recordSpawn)
        combat.step(1 / 60)
      }
      const seen = new Set()
      const type = level === 2 ? 'M' : 'B'
      const orchardEntries = new Set()
      function recordSpawn(e) {
        if (level === 2 && !seen.has(e) && e.type !== 'F') {
          const range = Math.hypot(e.x, e.z)
          if (range < 12 || e.x < 7) throw Error('Orchard spawn near sapling')
          if (e.type === 'M') {
            if (range > 13) throw Error('Mortar out of range')
          } else if (e.x > 17) orchardEntries.add('east')
          else if (e.z < -7) orchardEntries.add('north')
          else if (e.z > 3) orchardEntries.add('south')
          else throw Error('Spawn outside orchard entrances ' + [e.type, e.x, e.z])
        }
        seen.add(e)
      }
      let heavy
      for (let i = 0; i < 300 && !heavy; i++) {
        tick()
        heavy = guards.find(e => e.type === type)
      }
      if (!heavy) throw Error('New enemy failed to spawn')
      Object.assign(heavy, { x: level === 2 ? -5 : 1.5, z: 3, timer: 0 })
      for (const other of guards) if (other !== heavy) other.freeze = 8
      for (let i = 0; i < 36; i++) tick()
      if (level === 2) {
        const shell = scene.getObjectByName('Mortar shell')
        if (heavy.x !== -5 || !shell || shell.position.y < 4 || heavy.hp !== 3)
          throw Error('Mortar launch or arc')
        p.z = 0
        combat.damage(heavy, 3)
        for (let i = 0; i < 48; i++) tick()
        if (shell.parent || p.hp !== p.maxHp || ally.hp !== ally.maxHp - 1)
          throw Error('Mortar impact after launcher death or dodge')
      } else {
        if (heavy.hp !== 15 || !heavy.strike?.warning) throw Error('Tank health or windup')
        combat.damage(heavy, 14)
        for (let i = 0; i < 30; i++) tick()
        if (heavy.hp !== 1 || p.hp !== p.maxHp - 2 || ally.hp !== ally.maxHp - 2)
          throw Error('Tank slam')
      }
      let phases = 0, timedOut = false, waiting = 0, adds = 0
      for (let i = 0; i < 9000 && !defense.ended; i++) {
        const boss = guards.find(e => e.type === 'K')
        for (const e of guards) {
          if (e === boss) continue
          if (boss && e.hp) adds++
          combat.damage(e, 15)
        }
        if (boss?.hp) {
          boss.g.updateMatrixWorld(true)
          if (!boss.g.visible || !boss.center.matrixWorld.elements.every(Number.isFinite))
            throw Error('Invalid Frost King transform')
          const cube = combat.cubes[0]
          const before = boss.hp
          if (boss.open && !timedOut) {
            waiting++
          } else if (boss.open) {
            combat.damage(boss, 1000, { freeze: 3, launch: 10 })
            if (before - boss.hp !== boss.maxHp / 3 || boss.open || boss.rise || boss.freeze)
              throw Error('Boss exceeded phase damage or stayed vulnerable')
            phases++
          } else {
            combat.damage(boss, 1000)
            if (before !== boss.hp) throw Error('Boss shield bypassed')
            if (waiting) {
              if (Math.abs(waiting - 480) > 1 || adds !== 2) throw Error('Boss timeout or reinforcements: ' + adds)
              timedOut = true
              waiting = 0
            }
            if (cube.vx <= 0) {
              Object.assign(cube,{x:boss.x-4,z:boss.z})
              combat.damage(cube,1,{owner:p,direction:{x:1,z:0}})
            }
          }
        }
        tick()
      }
      if (level === 3 && (!timedOut || phases !== 3)) throw Error('Incomplete boss fight')
      if (level === 2 && orchardEntries.size !== 3) throw Error('Missing orchard entrance')
      if (!defense.ended || defense.wave !== 5 || !defense.hp ||
          seen.size !== (level === 2 ? 51 : 44 + adds)) throw Error('Waves ' + level + ': ' + seen.size)
    }, level)
    await page.waitForSelector('#wave strong', { timeout: 5000 })
  }
  console.log('Three-level progression, mortar and tank passed')
  await page.goto('http://127.0.0.1:5173/?level=3')
  await page.waitForFunction(() => window.sim?.defense.ready)
  await page.evaluate(() => {
    const {players, move, keys, guards, combat, defense, setClass} = window.sim
    const p = players[0]
    const dt = 1/120
    const tick = () => {
      move(p, null, dt, false)
      defense.step(dt)
      combat.step(dt)
    }
    const drift = x => {
      Object.assign(p, { x, z: 0, vx: 0, vz: 5, ground: true })
      for (let i=0;i<24;i++) tick()
      return p.z
    }
    if (drift(7) < drift(2) + 0.65) throw Error('Missing ice drift')
    if (combat.cubes.length !== 3) throw Error('Missing cubes')
    defense.start()
    for (let i=0;i<200 && !guards.length;i++) tick()
    const tank = guards[0]
    Object.assign(tank,{x:7,z:0,vx:0,vz:3})
    Object.assign(p,{x:4,z:0,vx:0,vz:0})
    tick()
    if (tank.vz < 2.8) throw Error('Tank did not slide on ice')
    Object.assign(tank,{x:9,z:0,freeze:3})
    const cube = combat.cubes[0]
    Object.assign(cube,{x:5.6,z:0})
    p.angle = Math.PI/2
    keys.add('KeyJ')
    for (let i=0;i<60;i++) tick()
    keys.clear()
    if (cube.x <= 9 || tank.hp !== 11) throw Error('Sword failed to drive cube through tank')
    for (const kind of ['archer','wizard']) {
      setClass(p,kind)
      Object.assign(p,{x:2,z:-2,angle:Math.PI/2,vx:0,vz:0})
      Object.assign(cube,{x:5,z:-2,vx:0,vz:0})
      combat.launch(p)
      for (let i=0;i<45;i++) tick()
      if (cube.vx <= 0) throw Error(kind+' failed to push cube')
    }
    const {scene,cam} = window.sim
    tank.g.rotation.y = 0
    const original = tank.center.material
    combat.damage(tank, 1, {direction:{x:1,z:0}})
    combat.step(0.04)
    if (tank.g.rotation.z >= 0 || tank.g.scale.y >= 1 || tank.center.material === original)
      throw Error('Missing directional tank recoil')
    for (let i=0;i<45;i++) combat.step(dt)
    if (tank.g.rotation.z || tank.g.scale.y !== 1 || tank.center.material !== original)
      throw Error('Tank did not recover from hit')
    combat.damage(tank, 100, {direction:{x:1,z:0}})
    tick()
    const exit = scene.getObjectByName('Enemy defeat')
    if (!exit || guards.includes(tank)) throw Error('Defeated tank still active or missing animation')
    const startX = exit.position.x
    combat.draw(0.16, cam)
    if (exit.position.x <= startX) throw Error('Tank fell against hit direction')
    combat.draw(0.65, cam)
    if (exit.parent) throw Error('Defeat animation leaked')
    for (let i = 0; i < 9000 && !guards.some(e => e.type === 'K'); i++) {
      for (const e of guards) combat.damage(e, 100)
      tick()
    }
    const king = guards.find(e => e.type === 'K')
    if (!king) throw Error('Solo boss did not arrive')
    // Hold all attackers in place past the third scheduled reinforcement.
    king.timer = 30
    for (let i = 0; i < 10 / dt; i++) {
      for (const e of guards) if (e !== king) e.freeze = 20
      tick()
    }
    const adds = guards.filter(e => e !== king)
    if (adds.length !== 2) throw Error('Solo reinforcement cap: ' + adds.length)
    combat.damage(adds[0], 100)
    tick()
    tick()
    if (guards.length !== 3 || guards.includes(adds[0])) throw Error('Reinforcements failed to resume')
  })
  await page.goto('http://127.0.0.1:5173/?level=2')
  await page.waitForFunction(() => window.sim?.defense.ready)
  await page.evaluate(() => {
    const { players, defense } = window.sim
    Object.assign(players[0], { x: 18, z: -5 })
    defense.start()
  })
  await page.waitForFunction(() => {
    const { cam, players } = window.sim
    return Math.abs(cam.position.x - players[0].x) < 0.15 && cam.right < 11
  }, null, { timeout: 6000 })
  await page.evaluate(() => {
    const { guards, defense, players, cam } = window.sim
    const alert = document.querySelector('#sapling-alert')
    if (!alert.hidden) throw Error('False sapling alarm')
    while (!guards.length) defense.step(1 / 30)
    const attacker = guards[0]
    Object.assign(attacker, { x: 1, z: 0, timer: 0 })
    defense.step(1 / 60)
    defense.draw()
    if (alert.hidden || alert.offsetLeft > 80) throw Error('Missing offscreen windup warning')
    for (let i = 0; i < 45; i++) defense.step(1 / 60)
    defense.draw()
    if (defense.hp !== 19 || alert.hidden) throw Error('Missing sapling hit warning')
    cam.position.x = 0
    cam.updateMatrixWorld()
    defense.draw()
    if (!alert.hidden) throw Error('Visible sapling still marked')
    cam.position.x = players[0].x
    cam.updateMatrixWorld()
    attacker.freeze = 5
    for (let i = 0; i < 130; i++) defense.step(1 / 60)
    defense.draw()
    if (!alert.hidden) throw Error('Warning did not expire')
  })
  await page.goto('http://127.0.0.1:5173/?level=2')
  await page.waitForFunction(() => window.sim?.defense.ready)
  await page.evaluate(() => {
    const { steps, players, keys, move, guards, defense, combat } = window.sim
    const p = players[0]
    const rock = steps[0]
    Object.assign(p, { x: rock.x - rock.r - 0.4, z: rock.z, y: 0.03, ground: true })
    keys.add('KeyD')
    const walk = n => { for (let i = 0; i < n; i++) move(p, null, 1 / 120, false) }
    walk(35)
    if (p.x > rock.x - rock.r) throw Error('Walked through rock')
    keys.add('Space')
    walk(30)
    keys.clear()
    walk(70)
    if (!p.ground || Math.abs(p.y - rock.h - 0.04) > 0.001) throw Error('Missed rock landing ' + JSON.stringify({rock, x:p.x,y:p.y,z:p.z,ground:p.ground}))
    defense.start()
    const tick = () => { defense.step(1 / 120); combat.step(1 / 120) }
    for (let i = 0; i < 200 && !guards.length; i++) tick()
    const e = guards[0]
    Object.assign(e, { x: rock.x, z: rock.z + 4, timer: 0 })
    let peak = 0
    for (let i = 0; i < 240 && !e.rock; i++) {
      tick()
      peak = Math.max(peak, e.elevation)
    }
    if (e.rock !== rock || peak <= p.y || Math.abs(e.elevation + 0.03 - p.y) > 0.001)
      throw Error('Enemy jump ' + JSON.stringify({x:e.x,z:e.z,y:e.elevation,peak,rock,px:p.x,py:p.y,leap:e.leap,landed:e.rock}))
    for (let i = 0; i < 130 && p.hp === p.maxHp; i++) tick()
    if (p.hp === p.maxHp) throw Error('Enemy could not attack on rock')
    Object.assign(p, { x: rock.x, z: rock.z + 4, y: 0.03 })
    for (let i = 0; i < 90; i++) tick()
    if (e.rock || e.leap || e.elevation) throw Error('Enemy failed to jump down')
  })
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForFunction(() => window.sim?.defense.ready)
  await page.evaluate(() => {
    const { defense, guards, players } = window.sim
    const p = players[0]
    defense.start()
    let jumper
    for (let i = 0; i < 600 && !jumper; i++) {
      defense.step(1 / 30)
      for (const enemy of guards) {
        if (enemy.type === 'J') jumper = enemy
        else enemy.hp = 0
      }
    }
    if (defense.wave !== 2 || !jumper || jumper.arms.length || jumper.limbs.length)
      throw Error('Missing Jumper model in wave two')
    jumper.g.updateMatrixWorld(true)
    jumper.g.traverse(part => {
      if (!part.matrixWorld.elements.every(Number.isFinite)) throw Error('Invalid Jumper transform')
    })
    Object.assign(p, { x: 2, z: 2, y: 0.03 })
    Object.assign(jumper, { x: -3.01, z: 2, phase: Math.PI, timer: 0 })
    const advance = n => { for (let i = 0; i < n; i++) defense.step(1 / 120) }
    advance(1)
    if (jumper.strike || jumper.bodyOffset < 0.4) throw Error('Jumper hop or early attack')
    jumper.x = -3
    advance(60)
    if (!jumper.strike?.warning?.root.parent || jumper.body.scale.y > 0.9 || jumper.body.scale.x < 1.7 ||
        p.hp !== p.maxHp) throw Error('Jumper did not charge at five units')
    const ring = jumper.strike.warning.root
    advance(24)
    if (jumper.bodyOffset < 1.2 || jumper.body.scale.z < 1.85 || p.hp !== p.maxHp) throw Error('Jumper leap')
    window.sim.combat.damage(jumper, 1)
    advance(14)
    if (p.hp !== p.maxHp - 1 || ring.parent || jumper.strike) throw Error('Jumper landing')
    p.invulnerable = 0
    window.sim.combat.hurt(p, p.hp)
    advance(1)
    if (!defense.ended || !defense.hp || !p.downed) throw Error('Solo team defeat')
    if (!document.querySelector('#wave').hidden) throw Error('Defeat skipped slow motion')
  })
  await page.waitForFunction(() => {
    const p = window.sim.players[0]
    return p.fall > 0 && p.fall < 1 && document.querySelector('#wave').hidden
  }, null, { timeout: 3000 })
  await page.waitForSelector('#wave strong:text("Team down")', { timeout: 5000 })
  if (await page.evaluate(() => window.sim.players[0].fall !== 1)) throw Error('Incomplete fall')
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForFunction(() => window.sim?.defense.ready)
  await page.evaluate(() => {
    const { defense, combat, players } = window.sim
    players[0].x = 10
    players[0].invulnerable = Infinity
    defense.start()
    for (let i = 0; i < 2400 && !defense.ended; i++) {
      defense.step(1 / 30)
      combat.step(1 / 30)
    }
    if (!defense.ended || defense.hp) throw Error('Undefended sapling survived')
  })
  console.log(
    'Defense passed multiplayer victory, spawn and solo defeat checks',
  )
  await page.goto('http://127.0.0.1:5173/?keyboard-test')
  await page.waitForFunction(() => window.sim?.defense.ready)
  await page.keyboard.type('999')
  await page.waitForFunction(() => window.sim.upgrades.nearby().length === 9)
  await page.evaluate(() => {
    const { players, upgrades, combat, setClass } = window.sim
    const [a, d, g] = players
    const items = upgrades.nearby()
    const start = a.x
    a.x += 12
    upgrades.step(0.6)
    a.downed = true
    upgrades.step(0.1)
    a.downed = false
    a.x = start
    upgrades.step(0.1)
    const returned = upgrades.nearby()
    if (items.some(item => !returned.includes(item) || !item.model.parent))
      throw Error('Pickups respawned after leaving and returning')
    const walk = (p, item) => Object.assign(p, { x: item.x, z: item.z })
    walk(d, items[0])
    upgrades.step(0.6)
    upgrades.draw()
    if (items.some(({ model, base }) => !model.parent || !base.parent || !model.children.length))
      throw Error('Stolen pickup')
    const heights = items.map(item => item.model.position.y)
    upgrades.step(0.2)
    upgrades.draw()
    if (items.some((item, i) => item.model.position.y === heights[i])) throw Error('Frozen pickup')
    walk(a, items[0])
    walk(d, items[4])
    walk(g, items[8])
    const hold = (pressed, dt) => {
      const pad = { axes: [0, 0, 0, 0], buttons: [null, null, { pressed }] }
      for (const p of players) window.sim.move(p, pad, 1 / 120, false)
      upgrades.step(dt)
    }
    hold(false, 1)
    hold(true, 0.5)
    hold(false, 0.01)
    hold(true, 0.5)
    if (players.some(p => p.upgrades.pending !== 1 || p.attack > 0))
      throw Error('Pickup collected early or triggered an attack')
    hold(true, 0.26)
    if (items.some(({ model, base }) => model.parent || base.parent) || players.some(p => p.upgrades.pending))
      throw Error('Unclaimed upgrade')
    if (a.upgrades.attack !== 1 || d.hp !== 19 || d.maxHp !== 19) throw Error('Attack or defense')
    setClass(d, 'wizard')
    if (d.hp !== 15 || d.maxHp !== 15) throw Error('Class switch lost defense')
    setClass(g, 'wizard')
    Object.assign(g, { specialCD: 8, ultimateCD: 20, energy: 0 })
    combat.updateHero(g, 1)
    if (g.specialCD !== 6.75 || g.ultimateCD !== 18.75 || g.energy !== 10)
      throw Error('Agility recovery')
    setClass(g, 'archer')
    for (const bolts of [1, 2]) {
      g.upgrades.agility = bolts
      g.specialCD = 0
      combat.startCast(g, 'special')
      const count = 7 + 2 * bolts
      const angles = g.cast.area.angles
      if (angles.length !== count || angles[bolts + 3] !== 0 ||
          angles[0] !== -Math.PI / 10 || angles.at(-1) !== Math.PI / 10)
        throw Error('Upgraded fan guides')
      combat.advanceCast(g, 1)
      if (window.sim.scene.getObjectsByProperty('name', 'Arrow').length !== count)
        throw Error('Upgraded fan volley')
      for (let i = 0; i < 120; i++) combat.step(1 / 60)
    }
  })
  await page.goto('http://127.0.0.1:5173/swordsman.html')
  await page.waitForSelector('canvas')
  for (const name of [
    'Slow motion',
    'Walk',
    'Run',
    'Jump',
    'Combo',
    'Dash and Guard',
    'Titan Smash',
    'Oakbreaker',
    'Archer',
    'Dodge Roll',
    'Quick Shot',
    'Arrow Fan',
    'Rapid Fire',
    'Wizard',
    'Blink',
    'Firebolt',
    'Frost Nova',
    'Starfall',
    'Idle',
  ]) {
    const button = page.getByRole('button', { name, exact: true })
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
