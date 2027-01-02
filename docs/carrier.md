# Carrier deck

What is built, where each figure comes from, and how good it is. First step of three: no carrier aircraft yet, and no attacking ships.

## How it works

The engine knows nothing about ships. A `Platform` (`src/sim/platform.ts`) is a solid thing made of boxes that moves through the world by itself: it may float, carry cables and disturb the air behind it. Any vehicle can stand on it, drive over it, run into its side or fly through its wake. The truck does all of that in `checks/carrier.ts`.

- **The sea** (`waves.ts`) is a sum of waves: what the wind raises (Pierson and Moskowitz) plus a swell. Heave and pitch follow from the size of the hull with the closed formulas of Jensen, Mansour and Olsen (2004). Roll is one damped equation driven by the slope of the water.
- **Wind** blows over the whole world in the carrier situations, slower near the water by the power 0.11 (Hsu, 1994). The ship steams into it, so the speed over the deck is the two added together.
- **The air behind the ship** sinks, and beats with her pitching, as in the carrier model of MIL-F-8785C.
- **Wires** (`cable.ts`) stretch, have weight to get moving, and run to a brake that gives way at a steady pull. It is set beforehand for the weight and the hook of whoever is landing, as the real one was. An arm off the middle of the wire is pulled towards the middle.
- **The hook** is an arm on a hinge, pressed down by a spring and damped, that can bounce over a wire. It works at its rated pull and tears out at one and a half times that.

`src/vehicles/essex.ts` is the ship, `src/vehicles/hook.ts` the hook, `src/game/seas.ts` the weather, and `src/game/batsman.ts` what the landing signal officer calls.

## The ship: USS Essex, 1943

| Figure | Value | How good |
| --- | --- | --- |
| Length and beam at the waterline | 820 ft, 93 ft | published ([Caltech's page on the class](https://www.its.caltech.edu/~drmiles/statistics.html); war damage report 56 on USS Franklin) |
| Draught and weight | 28 ft 5 in at 36,220 tons | published (war damage report 56) |
| Deck | about 860 ft by 96, 53 ft above the water | published (Caltech) |
| Wires | 16 aft, Mark 4 gear | published (Caltech). Three to six more at the bow are left out |
| Gear rating | 10,000 lb at 60 knots | published (Historic American Engineering Record, USS Hornet) |
| Where the wires lie, how high, how wide | every 5.5 m from 18 m in, 10 cm up, 24 m between sheaves | estimate |
| How far the gear runs out | 30 m at its rating | estimate. The later Mark 5 ran 100 ft |
| Stretch, moving weight and damping of the gear | 110 kN per m, 400 kg, 0.3 | estimate. They decide the first jerk: 2.7 g at the rating against about 1.8 steady |
| Period and damping of roll | 14 s, 0.07 | estimate. Needs a metacentric height, and none was found |
| Island | sizes by eye | estimate |

In half an hour the model pitches up to 0.9 degrees and heaves 0.3 m in the fresh sea, and 2.2 degrees and 1.4 m in the rough one. No measured motion of an Essex was found to judge that against.

Wind over the deck is 32 knots in every sea. The air behind the ship is that of a later and larger carrier, as quoted in [arXiv 2411.05449](https://arxiv.org/abs/2411.05449) and [1901.07951](https://arxiv.org/abs/1901.07951); how wide and how high it reaches is an estimate.

## The hook is a stand-in

Only the A6M2 Zero flew from carriers. It has a hook of its own, 0.7 m long, off a drawing; its strength is the same estimate as below. The others did not. In the carrier situations, and only there, each of them gets the same bolt-on arm; the aircraft themselves are unchanged. On the Spitfire it has the length and the strength of the Seafire's, 6 ft and 10,500 lb from March 1943 ([armouredcarriers.com](https://www.armouredcarriers.com/)). That is a weak hook, so the gear is set soft for it. On the others it is made to bear 2.5 times the weight, which is an estimate for a stronger one. Its spring, damping and bounce are estimates too.

Undercarriages are as they were on land. A hard arrival breaks them, as it did those of Seafires: in the sim a Spitfire's legs go at somewhere between 4.5 and 5.2 m/s (15 to 17 ft/s) straight into the deck. Enthusiasts quote 7 ft/s (2.1 m/s) as what they were designed for and 12 ft/s for the Corsair ([ww2aircraft.net](https://ww2aircraft.net/forum/threads/was-the-seafires-narrow-track-the-issue.54904/)); no document was seen. In trials of the later Seafire F.47 the hardest touchdown was 7.2 ft/s ([warhistory.org](https://warhistory.org/article/griffon-at-sea-seafire-f-454647-part-i)). So ours are more forgiving than the real ones, even allowing for a margin over the design figure. When a leg breaks the wing keeps its strength: the force that breaks a leg bends the wing's root with about a fifth of what the root carries.

## Standing on deck

What stands does not slide: a tyre or a belly gives a little, a centimetre or two, and holds until the push is more than its grip (`stick` in `machine.ts`). That is the same on land. With the brakes off the wind over the deck can still roll an aircraft aft in a fresh or rough sea, the light Zero most, and real crews chocked and lashed them for that. In the game the chocks go in once you have stopped with the throttle back, and come away after a second at full throttle. The sideways stiffness of the tyres is an estimate.

## The batsman

He calls by the horizon and by where the aircraft will be in 2.5 s, in words on the screen and in the browser's own voice (M turns it off). He asks for a slope of 1 in 8 towards the ship, which at the usual closing speed is the 600 ft a minute of the F.47 trials. He calls out a sink 1.6 m/s faster than that, and waves off anything over 5 m/s close to the stern. His limits are estimates. What he called is saved with the flight.

## What comes out

From `checks/carrier.ts`:

- The Spitfire, 109 and 190 leave the deck after 170 to 210 m in all three seas.
- The Zero is away after 74 to 91 m. Coming in at about 122 km/h it is stopped in 9 to 15 m at 1 to 1.4 g. Its hook is so short that it reaches the deck only with the tail down: faster than about 126 km/h it floats over the wires about half the time.
- The P-47 cannot take off in the length there is. Real ones that left carriers were catapulted.
- Those four are caught at sensible speeds, in 22 to 33 m, at 1 to 2.5 g.
- Landing too fast, or with a hook too weak for the speed, tears it out.

## Left out

- The sea is drawn flat, though the ship moves as if it were not.
- No barrier, no wires at the bow, no catapult, no deck crew, no parked aircraft, no lift.
- The ship holds a straight course and cannot be damaged.
- The hump of air over the bow and the swirl behind the island.
- A wire pulls equally on both sides; the real gear was less even far from the middle.
