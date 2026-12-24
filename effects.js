import * as T from 'three'
import { mergeGeometries } from './node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'

const { sin, cos, sqrt, PI } = Math
const { clamp, smoothstep } = T.MathUtils
const palettes = {
  smash: [0xd54b10, 0xffbe29, 0xfff9a9],
  oakbreaker: [0xba431a, 0xffb727, 0xffffba],
  arrow: [0x146645, 0x53f6a9, 0xffef9e],
  firebolt: [0xcc3018, 0xff8c12, 0xffff9a],
  blast: [0x2349b8, 0x55d9ff, 0xeaffff],
  meteor: [0xa42738, 0xff741d, 0xfff89a],
}

// Shared geometry for Quick Shot, Arrow Fan and Rapid Fire.
// The origin is the tip and the shaft lies along local -Z.
function makeArrow() {
  const parts = []
  function part(geo, tint) {
    const color = new T.Color(tint)
    const rgb = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i)
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    parts.push(geo)
  }
  part(
    new T.CylinderGeometry(0.035, 0.035, 0.93, 6)
      .rotateX(PI / 2)
      .translate(0, 0, -0.64),
    0x713522,
  )
  part(
    new T.ConeGeometry(0.118, 0.29, 5).rotateX(PI / 2).translate(0, 0, -0.145),
    0xedfffa,
  )
  for (const side of [-1, 1]) {
    part(
      new T.BoxGeometry(0.078, 0.045, 0.29)
        .rotateY(-side * 0.35)
        .translate(side * 0.074, 0, -0.998),
      0x00b58a,
    )
  }
  part(new T.BoxGeometry(0.09, 0.09, 0.09).translate(0, 0, -0.82), 0xffc34a)
  return mergeGeometries(parts)
}

// Charge indicators and impacts share a footprint. The player sees the
// complete hit area immediately and the bright band fills up to release.
function floorMark(kind, area, impact, root, plane) {
  const lane = kind === 'smash'
  const width = lane ? area.width : 2 * area.radius
  const length = lane ? area.length : 2 * area.radius
  const [ink, fill, rim] = palettes[kind]
  const uniforms = {
    ink: { value: new T.Color(ink) },
    fill: { value: new T.Color(fill) },
    rim: { value: new T.Color(rim) },
    size: { value: new T.Vector2(width, length) },
    t: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    defines: {
      LANE: lane,
      SMASH: kind === 'smash',
      IMPACT: impact,
      FISSURES: kind === 'meteor',
      POINTS: kind === 'blast' ? 6 : kind === 'meteor' ? 5 : 8,
    },
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform float t;
      uniform vec2 size;
      uniform vec3 ink,fill,rim;
      float line(float d, float w) {return 1. - smoothstep(w, w+0.024, abs(d));}
      float hash(float n){return fract(sin(n*63.25)*43758.54);}
      float noise(float x){return mix(hash(floor(x)), hash(floor(x)+1.),fract(x));}
      void main(){
        vec2 p=(st-.5)*size;
        vec2 edge=(.5-abs(st-.5))*size;
        float r=length(p);
        float a=atan(p.y,p.x+0.000001);
        #ifdef LANE
          float border=min(edge.x,edge.y);
          float dist=st.y;
          float extent=size.y;
        #else
          float extent=size.x*.5;
          float dist=r/extent;
          float border=extent-r;
        #endif
        if (border<0.) discard;
        #ifdef IMPACT
          #ifdef SMASH
            // One tapered ink stroke with a bright core and two curved echoes.
            float u=st.y;
            float x=abs(p.x);
            float life=1.-smoothstep(.18,.98,t);
            float reach=1.-smoothstep(.0,.08,u-smoothstep(0.,.22,t));
            float taper=sin(3.14159*u);
            float stroke=(.06+.39*taper)*(1.-.8*t);
            float body=1.-smoothstep(stroke,stroke+.035,x);
            float core=1.-smoothstep(stroke*.47,stroke*.47+.03,x);
            float echo=line(x-stroke-(.12+t*.95)*taper,.045*taper)*taper;
            vec3 color=mix(ink,fill,body);
            color=mix(color,rim,max(core,echo));
            float alpha=life*reach*max(body,echo);
          #else
          float front=1. - pow(1.-smoothstep(0.,.52,t),2.);
          float d=(dist-front)*extent;
          float band=1.-smoothstep(.0,.36,abs(d));
          float glow=1.-smoothstep(.0,.95,abs(d));
          float fade=1.-smoothstep(.18,.74,t);
          vec3 color=mix(fill,rim,band);
          float alpha=(.21+.38*glow+.41*band)*fade;
          #ifdef FISSURES
            float sector=a*1.91;
            float crack=abs(fract(sector+.28*noise(r*4.+floor(sector)*13.))-.5)*r*.48;
            float dark=line(crack,.081*(1.-dist*.74));
            float hot=line(crack,.033*(1.-dist*.72));
            float opened=dark*(1.-smoothstep(.72,1.,t))*step(dist,front);
            color=mix(color,mix(vec3(.165,.046,.013),rim,hot*(1.-t)),opened);
            alpha=max(alpha,opened);
          #endif
          #endif
        #else
          #ifdef SMASH
          float charged=smoothstep(-.015,.015,t-dist);
          float crest=line((dist-t)*extent,.034);
          float rail=line(border-.066,.027);
          float bright=max(crest,rail);
          vec3 color=mix(ink,fill,.18+.43*charged);
          color=mix(color,rim,bright);
          float alpha=max(.21+.2*charged,bright);
          if(border<.032){color=ink;alpha=.95;}
          #else
          float sweep=line((dist-t)*extent,.034);
          float pulse=.5+.5*sin(t*21.);
          float accent=line(border-.064,.027);
          float detail;
          #ifdef LANE
            float v=abs(fract(st.y*3. + .18 + abs(p.x)*.24)-.5);
            detail=line(v,.013)*(1.-smoothstep(.65,.91,abs(st.x-.5)*2.));
            detail=max(detail,line(edge.x-.17,.016)*step(.64,fract(st.y*10.)));
          #else
            float spokes=abs(fract(a*float(POINTS)/6.2831853 + .5)-.5);
            detail=line(border-.24,.013)*step(.12,spokes);
            float diamond=abs(border-.27)+spokes*.9;
            detail=max(detail,line(diamond-.17,.024));
            float spoke=abs(sin(a*float(POINTS)*.5))*r;
            float tip=.72-.43*min(1.,spokes*3.1);
            detail=max(detail,line(spoke,.022)*(1.-smoothstep(.44,.69,r)));
            detail=max(detail,line(r-tip,.031));
          #endif
          float lit=max(sweep,max(accent,detail*.82));
          vec3 color=mix(ink,fill,.36*step(dist,t)+.11*pulse);
          color=mix(color,rim,lit);
          float alpha=max(.26+.25*step(dist,t),max(lit,line(border,.119)*.9));
        #endif
        #endif
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  })
  const mark = new T.Mesh(plane, material)
  mark.rotation.x = PI / 2
  mark.position.set(0, 0.055, lane ? length / 2 : 0)
  mark.scale.set(width, length, 1)
  mark.renderOrder = 3
  root.add(mark)
  return (t) => {
    uniforms.t.value = t
  }
}

// Shared white-hot glint with a soft amber halo.
function sparkTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.translate(64, 64)
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 64)
  glow.addColorStop(0, '#ffffff')
  glow.addColorStop(0.15, '#fff6a9')
  glow.addColorStop(0.38, '#ffb11d9a')
  glow.addColorStop(1, '#ff790000')
  ctx.fillStyle = glow
  ctx.fillRect(-64, -64, 128, 128)
  ctx.fillStyle = '#ffffe9'
  ctx.beginPath()
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? 9 : i % 4 ? 29 : 58
    ctx.lineTo(r * cos(i * PI / 8), r * sin(i * PI / 8))
  }
  ctx.fill()
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function starTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.translate(48, 48)
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? 21 : 43
    ctx.lineTo(sin(i * PI / 5) * radius, -cos(i * PI / 5) * radius)
  }
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#8a430b'
  ctx.lineWidth = 9
  ctx.stroke()
  const gold = ctx.createLinearGradient(0, -34, 0, 32)
  gold.addColorStop(0, '#fffde2')
  gold.addColorStop(0.45, '#ffed48')
  gold.addColorStop(1, '#ff9d09')
  ctx.fillStyle = gold
  ctx.fill()
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

export function createEffects(scene) {
  const sparkMap = sparkTexture()
  const starMaterial = new T.SpriteMaterial({ map: starTexture(), depthWrite: false })
  const streak = new T.RingGeometry(0.64, 0.68, 24, 1, 0.25, 1.23).rotateX(-PI / 2)
  const streakMaterial = new T.MeshBasicMaterial({
    color: 0xffdf51, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide,
  })

  function stunStars(parent) {
    const orbit = new T.Group()
    orbit.name = 'Stun stars'
    for (let i = 0; i < 3; i++) {
      const angle = i * 2 * PI / 3
      const star = new T.Sprite(starMaterial)
      star.position.set(0.66 * cos(angle), 0, -0.66 * sin(angle))
      star.scale.setScalar(0.52)
      const trail = new T.Mesh(streak, streakMaterial)
      trail.rotation.y = angle
      orbit.add(star, trail)
    }
    parent.add(orbit)
    return orbit
  }
  const plane = new T.PlaneGeometry(1, 1)
  const arrow = makeArrow()
  const crystal = new T.OctahedronGeometry(1)
  const chunk = new T.DodecahedronGeometry(1)
  const cone = new T.ConeGeometry(1, 1, 10).rotateX(-PI / 2)
  const spinRing = new T.TorusGeometry(1, 0.007, 6, 96)
  const ring = new T.TorusGeometry(1, 0.05, 5, 48)
  const active = new Set()
  // Templates belong to the renderer. Effects own only their instance buffers
  // and materials, so one player's cleanup never frees another's geometry.
  function effect({ x = 0, y = 0, z = 0, angle = 0 } = {}) {
    const root = new T.Group()
    root.position.set(x, y, z)
    root.rotation.y = angle
    scene.add(root)
    function dispose() {
      if (!root.parent && !root.children.length) return
      root.removeFromParent()
      root.traverse((o) => {
        if (o.isInstancedMesh) o.dispose()
        o.material?.dispose()
      })
      root.clear()
      active.delete(instance)
    }
    const instance = { root, dispose }
    return instance
  }
  function animate(instance, duration, tick) {
    let age = 0
    instance.tick = (dt) => {
      age += dt
      if (age >= duration) instance.dispose()
      else tick(duration === Infinity ? age : age / duration)
    }
    active.add(instance)
    tick(0)
    return instance
  }
  function arrowGuide() {
    const instance = effect()
    const { root } = instance
    root.name = 'Arrow path'
    const path = new T.Mesh(plane, new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { distanceToHit: { value: 0 }, charge: { value: 0 } },
      vertexShader: `
        varying vec2 st;
        void main() {
          st = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 st;
        uniform float distanceToHit, charge;
        void main() {
          float x = abs(st.x - .5);
          float dash = fract(st.y * distanceToHit * 2.1);
          if (dash > .74) discard;
          vec3 ink = vec3(.035, .19, .16);
          vec3 fill = charge >= 1. ? vec3(1., .92, .35) : vec3(.51, 1., .88);
          float core = 1. - smoothstep(.23, .34, x);
          gl_FragColor = vec4(mix(ink, fill, core), .74 + .26 * charge);
        }`,
    }))
    path.rotation.x = PI / 2
    root.add(path)
    const tip = glow(root, ring, 0x72ffdf, 0.95)
    tip.rotation.x = PI / 2
    return {
      dispose: instance.dispose,
      set(origin, angle, length, charge, pitch) {
        root.position.copy(origin)
        root.rotation.set(-pitch, angle, 0, 'YXZ')
        path.position.z = length / 2
        path.scale.set(0.105, length, 1)
        path.material.uniforms.distanceToHit.value = length
        path.material.uniforms.charge.value = charge
        tip.position.z = length
        tip.material.color.setHex(charge === 1 ? 0xffdc41 : 0x72ffdf)
        tip.scale.set(0.22, 0.22, 1)
      },
    }
  }

  function goldSparks(target, heavy) {
    const height = target.body ? 0.85 + target.body.position.y : 1.24
    const instance = effect({
      x: target.x, y: height + target.altitude + target.elevation, z: target.z,
    })
    const { root } = instance
    root.name = 'Gold sparks'
    root.scale.setScalar(heavy ? 1.32 : 1)
    const flash = new T.Sprite(new T.SpriteMaterial({
      map: sparkMap,
      rotation: Math.random() * PI,
      depthTest: false,
      depthWrite: false,
    }))
    flash.renderOrder = 101
    root.add(flash)
    const bits = Array.from({ length: heavy ? 17 : 11 }, (_, i) => {
      const angle = (i % 4 === 0 ? PI : 0) + Math.random() * 1.75 - 0.19
      return {
        angle,
        reach: 0.75 + Math.random() * 1.1,
        chip: i % 3 === 1,
        tint: new T.Color([0xffac14, 0xffdf44, 0xfff7b8][i % 3]),
      }
    })
    const draw = instances(root, crystal, bits.length, new T.MeshBasicMaterial({
      transparent: true, depthWrite: false, depthTest: false,
    }))
    animate(instance, heavy ? 0.32 : 0.25, (t) => {
      const fade = 1 - smoothstep(t, 0.18, 1)
      flash.scale.setScalar(1.65 * (1 - smoothstep(t, 0.04, 0.66)))
      flash.material.opacity = 1 - smoothstep(t, 0.14, 0.64)
      draw((o, i, mesh) => {
        const { angle, reach, chip, tint } = bits[i]
        if (!t) {
          mesh.renderOrder = 100
          mesh.setColorAt(i, tint)
        }
        const d = reach * (1 - (1 - t) ** 3)
        o.position.set(cos(angle) * d, sin(angle) * d - 0.46 * t * t, 0)
        o.rotation.z = chip ? t * 4 + angle : angle - t * 0.24
        const w = (chip ? 0.062 : 0.033) * fade
        o.scale.set((chip ? 0.116 : reach * 0.27) * fade, w, w)
      })
    })
  }
  function glow(parent, geometry, color, opacity = 1) {
    const o = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        color,
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity === 1,
      }),
    )
    parent.add(o)
    return o
  }
  function instances(root, geometry, count, material) {
    const mesh = new T.InstancedMesh(geometry, material, count)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(mesh)
    const stamp = new T.Object3D()
    return (draw) => {
      for (let i = 0; i < count; i++) {
        draw(stamp, i, mesh)
        stamp.updateMatrix()
        mesh.setMatrixAt(i, stamp.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  function defeat(e) {
    const king = e.type === 'K', heavy = king || e.type === 'B'
    const flyer = e.type === 'F', jumper = e.type === 'J'
    const frozen = king || e.freeze > 0
    const angle = e.impactAngle ?? e.g.rotation.y + PI
    const start = e.center.getWorldPosition(new T.Vector3())
    const instance = effect(start)
    const { root } = instance
    root.name = 'Enemy defeat'
    instance.defeat = true

    // Pivot around the torso, leaving warnings, stun stars and hitboxes behind.
    const pivot = new T.Group()
    root.add(pivot)
    const pose = new T.Group()
    pose.position.copy(e.g.position).sub(start)
    pose.quaternion.copy(e.g.quaternion)
    pivot.add(pose)
    pose.add(e.body)
    if (e.shield) e.shield.visible = false
    const axis = new T.Vector3(cos(angle), 0, -sin(angle))
    const distance = king ? 0.35 : heavy ? 0.65 : flyer ? 1.55 : 1.12
    const lift = e.rise > 0 ? 1.65 : jumper ? 1.32 : heavy ? 0.44 : 0.86
    const drop = flyer ? Math.min(1.6, start.y * 0.65) : heavy ? start.y * 0.42 : 0.18
    const palette = (frozen ? [0x71dfff, 0xeaffff, 0x468aff] :
      [0xbb74ff, 0x743acf, 0xffcf55]).map(c => new T.Color(c))
    const draw = instances(root, crystal, king ? 32 : heavy ? 18 : 10, new T.MeshBasicMaterial())
    // Enemy materials are shared with living enemies. Only dispose the shards.
    const dispose = instance.dispose
    instance.dispose = () => {
      pivot.removeFromParent()
      dispose()
    }
    animate(instance, king ? 0.76 : heavy ? 0.64 : 0.54, t => {
      const u = Math.min(1, t / 0.63)
      const travel = distance * u * (1.5 - 0.5 * u)
      root.position.set(start.x + sin(angle) * travel,
        start.y + 4 * lift * u * (1 - u) - drop * u * u, start.z + cos(angle) * travel)
      if (e.baseMaterial && t > 0.1) e.center.material = e.baseMaterial
      const turn = king ? 0.45 : heavy ? 1.15 : flyer ? 4.8 : jumper ? 5.4 : 3.1
      pivot.quaternion.setFromAxisAngle(axis, turn * u)
      if (flyer) pivot.rotateZ(3 * u)
      const size = 1 - smoothstep(t, 0.46, 0.67)
      const squash = 0.25 * sin(PI * smoothstep(t, 0, 0.2))
      pivot.scale.set(size * (1 + squash), size * (1 - squash), size * (1 + squash))
      pivot.visible = size > 0

      const f = smoothstep(t, 0.5, 1)
      draw((o, i, mesh) => {
        if (!t) mesh.setColorAt(i, palette[i % palette.length])
        const a = i * 2.4 + angle
        const radius = (king ? 2.8 : heavy ? 1.7 : 1.1) * (0.6 + i % 4 * 0.15) * f * (2 - f)
        o.position.set(cos(a) * radius, (1.4 + i % 3 * 0.48) * f - 1.8 * f * f, sin(a) * radius)
        o.rotation.set(a + f * 6, i, a - f * 4)
        const w = (heavy ? 0.16 : 0.105) * sin(PI * Math.sqrt(f))
        o.scale.set(w * 1.9, w, w)
      })
    })
  }

  function perfectRelease(point, angle) {
    const instance = effect({ x: point.x, y: point.y, z: point.z, angle })
    const { root } = instance
    root.name = 'Perfect release'
    const pulse = glow(root, ring, 0xffdf52, 0.92)
    const flash = new T.Sprite(new T.SpriteMaterial({
      map: sparkMap, depthTest: false, depthWrite: false,
    }))
    flash.renderOrder = 101
    root.add(flash)
    animate(instance, 0.26, t => {
      const expand = 1 - (1 - t) ** 3
      pulse.scale.setScalar(0.18 + expand * 0.76)
      pulse.position.z = expand * 0.44
      pulse.material.opacity = 1 - smoothstep(t, 0.18, 1)
      flash.material.rotation = t * 0.9
      flash.scale.setScalar(1.95 * (1 - smoothstep(t, 0.1, 0.9)))
    })
  }

  function projectile(kind, fireRadius, critical = false) {
    const instance = effect()
    const { root } = instance
    const [, accent, bright] = palettes[kind]
    const fire = kind === 'firebolt'
    if (!fire) {
      const shaft = new T.Mesh(
        arrow,
        new T.MeshStandardMaterial({ vertexColors: true }),
      )
      root.name = 'Arrow'
      root.add(shaft)
    } else {
      root.name = 'Firebolt'
      const core = glow(root, chunk, bright)
      core.scale.setScalar(fireRadius * 0.72)
      const shell = glow(root, chunk, accent, 0.59)
      shell.scale.setScalar(fireRadius)
      const hot = core.material.color.clone()
      // Expired shots leave a shrinking ember with no further collision.
      instance.fizzle = () => animate(instance, 0.16, (t) => {
        root.scale.setScalar(1 - smoothstep(t, 0, 1))
        core.material.color.lerpColors(hot, shell.material.color, t)
        shell.material.opacity = 0.59 * (1 - t)
        tail.material.opacity = 0.54 * (1 - smoothstep(t, 0, 0.48))
      })
    }
    const tail = glow(root, cone, critical ? 0xffce25 : accent, critical ? 0.92 : 0.54)
    const radius = fire ? fireRadius * 0.88 : critical ? 0.115 : 0.049
    return animate(instance, Infinity, (age) => {
      const length = 1.7 + 0.13 * sin(age * 37)
      tail.scale.set(radius, radius, length)
      tail.position.z = (fire ? 0 : -0.2) - length * 0.5
      if (fire) root.children[1].rotation.set(age * 6, age * 3, age * 9)
    })
  }

  function fallingStar(root, radius) {
    const star = new T.Group()
    root.add(star)
    const heart = glow(star, chunk, 0xfff9b5)
    const fire = glow(star, chunk, 0xff7f15, 0.34)
    fire.scale.setScalar(1.22)
    const tail = glow(star, cone, 0xff8026, 0.61)
    tail.rotation.x = PI / 2
    tail.position.y = 2.45
    tail.scale.set(1.12, 1.12, 5)
    const stream = instances(
      star,
      crystal,
      16,
      new T.MeshBasicMaterial({ color: 0xffdd55 }),
    )
    return (t) => {
      const fall = smoothstep(t, 0.48, 1)
      const r = radius * 0.215 * fall
      star.scale.setScalar(r)
      star.position.set(-2 * (1 - fall), 10 * (1 - fall) + r * 0.62, 0)
      star.rotation.z = 0.2
      fire.rotation.set(3 * t, 7 * t, 4 * t)
      heart.rotation.y = 4 * t
      stream((o, i) => {
        const age = (i / 16 + 3 * t) % 1
        const a = 2.399963 * i
        o.position.set(1.3 * cos(a), age * 4.3, 1.3 * sin(a))
        o.scale.set(0.1, 0.86, 0.1).multiplyScalar(1 - age)
      })
    }
  }

  function meteor(area) {
    const instance = effect(area)
    instance.root.name = 'Falling meteor'
    const sky = fallingStar(instance.root, area.radius)
    const outline = glow(instance.root, spinRing, 0xffdb73, 0.95)
    outline.rotation.x = PI / 2
    outline.position.y = 0.09
    outline.scale.setScalar(area.radius)
    instance.set = t => sky(0.48 + 0.52 * t)
    return instance
  }

  function telegraph(kind, area) {
    const instance = effect(area)
    const { root } = instance
    if (kind === 'fan') {
      // One ribbon per flight path. UV.y runs from the bow to the arrowhead.
      const material = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { charge: { value: 0 }, distanceToTip: { value: area.range } },
        vertexShader: `
          varying vec2 st;
          void main() {
            st = uv;
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          varying vec2 st;
          uniform float charge, distanceToTip;
          void main() {
            float x = abs(st.x - .5) * .48;
            float d = (1. - st.y) * distanceToTip;
            float pixel = fwidth(st.x) * .48;
            float width = max(.016, pixel * .66);
            float line = 1. - smoothstep(width - pixel*.5, width + pixel*.5, x);
            float edge = 1. - smoothstep(width, width + pixel, x);
            float tip = max(x - d * .47, d - .25 - x * .72);
            float point = 1. - smoothstep(-.014, .014, tip);
            float pulse = 1. - smoothstep(0., .045, abs(st.y - charge));
            float light = max(line, point);
            vec3 cyan = mix(vec3(.01,.35,.43), vec3(.38,1.,1.), light);
            vec3 color = mix(cyan, vec3(.95,1.,1.), pulse * light);
            float alpha = max(edge * .62, light) * smoothstep(.01,.12,st.y);
            gl_FragColor = vec4(color, alpha * (.74 + .26 * charge));
          }`,
      })
      const rays = instances(root, plane, area.angles.length, material)
      rays((ray, i) => {
        const angle = area.angles[i]
        const center = 0.45 + area.range / 2
        ray.rotation.set(PI / 2, angle, 0, 'YXZ')
        ray.position.set(sin(angle) * center, 1.12, cos(angle) * center)
        ray.scale.set(0.48, area.range, 1)
      })
      instance.set = t => { material.uniforms.charge.value = t }
      return instance
    }
    if (area.turns) {
      const outline = glow(root, spinRing, 0xffc34e, 0.75)
      outline.rotation.x = PI / 2
      outline.position.y = 0.065
      // The rig takes over with a rotating wake when the charge completes.
      instance.set = (t) => {
        outline.scale.setScalar(area.radius)
        outline.material.opacity = 0.35 + 0.5 * t
      }
      instance.set(0)
      return instance
    }
    const mark = floorMark(kind, area, false, root, plane)
    instance.set = mark
    instance.set(0)
    return instance
  }

  function impact(kind, area) {
    const instance = effect(area)
    const { root } = instance
    if (kind === 'smash') {
      const slash = floorMark(kind, area, true, root, plane)
      return animate(instance, 0.34, slash)
    }
    const small = kind === 'arrow' || kind === 'firebolt'
    const frost = kind === 'blast'
    const rocks = kind === 'meteor'
    const count = small ? 12 : 52
    const radius = area.radius ?? 0.48
    const [base, accent, light] = palettes[kind]
    const duration = small ? 0.32 : 0.83
    const field = { ...area, radius }
    const mark =
      kind === 'arrow' ? null : floorMark(kind, field, true, root, plane)
    const draw = instances(
      root,
      rocks ? chunk : crystal,
      count,
      new T.MeshBasicMaterial(),
    )
    const bits = Array.from({ length: count }, (_, i) => {
      const a = i * 2.399963
      const u = Math.random()
      const d = radius * sqrt(u)
      const size =
        (small ? 0.059 : rocks ? 0.11 : 0.083) * (0.45 + Math.random())
      return {
        x: cos(a) * d,
        z: sin(a) * d,
        delay: 0.22 * u,
        height: (small ? 0.76 : frost ? 2.5 : 1.5) * (0.45 + Math.random()),
        size,
        color: new T.Color(
          i % 3 === 0 ? light : i % 3 === 1 ? accent : rocks ? 0x935439 : base,
        ),
      }
    })
    const wave = small ? null : glow(root, ring, light, 0.91)
    if (wave) wave.rotation.x = PI / 2
    return animate(instance, duration, (t) => {
      mark?.(t)
      if (wave) {
        wave.position.y = 0.1 + 0.32 * t
        wave.scale.setScalar(radius * (1 - (1 - Math.min(1, t * 1.8)) ** 3))
        wave.material.opacity = 0.86 * (1 - smoothstep(t, 0.04, 0.6))
      }
      draw((o, i, mesh) => {
        const b = bits[i]
        if (t === 0) mesh.setColorAt(i, b.color)
        const flight = clamp((t - b.delay) / 0.76, 0, 1)
        const scale =
          b.size *
          smoothstep(flight, 0, 0.08) *
          (1 - smoothstep(flight, 0.37, 1))
        const advance = 0.68 + 0.42 * flight
        o.position.set(
          b.x * advance,
          0.05 + 4 * b.height * flight * (1 - flight),
          b.z * advance,
        )
        if (frost) {
          o.scale.set(scale * 1.8, scale * 6, scale * 1.8)
          o.rotation.set(0.21 * b.z, i, -0.21 * b.x)
        } else {
          o.scale.set(scale, scale * (rocks ? 1.28 : 2.6), scale)
          o.rotation.set(i + flight * 8, i * 0.9, flight * 5)
        }
      })
    })
  }

  return {
    arrowGuide,
    perfectRelease,
    goldSparks,
    defeat,
    stunStars,
    meteor,
    telegraph,
    projectile,
    impact,
    update(dt, defeatDt = dt) {
      for (const fx of active) fx.tick(fx.defeat ? defeatDt : dt)
    },
  }
}
