# Damage

How a hit works, what each aircraft is built of, and how good each figure is. Aircraft: Spitfire LF Mk IX (Merlin 66, 1943, standard wing), Bf 109 G-6 (spring 1943, no gun pods) and Fw 190 A-5 (early 1943). The P-47D-10 (October 1943) has [its own section](#p-47d-10). The data itself is in `src/vehicles/spitfire.ts`, `bf109.ts`, `fw190.ts`, `p47.ts` and `materials.ts`, with a note at each figure; the engine that uses it is `src/sim/harm.ts` and `machine.ts`, which know nothing of aircraft. `node checks/go.mjs damage` tests all of this.

Grades: **published** (manuals, handbooks, measured plates), **quoted** (second hand), **War Thunder** (its figure for this same variant, used where nothing better was found), **estimated**.

## What happens to a round

It flies on through everything in its line. Each thing it meets is measured in mm of hard steel plate, and takes that much off what the round can still go through. A round slows as it flies, and what it can go through falls with it.

- **Skin** lets nearly anything in. **Fuel** and **engines** stop a lot. **Armour** either stops the round or does not.
- **Shells** burst at the skin: they take away sheet, throw splinters, and armour shelters what is behind it.
- **Liquid** leaks at the speed its pressure gives through the size of hole there is. A self sealing tank closes small holes.
- **Fire** needs a leak of fuel or oil and something to light it. It eats what is near it, burns what leaks, and can be blown out in a fast dive.

Nothing has a shared pool of hit points. An aircraft is finished when something it cannot do without is: the pilot, the tail, a wing, pitch control, or the engine.

## Wings and body

For the Fw 190 the layout is from Focke-Wulf's handbook (published), the armour is quoted, the wing loads and flutter speed are War Thunder's, and the shares are estimates.

| | Spitfire | Bf 109 | Fw 190 A-5 | Grade |
|---|---|---|---|---|
| Spar | one, a quarter back; each boom is five square tubes inside each other | one I beam, about 45% back | a main spar in one piece from tip to tip, and a rear one that stops at the body | published; quoted |
| What carries the bending | 80% spar, 20% skin | 68% spar, 32% skin (a German report says the skin takes a good share) | 65% spar, 35% skin | estimated |
| What carries the twist | the thick skinned nose ahead of the spar | skin ahead of the spar | the skin between the two spars | published; share estimated |
| Wing breaks at, at full weight | about 10 g pulled, 5.3 pushed | about 13 g pulled, 6.4 pushed | about 13 g pulled, 7 pushed | Spitfire: two early wing tests (quoted), and War Thunder's 10 and 5. 109: War Thunder's 13 and 6; its design load suggests nearer 11 (estimated) |
| Starts to bend for good | at 80% of that | the same | the same | estimated |
| Ailerons start to flutter | 774 km/h indicated, off by about 810 | 790 km/h, off by about 830 | 912 km/h, off by about 950 | War Thunder. The manuals stop at 724 and 750 |
| Twist and tail strength | half as much again as the hardest flying inside the limits asks for | the same | the same | estimated |

A hole in the spar boom, in the web and in the skin each cost their own share of strength, so where a round goes matters. A bent wing flies crooked, is drawn bent, and is weaker the next time.

## No two alike

An aircraft is made a little different each time it appears, and no two hits do quite the same. The dice only ever set a cause, never a result, and the averages are the figures in the rest of this page. The same seed gives the same outcome every time, and nothing here changes how an undamaged aircraft flies.

| What varies | How much (one standard deviation) | Grade |
|---|---|---|
| Strength of each wing panel and of the body | 4.5% in all: half of the spread between aircraft, half between the parts of one | computed from 14 aluminium box beams broken in US Navy tests, NADC-72056-VT table 3 |
| Toughness of pumps, pipes, tanks and the rest | 20% | estimated |
| Speed at which an aileron or elevator starts to flutter | 2.5% | estimated |
| Plate and skin a round meets | 5% | estimated |
| How much harm a hit does | 35% | estimated |
| Explosive in a shell | 10%, and 3% are duds | estimated |
| How far a shell goes before it bursts | 22 cm on average, often less, now and then much more | estimated |
| Splinters | number, direction and size all differ | estimated |

A round is also turned aside a little by each thing it goes through.

In the check 40 Spitfires are pulled until they break: 9.0 to 11.1 g, 10.2 on average, and it can be either wing. The Bf 109 goes from 11.3 to 12.9, sometimes at the body behind the pilot instead of the wing.

## Where it breaks

A wing or body parts at the worst hole in it. With no hole it parts near the end that carries the load, at a point that differs each time. The sim keeps that place, and the drawing cuts the real skin there along a ragged line: both sides show curled bare edges, the lining, the next frame, snapped stringers and the stumps of the spar. The piece that falls away is the piece that was lost. The air load is still counted by whole panels, so the stump left on the aircraft is drawn but lifts nothing.

## Hitting the ground

A blow is worth the speed into the ground, with as much of the weight as is behind the point that hits, plus the grip on the ground over the speed along it for as long as the blow lasts. Blows add up. Past 1,070 J for each kg of aircraft nothing is left: it blows up with what fuel it had. In the check that means anything steeper than about:

| Speed | Spitfire | Bf 109 |
|---|---|---|
| 180 km/h | 21 degrees | 18 degrees |
| 270 km/h | 9 | 8 |
| 360 km/h | 6 | 6 |
| 540 km/h | 5 | 5 |

Gentler than that it breaks part by part and slides to a stop. A wheels up landing at 160 km/h slides 170 to 190 m through a field and stays whole. A light touch at high speed may still be flown away from.

| | Figure | Grade |
|---|---|---|
| Hardest crash that leaves a wreck | 1,070 J/kg. NACA's FH-1 fighters, flown into the ground at 4 to 27 degrees and about 110 mph: at the steepest the nose broke off and the cockpit held | worked out from the published crash; that nothing is left beyond it is estimated |
| Grip of a crushed underside on soft ground | 2.4 times that of a whole one: 6 g against 2.5 g for two transports that came down alike | published, one pair of crashes |
| Springing back | crushed sheet does not: scraping points push back a tenth as hard on the way up | estimated |

Water counts as soft ground.

## Running into each other

Every part that weighs something or can be hit is a box where it really is. Where boxes of two machines share the same space, both are pressed into each other. The force between them is Riera's: what it takes to crush the structure, plus the weight stopped every second times its speed. The face between the two moves at the speed where both push equally hard, so the lighter built one is used up faster.

- Skin and spar go as the crushing gets to them, so a clipped wing tip costs a wing tip and a wing hit further in comes off there.
- The push acts where they touch, so they spin as well as slow. No more of it reaches the rest of the aircraft than the joint can carry; beyond that the part tears off.
- What does come through adds to the same 1,070 J/kg as hitting the ground. Past that the aircraft is gone.

| | Figure | Grade |
|---|---|---|
| Share of the weight that counts as being stopped | 0.9: a full scale F-4 flown into concrete at 215 m/s | published |
| What crushes the structure | 4,600 J for each kg. For that F-4 the stopping of the weight came to 8 to 10 times the crushing | worked out from the published ratio; that it holds for these aircraft and all their parts is estimated |
| A part torn at its joint | comes off after swinging about 9 degrees | estimated |
| Wing pushed along the chord | about 1.4 times as strong as upwards, from the share of the skin | worked out, as a plain box |

## Airscrew strikes

A turning airscrew is a disc with gaps. Its blades throw what they meet aside at their own speed, which slows the engine and costs the blades their ends. On the ground each blade is bent as far as it reaches in. What follows:

- **Shaking.** Blades of unequal length pull the hub round with them, with the square of the engine speed. 15% off one blade shakes a P-47 at about 0.4 g at full power, and less than half of that throttled back.
- **Less pull.** That same blade costs about 10% of the thrust, from its curled end standing in the stream.
- **Engine wear.** The shaking eats at the mountings, with the third power of the load. A minute at full power like that ruins most of the engine's soundness; throttled back it loses a few percent.
- With half of the blade length gone the airscrew comes off. A deep strike can stop the engine dead.

The weight of the blades (60% of the airscrew), the 5 cm of curled end, how unevenly blades bend and what the mountings stand are estimates. Thrust and shaking were not matched to a measured strike; none was found.

## Systems

| | Spitfire | Bf 109 | Fw 190 A-5 | Grade |
|---|---|---|---|---|
| Fuel | 218 l above, plain; 168 l below, self sealing; ahead of the pilot | 400 l behind and under the pilot. A captured G had tanks that mostly did not seal: here it closes rifle holes only | 232 l and 292 l under the cockpit floor, both self sealing | published; published, sealing estimated |
| Cooling | radiator in each wing, header tank over the reduction gear | radiator in each wing, each with a shut off valve (**X**), two header tanks | air, blown by a fan. No coolant to lose | published; quoted. How many G-6 had the valves is not known |
| Oil | tank under the engine, cooler in the left wing. Turns the blades | ring tank behind the airscrew, cooler under the nose | tank and cooler are rings in the lip of the cowling, behind armour | published; quoted |
| Compressed air | guns, flaps, radiator flaps, brakes, blower gear | none | none | published |
| Current | blower gear and radiator flaps; without it, low gear and flaps shut | fires the guns, turns the airscrew blades | nearly everything: guns, flaps, wheels, airscrew blades | published; quoted from the K-4 manual |
| Hydraulics | wheels only, with a gas bottle to get them down once | wheels and radiator flaps | brakes only, not modelled | published; quoted from the K-4 manual |
| Flaps | by air | wound by hand | electric, stay where they are without current | published |
| Elevator | cables | rods | rods | estimated |

The battery sits beside the electric line, not in it. With the battery shot out a running generator goes on working everything; with the generator shot out the battery does, until it is empty (times are estimates). Only without both, or with the battery gone and the engine stopped, is the current lost. The US Army's P-38 handbook says so of its battery switch: it "cuts out the battery, leaving the rest of the system operating on the generator(s)" (published, but another aircraft); the 109 K-4 has separate breakers for battery and generator (quoted from its DCS manual), and the P-47 a battery switch apart from the generator's. The Spitfire and the Fw 190 are taken to be alike; that has not been checked in their own handbooks. Not modelled: a smashed battery that shorts the line, wires being cut, and a generator turning too slowly to give its voltage.

Pump, generator, battery, bottles and ammunition boxes are parts of their own, placed to within 10 or 20 cm from drawings and descriptions.

The Fw 190's 14 cylinders are parts of their own. Each one shot out costs its share of the power and lets oil go, and the engine runs on with the rest: three gone leaves 79% and about 15 minutes of oil. Everything electric stops with the battery and generator; the wheels then fall by their own weight.

How long an engine lasts once dry comes out of its heat: about 40 seconds at full throttle after the coolant has gone. Pilots remembered anything from one to fifteen minutes between the hit and the stop.

## Armour

| | Spitfire | Bf 109 | Fw 190 A-5 | Grade |
|---|---|---|---|---|
| Behind the back | 7 mm | 8 mm | 8 mm, and 5 above it | quoted; published |
| Behind the head | 6 mm | 10 mm, on the hood | 12 mm | quoted; published |
| Under the seat | 4.5 mm | none | none | quoted |
| Behind the tank | none | 19 mm of dural sheets | none | published |
| Windscreen | 41 mm glass | 60 mm glass | 50 mm glass | quoted |
| Ammunition boxes | 3 mm | none | none | War Thunder |
| Over the upper tank | 3 mm dural | none | none | quoted |

The Fw 190 also has rings of 5 mm round its oil cooler and 3 mm round its oil tank, in the nose.

Dural counts as 0.3 and glass as 0.2 of steel of the same thickness, both estimated.

## Guns

| | Through plate, close up | Explosive | Grade |
|---|---|---|---|
| .303 piercing | 11 mm (proof test: 10 mm at 100 yd) | | published |
| 20 mm Hispano | 22 mm solid | 10 g | War Thunder; published |
| 20 mm MG 151 | 26 mm piercing (24 at 100 m) | 18.6 g mine shell | published |
| 20 mm MG FF/M | 18 mm piercing | the same shells, slower | speeds published; piercing estimated |
| 7.92 mm MG 17 | 11.5 mm piercing (10 at 100 m) | | published |
| 13 mm MG 131 | 19 mm piercing (17 at 100 m) | 1.2 g | published |

The order of rounds in the belts is an estimate.

## The pilot

Head, chest, each arm and the legs can be hit. A wound costs the strength of that limb on the stick or pedals, and bleeds. Lost blood lowers the G you can stand, through the same body model that greys and blacks out. Fainting comes at 35 to 40% lost, death at about half (textbook); how fast wounds bleed is an estimate.

## Hits it takes

From the check, with hits spread over the middle of the aircraft, half of the trials needed no more than this. It varies a lot: a Bf 109 hit from behind by .303 took anything from 39 to 128. No wartime count for these two aircraft was found, so nothing here was tuned to one.

| | From behind | From the side |
|---|---|---|
| Bf 109, .303 | about 90 | about 50 |
| Bf 109, 20 mm Hispano | about 8 | about 4 |
| Fw 190, .303 | about 90 | about 65 |
| Fw 190, 20 mm Hispano | about 5 | about 3 |
| Spitfire, 13 mm | about 17 | about 14 |
| Spitfire, 20 mm MG 151 | about 5 | about 3 |

That is to be finished on the spot. A slow leak takes far fewer.

## P-47D-10

| | | Grade |
|---|---|---|
| Wing | two spars and a thick stressed skin; 60% spar, 40% skin. Breaks at about 10.5 g pulled at full weight | layout published; shares and load estimated |
| Ailerons start to flutter | 885 km/h indicated, off by about 920 | War Thunder's figure for the D-22; the handbook stops at 805 |
| Fuel | 205 US gallons under the cockpit and 100 behind it, both self sealing | published |
| Engine | 18 cylinders, each a part of its own; the engine runs on without some of them | published; how well it runs on estimated |
| Turbo | in the rear body, 22 ft behind the airscrew. Air goes back below the cockpit, through the intercooler and forward along both sides; exhaust goes back in a pipe on each side | published |
| Oil | tank behind the engine, two coolers under it | published |
| Water | 15 US gallons, behind the engine | published |
| Armour | 9.5 mm in front of and behind the cockpit, 38 mm of glass in the windscreen | published |
| Guns | eight .50, 267 rounds each, in the wings | published |
| Hydraulics | wheels and flaps | published |

The turbo and its pipes give it something no other aircraft here has to lose. One hole in a duct costs almost nothing. A torn duct or exhaust pipe takes 10 to 13% of the power at 27,000 ft. With the turbo wrecked the engine still gives full power near the ground, but only about 750 hp out of 2,000 at 27,000 ft.

From the check, half of the trials needed no more than this: 13 mm about 31 from behind and 19 from the side, 20 mm MG 151 about 9 and 4.

## A6M2 Zero

| | | Grade |
|---|---|---|
| Wing | two spars and a thin skin, 0.5 to 0.9 mm; 70% spar, 30% skin. Breaks at about 12.6 g at 2,420 kg | layout and skin published, load quoted, shares estimated |
| Surfaces start to shake | 660 km/h indicated, the tail off by about 695 | War Thunder's figure |
| Fuel | 195 litres in each wing root and 135 in front of the instruments. None of the tanks seals itself | published |
| Oil | tank behind the engine, cooler under the cowling | published |
| Armour | none, and no armoured glass | published |
| Engine | 14 cylinders, each a part of its own | published; how well it runs on estimated |
| Guns | two 7.7 mm with 500 rounds each over the engine, two 20 mm with 60 each in the wing | published |
| Hydraulics | wheels and flaps | published |
| Current | nothing it needs to fly or fight runs on it, so there is no such system | worked out from the US reports |

From the check, half of the trials needed no more than this: .303 about 35 from behind and 52 from the side, .50 about 17 and 20. Most often it is the pilot, who has nothing behind the seat to stop a round.

## Not modelled

Gun jams from hits, tyres, radio, oxygen, trim, icing, the drop tank, separate cylinders for the Merlin and DB 605, and pilots baling out as a person with a parachute. The stump of a broken wing carries no air load. Pieces that have come off cannot be run into, the jolt of a collision does not hurt the pilot unless the cockpit is crushed, and bent blades are not drawn. Bullet holes are drawn about six times life size so they can be seen; shell holes are true to size.

## Sources

- J. D. Riera, On the stress analysis of structures subjected to aircraft impact forces, Nuclear Engineering and Design 8, 1968: the method (used by the two reports below; the paper itself was not read).
- Sandia, full scale F-4 impact test, 1988: [part 1](https://www.osti.gov/servlets/purl/6006206) (19 t at 215 m/s, wing tips sheared off at first contact) and [part 2](https://www.osti.gov/servlets/purl/5886486) (0.9 of the weight).
- Laczák and Károlyi, [Parametric study for aircraft impact](https://www.witpress.com/Secure/elibrary/papers/SUSI14/SUSI14008FU1.pdf), 2014: stopping the weight against crushing, 8 to 10 times.
- NACA TN 4158, Preston and Pesman, Accelerations in Transport-Airplane Crashes, 1958 (UNT digital library, 19930084969): crash tests, including the FH-1 fighters. Read from a poor scan.
- Naval Air Development Center report NADC-72056-VT, table 3 (dtic AD0744673): breaking loads of 14 alike aluminium box beams.
- Pilot's Notes, Spitfire IX, XI and XVI (systems, limits).
- US Army intelligence bulletin on a captured Bf 109 G, Tactical and Technical Trends 1943, lonesentry.com (armour, tanks, windscreen).
- Bf 109 K-4 and Spitfire IX manuals for DCS World, which draw on the original handbooks (electrics, hydraulics, tank sizes).
- Measured Spitfire plates and drawings, forum.dcs.world topic 312588; plate weights, ww2aircraft.net thread 41149.
- 109 spar and skin, radiator valves, oil tank, cooling losses, cartridge data: il2sturmovik forum topics 32748, 25340, 70201, 73423, 36384.
- .303 proof tests: British Military Small Arms Ammo. MG 131, 20x82 mm, Hispano HS.404: Wikipedia.
- Focke-Wulf's handbook for the Fw 190 A-5 and A-6, D.(Luft)T.2190, and load sheet: wwiiaircraftperformance.org/fw190 (construction, tanks, electrics).
- Pilot's Flight Operating Instructions for the P-38H, J, L and F-5B: airwar.ru/other/bibl/p-38pilot.pdf (what runs on the generator with the battery cut out).
- War Thunder's pages for the Spitfire LF Mk IX, Bf 109 G-6 and Fw 190 A-5.
- A6M2: US trials of P-5016 and no. 4593 (wwiiaircraftperformance.org/japan), Tactical and Technical Trends no. 8, and the US design analysis of the A6M3 (rwebs.net) for the spars.
