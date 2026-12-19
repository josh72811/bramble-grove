import * as T from 'three'

const { sin, cos, hypot, atan2, PI } = Math
// Radius samples around the shoreline, clockwise from east in map coordinates.
const coast = [
  0.84, 0.93, 1.18, 1.14, 0.96, 0.88, 0.94, 1.02, 1, 0.99, 1.02, 1.04, 0.91,
  0.93, 1, 1.03, 1.04, 1, 1.02, 1.05, 1.02, 1.06, 1, 0.88, 0.81, 0.94, 1, 1.02,
  1.02, 1.03, 0.98, 0.91,
]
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
  mesh(land, top, 0x87c83c, 0, 0, 0)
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
  band(0, -0.27, 1, 1.004, 0x629c28)
  band(-0.27, -0.8, 1.004, 0.99, 0xaa6436)
  band(-0.8, -1.95, 0.99, 0.94, 0x768985)
  band(-1.95, -3.2, 0.94, 0.79, 0x899696)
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
