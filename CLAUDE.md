# Fighterplanes

Read README.md first. Rules for any change:

- Anything that belongs in the simulation engine goes in the engine. How things behave lives in `src/sim/` and works for any vehicle; facts about one aircraft are data in `src/vehicles/`; drawing, camera, input, player text and AI decisions stay outside and reach a machine only through its inputs. Ask: would a new aircraft, or a truck, need this to behave right? Then it is engine.
- Why: Jason may reuse the engine for other flying games. Nothing in `src/sim/` may assume WW2, this game, a screen or a browser. `npm run typecheck` also builds it on its own.
- The engine never names a vehicle or one of its parts. `node checks/go.mjs honest` enforces this. Fix the code, do not loosen the check.
- As close to reality as we can get. No fudge factors; say where a figure comes from and how good it is.
