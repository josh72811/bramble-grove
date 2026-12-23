// Distances use the same world units as movement. Times are in seconds.
const cooldowns = { specialCD: 8, ultimateCD: 20 }

export const classes = {
  swordsman: {
    name: 'Swordsman',
    hp: 15,
    primary: 'Sword Combo',
    block: 'Hold to guard',
    guard: { radius: 1.2, halfAngle: Math.PI / 4 },
    resource: { name: 'Shield Dash', max: 1, regen: 0.5 },
    evade: { cost: 1, distance: 3, duration: 0.22, stun: 0.8, radius: 0.92 },
    special: 'Titan Smash',
    ultimate: 'Oakbreaker',
    ...cooldowns,
    hits: [1, 1, 2],
    primaryTime: 0.29,
    casts: {
      special: {
        effect: 'smash',
        chargeSpeed: 0.6,
        duration: 1.1,
        chargeUntil: 0.56,
        requiresHold: true,
        cancelCD: 0.6,
        width: 3.4,
        length: 5.8,
        damage: 3,
        launch: 9,
      },
      ultimate: {
        effect: 'oakbreaker',
        duration: 4.8,
        windup: 0.64,
        get chargeUntil() { return this.windup / this.duration },
        cancelCD: 0.6,
        moveSpeed: 4.5,
        turnTime: 0.49,
        turns: 8,
        startAngle: -Math.PI / 2,
        radius: 4,
        offset: 0,
        damage: 3,
        launch: 5,
        finalLaunch: 12,
      },
    },
  },
  archer: {
    name: 'Archer',
    hp: 12,
    primary: 'Quick Shot',
    minDraw: 0.15,
    drawTime: 0.30,
    aimHoldTime: 0.2,
    perfectEnd: 0.38,
    meterTime: 0.5,
    criticalDamage: 3,
    block: 'Dodge Roll',
    resource: { name: 'Stamina', max: 3, regen: 0.5 },
    evade: { cost: 1, distance: 6, duration: 0.35 },
    special: 'Arrow Fan',
    ultimate: 'Rapid Fire',
    ...cooldowns,
    projectile: 'arrow',
    speed: 15,
    range: 12,
    damage: 1,
    primaryTime: 0.39,
    casts: {
      special: {
        effect: 'fan',
        duration: 0.94,
        arrows: 7,
        spread: Math.PI / 5,
        range: 10,
        damage: 3,
      },
      ultimate: {
        effect: 'rapid',
        duration: 5,
        interval: 0.28,
        damage: 1,
      },
    },
  },
  wizard: {
    name: 'Wizard',
    hp: 11,
    primary: 'Firebolt',
    block: 'Blink',
    resource: { name: 'Mana', max: 100, regen: 8 },
    evade: { cost: 25, distance: 4.5, duration: 0.22, instant: true },
    special: 'Frost Nova',
    ultimate: 'Starfall',
    ...cooldowns,
    projectile: 'firebolt',
    speed: 10,
    range: 7.5,
    projectileRadius: 0.34,
    damage: 2,
    splashDamage: 1,
    splashRadius: 1.55,
    primaryTime: 0.54,
    release: 0.25,
    casts: {
      special: {
        cost: 35,
        effect: 'blast',
        duration: 1.12,
        radius: 2.8,
        aimSpeed: 9,
        aimRange: 8,
        damage: 2,
        freeze: 2.5,
      },
      ultimate: {
        cost: 60,
        effect: 'meteor',
        duration: 0.48,
        shots: 7,
        radius: 2.8,
        aimSpeed: 9,
        aimRange: 8,
        damage: 3,
        launch: 10.5,
      },
    },
  },
}
export function drawStage(seconds) {
  const bow = classes.archer
  // Avoid dropping exact frame boundaries to floating-point roundoff.
  const t = Math.round(seconds * 1e6) / 1e6
  if (t < bow.minDraw) return 'drawing'
  if (t < bow.drawTime) return 'ready'
  return t <= bow.perfectEnd ? 'perfect' : 'late'
}

export const primaryRelease = 0.44
export const contact = 0.72

// Animation and collision sampling use the same unwrapped revolution count.
export function spinTurns(area, progress) {
  return Math.min(
    area.turns,
    Math.max(0, (progress * area.duration - area.windup) / area.turnTime),
  )
}

export function castArea(p, spec) {
  const offset = spec.offset ?? 0
  const area = {
    ...spec,
    x: p.x + Math.sin(p.angle) * offset,
    z: p.z + Math.cos(p.angle) * offset,
    y: p.y,
    angle: p.angle,
  }
  if (spec.effect === 'fan') {
    const count = spec.arrows + 2 * (p.upgrades?.agility ?? 0)
    area.angles = Array.from({ length: count }, (_, i) => (i / (count - 1) - 0.5) * spec.spread)
  }
  return area
}
// Vertical span of the attack and the target's current hurtbox, in world units.
export function overlapsHeight(target, bottom, top) {
  const base = (target.elevation ?? 0) + (target.altitude ?? 0) + (target.bodyOffset ?? 0)
  return top >= base && bottom <= base + (target.hitHeight ?? 2.4)
}

export function contains(area, target) {
  if (!overlapsHeight(target, area.y, area.y + 2)) return false
  const dx = target.x - area.x,
    dz = target.z - area.z
  if (area.radius) return Math.hypot(dx, dz) <= area.radius
  const forward = dx * Math.sin(area.angle) + dz * Math.cos(area.angle)
  const side = dx * Math.cos(area.angle) - dz * Math.sin(area.angle)
  return (
    forward >= 0 && forward <= area.length && Math.abs(side) <= area.width / 2
  )
}
