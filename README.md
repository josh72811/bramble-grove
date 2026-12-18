# Bramble Grove

Run `npm start` and open http://127.0.0.1:5173/ in desktop Chrome or Edge. On Windows you can also double-click **Play Bramble Grove.cmd**. Leave the terminal open during play. A fresh checkout needs Node.js and `npm ci`.

Move with the left stick, swing with X, and jump with A. Hold A for a higher arc. Chain three attacks for a spin. Jump between the three pillars on the left and collect eight crystals across the island. Targets reset automatically.

Press A on the first Xbox controller while the page has focus. Press Menu on each additional controller to join. Keyboard players can move first with WASD or arrows, then have another player join with Menu. Keyboard attack is X and jump is Space. Escape opens the pause menu and restart option. Local play supports four characters on one screen.

With the server running, use `npm test` to run the Chrome smoke test and save a preview to check.jpg. It uses simulated gamepads.

Movement, gravity and input timing are in the move function in game.js. Controller assignment is in pads. The camera follows the group's bounding box in frame.

## Swordsman

Open http://127.0.0.1:5173/swordsman.html to rotate and zoom the shared Three.js character and preview the idle, walk, run, jump and three-hit combo animations. Toggle Slow motion to inspect any animation at 30% speed. The rig and animations live in swordsman.js. The buckler is cosmetic.
