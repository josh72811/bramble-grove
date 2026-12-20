import * as T from 'three'

const { sin, cos, hypot, atan2, PI } = Math
// Radius samples around the shoreline, clockwise from east in map coordinates.
const params = new URLSearchParams(location.search)
export const level = params.has('practice') ? 1 : ({ 2: 2, 3: 3 }[Number(params.get('level'))] || 1)
export const maps = [
  { name: 'Elder Sapling', water: 0x23c8c4, ground: 0x87c83c, moss: 0x629c28 },
  { name: 'Amber Orchard', water: 0x348e9e, ground: 0xe5aa4f, moss: 0xba5e31 },
  { name: 'Frostfall Ridge', water: 0x47629d, ground: 0xb4dcec, moss: 0x6697c4 },
]
export const map = maps[level - 1]
const meadow = [
  0.84, 0.93, 1.18, 1.14, 0.96, 0.88, 0.94, 1.02, 1, 0.99, 1.02, 1.04, 0.91,
  0.93, 1, 1.03, 1.04, 1, 1.02, 1.05, 1.02, 1.06, 1, 0.88, 0.81, 0.94, 1, 1.02,
  1.02, 1.03, 0.98, 0.91,
]
const coast = level === 1 ? meadow : meadow.map((_, i) => {
  const a = i * PI / 16
  return level === 2
    ? 0.99 + 0.15 * cos(4 * a + 0.5) + 0.05 * sin(3 * a)
    : 0.91 - 0.12 * cos(6 * a) - 0.07 * cos(2 * a) + 0.035 * sin(9 * a)
})
const turn = (2 * PI) / coast.length
export function rimPoint(angle, scale = 1) {
  const t = (angle / turn + coast.length) % coast.length
  const i = Math.floor(t)
  const radius =
    scale * T.MathUtils.lerp(coast[i], coast[(i + 1) % coast.length], t - i)
  return { x: 14 * cos(angle) * radius, z: 10.4 * sin(angle) * radius }
}
export function fraction(x, z) {
  const rim = rimPoint(atan2(z / 10.4, x / 14))
  return hypot(x, z) / hypot(rim.x, rim.z)
}

export function buildIsland({
  land,
  scene,
  group,
  ball,
  cone,
  mesh,
  tree,
  rock,
  block,
  wood,
  bark,
}) {
  // One outline drives the grassy top, tapered cliff, player bounds and spawn positions.
  const outline = new T.Shape()
  coast.forEach((_, i) => {
    const { x, z } = rimPoint(i * turn)
    if (!i) outline.moveTo(x, -z)
    else outline.lineTo(x, -z)
  })
  outline.closePath()
  const top = new T.ShapeGeometry(outline).rotateX(-PI / 2)
  mesh(land, top, map.ground, 0, 0, 0)
  function band(y, bottom, a, b, color) {
    const vertices = []
    for (let i = 0; i < coast.length; i++) {
      const p = rimPoint(i * turn),
        q = rimPoint((i + 1) * turn)
      const u = [p.x * a, y, p.z * a],
        v = [q.x * a, y, q.z * a]
      const w = [p.x * b, bottom, p.z * b],
        t = [q.x * b, bottom, q.z * b]
      vertices.push(...u, ...v, ...w, ...w, ...v, ...t)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geometry.computeVertexNormals()
    mesh(land, geometry, color, 0, 0, 0)
  }
  band(0, -0.27, 1, 1.004, map.moss)
  band(-0.27, -0.8, 1.004, 0.99, level === 3 ? 0x96c9ec : 0xaa6436)
  band(-0.8, -1.95, 0.99, 0.94, 0x768985)
  band(-1.95, -3.2, 0.94, 0.79, 0x899696)
  if (level > 1) {
    // Broken stepping-stone paths radiate from the sapling into the approaches.
    const paths = level === 2 ? [0, 8, 16, 24] : [3, 13, 19, 29]
    for (const i of paths) {
      for (let j = 0; j < 8; j++) {
        const a = i * turn + 0.12 * sin(j * 0.8)
        const p = rimPoint(a, 0.18 + j * 0.087)
        const slab = cone(land, level === 2 ? 0xf5c572 : 0x8abddc,
          p.x, 0.003, p.z, 0.53, 0.55, 0.018, 7)
        slab.scale.x = 1.35
        slab.rotation.y = j * 0.61
      }
    }
    const groves = level === 2 ? [2, 5, 11, 14, 18, 19, 22, 26, 28, 30]
      : [1, 6, 10, 15, 17, 20, 21, 24, 27, 31]
    for (const i of groves) {
      const p = rimPoint(i * turn, 0.92)
      tree(p.x, p.z, i < 16 ? 0.46 : 0.79 + 0.12 * sin(i))
    }
    for (const i of level === 2 ? [1, 4, 7, 10, 13, 17, 21, 23, 27, 31]
      : [0, 5, 9, 11, 14, 16, 18, 22, 25, 28, 30]) {
      const p = rimPoint(i * turn, 0.92)
      rock(p.x, p.z, 0.69)
      if (level === 3) {
        for (let j = -1; j <= 1; j++) {
          const crystal = cone(land, j ? 0x65bfed : 0xdafaff, p.x + j * 0.29,
            0.61, p.z, 0, 0.29, j ? 1.45 : 2.4, 5)
          crystal.rotation.z = -j * 0.36
        }
      } else {
        for (let j = 0; j < 3; j++) {
          const x = p.x + 0.48 + j * 0.28, z = p.z + 0.26 * sin(j * 2)
          ball(land, 0xf36b10, x, 0.22, z, 0.26, 0.23, 0.26)
          cone(land, bark, x, 0.47, z, 0.045, 0.063, 0.14)
        }
      }
    }
  } else {
    for (const [i, size] of [
      [17, 0.59],
      [20, 0.78],
      [21, 0.52],
      [23, 0.63],
      [26, 0.75],
      [27, 0.5],
      [30, 0.65],
      [2, 0.54],
      [12, 0.48],
    ]) {
      const p = rimPoint(i * turn, 0.94)
      tree(p.x, p.z, size)
    }
    for (const i of [
      1.5, 2.7, 3, 6.5, 10, 10.35, 13, 14.6, 15, 18, 18.5, 19, 22, 25.5, 29, 30.5,
    ]) {
      const p = rimPoint(i * turn, 0.94)
      rock(p.x, p.z, 0.48 + 0.38 * Math.abs(sin(i * 5)))
    }
    for (const i of [
      1.15, 2.28, 3.35, 6.32, 9.8, 12.48, 14.1, 15.45, 16.65, 18.95, 20.52, 22.7,
      25.95, 27.55, 29.7,
    ]) {
      const p = rimPoint(i * turn, 0.916)
      for (let j = -1; j <= 1; j++) {
        ball(
          land,
          j === 0 ? 0x249344 : 0x65bd36,
          p.x + j * 0.39,
          0.23,
          p.z + 0.15 * cos(i + j),
          0.46,
          j === 0 ? 0.5 : 0.33,
          0.46,
        )
      }
      cone(land, 0xffefbd, p.x, 0.18, p.z + 0.54, 0.085, 0.14, 0.36)
      ball(land, 0xf34221, p.x, 0.38, p.z + 0.54, 0.31, 0.22, 0.31)
      ball(land, 0xffefbd, p.x + 0.07, 0.56, p.z + 0.58, 0.075, 0.038, 0.075)
    }
  }
  block(0, 0, 0.56)
  ball(land, 0x629c28, 0, 0.03, 0, 1.05, 0.14, 0.88)
  ball(land, 0xaa6436, 0, 0.14, 0, 0.72, 0.16, 0.64)
  for (let i = 0; i < 7; i++)
    ball(
      land,
      0xa39f89,
      0.88 * cos(i * 2),
      0.115,
      0.75 * sin(i * 2),
      0.09 + i * 0.009,
      0.09,
      0.12,
    )
  const stem = group(scene, 0, 0.23, 0)
  cone(stem, bark, -0.055, 0.45, 0, 0.079, 0.15, 1, 7).rotation.z = 0.12
  cone(stem, wood, 0.02, 1.06, 0, 0.052, 0.084, 0.49, 7).rotation.z = -0.59
  const leaf = group(stem, 0.14, 1.23, 0)
  const blade = new T.BufferGeometry()
  blade.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, 0, 0.27, 0.36, 0, 0.65, 0.44, 0, 1.05, 0.35, 0, 0.68, -0.08, 0,
        0.32, -0.14, 0, 0.5, 0.16, 0.13,
      ],
      3,
    ),
  )
  blade.setIndex([0, 6, 1, 1, 6, 2, 2, 6, 3, 3, 6, 4, 4, 6, 5, 5, 6, 0])
  blade.computeVertexNormals()
  mesh(
    leaf,
    blade,
    new T.MeshStandardMaterial({
      color: 0x249344,
      side: T.DoubleSide,
      flatShading: true,
    }),
    0,
    0,
    0,
  )
  ball(leaf, 0x65bd36, 0.42, 0.14, 0.116, 0.43, 0.023, 0.025).rotation.z = 0.32
  leaf.rotation.x = -0.5
  return { stem, leaf }
}
