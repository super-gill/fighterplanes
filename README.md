# Fighterplanes

Play it: https://super-gill.github.io/fighterplanes/ (built from `main` on every push)

WW2 air combat prototype. A flight simulation that does not know what it is flying, with War Thunder style mouse aim on top.

**To fly it:** open `fighterplanes.html` (built into `dist/`) in Chrome or Edge.

    npm install
    npm run build        one self-contained HTML file in dist/
    npm run check        fly everything without graphics and compare with published figures
    npm run typecheck
    node checks/go.mjs trials    fly the wartime trials only

## Layout

- `src/sim/` the engine. Rigid bodies made of parts: lumps, foils, motors, rotors, contacts, launchers. Fixed 240 steps a second, repeatable, no graphics, imports nothing from outside its folder. `checks/honest.ts` fails if it ever names a kind of vehicle.
- `src/vehicles/` vehicles as data: Spitfire LF Mk IX, Bf 109 G-6, and a truck to keep the engine honest.
- `src/pilot/` `instructor.ts` turns an aim direction into stick and rudder. `pilot.ts` is the AI, which only picks an aim point, a throttle and a trigger.

How it feels to fly has checks of its own: `limits` compares the instructor with the best the airframe can do, `wobble` lowers the nose, `handover` goes from a held key to the mouse, `camera` watches the view through loops, scissors and looking around, `smooth` replays hand movements. In the game, F3 shows frame rate, controls and what limits the aircraft.
- `src/render/` three.js. The eye stays at the origin and the world moves past it. `spitfire.ts` and `bf109.ts` draw the aircraft from measured sizes with the tools in `kit.ts`; `checks/shape.ts` compares them with the outlines of the real ones and with the ones the sim flies. The 109's slats are drawn sliding out as the angle of attack rises; the angles are an estimate, and the sim itself treats them as a higher stalling angle.
- `src/game/`, `src/main.ts` ground, camera, figures on screen, sound, menu.

## How the flight model works

Each wing is 16 strips. Every strip sheds a vortex, and each strip feels the wash of all the others, so induced drag, tip losses, roll damping and downwash at the tail come from the shape. Sections stall with a delay and carry on past the stall as a flat plate. The airscrew is worked out blade by blade, with a constant speed governor, slipstream, torque, gyroscopic effect and uneven thrust when tilted. Engine power follows intake pressure. Controls stiffen with speed. Wings break when the bending load says so.

## Measured against real trials

`checks/trials/spitfire9.ts` holds the Spitfire LF Mk IX trials: every figure has its source, weight, boost and speed, and says whether it was measured, worked out or quoted second hand, and how the aircraft differed from ours. Each is marked `tuned` (numbers were set to it, so a match proves little) or `kept` (never adjusted to, though it was in view while working).

To add an aircraft: describe it in `src/vehicles/`, write its trials in `checks/trials/`, list the set in `checks/trials.ts`, then run `node checks/go.mjs trials`.

For the Spitfire:
- **Published:** wing shape and sections, weights, gear ratio, airscrew size, engine ratings, blower gear change height (from the trials), fin and rudder size (measured on a Va; assumed the same here).
- **Worked out from trial readings:** engine power above full throttle height, from the boost recorded on the climbs of BS.543. Radiator flap drag, from the climb of JL.165 with flaps open and shut.
- **Estimated:** tailplane, balance, blade shape, how blades hold on past the stall, exhaust thrust, heat flow.
- **Fitted:** body drag, stalling angles, the Mach number where blade drag rises.

## Known gaps

- The 109 has not been through the wartime trials yet; its drag is only a stopgap that keeps it near IL-2's published figures.
- The Spitfire still climbs up to 9% too well between 14,000 and 22,000 ft, and about 7% too well at +25 lb.
- No measured dive, zoom, acceleration or turning figures were found for this exact Spitfire. `energy` prints what the sim does but cannot judge it.
- The 109 tail, both tailplanes, weight distribution, blade shape and some drag areas are estimates, and drag and stalling angles were fitted to match trials. Some targets are figures published for another sim (IL-2), not original trial reports.
- Not modelled: buffeting loads, wing twist in detail, trim wheels, mixture, fuel by tank, pilot blackout, wind and gusts, carburettor cut-out.
- Damage is simple hit points per part. The vortex wake is fixed to the body, so deep stalls and spins are plausible, not validated.
