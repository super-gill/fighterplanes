# Fighterplanes

Play it: https://super-gill.github.io/fighterplanes/ (built from `main` on every push)

WW2 air combat prototype. A flight simulation that does not know what it is flying, with War Thunder style mouse aim on top.

**To fly it:** open `fighterplanes.html` (built into `dist/`) in Chrome or Edge.

    npm install
    npm run build        one self-contained HTML file in dist/
    npm run check        fly everything without graphics and compare with published figures
    npm run typecheck

## Layout

- `src/sim/` the engine. Rigid bodies made of parts: lumps, foils, motors, rotors, contacts, launchers. Fixed 240 steps a second, repeatable, no graphics, imports nothing from outside its folder. `checks/honest.ts` fails if it ever names a kind of vehicle.
- `src/vehicles/` vehicles as data: Spitfire LF Mk IX, Bf 109 G-6, and a truck to keep the engine honest.
- `src/pilot/` `instructor.ts` turns an aim direction into stick and rudder. `pilot.ts` is the AI, which only picks an aim point, a throttle and a trigger.

How it feels to fly has checks of its own: `limits` compares the instructor with the best the airframe can do, `wobble` lowers the nose, `handover` goes from a held key to the mouse, `smooth` replays hand movements. In the game, F3 shows frame rate, controls and what limits the aircraft.
- `src/render/` three.js. The eye stays at the origin and the world moves past it.
- `src/game/`, `src/main.ts` ground, camera, figures on screen, sound, menu.

## How the flight model works

Each wing is 16 strips. Every strip sheds a vortex, and each strip feels the wash of all the others, so induced drag, tip losses, roll damping and downwash at the tail come from the shape. Sections stall with a delay and carry on past the stall as a flat plate. The airscrew is worked out blade by blade, with a constant speed governor, slipstream, torque, gyroscopic effect and uneven thrust when tilted. Engine power follows intake pressure. Controls stiffen with speed. Wings break when the bending load says so.

## Known gaps

- The 109 tail, both tailplanes, weight distribution, blade shape and some drag areas are estimates, and drag and stalling angles were fitted to match trials. Some targets are figures published for another sim (IL-2), not original trial reports.
- Not modelled: buffeting loads, wing twist in detail, trim wheels, mixture, radiator flaps, fuel by tank, pilot blackout, wind and gusts, carburettor cut-out.
- Damage is simple hit points per part. The vortex wake is fixed to the body, so deep stalls and spins are plausible, not validated.
