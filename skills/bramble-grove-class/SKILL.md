---
name: bramble-grove-class
description: Extend or tune the local co-op hero classes in Bramble Grove. Use when adding a playable class, a Three.js character rig, an attack or defensive ability, or class-specific controls, previews and tests in this game.
---

# Bramble Grove class design

Start from the Swordsman, the reference for feel, proportions and controls. Open the project containing game.js, classes.js and swordsman.js. Read its README and current implementations first. Consult concept-art/swordsman-01.png for the turnaround and concept-art/warriors-01.png for the art direction. If invoked outside the project, locate the checkout before editing.

## Keep the shared character feel

- The desktop game uses an orthographic camera, Y up, and local +Z forward. For a facing angle a use (sin a, cos a) on the XZ plane. Project offset onto that vector and (cos a, -sin a) for forward distance and signed lateral distance.
- Use a strong silhouette, a big expressive face, rounded painted forms, bright gold accents and an oak motif. Keep the two-tail scarf readable from behind. Its color identifies the player, so use other parts of the costume to identify the class.
- Share the rig and leg animations via createSwordsman(root, color, variant). The variant runs before bake merges rigid meshes per joint. Create rotating, scaling or hidden parts under separate joints. Each player's pose and materials must be independent. The right hand is hands[0], the left is hands[1]. Their grip centers are near (0, -0.495, 0.13) in hand space.
- Override arm and torso poses in the returned callback, blending from the base pose every frame. Avoid accumulating rotations. Check grip, shield and weapon clearance during movement, guard, windup, impact and recovery from both side and gameplay angles.
- Preserve analog walking, quick braking, planted support feet, high knees and a springy full-speed run. Keep jump buffering, coyote time and hold-dependent jump height. Use simulation time so pause freezes motion.

## Swordsman reference

- X chains two alternating diagonal cuts and a hopping horizontal spin. Preserve the timing and upright sword guard when tuning unrelated moves. Spin hits all around. The first two attacks check the forward half and all three use the exported attackRange.
- Hold B to guard and move slowly. Preserve manual facing, including at rest. The cyan debug sector and collision share adjustable radius and arc. The default is 1.2 units and 90 degrees. Show a deep, staggered stance with the shield pushed forward. Successful blocks ring on the surface of the buckler, with no projecting rings or floating HIT or BLOCK labels.
- Y starts Titan Smash in one press. Snapshot the origin and facing, show the forward rectangle, grow and raise the sword and hit all enemy centers inside the rectangle once on descent. Launch survivors and let them land. LB and RB pressed together trigger Oakbreaker, a leaping area slam centered on the hero.
- Preserve the desktop keyboard equivalents in game.js. Use the same buttons for the corresponding roles in new classes. Give each class an identifiable primary, defensive pose, signature Y move and ultimate. Keep allies safe in co-op.

## Implementation path

1. Add the class definition and balance values to classes.js. Use distinct equipment and active mechanics. Share charge timing and target shapes between gameplay, effects and viewer. Adjust the class picker and HUD in hud.js with matching ability descriptions.
2. Register the rig in heroes.js. Share game.js input, local player lifecycle and camera. Use combat.js to resolve attacks, HP, cooldowns, damage labels, knockup and respawn. Use effects.js for graphics. Keep projectile motion and damage independent from rendering. Dispose transient effects on completion, defeat or class change.
3. Keep the ground preview aligned with the actual hit test. Tap to start a cast and release automatically at the shared contact fraction. Prevent repeated damage on later frames. Preserve guard direction and avoid auto-targeting during windup.
4. Check the class in swordsman.html, including slow motion. Run npm start and npm test in separate terminals with desktop Chrome. Add tests for input edges, targets inside and outside the shape, recovery, damage, cooldown, class switching and separate player state. Test simultaneous gamepads and report which checks were simulated. Update README.md with the final controls and abilities.

## Where the current examples differ

Use the Swordsman for melee and the Archer or Wizard for ranged attacks. A ranged definition supplies projectile, speed, range, damage and primaryTime. A primary fires at 44% of its animation. Keep the nocked arrow or staff pose in sync with that moment. The first two sword cuts and spin instead deal damage at 31%. The three classes share the exported contact value for charged moves. For a line attack specify width and length. For a circle specify radius and a forward center offset. A skill with launch sets the target's upward velocity. A skill with freeze sets the duration in seconds.

When adding a class, check the style map in hud.js, the effects palette and shape branches in effects.js, the class picker grid in index.html, and the viewer framing in swordsman.html. A missing entry can break a class before it is selected. The live class switch caches each rig, preserves the player's health fraction and tracks cooldowns by class. Keep transient state on the player or in the rig closure. Avoid changing the shared paint or metal material for a single hero.
