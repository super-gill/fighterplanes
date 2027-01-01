# Fighterplanes

Play it: https://super-gill.github.io/fighterplanes/ (built from `main` on every push)

WW2 air combat prototype. A flight simulation that does not know what it is flying, with War Thunder style mouse aim on top.

**To fly it:** open `fighterplanes.html` (built into `dist/`) in Chrome or Edge.

    npm install
    npm run build        one self-contained HTML file in dist/
    npm run build -- --name "damage model"    the same, with a test build's name in its stamp
    npm run check        fly everything without graphics and compare with published figures
    npm run typecheck
    node checks/go.mjs trials    fly the wartime trials only

The bottom left corner of the game says which build it is: `LIVE` for the published one or `TEST` and its name, when it was built (London time) and from which commit. `build.mjs` works it out; never type one by hand.

## Layout

- `src/sim/` the engine. Rigid bodies made of parts: lumps, foils, motors, rotors, contacts, launchers, hooks. Fixed 240 steps a second, repeatable, no graphics, imports nothing from outside its folder. Also what load and wounds do to whoever is at the controls (`body.ts`) and whether a machine is finished (`fate.ts`), and things that move by themselves and can be stood on (`platform.ts`, with `waves.ts` under them and `cable.ts` across them).
- `src/vehicles/` vehicles as data: Spitfire LF Mk IX, Bf 109 G-6, Fw 190 A-5, P-47D-10, A6M2 Zero (Model 21), and a truck to keep the engine honest. Also USS Essex, and a stand-in hook for trying her with aircraft that never had one.
- `src/pilot/` `instructor.ts` turns an aim direction into stick and rudder. `pilot.ts` is the AI, which only picks an aim point, a throttle and a trigger. `know.ts` flies a spare copy of each machine for a few seconds to learn what it can do; `foresee.ts` thinks up to 12 seconds ahead with that, for both sides, and picks the way out that leaves the pilot best off, energy included.

Every flight is recorded as it happens (`recorder.ts`, `track.ts`; `replay.ts` runs one again) and can be gone through afterwards: J in the game, or `src/game/after.ts`. Nothing leaves the player's computer unless they save it and send it.

    node tools/flight.mjs flight.json                        what happened, in words
    node tools/flight.mjs flight.json at 83.2                everything known about one moment
    node tools/flight.mjs flight.json hands 80 90            every key, mouse movement and message, in order
    node tools/flight.mjs flight.json table 0 80 90 0.1 y ias gy in.pitch act.elevator    figures of machine 0 as CSV
    node tools/flight.mjs flight.json picture 80 90 0.05     aim, camera and keys as the player had them, as CSV
    node tools/flight.mjs flight.json columns                what there is to ask for

`node checks/page.mjs` presses J in the built page in every state (flying, shot down, crashed, passed out, paused, on the menu). It needs Chrome, so it is run by hand: set `CHROME` to its path if it is not found.

`wits` checks that AI pilots look after their energy. For anything that changes how they fight, compare them with the ones on `main` in many simulated duels:

    node tools/duels.mjs 24                                  24 of each: now against before, and each of them against a pilot who zooms
    node tools/duels.mjs 24 origin/main 0.45,0.9 zoomer,zoomed    two skills, starting just as the other zooms away
    node tools/duels.mjs 24 origin/main 0.9 rival fw190:p47,p47:fw190    other aircraft: ours, then the opponent's

Between pilots of equal skill, small differences are luck: 24 fights only show big ones. The older pilot is read from the ref with everything in `src/pilot` as it was then; the aircraft and the engine are the ones in your folder.

In a fight with several on a side, `src/game/ranks.ts` says who is good: each four has a leader well above the slider, a second leader a little above it, and two beginners. It is data, one mix for each side. Beginners shoot badly, take the bait, and are seconds late to see who is behind them.

The situations on the menu are data in `src/game/scenes.ts`: where each side starts, how high, how fast and which way, and how close somebody has to come before the other side notices (`sees`, for a bounce). `scenes` checks that everybody starts flying well in each of them.

The test range (`src/game/range.ts`) measures climb, turn and roll as the player flies and keeps the best of each aircraft at each starting height, until the page is closed. Only what is flown within 500 m of that height counts. Climb is over 10 s with speed gained counted as height, so a zoom does not count for more than it is; a full circle may cost 30 m of height or speed; roll is over half a second. A circle flown by hand can still be a little quicker than the steady ones in the trials, because of those 30 m.

How a pilot fights comes from what the two machines can do, never from their names. `know.ts` flies a spare copy of each to find out, at 2,000 m and, for a fight that starts above 5,000, at 8,000 as well, because engines made for thin air change the order. One who is out-turned but has something over the other at speed fights in passes: straight on after the pass, and back only once there is room to come round and meet him nose to nose (`leaves` and `comeback` in `foresee.ts`). Everybody else looks ahead and picks the best way out.

Some things every pilot can do, whatever the skill: fly smoothly when there is nothing to shoot at, and get out of a dive by the shortest way (`pullout.ts`), which at high speed can mean pulling at once rather than rolling level first. Knowing when to leave somebody alone comes with skill (`above` in `pilot.ts`). Below about 0.5 a pilot follows an enemy down until the height is gone; from 0.85 he works out whether he can catch him, and if not stays up, and after a pass goes back up and waits for the next. To try that:

    node tools/duels.mjs 40 origin/main 0.9 above,ace bf109:spitfire    starting 1,500 m above a beginner

How it feels to fly has checks of its own: `limits` compares the instructor with the best the airframe can do, `wobble` lowers the nose, `handover` goes from a held key to the mouse, `rolling` rolls while pulling, at and after the stall, `camera` watches the view through loops, scissors and looking around, `smooth` replays hand movements, `mouse` replays a real mouse with the false movements the browser sometimes adds. In the game, F3 shows frame rate, controls and what limits the aircraft.
- `src/render/` three.js. The eye stays at the origin and the world moves past it. `spitfire.ts`, `bf109.ts`, `fw190.ts`, `p47.ts` and `a6m2.ts` draw the aircraft from measured sizes with the tools in `kit.ts`; `checks/shape.ts` compares them with the outlines of the real ones and with the ones the sim flies. The 109's slats are drawn sliding out as the angle of attack rises; the angles are an estimate, and the sim itself treats them as a higher stalling angle.
  V goes from outside to the cockpit, to over the nose, and back; only the Spitfire has a cockpit so far. `cockpit.ts` draws any cockpit from data: dials, lamps, levers and a reflector sight that read the machine as it is. `cockpits/spitfire.ts` is the Mk IX, with its sources. The pilot's head leans with the aircraft (`src/game/head.ts`). To give another aircraft one, describe its inside there, add it to `ROOMS`, mark what only shows from outside in its drawing (`outside`), and give its engine `full`, the intake pressure at full power, for a boost gauge. `checks/cockpit.ts` sees that the sight points where the rounds go and the dials tell the truth.
- `src/game/`, `src/main.ts` ground, camera, figures on screen, sound, menu.

  The bead at the top of the screen is a slip gauge: it rolls to the side whose pedal sets the aircraft straight, and with the instructor off it names that pedal. It and the turn and slip gauge in the cockpit both read `lean` in the engine, the sideways force a seat feels, not the angle to the air.

A controller works beside the keys and mouse, and whichever was used last has the aircraft. `src/game/pad.ts` reads it and lists the buttons, `thumbs.ts` says what the sticks do, `lookout.ts` where the camera looks. The left stick is the stick, straight to the controls (`steer` in `instructor.ts`) for most of its travel it is a share of the hardest turn there is, and the last bit is the bare elevator, which stalls. While Square is held it moves the aim circle instead and the instructor follows, as with the mouse, because a simulated thumb stayed closer to a target that way in a comparison (0.6 degrees off against 1.6 in a Spitfire's turn, 0.9 against 5 on a weaving target; the thumb flying direct was a crude one, so take the order, not the size). Chrome on Windows cannot shake a PS5 controller itself, so `sony.ts` talks to it directly over WebHID once the player has allowed it in the menu. Over Bluetooth that makes the controller stop speaking the browser's language, so the same file then reads it too. To give a button a job, add it to the actions in `main.ts` and to `HELP` in `pad.ts`; L3 is free, but a hard push on the stick clicks it by accident. `pad` checks it, `node checks/page.mjs` flies the built page with a made up controller, and `node tools/flight.mjs flight.json pad 80 90 0.05` shows the sticks of a recorded flight.

## What goes in the engine

The engine may be reused for other flying games, so it has to stand alone: `src/sim/` can be copied out as it is, and `npm run typecheck` also builds it by itself, without a browser. How things behave goes there and works for any vehicle. Facts about one aircraft are data in `src/vehicles/`. Drawing, camera, keys, words for the player and what an AI pilot decides stay outside, and reach a machine only through its inputs. If a rule needs the name of a part, the name goes in that vehicle's plan (`crew`, `needs`, `supplies`), not in the code. `checks/honest.ts` fails if the engine names a vehicle or one of its parts, or if anything outside changes a machine directly.

## How the flight model works

Each wing is 16 strips. Every strip sheds a vortex, and each strip feels the wash of all the others, so induced drag, tip losses, roll damping and downwash at the tail come from the shape. Sections stall with a delay; a strip that lets go takes the ones within about a chord along, as in wind tunnels, so that no sliver stalls alone. Past the stall they are pushed square to their surface like a plate of their length, and the dead air behind a stalled wing evens out along it. That part is held against wings measured up to 70 degrees, held still and turning on NACA's spinning balance (TN 633), and the whole against real spins (below). The airscrew is worked out blade by blade, with a constant speed governor, slipstream, torque, gyroscopic effect and uneven thrust when tilted. Engine power follows intake pressure; a lever setting eased off to less pressure can have a power curve of its own (`eased`), since high up it loses little against full power. An engine is cooled by a liquid or, with `fins` in its data, by air on its own cylinders (NACA report 612), with or without a fan; its cylinders can be parts of their own (`pieces`), so it runs on when some are shot out. `fins` checks that. A motor can have a turbosupercharger (`turbo`): a wheel driven by the waste gas, with its own inertia, a regulator and a top speed, fed through ducts and pipes that can be shot open, and whose waste gas pushes. It can also have a liquid let into the intake for more boost (`inject`), from a tank that runs dry. `turbo` checks both, and `propeller` checks an airscrew against NACA's flight tests. Controls stiffen with speed. Wings break when the bending load says so.

## Measured against real trials

`checks/trials/spitfire9.ts`, `bf109g6.ts`, `fw190a5.ts`, `p47d.ts` and `a6m2.ts` hold the trials of the Spitfire LF Mk IX, the Bf 109 G-6, the Fw 190 A-5, the P-47D-10 and the A6M2 Zero: every figure has its source, weight, boost and speed, and says whether it was measured, worked out or quoted second hand, and how the aircraft differed from ours. Each is marked `tuned` (numbers were set to it, so a match proves little) or `kept` (never adjusted to, though it was in view while working).

To add an aircraft: describe it in `src/vehicles/`, write its trials in `checks/trials/`, list the set in `checks/trials.ts`, then run `node checks/go.mjs trials`.

`checks/spin.ts` does the same for stalls and spins. `src/vehicles/bt9.ts` is there only for that: a trainer NACA weighed, balanced and spun in 1940 (TN 769), shaped like the North American BT-9, with no fitting of its own to those spins. It spins at 41 to 43 degrees to the air against 43 to 45, falls up to 16% too fast, turns 4 to 23% slower for its speed, and comes out in 1.2 to 1.7 turns against 0.75 to 1.75. With rudder alone and the stick held back it never comes out, and nor did the real one to the right within four turns; to the left the real one did, in about two.

For the Spitfire:
- **Published:** wing shape and sections, weights, gear ratio, airscrew size, engine ratings, blower gear change height (from the trials), fin and rudder size (measured on a Va; assumed the same here).
- **Worked out from trial readings:** engine power above full throttle height, from the boost recorded on the climbs of BS.543. Radiator flap drag, from the climb of JL.165 with flaps open and shut.
- **Estimated:** tailplane, balance, blade shape, how blades hold on past the stall, exhaust thrust, heat flow.
- **Fitted:** body drag, stalling angles (the tufts and the highest lift in NACA's stall report on a Va, L-353), the Mach number where blade drag rises.

For the Bf 109 G-6, pinned to W.Nr. 16 476 as Messerschmitt tested it in spring 1943 at 1.3 ata, without gun pods. Full throttle in the game is 1.42 ata, which was cleared later that year. Some trials are of a G-1 or G-2, with the drag of the later gun bulges taken off.
- **Published:** wing area and span, weights, airscrew size, engine ratings. Positions and outline are measured off a drawing.
- **Fitted:** body drag (speed at sea level), radiator flap drag, aileron effect and stiffness (roll of an F-2 from 200 to 800 km/h, speed held), wing Mach numbers (the 1943 dives), stalling angles (the lift of an E in a glide, and speed left after a G-2's hard turns), engine power within about 1%.
- **Estimated:** where the weight sits, blade shape, heat flow.
- **Never adjusted to:** speed at height (within about 2%), and Finnish times for speeding up and slowing down (14%), the first outside check on how energy is kept, though quoted second hand.

For the Fw 190 A-5, pinned to early 1943 with the BMW 801 D-2 at its full 1.42 ata, two MG 17, two MG 151/20 and two MG FF/M, no rack. British and Soviet trials are of a captured A-3 and A-4.
- **Published:** span, areas, weights, balance limits, control travel, engine power and heights, all from Focke-Wulf's handbook. Outline and places are measured off its drawings.
- **Fitted:** body drag (the maker's emergency speeds), stalling angles (wind tunnel lift, quoted), aileron effect and stiffness (roll in NACA report 868, from British trials), blade drag rise, engine power above and between the published points.
- **Estimated:** where the weight sits inside the balance limits, blade shape, the fan, cylinder head heat.
- **Never adjusted to:** combat power speeds (within about 2%), speeds of W.Nr. 861 (2%) and of the A-3 (3%), the maker's climb (6%), a dive to Mach 0.79 (3%).

For the P-47D-10, pinned to AAF 43-75035 as Wright Field tested it in October 1943 (report Eng-47-1652-A): 56 inHg and 2,700 rpm with water, narrow Curtiss blades, 13,234 lb. Not the wide blades and higher boosts of 1944. Full throttle is that rating; 100% is 52 inHg without water.
- **Published:** span, areas, twist, control travel, weights, engine power at every height (measured with a torquemeter), turbo speeds, airscrew size. NACA: wing drag, where its shock starts, lift against Mach, the airscrew's efficiency. Outline and places are measured off NACA's drawings.
- **Fitted:** body drag (speed at sea level), cooling flap drag, stalling angles, aileron effect and stiffness (roll of a C-1), how the blades stall, turbo efficiency (its measured speeds).
- **Estimated:** how the empty weight is spread, cylinder head heat, how hard the waste gas pushes.
- **Never adjusted to:** speed at height (within about 2%), an earlier P-47D without water (speed 2%, climb 6%), a dive worked out by NACA (2%).

For the A6M2 Zero, pinned to the Model 21 of 1941 to 1942: folding tips, Sakae 12, two 7.7 mm and two short 20 mm with 60 rounds each, no drop tank. The trials are American, of number 4593, which came down on Akutan in June 1942 and was repaired, at 5,555 lb and about rated power. 100% throttle is rated power; full throttle is take-off power, for which no trial was found.
- **Published:** span, length, wing area, empty weight, tanks, skin thickness, no armour and no sealing, a float carburettor that cuts out in negative G.
- **Quoted:** engine power from the Japanese manual, wing sections, load factors. Places and outline are measured off a modern three view drawing, not one of Mitsubishi's.
- **Fitted:** body drag (speed at sea level), stalling angles (the stall in that trial), aileron effect and stiffness (roll from two NACA reports, read second hand).
- **Estimated:** where the weight sits inside the quoted balance limits, blade twist, take-off power high up, head temperatures, tail strength.
- **Never adjusted to:** speed at height (within about 3%), climb (right at sea level, 20% too good at 15,000 ft and above).

## Limits

[docs/limits.md](docs/limits.md) lists what limits each aircraft, with real figures, how good each source is and what is built. Fuel, oil and coolant stop in negative G, full power has a clock, and the pilot blacks out, all from per-aircraft data; `src/game/advice.ts` tells the player what is going on and why.

In a fight nobody reads, so the state of the airframe and the pilot is heard: it creaks from the design load on, more and louder towards breaking (`cues.ts`, `creak.ts`), and the pilot's breath follows the strength spent (`breath` in the engine's `body.ts`). The view darkens or reddens as before. One short line at a time is shown for what can be neither heard nor seen, and for creaking and tiredness too if the sound is off. Every warning, shown or not, is recorded and explained in the debrief. `cues` checks it.

Speeds and loads not to be exceeded are in `src/vehicles/book.ts`. `strain` checks it.

## Damage

[docs/damage.md](docs/damage.md) says how each aircraft is built, what its systems do, where the armour is and how good each figure is. A round goes through what is really in its way: skin, spar, tanks, pipes, pumps, cables, armour, the pilot. Liquids leak at the speed their pressure gives, what runs on them stops, and wings bend, twist, flutter and break under the air loads. `damage` checks it. To give a new aircraft a damage model, list its parts, `supplies`, `crew`, `takes` (the hardest crash that leaves a wreck), `needs` (what it cannot fly without) and wing `build` in its file in `src/vehicles/`.

## Crashes

What is left after hitting the ground follows from the blow: the speed into the ground with the weight behind it, and the grip on the ground over the speed along it. Past what the structure can take in (`takes` in the plan) nothing is left; the engine says so once (`wreck`) and the machine is no longer there. Short of that it breaks part by part, stays down and slides to a stop. [docs/damage.md](docs/damage.md) has the figures and sources, `crash` checks it.

## Collisions

Machines are followed part by part: where a part of one is in the same place as a part of another, both are crushed against each other (`src/sim/clash.ts`). The force is what crushes the structure plus the weight stopped every second times its speed, as measured when an F-4 was flown into concrete. It acts where they touch, breaks what is there, and past `takes` leaves nothing. A turning airscrew cuts what it meets and loses the ends of its blades, in the air or on the ground; blades of unequal length then shake the aircraft and wear out the engine, less so with the throttle back. [docs/damage.md](docs/damage.md) has the figures and sources, `collide` checks it.

## Carrier

[docs/carrier.md](docs/carrier.md) says how the moving deck, the wind over it, the wires and the hook work, where the figures come from and what is left out. `carrier` checks it: it takes off and lands with every aircraft in several seas, and puts the truck on the deck as well.

## Known gaps

- The Spitfire's cockpit is a mock-up: the eye, seat, stick and levers are placed by eye, good to about 5 cm. The dials for oxygen, oil temperature and trim stand still, because the sim has no such figures, and oil pressure is only there or not. The artificial horizon never topples. The mirror shows nothing. Its windscreen follows photographs and is wider at the foot than the one drawn outside, which looks too narrow there.
- The sim's 109 loses its roll at about 650 km/h indicated and rolls the wrong way above that, because the wing twist figure was fitted to the roll of an F-2 at lower speeds. That looks too early for the real aircraft, and has not been checked against dive tests. AI pilots keep below it.
- A pilot of skill 0.9 who starts 1,500 m above is shot down half as often as before, but also shoots down fewer in four minutes: most of those fights end undecided. Keeping the height is safe; hitting anything in a fast dive is still hard for him.
- From a level head on start a 109 usually loses to a Spitfire flown as well: at 2,000 m ours turns worse and has nothing over it at speed, so there is no pass to make. An average Fw 190 or P-47 pilot still loses more often than not to a better turner. Fights in passes often end undecided, and the way out goes downhill, so a long one ends near the ground.
- In the high altitude duel a P-47 or Fw 190 flown by the AI still loses more fights than it wins. Knowing what each aircraft can do up there keeps the fight higher, but did not show more wins in 10 fights each.
- `know.ts` tries each machine for under a second with the engine still picking up, so it takes all of them for slower than they are. It is the same for both sides, and was left alone.
- Measured climbs of the 109 disagree with each other: W.Nr. 16 476 with gun pods climbs about 15% worse than ours, a Finnish G-2 about 12% better. They are shown, not judged.
- The 109's quickest level circle takes about 21.6 s against 20 s quoted from a Soviet trial.
- The Fw 190 at emergency power is about 1.5% slow at sea level and 7% slow at 10 km. The British A-3 climbed far worse than ours at 3,250 ft and 11% worse at 16,000, which does not fit its own level speed or the maker's climb; they are shown, not judged. Its circle takes 24 s against 22 to 23 quoted from Soviet trials.
- The P-47's tail wheel turns freely; the real one could be locked with a lever for take-off and landing. Its trim tab is fixed for cruising at about 300 mph, so the stick has to do the rest.
- The P-47 climbs about 6% better than the earlier machine without water, rolls 14% too fast at 260 mph and 8% at 300, and is within 7% at the other speeds, and no measured turning or acceleration figures were found for it. Its cylinder head temperatures were set to land between normal and the red line, not matched to a trial.
- How fast the 109 has to go before its ailerons work backwards is not settled. Ours, about 745 km/h indicated at 1 km, follows the roll measured on an F-2 up to 680. A forum estimate from the same German report is 611 mph, disputed there as to whether indicated or true, and a US study of 1944 is quoted at 850 mph. No document was seen.
- The Zero climbs about 20% better than number 4593 from 15,000 ft up, though its speed there is right. Another captured one, P-5016, climbed better than 4593 even with its engine held to 2,050 rpm, so the two trials do not agree. Its best circle, about 16 s at 1,000 m, has only War Thunder's 16 to 18 s to compare with.
- The Zero's roll comes from NACA reports read second hand on a forum; the reports could not be opened. An estimate by the same author has it a third quicker at 200 mph. How fast it goes before its ailerons work backwards was not found.
- The Zero has its own arrester hook. It is short, so it reaches the deck only with the tail down: come in at about 122 km/h. How much it can bear is an estimate.
- How much more a wing twists near the speed of sound is counted for the P-47 only (`twistMach`), from the curve NACA report 868 works out for the C-1: 31% of the aileron lost at 400 mph indicated, all of it at 545. The others grow with wind pressure alone. The Fw 190 reverses at about 850 km/h indicated, and no source was found to check that.
- The roll trials of the Fw 190 and P-47 let the speed drift during the roll, which flatters them by 10% or so at the ends. The 109's and Spitfire's hold it (`steady`). The Spitfire rolls left faster than right by more than NACA measured on a Va at 110 mph (0.079 against 0.091 in helix angle); part of that is its stronger engine.
- The Spitfire still climbs up to 9% too well between 14,000 and 22,000 ft, and about 7% too well at +25 lb.
- No measured dive, zoom, acceleration or turning figures were found for this exact Spitfire. `energy` prints what the sim does but cannot judge it.
- The Spitfire tailplane, weight distribution, blade shape and some drag areas are estimates, and drag and stalling angles were fitted to match trials. Some targets are figures published for another sim (IL-2), not original trial reports.
- No measured rate of roll while pulling hard was found for either aircraft. NACA's stall report on a Spitfire Va only says in words that the ailerons stayed unusually effective at and past the stall.
- Not modelled: buffeting loads, wing twist in detail, trim wheels, mixture, gusts. Wind blows only in the carrier situations.
- Damage places are good to 10 or 20 cm and many strengths are estimates; [docs/damage.md](docs/damage.md) lists them and what is left out. The vortex wake is fixed to the body, which matters most at the edge of the stall.
- Stalls and spins: no measured spin of any of the five fighters was found, so they rest on the trainer. What open gun ports do to the Spitfire's stall (a slow roll to the right) is left out. How far a pilot can really haul the Spitfire's elevator at 450 km/h is good to about half. A spin held for long with the throttle open goes flat, and no test of that was found.
