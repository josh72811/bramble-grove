import { classes } from './classes.js'

const style = {
  swordsman: {
    accent: '#e86f39',
    dark: '#723020',
    role: 'Melee',
    special: 'Hold to leap and slam. Move at 60% speed. Cancel costs 0.6s.',
    ultimate:
      'Tap to start. Steer through eight spins. Each spin can hit again.',
    art: `<path fill="#fff9df" d="M24 47L27 35L58 11L54 26L34 46Z"/>
      <path fill="#9ecad2" d="M58 11L29 41L34 46L54 26Z"/>
      <path d="M29 42L15 56" stroke="#623b20" stroke-width="7"/>
      <path d="M18 35L37 54M14 53L18 57" stroke="#ffd378" stroke-width="6" stroke-linecap="round"/>
      <path d="M18 12L20 19L27 21L20 23L18 30L16 23L9 21L16 19Z" fill="#ffedaf"/>`,
  },
  archer: {
    accent: '#81bb4d',
    dark: '#245740',
    role: 'Ranged',
    special: 'Steer with RS. Each bolt adds 2 arrows.',
    ultimate: 'Tap RT or X, or release RS to auto-aim for 5s. Each arrow deals 1.',
    art: `<path d="M16 14L16 56L58 56" stroke="#fff9df" fill="none" stroke-width="2"/>
      <path d="M16 14C48 22 50 24 58 56" fill="none" stroke="#ffd378" stroke-width="5" stroke-linecap="round"/>
      <path d="M17 55L52 20" stroke="#fff9df" stroke-width="3.5"/>
      <path fill="#fff9df" d="M59 13L54 29L42 17Z"/>
      <path fill="#ffae61" d="M26 46L26 54L14 61L15 51L9 47L22 39Z"/>`,
  },
  wizard: {
    accent: '#9372df',
    dark: '#483875',
    role: 'Magic',
    special: 'Move the circle during windup to freeze enemies inside.',
    ultimate: 'Move to aim. Tap Attack for each of 7 meteors. Defense ends the cast.',
    art: `<path d="M19 56L42 33" stroke="#ffcf80" stroke-width="6" stroke-linecap="round"/>
      <path fill="#ffcf80" d="M26 21L44 32L54 45L36 37Z"/>
      <path fill="#99faff" d="M56 14L52 30L40 32L38 19Z"/>
      <path fill="#fff" d="M56 14L40 32L38 19Z"/>
      <path d="M20 14L22 21L28 23L22 25L20 32L18 25L12 23L18 21ZM45 43L47 51L55 53L47 55L45 63L43 55L35 53L43 51Z" fill="#fff7cb"/>`,
  },
}

const $ = (s) => document.querySelector(s)
const ids = Object.keys(classes)
function emblem(kind) {
  const { accent, dark, art } = style[kind]
  return `<span class="class-icon" style="--accent:${accent};--dark:${dark}">
    <svg viewBox="0 0 72 72" aria-hidden="true">${art}</svg>
  </span>`
}

function choice(kind) {
  const data = classes[kind]
  const info = style[kind]
  const cost = (move) => move?.cost ? ' · ' + move.cost + (kind === 'wizard' ? ' MP' : ' stamina') : ''
  const card = document.createElement('button')
  card.style.setProperty('--dark', info.dark)
  card.innerHTML = `${emblem(kind)}
    <span class="name">${data.name}</span>
    <span class="role">${info.role} · ${data.hp} HP</span>
    <span class="move"><span class="key">${data.drawTime ? 'RS / RT' : 'X'}</span>${data.primary}</span>
    <span class="move"><span class="key">B</span>${data.block}${data.guard ? '' : cost(data.evade)}</span>
    <span class="move"><span class="key">Y</span>${data.special}${cost(data.casts.special)}</span>
    <span class="description">${info.special}</span>
    <span class="move"><span class="key">LB+RB</span>${data.ultimate}${cost(data.casts.ultimate)}</span>
    <span class="description">${info.ultimate}</span>`
  return card
}

const abilityArt = {
  smash: '<path d="M13 3h6l-1 13h4v3H10v-3h4zM2 13l8 7-5 1 8 4h6l8-4-5-1 8-7-2 10-8 6h-8l-8-6z"/>',
  oakbreaker: '<path d="M28 13A13 13 0 0 0 4 10l-3-2 1 10 10-4-4-2A10 10 0 0 1 28 13M4 19a13 13 0 0 0 24 3l3 2-1-10-10 4 4 2A10 10 0 0 1 4 19"/><path d="m16 9 2 5 4 2-4 2-2 5-2-5-4-2 4-2z"/>',
  fan: '<path d="M16 1l-5 8h3.5v19h3V9H21zM1 7l1 10 3-2 6 13 2-5-6-10 3-1zM31 7l-1 10-3-2-6 13-2-5 6-10-3-1z"/>',
  rapid: '<path d="M2 8h10l-3-4 10 5.5L9 15l3-4H2zm6 7h14l-3-4 12 5.5L19 22l3-4H8zm-7 7h11l-3-3 10 5-10 5 3-4H1z"/>',
  blast: '<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">' +
    [0,60,120].map(a => `<path transform="rotate(${a} 16 16)" d="M16 2v28M12 5l4 4 4-4M12 27l4-4 4 4"/>`).join('') + '</g>',
  meteor: '<path d="m11 10 3 7 8 1-6 5 1 7-6-4-7 4 2-7-6-5 8-1zM13 10 23 1l-7 13zM18 15 30 4l-7 11zM23 18l8-7-5 9z"/>',
}
function abilityIcon(data, key) {
  const spec = data.casts[key]
  const dots = spec.shots ? '<span class="shots">' + '<i></i>'.repeat(spec.shots) + '</span>' : ''
  return `<span class="skill-timer" role="img" title="${data[key]}">
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${abilityArt[spec.effect]}</svg>${dots}
  </span>`
}

function timer(p, key, node) {
  const ability = classes[p.kind]
  const cooldown = key + 'CD'
  const remaining = Math.max(0, p[cooldown])
  const seconds = remaining / (1 + 0.25 * p.upgrades.agility)
  const rapid = key === 'ultimate' && p.rapid > 0
  const casting = rapid || p.cast?.type === key
  const shots = casting && p.cast?.area.shots
  const charging = casting && p.cast?.charging
  const amount = shots ? p.cast.remaining / shots : rapid ? p.rapid / ability.casts.ultimate.duration : charging
    ? p.cast.progress / p.cast.area.chargeUntil
    : casting
      ? p.cast.area.chargeUntil
        ? 1
        : p.cast.progress
      : 1 - remaining / ability[cooldown]
  const low = p.energy < ability.casts[key].cost
  const label = shots ? p.cast.remaining + '/' + shots : rapid ? (Math.ceil(p.rapid * 10) / 10).toFixed(1) + 's' : casting
    ? charging
      ? Math.floor(amount * 100) + '%'
      : 'Cast'
    : remaining > 0
      ? (seconds < 1 ? seconds.toFixed(1) : Math.ceil(seconds)) + 's'
      : low ? 'Low MP' : 'Ready'
  const name = ability[key] + ' · ' + label
  if (node.title !== name || node.hasAttribute('data-cast') !== casting) {
    node.toggleAttribute('data-cast', casting)
    node.toggleAttribute('data-wait', !casting && (remaining > 0 || low))
    node.toggleAttribute('data-low', !casting && low && !remaining)
    node.title = name
    node.setAttribute('aria-label', name)
    if (shots) {
      const dots = node.querySelector('.shots').children
      for (let i = 0; i < shots; i++) dots[i].classList.toggle('spent', i >= p.cast.remaining)
    }
  }
  const value = Math.max(0, Math.min(1, amount)).toFixed(2)
  if (node.style.getPropertyValue('--amount') !== value)
    node.style.setProperty('--amount', value)
}

function playerCard(index, color, open) {
  const card = document.createElement('button')
  card.className = 'hero'
  card.style.setProperty('--player', '#' + color.toString(16).padStart(6, '0'))
  card.onclick = () => open(index)
  card.title = 'Choose a class for P' + (index + 1)
  $('#party').append(card)
  let kind, health, meter, special, ultimate
  return (p) => {
    if (kind !== p.kind) {
      kind = p.kind
      const data = classes[kind]
      card.innerHTML = `${emblem(kind)}
        <span class="info">
          <span class="identity"><span class="number">P${index + 1}</span>${data.name}</span>
          <span class="health"></span>
          ${data.resource ? '<span class="resource ' + kind + '"></span>' : ''}
        </span>
        ${abilityIcon(data, 'special')}
        ${abilityIcon(data, 'ultimate')}`
      health = card.querySelector('.health')
      meter = card.querySelector('.resource')
      if (meter && kind !== 'wizard') meter.innerHTML = '<i></i>'.repeat(data.resource.max)
      ;[special, ultimate] = card.querySelectorAll('.skill-timer')
    }
    const { attack, defense, agility, pending } = p.upgrades
    const level = 1 + attack + defense + agility
    const number = card.querySelector('.number')
    const badge = pending ? '+1' : 'Lv' + level
    if (number.dataset.level !== badge) {
      number.dataset.level = badge
      card.title = 'P' + (index + 1) + ' - Level ' + level + ' - Attack ' + attack +
        ' / Defense ' + defense + ' / Agility ' + agility + ' - Choose class'
    }
    const hp = Math.max(0, Math.ceil(p.hp))
    card.toggleAttribute('data-hurt', p.hurtTime > 0)
    const label =
      p.downed
        ? p.reviver ? 'Reviving ' + Math.floor(p.reviveProgress * 100) + '%' : 'Down'
        : hp + ' / ' + p.maxHp + ' HP'
    if (label !== health.textContent) {
      health.textContent = label
      health.style.setProperty('--amount', p.downed ? p.reviveProgress : Math.min(1, hp / p.maxHp))
    }
    if (meter) {
      meter.style.visibility = kind === 'swordsman' && !agility ? 'hidden' : ''
      const pool = classes[kind].resource
      if (kind !== 'wizard') {
        for (let i = 0; i < pool.max; i++) {
          const fill = Math.min(1, Math.max(0, p.energy - i))
          meter.children[i].style.setProperty('--amount', fill.toFixed(3))
          meter.children[i].classList.toggle('full', fill === 1)
        }
      } else {
        meter.style.setProperty('--amount', (p.energy / pool.max).toFixed(3))
        const mp = Math.floor(p.energy) + ' / ' + pool.max + ' MP'
        if (meter.textContent !== mp) meter.textContent = mp
      }
      meter.title = pool.name + ' · ' + Math.floor(p.energy) + ' / ' + pool.max
    }
    timer(p, 'special', special)
    timer(p, 'ultimate', ultimate)
  }
}

export function createHud(players, colors, setClass) {
  const picker = $('#classes')
  const top = $('#top')
  const panels = []
  let playerIndex = 0,
    selected = 0
  const cards = ids.map((kind, i) => {
    const card = choice(kind)
    card.onclick = () => {
      selected = i
      confirm()
    }
    $('#choices').append(card)
    return card
  })
  function update() {
    while (panels.length < players.length) {
      const i = panels.length
      panels.push(playerCard(i, colors[i], open))
      top.dataset.count = panels.length
    }
    players.forEach((p, i) => panels[i](p))
  }
  function highlight() {
    cards.forEach((card, i) =>
      card.setAttribute('aria-pressed', selected === i),
    )
  }
  function open(i = 0) {
    if (picker.open || $('#pause-menu').open || !players[i]) return
    playerIndex = i
    selected = ids.indexOf(players[i].kind)
    $('#choosing').textContent = 'PLAYER ' + (i + 1)
    highlight()
    picker.showModal()
    picker.focus()
  }
  function step(dir) {
    if (!picker.open) return
    selected = (selected + dir + ids.length) % ids.length
    highlight()
  }
  function confirm() {
    if (!picker.open) return
    const p = players[playerIndex]
    const kind = ids[selected]
    if (p.kind !== kind && setClass(p, kind) === false) return
    update()
    cancel()
  }
  function cancel() {
    if (picker.open) picker.close()
  }
  picker.oncancel = (evt) => {
    evt.preventDefault()
    cancel()
  }
  $('#class-cancel').onclick = cancel
  $('#pick').onclick = () => open(0)
  update()
  return {
    update,
    open,
    step,
    confirm,
    cancel,
    get playerIndex() {
      return playerIndex
    },
    get picking() {
      return picker.open
    },
  }
}
