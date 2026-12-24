# Damage

How a hit works, what each aircraft is built of, and how good each figure is. Aircraft: Spitfire LF Mk IX (Merlin 66, 1943, standard wing) and Bf 109 G-6 (spring 1943, no gun pods). The data itself is in `src/vehicles/spitfire.ts`, `bf109.ts` and `materials.ts`, with a note at each figure; the engine that uses it is `src/sim/harm.ts` and `machine.ts`, which know nothing of aircraft. `node checks/go.mjs damage` tests all of this.

Grades: **published** (manuals, handbooks, measured plates), **quoted** (second hand), **War Thunder** (its figure for this same variant, used where nothing better was found), **estimated**.

## What happens to a round

It flies on through everything in its line. Each thing it meets is measured in mm of hard steel plate, and takes that much off what the round can still go through. A round slows as it flies, and what it can go through falls with it.

- **Skin** lets nearly anything in. **Fuel** and **engines** stop a lot. **Armour** either stops the round or does not.
- **Shells** burst at the skin: they take away sheet, throw splinters, and armour shelters what is behind it.
- **Liquid** leaks at the speed its pressure gives through the size of hole there is. A self sealing tank closes small holes.
- **Fire** needs a leak of fuel or oil and something to light it. It eats what is near it, burns what leaks, and can be blown out in a fast dive.

Nothing has a shared pool of hit points. An aircraft is finished when something it cannot do without is: the pilot, the tail, a wing, pitch control, or the engine.

## Wings and body

| | Spitfire | Bf 109 | Grade |
|---|---|---|---|
| Spar | one, a quarter back; each boom is five square tubes inside each other | one I beam, about 45% back | published; quoted |
| What carries the bending | 80% spar, 20% skin | 68% spar, 32% skin (a German report says the skin takes a good share) | estimated |
| What carries the twist | the thick skinned nose ahead of the spar | skin ahead of the spar | published; share estimated |
| Wing breaks at, in the sim | 10 to 10.5 g pulled, 5.3 pushed | 10 to 10.5 g pulled, 5.2 pushed | Spitfire: two early wing tests (quoted), and War Thunder's 10 and 5. 109: about 11 from its design load (estimated); War Thunder says 13 and 6, but not at what weight |
| Starts to bend for good | at 80% of that | the same | estimated |
| Ailerons start to flutter | 774 km/h indicated, off by about 810 | 790 km/h, off by about 830 | War Thunder. The manuals stop at 724 and 750 |
| Twist and tail strength | half as much again as the hardest flying inside the limits asks for | the same | estimated |

A hole in the spar boom, in the web and in the skin each cost their own share of strength, so where a round goes matters. A bent wing flies crooked and is weaker the next time.

## Systems

| | Spitfire | Bf 109 | Grade |
|---|---|---|---|
| Fuel | 218 l above, plain; 168 l below, self sealing; ahead of the pilot | 400 l behind and under the pilot. A captured G had tanks that mostly did not seal: here it closes rifle holes only | published; published, sealing estimated |
| Cooling | radiator in each wing, header tank over the reduction gear | radiator in each wing, each with a shut off valve (**X**), two header tanks | published; quoted. How many G-6 had the valves is not known |
| Oil | tank under the engine, cooler in the left wing. Turns the blades | ring tank behind the airscrew, cooler under the nose | published; quoted |
| Compressed air | guns, flaps, radiator flaps, brakes, blower gear | none | published |
| Current | blower gear and radiator flaps; without it, low gear and flaps shut | fires the guns, turns the airscrew blades | published; quoted from the K-4 manual |
| Hydraulics | wheels only, with a gas bottle to get them down once | wheels and radiator flaps | published; quoted from the K-4 manual |
| Flaps | by air | wound by hand | published |
| Elevator | cables | rods | estimated |

Pump, generator, battery, bottles and ammunition boxes are parts of their own, placed to within 10 or 20 cm from drawings and descriptions.

How long an engine lasts once dry comes out of its heat: about 40 seconds at full throttle after the coolant has gone. Pilots remembered anything from one to fifteen minutes between the hit and the stop.

## Armour

| | Spitfire | Bf 109 | Grade |
|---|---|---|---|
| Behind the back | 7 mm | 8 mm | quoted; published |
| Behind the head | 6 mm | 10 mm, on the hood | quoted; published |
| Under the seat | 4.5 mm | none | quoted |
| Behind the tank | none | 19 mm of dural sheets | published |
| Windscreen | 41 mm glass | 60 mm glass | quoted |
| Ammunition boxes | 3 mm | none | War Thunder |
| Over the upper tank | 3 mm dural | none | quoted |

Dural counts as 0.3 and glass as 0.2 of steel of the same thickness, both estimated.

## Guns

| | Through plate, close up | Explosive | Grade |
|---|---|---|---|
| .303 piercing | 11 mm (proof test: 10 mm at 100 yd) | | published |
| 20 mm Hispano | 22 mm solid | 10 g | War Thunder; published |
| 20 mm MG 151 | 26 mm piercing (24 at 100 m) | 18.6 g mine shell | published |
| 13 mm MG 131 | 19 mm piercing (17 at 100 m) | 1.2 g | published |

The order of rounds in the belts is an estimate.

## The pilot

Head, chest, each arm and the legs can be hit. A wound costs the strength of that limb on the stick or pedals, and bleeds. Lost blood lowers the G you can stand, through the same body model that greys and blacks out. Fainting comes at 35 to 40% lost, death at about half (textbook); how fast wounds bleed is an estimate.

## Hits it takes

From the check, with hits spread over the middle of the aircraft, half of the trials needed no more than this. No wartime count for these two aircraft was found, so nothing here was tuned to one.

| | From behind | From the side |
|---|---|---|
| Bf 109, .303 | about 100 | about 60 |
| Bf 109, 20 mm Hispano | about 10 | about 4 |
| Spitfire, 13 mm | about 20 | about 15 |
| Spitfire, 20 mm MG 151 | about 8 | about 3 |

That is to be finished on the spot. A slow leak takes far fewer.

## Not modelled

Gun jams from hits, tyres, radio, oxygen, trim, icing, the drop tank, separate engine cylinders, and pilots baling out as a person with a parachute. A bent wing flies bent but is not drawn bent. Bullet holes are drawn about six times life size so they can be seen; shell holes are true to size.

## Sources

- Pilot's Notes, Spitfire IX, XI and XVI (systems, limits).
- US Army intelligence bulletin on a captured Bf 109 G, Tactical and Technical Trends 1943, lonesentry.com (armour, tanks, windscreen).
- Bf 109 K-4 and Spitfire IX manuals for DCS World, which draw on the original handbooks (electrics, hydraulics, tank sizes).
- Measured Spitfire plates and drawings, forum.dcs.world topic 312588; plate weights, ww2aircraft.net thread 41149.
- 109 spar and skin, radiator valves, oil tank, cooling losses, cartridge data: il2sturmovik forum topics 32748, 25340, 70201, 73423, 36384.
- .303 proof tests: British Military Small Arms Ammo. MG 131, 20x82 mm, Hispano HS.404: Wikipedia.
- War Thunder's pages for the Spitfire LF Mk IX and Bf 109 G-6.
