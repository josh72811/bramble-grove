import * as T from 'three'
import { classes, castArea, contains, contact, drawStage, overlapsHeight, spinTurns } from './classes.js'
import { createEffects } from './effects.js'

const { sin, cos, max, min, hypot } = Math
const impactFlash = new T.MeshBasicMaterial({ color: 0xffefbe })

// Use simulation time for damage text and HP so class selection and pause freeze both.
export function createCombat(scene, guards, tone, burst, floor) {
  const effects = createEffects(scene)
  const cubes = []
  const targets = () => cubes.length ? guards.concat(cubes) : guards
  const locks = new Map()
  const shots = [],
    labels = []
  const overlay = document.createElement('div')
  overlay.id = 'battle-feedback'
  document.body.append(overlay)
  for (const target of guards) prepare(target)
  function prepare(target, hp = 3) {
    Object.assign(target, {
      hp,
      maxHp: hp,
      hit: 0,
      altitude: 0,
      elevation: 0,
      rise: 0,
      freeze: 0,
      stun: 0,
      respawn: 0,
    })
    const bar = document.createElement('div')
    bar.className = 'enemy-health'
    bar.append(document.createElement('span'))
    overlay.append(bar)
    target.bar = bar
    const ice = new T.Mesh(
      new T.OctahedronGeometry(1),
      new T.MeshStandardMaterial({
        color: 0x8cefff,
        emissive: 0x0784bb,
        transparent: true,
        opacity: 0.55,
        flatShading: true,
      }),
    )
    ice.scale.set(1.02, 1.56, 0.95)
    ice.position.y = 0.89
    ice.visible = false
    target.g.add(ice)
    target.ice = ice
  }

  function damageNumber(target, amount, color, heavy = false, critical = false) {
    const label = document.createElement('div')
    label.className = 'damage-number' + (heavy ? ' heavy' : '')
    if (critical) label.classList.add('critical')
    label.textContent = String(amount)
    label.style.color = color
    overlay.append(label)
    const offset = labels.filter((l) => l.target === target).length
    labels.push({
      target,
      label,
      critical,
      x: target.x,
      z: target.z,
      y: target.enemy ? target.elevation + target.altitude + target.bodyOffset + target.hitHeight + 0.5
        : (target.y ?? target.altitude) + 2.2,
      age: 0,
      side: offset % 2 ? 1 : -1,
    })
  }
  function damage(
    target,
    amount,
    { owner, direction, launch = 0, freeze = 0, heavy = false, critical = false } = {},
  ) {
    if (target.hp <= 0) return
    if (target.push) return target.push(owner, direction)
    if (owner) amount += owner.upgrades.attack
    if (target.acceptDamage) {
      amount = target.acceptDamage(amount)
      if (!amount) return
      launch = freeze = 0
    }
    target.hp = max(0, target.hp - amount)
    target.hit = 0.34
    if (target.enemy && target.center) {
      const dx = direction?.x ?? target.x - (owner?.x ?? target.x)
      const dz = direction?.z ?? target.z - (owner?.z ?? target.z)
      target.impactAngle = hypot(dx, dz) > 0.001 ? Math.atan2(dx, dz) : target.g.rotation.y + Math.PI
      const weight = target.type === 'K' ? 0.25 : target.type === 'B' ? 0.55 : 1
      target.impactPower = weight * (heavy || critical || amount >= 3 ? 1.45 : 1)
      target.baseMaterial ??= target.center.material
      target.center.material = impactFlash
    }
    target.freeze = max(target.freeze, freeze)
    if (launch) target.rise = launch
    damageNumber(
      target,
      amount,
      freeze ? '#a0faff' : heavy ? '#ffdd63' : '#fff9da',
      heavy,
      critical,
    )
    effects.goldSparks(target, heavy || critical)
    if (!target.hp && !target.enemy) target.respawn = 3.5
  }

  // Sample each movement substep so a dash cannot skip a target or hit it twice.
  function dashContact(p, spec) {
    const { hits } = p.evade
    for (const target of targets()) {
      if (!target.hp || hits.has(target) || !overlapsHeight(target, p.y, p.y + 1.6)) continue
      const dx = target.x - p.x, dz = target.z - p.z
      if (hypot(dx, dz) > spec.radius || dx * sin(p.angle) + dz * cos(p.angle) < 0) continue
      hits.add(target)
      if (target.push) {
        target.push(p)
        continue
      }
      if (target.acceptDamage || p.upgrades.agility < 3) continue
      target.stun = max(target.stun, spec.stun)
      effects.goldSparks(target, false)
      p.shieldImpact = true
      p.reaction = 0.54
      tone(940, 0.15, 0.07, 480)
    }
  }

  function endCast(p) {
    if (p.cast?.charging) p[p.cast.type + 'CD'] = p.cast.area.cancelCD
    p.cast?.marker?.dispose()
    if (p.cast?.falling) for (const shot of p.cast.falling) shot.fx.dispose()
    p.cast = null
  }
  function block(p, source, projectile = false) {
    if (!p.blocking || p.downed) return false
    const { radius, halfAngle } = classes.swordsman.guard
    const dx = source.x - p.x, dz = source.z - p.z
    const d = hypot(dx, dz)
    if (projectile && d > radius) return false
    if (dx * sin(p.angle) + dz * cos(p.angle) < d * cos(halfAngle) - 1e-8) return false
    p.shieldImpact = true
    p.reaction = 0.54
    burst(p.x + sin(p.angle), p.y + 1, p.z + cos(p.angle), 0x61edff)
    tone(940, 0.15, 0.07, 480)
    return true
  }
  function hurt(p, amount, source) {
    if (p.evade || p.downed || p.invulnerable > 0 || !p.hp || amount <= 0) return
    if (source && block(p, source)) return
    p.hp = max(0, p.hp - amount)
    p.shieldImpact = false
    p.reaction = 0.54
    p.hurtTime = 0.42
    p.shake = max(p.shake, 0.11)
    damageNumber(p, -amount, '#ff624e', true)
    burst(p.x, p.y + 1.1, p.z, 0xff3929)
    tone(175, 0.22, 0.13, 38)
    if (p.hp) return
    endCast(p)
    cancelDraw(p)
    endRapid(p)
    p.aimHold = 0
    stopRevive(p)
    p.downed = true
    p.blocking = false
    p.brace = 0
    p.sector.visible = false
    p.attack = p.chain = p.buffer = p.jump = 0
    p.vx = p.vy = p.vz = p.reaction = 0
    p.ground = true
    p.fallHeight = max(0, p.y - floor(p.x, p.z))
    p.y = floor(p.x, p.z)
    p.fall = 0
    p.root.rotation.set(0, p.angle, 0, 'YXZ')
    p.root.position.set(p.x, p.y + p.fallHeight, p.z)
    p.pose(p, 0, 0, false, 0)
    p.shadow.position.set(p.x, p.y + 0.017, p.z)
    burst(p.x, p.y + 1, p.z, 0xf85439)
  }
  function updateHero(p, dt) {
    if (p.downed && p.fall < 1) {
      const t = p.fall = min(1, p.fall + dt / 0.51)
      const smooth = T.MathUtils.smoothstep
      // The hips sink first. Slide the heels forward as the shoulders hit.
      const drop = smooth(t, 0.12, 0.74)
      const bounce = sin(Math.PI * smooth(t, 0.74, 1))
      const pitch = 1.57 * drop ** 1.55 - 0.09 * bounce
      const slide = 0.94 * smooth(t, 0.28, 0.84)
      const height = p.fallHeight * (1 - drop) + 0.36 * sin(pitch) +
        0.085 * bounce + 0.065 * sin(Math.PI * smooth(t, 0, 0.29))
      p.root.rotation.x = -pitch
      p.root.position.set(p.x + sin(p.angle) * slide, p.y + height, p.z + Math.cos(p.angle) * slide)
      p.shadow.rotation.y = p.angle
      p.shadow.scale.z = 0.34 + 0.68 * drop
    }
    p.hurtTime = max(0, (p.hurtTime ?? 0) - dt)
    const recovery = dt * (1 + 0.25 * p.upgrades.agility)
    p.recoveryTime += recovery
    const pool = classes[p.kind].resource
    if (pool) p.energy = min(pool.max, p.energy + recovery * pool.regen)
    if (p.rapid) {
      p.rapid = max(0, p.rapid - dt)
      if (p.rapid < 1e-9) {
        endRapid(p)
      }
    }
    p.invulnerable = max(0, p.invulnerable - dt)
    p.specialCD = max(0, p.specialCD - recovery)
    p.ultimateCD = max(0, p.ultimateCD - recovery)
  }

  function stopRevive(helper) {
    if (!helper.reviving) return
    helper.reviving.reviver = null
    helper.reviving.reviveProgress = 0
    helper.reviving = null
  }

  function advanceRevive(helper, target, dt) {
    helper.reviving = target
    target.reviver = helper
    target.reviveProgress += dt / 1.5
    if (target.reviveProgress < 1 - 1e-9) return
    stopRevive(helper)
    target.downed = false
    target.hp = target.maxHp
    target.invulnerable = 1.3
    target.root.rotation.set(0, target.angle, 0, 'XYZ')
    target.shadow.rotation.y = 0
    target.shadow.scale.z = 0.34
    target.root.position.set(target.x, target.y, target.z)
    burst(target.x, target.y + 0.4, target.z, 0x7affa2)
    tone(440, 0.32, 0.09, 880)
  }

  function startCast(p, type) {
    if (p.evade || p.cast || p.attack > 0 || !p.ground || p.downed || p[type + 'CD'] > 0)
      return false
    const kit = classes[p.kind]
    const spec = kit.casts[type]
    if (spec.cost && p.energy < spec.cost) return false
    cancelDraw(p)
    if (spec.effect === 'rapid') {
      p.rapid = spec.duration
      addTargetIcon(p)
      p.ultimateCD = kit.ultimateCD
      p.buffer = 0
      burst(p.x, p.y + 1, p.z, 0x72ffcf)
      tone(440, 0.28, 0.07, 1320)
      return true
    }
    const area = castArea(p, spec)
    const marker = effects.telegraph(area.effect, area)
    if (spec.cost) p.energy -= spec.cost
    p.cast = { type, area, marker, progress: 0, charging: !!area.chargeUntil }
    if (area.shots) Object.assign(p.cast, { remaining: area.shots, falling: [], age: 0 })
    p.jump = p.chain = p.buffer = 0
    if (p.cast.charging) {
      tone(165, 0.12, 0.05, 260)
    } else {
      p[type + 'CD'] = kit[type + 'CD']
      p.vx = p.vz = 0
      tone(
        type === 'ultimate' ? 96 : 155,
        area.duration * contact,
        0.07,
        710,
      )
    }
    return true
  }
  function advanceSpin(p, cast, previous) {
    const { area, marker, progress } = cast
    area.x = p.x
    area.y = p.y
    area.z = p.z
    if (cast.charging) {
      marker.root.position.set(p.x, p.y, p.z)
      marker.set(min(1, progress / area.chargeUntil))
      if (progress < area.chargeUntil) return
      marker.dispose()
      cast.marker = null
      cast.charging = false
      cast.hits = new Set()
      cast.turn = -1
      p.ultimateCD = classes[p.kind].ultimateCD
    }
    const hits = cast.hits
    const to = spinTurns(area, progress)
    // Split at each revolution boundary, including frames crossing the seam.
    const circle = 2 * Math.PI
    for (let from = spinTurns(area, previous); from < to;) {
      const turn = Math.floor(from)
      const end = min(turn + 1, to)
      if (turn !== cast.turn) {
        cast.turn = turn
        hits.clear()
        tone(520, 0.21, 0.06, 85)
      }
      for (const target of targets()) {
        if (!target.hp || hits.has(target) || !contains(area, target))
          continue
        const dx = target.x - area.x,
          dz = target.z - area.z
        const angle = Math.atan2(dx, dz) - area.angle - area.startAngle
        const middle = ((from + end) * circle) / 2
        const delta = Math.atan2(sin(angle - middle), cos(angle - middle))
        const margin = Math.asin(min(1, 0.32 / max(0.32, hypot(dx, dz))))
        if (
          Math.abs(delta) > ((end - from) * circle) / 2 + margin &&
          hypot(dx, dz) > 0.32
        )
          continue
        hits.add(target)
        // Keep targets within the next sweep's reach until the finishing launch.
        const launch = turn === area.turns - 1 ? area.finalLaunch : area.launch
        damage(target, area.damage, { owner: p, launch, heavy: true })
        p.shake = 0.16
      }
      from = end
    }
  }
  function strikeArea(p, area) {
    effects.impact(area.effect, area)
    for (const guard of targets()) {
      if (contains(area, guard))
        damage(guard, area.damage, { ...area, owner: p, heavy: true })
    }
  }

  function advanceStarfall(p, cast, dt, fire, cancel) {
    const { area, falling } = cast
    cast.age += dt
    cast.progress = min(0.62, cast.progress + dt / area.duration)
    if (cancel) cast.remaining = 0
    if (fire && cast.remaining) {
      // Each meteor keeps the position selected on that press.
      const target = { ...area }
      falling.push({ target, fx: effects.meteor(target), time: 0 })
      cast.remaining--
      cast.progress = 0.25
      tone(730, 0.28, 0.06, 120)
    }
    if (cast.remaining) cast.marker.set(0.56 + 0.12 * sin(cast.age * 5))
    else if (cast.marker) {
      cast.marker.dispose()
      cast.marker = null
    }
    for (let i = falling.length - 1; i >= 0; i--) {
      const shot = falling[i]
      shot.time += dt
      const progress = shot.time / (area.duration * contact)
      if (progress < 1) {
        shot.fx.set(progress)
        continue
      }
      shot.fx.dispose()
      falling.splice(i, 1)
      strikeArea(p, shot.target)
      tone(145, 0.36, 0.17, 32)
      p.shake = 0.14
    }
    if (!cast.remaining && !falling.length) endCast(p)
  }

  function advanceCast(p, dt, fire = false, cancel = false) {
    const cast = p.cast
    if (!cast) return
    const area = cast.area
    if (cast.falling) return advanceStarfall(p, cast, dt, fire, cancel)
    const previous = cast.progress
    cast.progress = min(1, cast.progress + dt / area.duration)
    if (area.turns) advanceSpin(p, cast, previous)
    else if (cast.marker) {
      if (area.effect === 'fan') {
        if (cast.heading != null) p.angle = cast.heading
        else if (p.rapid) faceTarget(p, nearestTarget(p, area.range))
        area.angle = p.angle
        cast.marker.root.rotation.y = area.angle
      }
      if (cast.charging) {
        area.x = p.x
        area.z = p.z
        area.y = floor(p.x, p.z)
        cast.marker.root.position.set(area.x, area.y, area.z)
        if (cast.progress >= area.chargeUntil) {
          cast.charging = false
          p.vx = p.vz = 0
          tone(390, 0.16, 0.05, 1150)
        }
      }
      cast.marker.set(min(1, cast.progress / (area.chargeUntil ?? contact)))
      if (cast.progress >= contact) {
        if (area.chargeUntil) p.specialCD = classes[p.kind].specialCD
        cast.marker.dispose()
        cast.marker = null
        if (area.effect === 'fan') {
          launch(p, false, area)
        } else strikeArea(p, area)
        const ultimate = cast.type === 'ultimate'
        tone(ultimate ? 145 : 210, ultimate ? 0.62 : 0.38, 0.22, 32)
        tone(area.freeze ? 1030 : 480, 0.23, 0.095, area.freeze ? 1870 : 65)
        p.shake = ultimate ? 0.28 : area.effect === 'smash' ? 0.21 : 0.14
      }
    }
    if (cast.progress >= 1) endCast(p)
  }

  function shotOrigin(p, point, angle = p.angle) {
    return point.set(p.x + 0.45 * sin(angle), p.y + 1.12, p.z + 0.45 * cos(angle))
  }
  // Give ground enemies extra shoulder room in both the guide and actual flight.
  const arrowReach = 0.62
  function shotOverlaps(g, distance, y, size, reach = arrowReach) {
    const padding = g.enemy && g.type !== 'F' ? 0.14 : 0
    return distance < reach + padding + (g.extraRadius ?? 0) && overlapsHeight(g, y - size - padding, y + size)
  }
  function shotTarget(x, y, z, size, reach) {
    return targets().find(g => g.hp && shotOverlaps(g, hypot(g.x - x, g.z - z), y, size, reach))
  }
  function addTargetIcon(p) {
    const icon = document.createElement('div')
    icon.className = p.rapid ? 'rapid-target' : 'rapid-target bow-target'
    icon.style.setProperty('--player', p.label.style.getPropertyValue('--c'))
    icon.innerHTML = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.6">
      <circle cx="16" cy="16" r="${p.rapid ? 12 : 10}"/>
      <path d="M16 1v8m0 14v8M1 16h8m14 0h8"/>
      <circle cx="16" cy="16" r="3.5" fill="var(--player)" stroke="white" stroke-width="1.5"/>
    </svg>`
    icon.hidden = true
    overlay.append(icon)
    locks.set(p, { icon, position: new T.Vector3(), offset: new T.Vector3() })
  }

  function removeTargetIcon(p) {
    locks.get(p)?.icon.remove()
    locks.delete(p)
  }

  function cancelDraw(p) {
    if (!p.draw) return
    p.draw.stopSound?.()
    p.draw.guide.dispose()
    removeTargetIcon(p)
    p.draw = null
    p.label.removeAttribute('data-draw')
    p.label.style.removeProperty('--draw')
  }
  function drawBow(p, dt) {
    const bow = classes[p.kind]
    if (!p.draw) {
      const percent = seconds => (100 * seconds / bow.meterTime) + '%'
      p.label.style.setProperty('--minimum', percent(bow.minDraw))
      p.label.style.setProperty('--perfect-start', percent(bow.drawTime))
      p.label.style.setProperty('--perfect-end', percent(bow.perfectEnd))
      p.draw = {
        elapsed: 0,
        stage: 'drawing',
        progress: 0,
        guide: effects.arrowGuide(),
        stopSound: tone(185, bow.drawTime, 0.037, 620, true),
      }
    }
    const draw = p.draw
    const previous = draw.stage
    draw.elapsed = min(bow.meterTime, draw.elapsed + dt)
    draw.progress = min(1, draw.elapsed / bow.drawTime)
    draw.stage = drawStage(draw.elapsed)
    if (draw.stage === 'perfect' && previous !== 'perfect') {
      tone(880, 0.12, 0.045, 1320)
      tone(1320, 0.19, 0.018, 1320)
    }
  }
  // Keep the horizontal ray under manual control. A nearer ground target
  // takes priority over a Swoop farther along the same shot.
  function quickShotPitch(origin, angle, range) {
    const dx = sin(angle), dz = cos(angle)
    let nearest = range, pitch = 0
    for (const g of targets()) {
      if (!g.hp) continue
      const x = g.x - origin.x, z = g.z - origin.z
      const along = x * dx + z * dz
      if (along <= 0 || along > nearest) continue
      const side = Math.abs(x * dz - z * dx)
      if (g.type === 'F') {
        if (side >= arrowReach) continue
        const rise = aimHeight(g) - origin.y
        if (hypot(along, rise) > range) continue
        pitch = Math.atan2(rise, along)
      } else if (shotOverlaps(g, side, origin.y, 0.05)) {
        pitch = 0
      } else continue
      nearest = along
    }
    return pitch
  }

  const origin = new T.Vector3()
  function aimBow(p) {
    const { stage, elapsed, guide } = p.draw
    const range = classes[p.kind].range
    shotOrigin(p, origin)
    const pitch = quickShotPitch(origin, p.angle, range)
    const dx = sin(p.angle) * cos(pitch), dz = cos(p.angle) * cos(pitch)
    const dy = sin(pitch)
    let length = 0
    p.draw.pitch = pitch
    p.draw.flyer = null
    while (length < range) {
      length = min(range, length + 0.1)
      const x = origin.x + length * dx, z = origin.z + length * dz
      const y = origin.y + length * dy
      if (floor(x, z) >= y) break
      const hit = shotTarget(x, y, z, 0.05)
      if (hit?.type === 'F') {
        p.draw.flyer = hit
        if (!locks.has(p)) addTargetIcon(p)
      }
      if (hit) break
    }
    guide.set(origin, p.angle, length, stage === 'perfect' ? 1 : 0, pitch)
    p.label.dataset.draw = stage
    p.label.style.setProperty('--draw', (100 * elapsed / classes[p.kind].meterTime) + '%')
  }

  function endRapid(p) {
    if (!p.rapid && !locks.has(p)) return
    removeTargetIcon(p)
    p.rapid = 0
    p.buffer = 0
  }

  function nearestTarget(p, range) {
    let nearest = range + 0.45, chosen = null
    for (const target of guards) {
      if (!target.hp) continue
      const d = hypot(target.x - p.x, target.z - p.z)
      if (d > nearest) continue
      nearest = d
      chosen = target
    }
    return chosen
  }

  function faceTarget(p, target) {
    if (target) p.angle = Math.atan2(target.x - p.x, target.z - p.z)
  }

  function barHeight(t) {
    return t.elevation + t.altitude + (t.enemy ? t.bodyOffset + t.hitHeight + 0.25 : 2.6)
  }
  const destination = new T.Vector3()
  function drawLocks(dt, cam) {
    for (const [p, lock] of locks) {
      const range = p.cast?.area.range ?? classes[p.kind].range
      const target = p.draw ? p.draw.flyer
        : p.cast?.heading != null ? null : nearestTarget(p, range)
      const { position, icon } = lock
      if (!target) {
        icon.hidden = true
        continue
      }
      if (p.draw) {
        destination.set(target.x, barHeight(target) + 0.55, target.z)
      } else {
        target.center.getWorldPosition(destination)
      }
      // Ease only the switch offset so a moving target stays centered.
      if (icon.hidden || p.draw) lock.offset.set(0, 0, 0)
      else if (lock.target !== target) lock.offset.subVectors(position, destination)
      lock.target = target
      lock.offset.multiplyScalar(Math.exp(-22 * dt))
      position.copy(destination).add(lock.offset)
      icon.hidden = false
      project(icon, position.x, position.y, position.z, cam)
    }
  }

  function aimHeight(target) {
    return target.elevation + target.altitude + (target.enemy ? target.bodyOffset + target.hitHeight * 0.5 : 1.12)
  }

  function launch(p, critical = false, fan = null, crystal = null) {
    const kit = classes[p.kind]
    if (kit.drawTime) p.aimHold = kit.aimHoldTime
    const range = fan?.range ?? kit.range
    const target = p.rapid && p.cast?.heading == null ? nearestTarget(p, range) : null
    faceTarget(p, target)
    const amount = p.rapid ? kit.casts.ultimate.damage
      : critical ? kit.criticalDamage : fan?.damage ?? kit.damage
    for (const offset of fan?.angles ?? [0]) {
      const angle = (target ? p.angle : fan?.angle ?? p.angle) + offset
      const fx = effects.projectile(kit.projectile, kit.projectileRadius, critical)
      shotOrigin(p, fx.root.position, angle)
      let extension = 0
      if (crystal) {
        const tip = crystal.getWorldPosition(new T.Vector3())
        const origin = fx.root.position
        origin.y = tip.y
        extension = origin.distanceTo(tip)
        // Sweep the staff's reach so point-blank targets and walls still intercept the shot.
        const size = kit.projectileRadius
        const steps = Math.ceil(extension / 0.1)
        for (let n = steps; n > 0; n--) {
          const { x, y, z } = origin
          if (shotTarget(x, y, z, size, 0.4 + size) || floor(x, z) >= y) break
          origin.lerp(tip, 1 / n)
        }
      }
      // Aim in 3D so shots rise toward Swoops and still use normal collision.
      const distance = target ? hypot(target.x - p.x, target.z - p.z) : 0
      const pitch = target
        ? Math.atan2(aimHeight(target) - fx.root.position.y, max(0.01, distance - 0.45))
        : kit.drawTime && !fan && !p.rapid
          ? quickShotPitch(fx.root.position, angle, range)
          : 0
      const direction = new T.Vector3(sin(angle) * cos(pitch), sin(pitch), cos(angle) * cos(pitch))
      fx.root.rotation.set(-pitch, angle, 0, 'YXZ')
      if (critical) {
        effects.perfectRelease(fx.root.position, angle)
        tone(1568, 0.22, 0.055, 2093)
      }
      shots.push({
        owner: p, fx, kit, direction, critical, amount,
        splashRadius: kit.splashRadius ? kit.splashRadius + 0.3 * p.upgrades.agility : 0,
        tracked: target && !offset ? target : null,
        left: target ? hypot(range, aimHeight(target) - fx.root.position.y) : range - extension,
      })
    }
    tone(kit.projectile === 'firebolt' ? 370 : 960, 0.16, 0.06, 135)
  }
  const forward = new T.Vector3(0, 0, 1)
  function updateShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const { owner, fx, kit, direction, tracked, critical, amount } = shots[i]
      const step = min(kit.speed * dt, shots[i].left)
      shots[i].left -= step
      const point = fx.root.position
      if (tracked?.hp) {
        direction.set(tracked.x, aimHeight(tracked), tracked.z).sub(point).normalize()
        fx.root.quaternion.setFromUnitVectors(forward, direction)
      }
      point.addScaledVector(direction, step)
      const { x, y, z } = point
      const size = kit.projectileRadius ?? 0.05
      const reach = kit.projectileRadius ? 0.4 + size : arrowReach
      const victim = shotTarget(x, y, z, size, reach)
      const wall = floor(x, z) >= y
      if (!victim && !wall && shots[i].left > 0) continue
      if (victim || wall) {
        const radius = shots[i].splashRadius
        effects.impact(kit.projectile, {
          x,
          y,
          z,
          radius: radius || 0.4,
          angle: fx.root.rotation.y,
        })
        for (const g of targets()) {
          const splash = radius && hypot(g.x - x, g.z - z) < radius &&
            overlapsHeight(g, y - 0.85, y + 0.85)
          if (g === victim) damage(g, amount, { critical, owner, direction })
          else if (splash) damage(g, kit.splashDamage, { owner, direction: { x: g.x - x, z: g.z - z } })
        }
        tone(170, 0.15, 0.09, 55)
      }
      if (!victim && !wall && fx.fizzle) fx.fizzle()
      else fx.dispose()
      shots.splice(i, 1)
    }
  }

  function step(dt) {
    updateShots(dt)
    for (const t of guards) {
      t.hit = max(0, t.hit - dt)
      t.stun = max(0, t.stun - dt)
      t.freeze = max(0, t.freeze - dt)
      if (t.rise || t.altitude) {
        t.rise -= 25 * dt
        t.altitude = max(0, t.altitude + t.rise * dt)
        if (!t.altitude) t.rise = 0
      }
      if (t.respawn) {
        t.respawn = max(0, t.respawn - dt)
        if (!t.respawn) {
          t.hp = t.maxHp
          t.freeze = 0
          burst(t.x, 1, t.z, 0xafff85)
        }
      }
      t.g.visible = !!(t.hp || t.altitude || t.hit)
      t.g.position.y = 0.2 + t.altitude + t.elevation
      let recoil = t.altitude
        ? -min(0.86, t.altitude * 0.55)
        : -sin(t.hit * 25) * t.hit * 1.6
      let roll = 0
      if (t.enemy) {
        // Resolve the world-space impulse against the current facing, even mid-turn.
        const age = 0.34 - t.hit
        const angle = t.impactAngle - t.g.rotation.y
        const kick = (t.impactPower || 0) * (t.hit / 0.34) ** 2
        const lean = kick * sin(age * 31) * 0.56
        recoil = (t.altitude ? recoil : 0) + (lean ? cos(angle) * lean : 0)
        roll = lean ? -sin(angle) * lean : 0
        const squash = kick * 0.19 * sin(age * 44)
        t.g.scale.set(1 + squash / 2, 1 - squash, 1 + squash / 2)
        if (t.baseMaterial && age >= 0.065) t.center.material = t.baseMaterial
      }
      if (t.hp && t.stun > 0) {
        const elapsed = classes.swordsman.evade.stun - t.stun
        const phase = elapsed * Math.PI * 5
        const wobble = 0.24 * min(1, elapsed / 0.07, t.stun / 0.12)
        // Tip around the feet in local space, leaving facing and collision intact.
        t.g.rotation.set(recoil + wobble * cos(phase), t.g.rotation.y, roll + wobble * sin(phase), 'YXZ')
        const stars = t.stars ??= effects.stunStars(t.g)
        stars.visible = true
        stars.position.y = t.enemy ? t.bodyOffset + t.hitHeight + 0.2 : 2.55
        // Follow the swaying head but keep the orbit level in world space.
        stars.quaternion.copy(t.g.quaternion).invert()
        stars.rotateY(-phase * 0.8)
        stars.scale.setScalar(min(1, elapsed / 0.06, t.stun / 0.1))
      } else {
        if (t.stars) t.stars.visible = false
        t.g.rotation.set(recoil, t.g.rotation.y, roll, t.enemy ? 'YXZ' : 'XYZ')
      }
      t.ice.visible = t.freeze > 0
    }
  }

  const point = new T.Vector3()
  function project(el, x, y, z, camera, offset = 0) {
    point.set(x, y, z).project(camera)
    el.style.left = ((1 + point.x) * document.body.clientWidth) / 2 + offset + 'px'
    el.style.top = ((1 - point.y) * document.body.clientHeight) / 2 + 'px'
  }
  function draw(dt, cam, defeatDt = dt) {
    effects.update(dt, defeatDt)
    drawLocks(dt, cam)
    for (const t of guards) {
      t.bar.hidden = t.hp <= 0 || t.type === 'K'
      if (t.bar.hidden) continue
      if (t.enemy && t.hp === t.maxHp) {
        t.bar.hidden = true
        continue
      }
      project(t.bar, t.x, barHeight(t) + (t.stun ? 1.15 : 0), t.z, cam)
      t.bar.firstChild.style.width = (100 * t.hp) / t.maxHp + '%'
      t.bar.classList.toggle('frozen', t.freeze > 0)
    }
    for (let i = labels.length - 1; i >= 0; i--) {
      const l = labels[i]
      l.age += dt
      if (l.age > 0.87) {
        l.label.remove()
        labels.splice(i, 1)
        continue
      }
      project(
        l.label,
        l.x,
        l.y + 0.3 + 1.32 * Math.sqrt(l.age),
        l.z,
        cam,
        l.side * ((l.target.root ? 48 : 25) + l.age * 36),
      )
      l.label.style.opacity = min(1, (0.87 - l.age) * 3.9)
      const kick = Math.exp(-l.age * 10)
      const scale = 1 + (l.critical ? 0.85 : 0.42) * kick
      const tilt = l.critical ? -9 + 18 * kick : 0
      l.label.style.transform =
        `translate(-50%, -50%) rotate(${tilt}deg) scale(${scale})`
    }
  }
  return {
    cubes, targets, prepare,
    defeat: effects.defeat,
    step,
    draw,
    startCast,
    advanceCast,
    damage,
    dashContact,
    block,
    hurt,
    updateHero,
    advanceRevive,
    stopRevive,
    drawBow,
    aimBow,
    cancelDraw,
    launch,
    endCast,
    endRapid,
  }
}
