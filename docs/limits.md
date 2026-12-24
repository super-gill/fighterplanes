# What limits these aircraft

Spitfire LF Mk IX (full span, Merlin 66, +18 lb) and Bf 109 G-6 (spring 1943, DB 605 A, no gun pods).

**Grade:** *published* was read in the document itself, or in a transcription or tables taken straight from it. *Quoted* is second hand, usually a forum post naming a document. *War Thunder* is that game's own figure for the same aircraft, used where no real one was found (Jason's choice). *Estimated* has no source, or a different aircraft's.
**State:** *in* works in the game, *data* is stored in `src/vehicles/book.ts` and warned about, and breaks nothing by itself, *partly* and *not yet* say what they say.

## Airframe (what bends and breaks is in [damage.md](damage.md))

| Limit | Spitfire | Bf 109 | State |
|---|---|---|---|
| Safe diving speed, indicated | 450 mph to 20,000 ft, 430 to 25,000, 390 to 30,000, 340 to 35,000, then 310. Published [1] | 750 km/h to 3 km, 700 at 5, 575 at 7, 450 at 9, 400 at 11. Quoted [2] | data |
| Design load | about 8.2 g at 2,812 kg, 6.9 at 3,359 kg. Estimated from the failing load over 1.5 | 6.2 g at 3,100 kg, early G-6; 7 once strengthened. Quoted [3] | data |
| Load where the wing fails | 12.3 and 13 g in two tests of early wings, about 10.3 g at our weight. Quoted [4]. War Thunder agrees: about 10 [12] | about 13 g. War Thunder [12] | in, and the wing bends for good from 80% of it |
| The same, pushing | about -5 g. War Thunder [12] | about -6 g. War Thunder [12] | in |
| Flaps | 160 mph. Published [1] | combat 438, take-off 409, landing 260 km/h. War Thunder [12] | warned about, and flaps are blown back |
| Wheels down | 160 mph. Published [1] | 360 km/h. War Thunder [12] | in: torn off at about 1.5 times that speed (estimated) |
| Yaw and aileron in a dive | not found | both named as overstressing the wing. Quoted [2] | in: strips twist the wing, ailerons add to it |
| Flutter, parts torn off | not found | F W.Nr. 9228: aileron overbalance at about 850 to 890 km/h true. Quoted | in, from War Thunder's speeds: see [damage.md](damage.md) |
| Undercarriage at touchdown | not found | not found | partly: legs give way at about 6 m/s of sink (Spitfire), 5 (109) |

In the sim a full power dive from 9 km reaches Mach 0.83 (Spitfire) and 0.81 (109). Past the safe speeds the ailerons flutter off, at about 810 and 830 km/h indicated: see [damage.md](damage.md).

## High speed

| Limit | Figures | State |
|---|---|---|
| Drag near the speed of sound | see `checks/trials/`: dives of a PR XI and of a 109 F | in |
| Stiff controls | the sim gives each control a wind pressure where the pilot's strength runs out. See the 109's elevator below | in |
| Wing twist against aileron | Spitfire: roll reverses at 580 mph, quoted from Quill | in |

### The 109's elevator

Everybody agrees it was heavy: a US test of a captured G calls the force "extremely high at the higher speeds" [13]. How heavy is less settled. All of these are second hand:

| Source | Pull per g | g for a 34 kg pull |
|---|---|---|
| German dive tests of spring 1943, F-2 brought to G standard, balance at 21% [14] | about 6 kg at 3 km and 7 km, 9 kg at 4 km | 6.7, or 4.8 at 4 km |
| Raunio, *Lentäjän näkökulma II* [15] | 8 to 9 kg; "4 g at 500 km/h" for a pilot of normal strength, 32 to 36 kg | 4 to 5 |
| Soviet trial of a G-2, balance at 25% [14] | 3 to 4 kg | 10 or so |
| **The sim** | | 6.2 at 470 km/h, 6.7 from 650 |

War Thunder has the 109's elevator at its best up to 450 km/h [16]; ours starts to stiffen at 385, so it is no lighter there. The sim sits with the German measurements and has been left alone.

## Engine

| Limit | Spitfire | Bf 109 | State |
|---|---|---|---|
| Full power | 5 minutes, 3,000 rpm, +18 lb. Published [1][5] | 3 minutes, 2,800 rpm, 1.42 ata, by an order of 28 May 1943. Quoted [6]. Before that it was blocked | in |
| Next step down | 1 hour, 2,850 rpm, +12 lb. Published [1] | 30 minutes, 2,600 rpm, 1.3 ata. Quoted (IL-2) | longer than a flight, not modelled |
| Over-revving | 3,150 rpm for 20 s. Published [5] | 3,000 rpm. Estimated | in |
| Coolant | 135 C. Published [1][5] | 115 C. Quoted (IL-2); the sim uses 125 | in |
| Cold engine | 60 C coolant and 15 C oil before take-off. Published [1] | not found | not yet |

War Thunder publishes no wear rates or inverted times that could be found, so ours stay estimates. What running past a time limit costs: 3% of power a minute, for good. The clock counts power, not lever, because BS.543 climbed to 36,000 ft at full throttle in its trial without tiring.

## Negative G

Each supply is drawn from the bottom of a vessel. When load stops holding the liquid there, what is in the pipes lasts a while, then that supply stops. Fuel lost: the engine cuts. Oil lost: it wears, and an airscrew held by oil runs to fine pitch. Coolant lost: it heats up. An aircraft is only a list of these with times.

| Aircraft | Fuel metering | A push into negative G | On its back |
|---|---|---|---|
| Spitfire and Hurricane, early Merlin | float carburettor | cuts at once, back several seconds after [7] | no |
| The same from March 1941 | restrictor in the fuel line | short pushes are safe [7] | no |
| **Spitfire LF Mk IX**, Merlin 66 | pressure carburettor | carries on [7] | oil 10 s (from the P-51), fuel 15 s, coolant 20 s: last two estimated |
| P-51, Packard Merlin | pressure carburettor | carries on | 10 s, for loss of oil pressure. Quoted from its manual [8] |
| **Bf 109 G-6**, DB 605 A | direct injection | carries on [7] | fuel about 10 s, quoted; oil 10 s and coolant 20 s, estimated |
| Fw 190 A, BMW 801; La-5FN, ASh-82FN | direct injection | carries on. General knowledge, not checked | not found |
| A6M Zero | float carburettor | "The engine will not run under any conditions of negative acceleration, inverted, or in a steep skid." Published [9] | no |

`checks/strain.ts` flies the Spitfire with an early float carburettor as well, to show it cuts and recovers.

## Pilot

| Limit | Figures | State |
|---|---|---|
| Greying, blackout, passing out | relaxed: 4.1, 4.7 and 5.4 g on average over 1,000 people. Published [10]. Read as loads put on at 1 g/s and then held; the source does not say which | in: 4.2, 4.6, 5.2 |
| How fast it comes | dark to unconscious: 2.8 s when load rises 2.5 g/s, 1.0 s at 7 g/s. Published [11]. 6 g in a second or two: symptoms after 2 to 3 s, out in 5 to 8. Quoted (IL-2, after Stoll) [17] | in: 2.2 s, 1.3 s; dark at 1.9 s, out at 7.2 |
| A few free seconds | eyes and brain hold 4 to 6 s of oxygen; a reflex adds about 1 g after 10 to 15 s. Published [18] | in |
| Trained and tensed | crouching adds 1 to 2 g, the full strain-and-grunt drill 3. Published, wartime trials [19] | in as 2 g, a choice between them. 6 g goes dark in 3 s and is held about 30; 7 g blinds in 4 s and puts you out in 10 |
| Tiring | an estimate | in |
| Out cold | 12 s on average, then about 12 more confused. Published [18] | in: 12 s, without the confusion |
| AI pilots | plan their pull by what they can hold | in 6 hours of simulated fighting only 6 passed out, all from heavy blood loss |
| Red out | -3 g for 5 s is the usual limit. Published [10] | in |

## Agreed, not built yet

Guns jamming under G or freezing; gyro gunsight and instruments toppling; canopy misting after a dive; carburettor and wing icing; tank order and drop tanks; warm-up; fuel and ammunition already change weight and balance.

## Sources

1. Pilot's Notes, Spitfire IX, XI and XVI: zenoswarbirdvideos.com/Images/spit/SPIT9MANUAL.pdf
2. Generalluftzeugmeister, 28 August 1942: ww2aircraft.net, "The Best Bf 109 Variant", page 15
3. ww2aircraft.net, "Wing breakage: 109 or Spitfire?", post 19
4. *Spitfire: The History* p. 57, on bbs.hitechcreations.com topic 124520. The weight, 6,200 lb, is from forum.dcs.world topic 151602
5. Merlin operating limits: airpages.ru/eng/mt/merlin01.shtml
6. forum.il2sturmovik.com topic 85886, citing TMGL Nr. 44 07 019 and BArch RL 3/1293
7. Calum Douglas on Merlin carburettors, calum-douglas.com; Wikipedia, "Miss Shilling's orifice"; ww2aircraft.net, "Negative G Dives and Miss Shillings Orifice"
8. forum.dcs.world topic 151421
9. Test of a Zero at Kunming, 6 February 1943, page 8: wwiiaircraftperformance.org/japan/p5016.pdf
10. NASA compendium 19690003258, table 7-19a
11. Stoll, 1956: spacemedicineassociation.org, 27004.pdf
12. wiki.warthunder.com, pages for the Spitfire LF Mk IX and Bf 109 G-6. Weights are not stated
13. Wright Field, EB-102, 1 March 1944: kurfurst.org/Tactical_trials/Bf109G-6_US_EB102
14. forum.il2sturmovik.com topic 31969, page 8, reading the charts
15. The same topic, page 4, and ww2aircraft.net, "Wing breakage: 109 or Spitfire?"
16. old-wiki.warthunder.com/Bf_109_G-6
17. il2sturmovik.com, dev blog 228
18. US Air Force pamphlet 11-419, 1.3.5 and 1.4.1
19. Bibliography of wartime acceleration research, DTIC ADA955241: Stewart (FPRC 176) and Rushmer (CAM 234)
