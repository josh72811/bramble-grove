# Bramble Grove

A Three.js island defense game for one to four local players on desktop. Run `npm start` and open [the grove](http://127.0.0.1:5173/) in Chrome or Edge. On Windows you can also double-click **Play Bramble Grove.cmd**. Leave the server running during play. A fresh checkout needs Node.js 20 or later and `npm ci`.

## Deploy to GitHub Pages

Once, select **GitHub Actions** as the source in [Settings → Pages](https://github.com/josh72811/bramble-grove/settings/pages). Include `.github/workflows/pages.yml` in the first commit on `main`.

After committing your changes on `main`, run `npm run deploy`. This pushes local commits on `main` to `origin`. Every new push to that branch starts the [Pages workflow](https://github.com/josh72811/bramble-grove/actions/workflows/pages.yml). Uncommitted edits stay local. If the branch is already up to date, use **Run workflow** on GitHub to redeploy the same commit.

The [live game](https://josh72811.github.io/bramble-grove/) updates when the workflow finishes.

## Hero upgrades

Every 25 enemies the team defeats, three pickups spring out of each hero. Stand on a pickup matching your player color and hold Attack for 0.75 seconds until the gold circle fills. Releasing Attack or moving away resets the circle. Your other two disappear. Pickups stay where they land, even off camera or while you are down. Unclaimed choices reappear beside you on the next map. If you earn a choice while down, it appears on revival.

- **Attack (sword)** adds 1 damage per hit, including abilities and splash damage.
- **Defense (shield)** adds 4 to current and maximum HP.
- **Agility (lightning bolt)** adds 10% movement speed and 25% faster special and ultimate cooldown recovery and resource regeneration, including mana. The first bolt unlocks Shield Dash and the third adds a stun. Each bolt also increases Wizard Firebolt splash radius by 0.3 units from a base of 1.55 and adds two arrows to Archer Arrow Fan.

Bonuses stack and stay with the player through class changes. Continuing to the next map carries over bonuses, unclaimed choices and progress toward 25. Retrying restores the start of that map.

Type **999** quickly during play or practice to give everyone an extra choice without resetting the defeat count. Repeating the code queues more choices.

## Three levels

Pick a level with the numbered buttons or play through all three in order. After a victory, press Enter or P1 A to continue. The party keeps its heroes and starts each new map with full health and fresh cooldowns. A defeat lets you retry the current level.

| Level | Solo enemies across five waves | New threats |
| --- | ---: | --- |
| 1. Elder Sapling | 28 | Thumpers, Jumpers, Spitters and Swoops |
| 2. Amber Orchard | 37 | Mortars lob shells from the edge of the orchard |
| 3. Frostfall Ridge | 31 before the boss, then continuous reinforcements | Armored tanks, slippery ice and the Frost King |

### Frostfall Ridge

Blue ice carries your momentum through turns. Brake early or return to the snow for traction. Ground enemies slide too. Strike any of the three blue cubes to send it skidding through enemies for 4 damage per target. Aim a projectile along the direction you want the cube to travel, or stand behind the cube and swing.

In wave 5, drive a moving cube into the Frost King to stun him and break his shield. His shield returns after 8 seconds or when the team deals one third of his maximum HP, whichever happens first. Damage beyond that limit is discarded. He has 27 HP per player and keeps his footing on ice. Until he falls, he calls in one wave 2 enemy every 3 seconds, pausing when there are 2 active reinforcements solo or one more for each additional player. Clear the remaining attackers to win.

Mortars target the nearest living hero within 13 units, otherwise they commit to the sapling. Shells land after 1.35 seconds and hit everyone within 1.85 units of the marked point. Killing the launcher won't stop a shell in flight.

Tanks have 15 HP. When both fists go up, move outside the 2.35-unit circle or evade. The slam deals 2 damage to heroes and 1 to the sapling.

## Defending the sapling

The island opens with the group assembled. Choose classes, then press Enter or P1 A to begin. Keep the sapling alive through five waves. Thumpers close in from the rim, Spitters fire from range, and Swoops fly in from beyond the camera. Purple arrows point to enemies outside the view.

Swoops hover above ground attacks. Jump into sword or Firebolt range. Quick Shot adjusts its elevation automatically when lined up with a Swoop.

Thumpers pull back one fist before a short dash punch with a reach of 2.5 units. The punch hits every vulnerable hero within 1 unit of the impact point. Watch the fist and dodge clear. Jumpers appear from wave two and look like larger Thumpers without fists. They hop toward players and charge a leaping slam within 5 units. Swoops climb and spread their wings before diving. Jumpers and Swoops aim ahead of runners. When the red circle's rim turns gold, the landing spot is fixed. Change direction, jump, or evade before impact. Enemies finish attacks through ordinary hits. Stuns, freezes, knockups and defeat interrupt them.

Thumpers, Jumpers, Spitters, Mortars and training dummies have 3 HP. Swoops have 1 HP. Apart from tank slams against heroes, enemy hits deal 1 damage to heroes or the 20 HP sapling. The sapling meter shows its remaining percentage.

Spitters fire a bright pink orb every 1.85 seconds while in range. Each orb travels at 6.5 units per second. When an enemy hits a hero, the hero and their health card flash red, and a negative number shows the HP lost.

Mobile enemies pursue the closest living hero within six units. With nobody in range, they approach the sapling. Once they strike it or fire at it, they stay focused on it for the rest of their lives. Interrupt attackers with a three-bolt Shield Dash or defeat enemies before they reach the center. The sapling takes permanent damage for the run.

Stand within 1.5 units of a fallen teammate and hold Attack (J, controller X, or Archer RT) for 1.5 seconds to revive them at full health. Releasing early resets progress. Heroes never respawn automatically. If everyone falls, including in solo play, the run ends.

The last kill of wave five and a full party defeat trigger a 1.25-second slow-motion finish. Spitter and mortar shots already in flight can still hit before victory is confirmed.

Each extra player adds about 20% of the solo enemy count per wave, rounded to the nearest enemy.

The shared camera follows the party. A blinking red triangle points toward the sapling when it is attacked off screen. Enemy counts scale with the party at the start of each wave. Press Enter or P1 A after victory or defeat to restart. The pause menu switches between defense and the [training grounds](http://127.0.0.1:5173/?practice).

## Controls

| Action | Xbox | Keyboard |
| --- | --- | --- |
| Move | Left stick | WASD or arrows |
| Aim | Right stick for Archer, left stick for Swordsman and Wizard | Movement keys |
| Primary attack | Hold RT to draw and release to fire for Archer, X for Wizard and Swordsman | J |
| Jump | A | Space |
| Defense | B | K |
| Class skill | Y | L |
| Ultimate | LB and RB together | `;` |
| Choose class | View | C |
| Pause, restart | P1 Menu | Esc |
| Join | Menu on another pad | P1 shares keyboard |

Press a button on your first controller while the page has focus. For a keyboard player plus separate gamepads, move with the keyboard first and press Menu on each joining pad. In the picker use left/right and A to choose, or B to cancel. Keyboard users can use arrows, Enter and Esc. Clicking a player's health card opens that player's picker. Choosing a class pauses practice for the group.

## Three-player keyboard test

Press Esc and select **Restart with P1 controller + P2 & P3 keyboard**, or open [three-player defense](http://127.0.0.1:5173/?keyboard-test). All three characters start together. Press a controller button to activate P1. Use the pause menu to switch to [three-player practice](http://127.0.0.1:5173/?practice&keyboard-test) or standard controls.

| Player | Up / left / down / right | Attack | Jump | Defense | Skill | Ultimate | Class |
|---|---|---|---|---|---|---|---|
| P2 | W / A / S / D | E | F | R | Q | 2 | C |
| P3 | U / H / J / K | I | L | O | Y | 7 | N |

Use the number row for ultimates. Use arrow keys and Enter in either class picker. Some keyboards limit simultaneous key presses.

## Wizard aim

**Firebolt** fires about 0.14 seconds after pressing X or J. You can turn with the left stick or movement keys right up to release.

**Frost Nova** and **Starfall** start with a circle under the Wizard. Movement controls steer the circle up to 8 units away while the Wizard stands still. Center the stick or release the keys to keep the target in place.

- Tap Y or L to start Frost Nova. The circle freezes enemies inside it after 0.81 seconds.
- Press both bumpers or `;` to start Starfall. Tap X or J for each of seven meteors. Each lands about 0.35 seconds later at the point selected when you fired. The HUD counts down your shots. Tap B or K to give up the remaining shots. Meteors already falling still land.

## Archer aim

On a controller, aim with the right stick. Hold RT to draw and release RT to shoot. Centering the stick while drawing keeps your aim without firing. You can keep aiming with the right stick between trigger shots. The Archer keeps facing the shot for 0.2 seconds, then turns to follow the left stick. The bow remembers the last direction you aimed before the stick moved inward. Rotate at full extension to redirect a shot. On the keyboard, hold J (E / I for extra players) and aim with movement keys. Draw for at least 0.15 seconds. Release when the white marker crosses the gold zone (0.30 to 0.38 seconds inclusive) to fire a critical arrow for 3 damage. A flash and gold trail confirm perfect timing. Earlier or later shots deal 1 damage. Releasing before 0.15 seconds cancels. Drawing stops horizontal movement. Line up a Swoop horizontally and the dashed path tilts toward it. A mint crosshair confirms the target. Quick Shot flies straight after release, so lead moving targets. A closer enemy in the shot path takes priority. Rolling cancels the draw.

**Arrow Fan** starts with seven arrows over a 36-degree spread. Tap Y or L, then steer the cyan guides with the right stick or movement keys during the 0.68-second windup. Centering the stick keeps your last heading. The arrows fire automatically. Each arrow travels up to 10 units and stops on impact.

**Rapid Fire** lasts five seconds. Move freely and tap RT, X or keyboard J, or flick and release the right stick to shoot without drawing. Shots have a 0.28-second interval. A red crosshair centers on the nearest living enemy in range, including Swoops. Rapid Fire arrows can climb to hit them from the ground. With no target the shot follows your facing. All arrows fired during Rapid Fire deal 1 damage each, including Arrow Fan. Perfect Shot returns when the timer expires.

## Class defenses

Use B on controller or K on keyboard while grounded between attacks to dash (once unlocked), roll or blink in the movement direction, or straight ahead at rest. All three moves briefly avoid damage and stop at solid obstacles. Release the button before pressing again. The extra keyboard players use R and O.

- **Swordsman** holds Defense to guard and moves at 30% speed. Turn toward incoming attacks. The cyan arc covers 90 degrees and intercepts projectiles within 1.2 units. Face the enemy for melee attacks or the impact point for mortar blasts. With one bolt, pressing Defense while the gold bar is full starts a 3-unit dash over 0.22 seconds. Keep holding to guard after the dash. Guard works while the bar recharges. At three bolts, the dash also stuns ground enemies in its path for 0.8 seconds without dealing damage.
- **Archer** spends one of three stamina sections per Dodge Roll, traveling up to 6 units in 0.35 seconds. One section refills every two seconds. A bright green section means a roll is available.
- **Wizard** regenerates 8 mana per second up to 100. Blink costs 25 MP, Frost Nova costs 35 MP and Starfall costs 60 MP. Firebolt is free. Skills and ultimates also require their cooldowns to finish.

Resources recharge independently for each player and class, including while another class is selected.

## Practice

Start on the ground between attacks. Hold the swordsman skill for about 0.62 seconds to trigger Titan Smash. Move at 60% of run speed with your facing locked. Releasing early cancels the attack and starts a 0.6-second cooldown. Once the leap begins you can release the button. The strike lands in the marked rectangle.

For Oakbreaker, tap both bumpers together or press `;` once. The 0.64-second windup completes automatically. Steer through the spins to keep enemies in reach. Each sweep can hit the same enemy again, and the final sweep launches enemies higher. Tap to activate Archer and Wizard abilities. Rapid Fire allows movement.

| Class | HP | Primary | Skill (Y, 8s cooldown) | Ultimate (20s cooldown) |
| --- | ---: | --- | --- | --- |
| Swordsman | 15 | Two 1-damage cuts and a 2-damage spinning finish | Titan Smash deals 3 in a 3.4 by 5.8 rectangle | Oakbreaker spins eight times over 3.92 seconds in a moving four-unit radius, dealing 3 per enemy per spin |
| Archer | 12 | Quick Shot deals 1, or 3 on perfect release | Arrow Fan starts with seven arrows for 3 each | Rapid Fire auto-aims 1-damage shots for five seconds |
| Wizard | 11 | Firebolt deals 2 on contact and 1 to nearby enemies, fading after 7.5 units | Frost Nova deals 2 and freezes for 2.5 seconds | Starfall deals 3 and launches enemies |

Titan Smash starts its cooldown at impact. Oakbreaker starts its cooldown when the spin begins. Other skills and ultimates start their timers on activation. Class switching preserves your health percentage and each class's cooldowns. Allies cannot hurt each other. Floating numbers show damage, with gold for heavy hits and red for damage to your hero. Only training dummies reset automatically, after 3.5 seconds.

The bow dummy targets the nearest hero and flashes a red line before firing. Each arrow that hits costs 1 HP. Face the bow dummy and hold Defense to block its arrows. With three bolts, dash into the dummy to interrupt its aim. Hold jump for more height, try the three pillars and collect eight crystals.

## Development

- Open the [character viewer](http://127.0.0.1:5173/swordsman.html) to inspect the three classes in 3D. Drag to rotate, scroll to zoom and use Slow motion to inspect animation timing.
- With the server running, `npm test` uses Chrome and simulated gamepads to check movement, Shield Dash, audio recovery, damage, class selection, ability timing, cooldowns, teammate revivals, three-player inputs, randomized spawns and both defense outcomes. A preview is saved as check.jpg.
- Tune class stats and ability shapes in classes.js. Island geometry lives in island.js and wave behavior in defense.js. Shared simulation lives in game.js and combat.js, visual effects in effects.js, and model and animation code in swordsman.js and heroes.js.
- Use the Codex skill `$bramble-grove-class` for new hero work. The project copy is in [skills/bramble-grove-class/SKILL.md](skills/bramble-grove-class/SKILL.md).
