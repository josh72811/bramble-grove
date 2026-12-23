import * as T from 'three'
import { createSwordsman } from './swordsman.js'
import { classes, contact, primaryRelease } from './classes.js'

const { PI, sin } = Math
const { smoothstep: smooth, lerp: mix } = T.MathUtils
const green = 0x137447,
  mint = 0x76e6a1,
  indigo = 0x423486,
  violet = 0x6750c8
const jewel = new T.OctahedronGeometry(1)

export function createHero(root, color, kind = 'swordsman') {
  return createSwordsman(
    root,
    color,
    { archer: makeArcher, wizard: makeWizard }[kind],
  )
}

// Charge and release use the same time markers as the simulation.
function action({ player, swing, progress }) {
  const cast = player.cast
  const release = cast ? contact : (classes[player.kind]?.release ?? primaryRelease)
  const t = player.draw ? release * player.draw.progress : cast?.progress ?? progress
  const active = !!cast || swing || !!player.draw
  const weight = active
    ? smooth(t, 0, release * 0.64) * (1 - smooth(t, release + 0.06, 1))
    : 0
  const pull = active
    ? smooth(t, 0, release) * (1 - smooth(t, release, release + 0.12))
    : 0
  return {
    weight,
    pull,
    t,
    release,
    ultimate: cast?.type === 'ultimate',
  }
}

// Maintain item orientation in body space while keeping the pivot in the grip.
function grip(torso, arm, elbow, item) {
  const angle = new T.Euler(),
    target = new T.Quaternion()
  return (x, y, z) => {
    target.setFromEuler(angle.set(x, y, z, 'YXZ'))
    item.quaternion
      .copy(torso.quaternion)
      .multiply(arm.quaternion)
      .multiply(elbow.quaternion)
      .invert()
      .multiply(target)
  }
}

function makeArcher(rig) {
  const {
    torso,
    head,
    arms,
    hands,
    elbows,
    helpers: {
      joint,
      oval,
      band,
      box,
      part,
      sweep,
      gold,
      cream,
      hide,
      metal,
      leather,
    },
  } = rig
  band(torso, green, 0, 0.309, 0, 0.396, 0.323, 0.348, 0.836)
  band(torso, 0x15432e, 0, 0.174, 0, 0.35, 0.34, 0.05, 0.86)
  box(torso, leather, 0, 0.338, 0.308, 0.086, 0.39, 0.04).rotation.z = -0.72
  // Leaf-lined cowl, swept plume, shoulder cape and a fletched quiver.
  oval(head, 0x106043, 0, 0.18, -0.26, 0.707, 0.712, 0.553)
  oval(head, green, 0, 0.522, 0.027, 0.581, 0.296, 0.397)
  for (const s of [-1, 1]) {
    sweep(
      head,
      green,
      [
        [0, 0.57, 0.34],
        [s * 0.37, 0.49, 0.3],
        [s * 0.566, 0.24, 0.18],
        [s * 0.52, -0.246, 0.11],
      ],
      [0.12, 0.16, 0.153, 0.092],
    )
    oval(arms[s < 0 ? 0 : 1], green, 0, 0.02, 0, 0.201, 0.158, 0.218)
  }
  sweep(
    head,
    mint,
    [
      [-0.38, 0.485, 0.176],
      [-0.66, 0.766, 0.032],
      [-0.96, 0.81, -0.26],
    ],
    [0.047, 0.115, 0.001],
  )
  oval(head, gold, -0.5, 0.544, 0.188, 0.083)
  const quiver = joint(torso, 0.29, 0.42, -0.37)
  quiver.rotation.z = -0.48
  band(quiver, hide, 0, 0, 0, 0.153, 0.111, 0.854)
  band(quiver, gold, 0, 0.39, 0, 0.162, 0.16, 0.08)
  for (let i = -1; i <= 1; i++) {
    const shaft = joint(quiver, i * 0.089, 0.54, i * 0.047)
    shaft.rotation.z = -i * 0.14
    band(shaft, leather, 0, 0, 0, 0.02, 0.02, 0.42)
    box(shaft, mint, 0, 0.173, 0, 0.073, 0.184, 0.05)
  }
  const bow = joint(hands[1], 0, -0.49, 0.13)
  const orient = grip(torso, arms[1], elbows[1], bow)
  const strings = []
  band(bow, hide, 0, 0, 0, 0.052, 0.052, 0.38)
  for (const s of [-1, 1]) {
    sweep(
      bow,
      0xb75f21,
      [
        [0, s * 0.13, 0],
        [0, s * 0.47, 0.03],
        [0, s * 0.78, -0.14],
        [0, s * 0.98, -0.26],
      ],
      [0.071, 0.061, 0.046, 0.023],
    )
    band(bow, gold, 0, s * 0.2, 0, 0.076, 0.076, 0.094)
    oval(bow, gold, 0, s * 0.98, -0.26, 0.044)
    oval(bow, green, 0, s * 0.38, 0.079, 0.062, 0.136, 0.05)
    const string = joint(bow)
    box(string, cream, 0, 0, 0, 0.02, 1, 0.02, 0)
    strings.push(string)
  }
  const arrow = joint(bow)
  box(arrow, leather, 0, 0, 0.522, 0.033, 0.033, 1.045, 0)
  part(arrow, jewel, mint, 0, 0, 1.09, metal).scale.set(0.082, 0.08, 0.17)
  box(arrow, cream, 0, 0, 0.094, 0.026, 0.082, 0.18)
  return (state) => {
    const { player } = state
    if (player.downed) {
      arrow.visible = false
      bow.scale.setScalar(1)
      orient(0, -1.35 * smooth(player.fall, 0.24, 0.77), -0.23)
      return
    }
    const { weight, pull, t, release } = action(state)
    const elevation = (player.draw?.pitch ?? 0) * weight
    head.rotation.x -= elevation * 0.4
    torso.rotation.y -= 0.61 * weight
    arms[1].rotation.set(mix(-0.61, -1.43, weight) - elevation * 0.65, 0.12, 0.16)
    elbows[1].rotation.x = mix(-0.63, -0.22, weight)
    arms[0].rotation.set(
      -0.26 - 0.88 * weight,
      0.42 * weight,
      -0.38 + 0.46 * weight,
    )
    elbows[0].rotation.x = -0.47 - 1.12 * pull
    const roll = player.evade?.progress ?? 0
    const tuck = smooth(roll, 0, 0.23) * (1 - smooth(roll, 0.69, 1))
    const plant = smooth(roll, 0.69, 0.85) * (1 - smooth(roll, 0.85, 1))
    const turn = smooth(roll, 0.015, 0.92)
    const angle = 2 * PI * turn
    const { body, legs, knees, ankles } = rig

    // Roll over one shoulder around the tucked torso, then step out low.
    const pivot = 1.08, forward = 0.4 * tuck
    body.rotation.set(angle, 0, -0.29 * tuck, 'ZXY')
    body.position.y += pivot * (1 - Math.cos(angle)) + forward * sin(angle)
      + 0.16 * tuck - 0.18 * plant
    body.position.z -= pivot * sin(angle) + forward * Math.cos(angle)
    torso.rotation.x += 0.78 * tuck + 0.37 * plant
    torso.rotation.y -= 0.33 * tuck
    head.rotation.x = mix(head.rotation.x, 0.52, tuck)
    for (let i = 0; i < 2; i++) {
      const lead = i ? 1 : -1
      legs[i].rotation.x = mix(legs[i].rotation.x, -1.93 + lead * 0.23, tuck)
      legs[i].rotation.x += (lead * 0.65 - 0.48) * plant
      knees[i].rotation.x = mix(knees[i].rotation.x, 2.38, tuck) + 0.46 * plant
      ankles[i].rotation.x = mix(ankles[i].rotation.x, -0.57, tuck)
      arms[i].rotation.x = mix(arms[i].rotation.x, i ? -0.39 : -1.18, tuck)
      elbows[i].rotation.x = mix(elbows[i].rotation.x, i ? -1.19 : -1.53, tuck)
    }
    // Fold the bow flat across the body to keep the tips off the ground.
    orient(
      -0.22 * (1 - weight) - 0.32 * tuck - elevation,
      0.55 * (1 - weight) - 0.46 * tuck,
      -0.42 * (1 - weight) - 0.12 * weight - 1.13 * tuck,
    )
    bow.scale.setScalar(1 - 0.17 * tuck)
    arrow.visible = (player.draw || t < release) && weight > 0.08
    arrow.position.z = -0.26 - 0.51 * pull
    strings.forEach((str, i) => {
      str.position.set(0, (i ? 1 : -1) * 0.49, -0.26 - 0.255 * pull)
      str.rotation.x = (i ? 1 : -1) * Math.atan2(0.51 * pull, 0.98)
      str.scale.y = Math.hypot(0.98, 0.51 * pull)
    })
  }
}
function makeWizard(rig) {
  const {
    torso,
    head,
    arms,
    hands,
    elbows,
    helpers: { joint, oval, band, part, sweep, gold, hide, metal },
  } = rig
  band(torso, indigo, 0, 0.28, 0, 0.406, 0.341, 0.399, 0.84)
  band(torso, violet, 0, -0.052, 0, 0.34, 0.457, 0.31, 0.86)
  band(torso, gold, 0, -0.197, 0, 0.46, 0.461, 0.032, 0.86)
  for (const s of [-1, 1])
    oval(arms[s < 0 ? 0 : 1], indigo, 0, -0.017, 0, 0.192, 0.191, 0.204)
  const hat = joint(head, 0, 0.348, -0.039)
  hat.rotation.z = -0.098
  hat.rotation.x = -0.18
  oval(hat, indigo, 0, 0, 0, 0.891, 0.112, 0.816)
  part(
    hat,
    new T.TorusGeometry(0.885, 0.018, 8, 56).rotateX(Math.PI / 2),
    gold,
    0,
    0,
    0,
    metal,
  ).scale.z = 0.916
  band(hat, violet, 0, 0.281, 0, 0.323, 0.663, 0.63)
  band(hat, 0x342153, 0, 0.175, 0, 0.571, 0.629, 0.144)
  band(hat, gold, 0, 0.224, 0, 0.566, 0.583, 0.035)
  sweep(
    hat,
    violet,
    [
      [0, 0.461, 0],
      [-0.035, 0.729, 0],
      [-0.3, 0.986, -0.09],
      [-0.675, 0.885, -0.13],
    ],
    [0.371, 0.238, 0.142, 0.009],
  )
  oval(hat, gold, -0.67, 0.874, -0.13, 0.081)
  part(hat, jewel, gold, 0, 0.18, 0.609, metal).scale.set(0.163, 0.218, 0.075)
  part(hat, jewel, 0x67f7ff, 0, 0.18, 0.663).scale.set(0.102, 0.137, 0.05)
  const staff = joint(hands[0], 0, -0.495, 0.13)
  const orient = grip(torso, arms[0], elbows[0], staff)
  band(staff, hide, 0, 0.21, 0, 0.061, 0.044, 1.72)
  for (const y of [-0.62, 0.25, 0.88, 1.04])
    band(staff, gold, 0, y, 0, 0.088, 0.082, 0.085)
  for (const s of [-1, 1]) {
    sweep(
      staff,
      gold,
      [
        [0, 0.958, 0],
        [s * 0.236, 1.18, 0],
        [s * 0.239, 1.39, 0],
        [s * 0.17, 1.541, 0],
      ],
      [0.089, 0.056, 0.046, 0.005],
    )
  }
  const crystal = joint(staff, 0, 1.32, 0)
  crystal.name = 'Staff crystal'
  part(crystal, jewel, 0x5bdeff, 0, 0, 0).scale.set(0.162, 0.275, 0.16)
  const forearm = staff.position.clone().add(hands[0].position)
  const shoulder = arms[0].position.clone()
  const reach = new T.Vector3()
  return (state) => {
    const { weight, pull, ultimate, t, release } = action(state)
    const { time, player } = state
    arms[0].position.copy(shoulder)
    const appear = player.evade ? smooth(player.evade.progress, 0, 0.94) : 1
    rig.body.scale.set(0.04 + 0.96 * appear, 1.3 - 0.3 * appear, 0.04 + 0.96 * appear)
    if (player.downed) {
      orient(0, 0, 0.25)
      return
    }
    if (state.swing && !player.cast) {
      // Lead with the elbow, let the staff catch up, then settle the wrist last.
      const lift = smooth(t, 0, release * 0.68) * (1 - smooth(t, release + 0.08, 0.94))
      const extend = smooth(t, 0, release) * (1 - smooth(t, release + 0.055, 0.87))
      const flick = smooth(t, release * 0.16, release) * (1 - smooth(t, release + 0.13, 1))
      const follow = smooth(t, release + 0.035, 0.39) * (1 - smooth(t, 0.39, 0.68))
      torso.rotation.x = mix(torso.rotation.x, 0.12 * extend + 0.06 * follow, lift)
      torso.rotation.y *= 1 - lift
      torso.rotation.z *= 1 - lift
      head.rotation.y *= 1 - lift
      head.rotation.x -= 0.08 * extend
      rig.body.position.x *= 1 - lift
      // Reach forward over the robe without rotating the chest away from aim.
      arms[0].position.x += 0.065 * extend
      arms[0].position.z += 0.11 * extend
      // Keep the elbow loose and compensate for the forward lean at contact.
      elbows[0].rotation.x = -0.51 - 0.7 * (lift - extend) - 0.14 * extend
      reach.copy(forearm).applyQuaternion(elbows[0].quaternion).add(elbows[0].position)
      const pitch = Math.atan2(reach.y, reach.z)
      const yaw = Math.asin(-arms[0].position.x / reach.length())
      arms[0].rotation.set(mix(-0.32, pitch, lift) - 0.12 * (lift - extend) + 0.12 * follow,
        yaw * extend, -0.37 * (1 - lift), 'YXZ')
      arms[1].rotation.x += 0.34 * extend
      arms[1].rotation.z += 0.27 * lift
      elbows[1].rotation.x -= 0.32 * lift
      orient(mix(0.16, PI / 2, flick) + 0.1 * follow, 0.17 * (1 - lift), 0.23 * (1 - lift))
      crystal.rotation.y = time * 2.6 + flick * PI
      crystal.position.y = 1.31 + 0.045 * sin(4 * time) * (1 - lift)
      crystal.scale.setScalar(1 + 0.32 * lift * (1 - flick))
      return
    }
    const castForward = weight - pull
    arms[0].rotation.x = -0.32 - 0.65 * weight - 0.47 * castForward
    arms[0].rotation.z = -0.37 - 0.33 * pull
    elbows[0].rotation.x = -0.51 - 0.41 * pull
    arms[1].rotation.x -= weight * (ultimate ? 1.87 : 0.74)
    arms[1].rotation.z += weight * 0.33
    torso.rotation.y += 0.42 * weight
    orient(0.16 - 0.52 * pull + 1.17 * castForward, 0.17, 0.23 + 0.06 * pull)
    crystal.rotation.y = time * 2.6 + pull * PI
    crystal.position.y = 1.31 + 0.045 * sin(4 * time)
    crystal.scale.setScalar(1 + pull * 0.8)
  }
}
