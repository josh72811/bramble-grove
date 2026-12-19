# Bramble Grove

A Three.js island defense game for one to four local players on desktop. Run `npm start` and open [the grove](http://127.0.0.1:5173/) in Chrome or Edge. On Windows you can also double-click **Play Bramble Grove.cmd**. Leave the server running during play. A fresh checkout needs Node.js 20 or later and `npm ci`.

## Deploy to GitHub Pages

Once, select **GitHub Actions** as the source in [Settings → Pages](https://github.com/josh72811/bramble-grove/settings/pages). Include `.github/workflows/pages.yml` in the first commit on `main`.

After committing your changes on `main`, run `npm run deploy`. This pushes local commits on `main` to `origin`. Every new push to that branch starts the [Pages workflow](https://github.com/josh72811/bramble-grove/actions/workflows/pages.yml). Uncommitted edits stay local. If the branch is already up to date, use **Run workflow** on GitHub to redeploy the same commit.

The [live game](https://josh72811.github.io/bramble-grove/) updates when the workflow finishes.

## Elder Sapling

The island opens with the group assembled. Choose classes, then press Enter or P1 A to begin. Keep the sapling alive through five waves. Thumpers close in from the rim, Spitters fire from range, and Swoops fly in from beyond the camera. Purple arrows point to enemies outside the view.

Swoops hover above ground attacks. Jump into sword or Firebolt range. Quick Shot adjusts its elevation automatically when lined up with a Swoop.

Thumpers, Spitters and training dummies have 3 HP. Swoops have 1 HP. Enemy hits deal 1 damage to heroes or the 20 HP sapling. The sapling meter shows its remaining percentage.

Enemies pursue the closest living hero within six units. With nobody in range, they approach the sapling. Once they strike it or fire at it, they stay focused on it for the rest of their lives. Intercept attacks with your guard or defeat enemies before they reach the center. Heroes revive after 2.5 seconds. The sapling takes permanent damage for the run.

The shared camera follows living players and the sapling. Enemy counts scale with the party at the start of each wave. Press Enter or P1 A after victory or defeat to restart. The pause menu switches between defense and the [training grounds](http://127.0.0.1:5173/?practice).

## Controls

| Action | Xbox | Keyboard |
| --- | --- | --- |
| Move | Left stick | WASD or arrows |
| Aim | Right stick for Archer, left stick for Swordsman and Wizard | Movement keys |
| Primary attack | Release RT or right stick for Archer, X for Wizard and Swordsman | X |
| Jump | A | Space |
| Defense | B | B |
| Class skill | Y | Y |
| Ultimate | LB and RB together | Q |
| Choose class | View | C |
| Pause, tune guard, restart | P1 Menu | Esc |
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

Face a direction with the left stick or movement keys and press X to fire.

## Archer aim

On a controller, tilt the right stick to draw and aim, then let it return to center to fire. Alternatively, hold RT to draw and release RT to shoot. You can keep aiming with the right stick between trigger shots. The Archer keeps facing the shot for 0.2 seconds, then turns to follow the left stick. The bow remembers the last direction you aimed before the stick moved inward. Rotate at full extension to redirect a shot. On the keyboard, hold X (E / I for extra players) and aim with movement keys. Draw for at least 0.15 seconds. Release when the white marker crosses the gold zone (0.30 to 0.38 seconds inclusive) to fire a critical arrow for 3 damage. A flash and gold trail confirm perfect timing. Earlier or later shots deal 1 damage. Releasing before 0.15 seconds cancels. Drawing stops horizontal movement. Line up a Swoop horizontally and the dashed path tilts toward it. A mint crosshair confirms the target. Quick Shot flies straight after release, so lead moving targets. A closer enemy in the shot path takes priority. Rolling cancels the draw.

**Arrow Fan** fires seven arrows over a 36-degree spread. Tap Y, then steer the cyan guides with the right stick or movement keys during the 0.68-second windup. Centering the stick keeps your last heading. The arrows fire automatically. Each arrow travels up to 10 units and stops on impact.

**Rapid Fire** lasts five seconds. Move freely and tap RT or X, or flick and release the right stick to shoot without drawing. Shots have a 0.28-second interval. A red crosshair centers on the nearest living enemy in range, including Swoops. Rapid Fire arrows can climb to hit them from the ground. With no target the shot follows your facing. All arrows fired during Rapid Fire deal 1 damage each, including Arrow Fan. Perfect Shot returns when the timer expires.

## Class defenses

Hold B as the Swordsman to guard. Tap B as the Archer or Wizard while grounded between attacks to evade in the movement direction, or straight ahead at rest. Both moves briefly avoid damage and stop at solid obstacles. Release B before pressing again. The extra keyboard players use R and O.

- **Archer** spends one of three stamina sections per Dodge Roll, traveling up to 6 units in 0.35 seconds. One section refills every two seconds. A bright green section means a roll is available.
- **Wizard** regenerates 8 mana per second up to 100. Blink costs 25 MP, Frost Nova costs 35 MP and Starfall costs 60 MP. Firebolt is free. Skills and ultimates also require their cooldowns to finish.

Resources recharge independently for each player and class, including while another class is selected.

## Practice

Start on the ground between attacks. Hold the swordsman skill for about 0.62 seconds to trigger Titan Smash. Move at guard speed with your facing locked. Releasing early cancels the attack and starts a 0.6-second cooldown. Once the leap begins you can release the button. The strike lands in the marked rectangle. For Oakbreaker, hold both bumpers or Q for 0.64 seconds. Early release cancels with a 0.6-second cooldown. Once the spin starts, release the buttons and steer with movement controls. Tap to activate Archer and Wizard abilities. Rapid Fire allows movement.

| Class | HP | Primary | Skill (Y, 8s cooldown) | Ultimate (20s cooldown) |
| --- | ---: | --- | --- | --- |
| Swordsman | 15 | Two 1-damage cuts and a 2-damage spinning finish | Titan Smash deals 3 in a 3.4 by 5.8 rectangle | Oakbreaker spins eight times over 3.92 seconds in a moving four-unit radius, dealing 3 once per enemy |
| Archer | 12 | Quick Shot deals 1, or 3 on perfect release | Arrow Fan fires seven arrows for 3 each | Rapid Fire auto-aims 1-damage shots for five seconds |
| Wizard | 11 | Firebolt deals 2 on contact and 1 to nearby enemies, fading after 7.5 units | Frost Nova deals 2 and freezes for 2.5 seconds | Starfall deals 3 and launches enemies |

Titan Smash starts its cooldown at impact. Oakbreaker starts its cooldown when the spin begins. Other skills and ultimates start their timers on activation. Class switching preserves your health percentage and each class's cooldowns. Allies cannot hurt each other. Floating numbers show damage, with gold for heavy hits and red for damage to your hero. Defeated heroes return after 2.5 seconds and defeated dummies reset after 3.5 seconds.

The bow dummy targets the nearest hero and flashes a red line before firing. Each unblocked arrow costs 1 HP. As the Swordsman, hold B to guard and move slowly. Aim manually. The cyan overlay defaults to a 1.2-unit radius and 90° of coverage. Adjust it in the pause menu. Hold jump for more height, try the three pillars and collect eight crystals.

## Development

- Open the [character viewer](http://127.0.0.1:5173/swordsman.html) to inspect the three classes in 3D. Drag to rotate, scroll to zoom and use Slow motion to inspect animation timing.
- With the server running, `npm test` uses Chrome and simulated gamepads to check movement, directional guarding, audio recovery, damage, class selection, ability timing, cooldowns, respawns, three-player inputs, randomized spawns and both defense outcomes. A preview is saved as check.jpg.
- Tune class stats and ability shapes in classes.js. Island geometry lives in island.js and wave behavior in defense.js. Shared simulation lives in game.js and combat.js, visual effects in effects.js, and model and animation code in swordsman.js and heroes.js.
- Use the Codex skill `$bramble-grove-class` for new hero work. The project copy is in [skills/bramble-grove-class/SKILL.md](skills/bramble-grove-class/SKILL.md).
