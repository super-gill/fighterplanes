# What limits these aircraft

Spitfire LF Mk IX (full span, Merlin 66, +18 lb), Bf 109 G-6 (spring 1943, DB 605 A, no gun pods) and Fw 190 A-5 (early 1943, BMW 801 D-2, four 20 mm, no rack). The P-47D-10 and the A6M2 Zero have [their](#p-47d-10) [own sections](#a6m2-zero).

**Grade:** *published* was read in the document itself, or in a transcription or tables taken straight from it. *Quoted* is second hand, usually a forum post naming a document. *War Thunder* is that game's own figure for the same aircraft, used where no real one was found (Jason's choice). *Estimated* has no source, or a different aircraft's.
**State:** *in* works in the game, *data* is stored in `src/vehicles/book.ts` and warned about, and breaks nothing by itself, *partly* and *not yet* say what they say.

## Airframe (what bends and breaks is in [damage.md](damage.md))

| Limit | Spitfire | Bf 109 | Fw 190 A-5 | State |
|---|---|---|---|---|
| Safe diving speed, indicated | 450 mph to 20,000 ft, 430 to 25,000, 390 to 30,000, 340 to 35,000, then 310. Published [1] | 750 km/h to 3 km, 700 at 5, 575 at 7, 450 at 9, 400 at 11. Quoted [2] | 750 km/h to 3 km, 686 to 4.9, 579 to 7.9, then 494. Quoted [20]; the last step is worked out from Mach 0.79, the most W.Nr. 0022 reached [21] | data |
| Design load | about 8.2 g at 2,812 kg, 6.9 at 3,359 kg. Estimated from the failing load over 1.5 | 6.2 g at 3,100 kg, early G-6; 7 once strengthened. Quoted [3] | 7.2 g at 4,000 kg. Estimated from the failing load over 1.8 | data |
| Load where the wing fails | 12.3 and 13 g in two tests of early wings, about 10.3 g at our weight. Quoted [4]. War Thunder agrees: about 10 [12] | about 13 g. War Thunder [12] | about 13 g. War Thunder [22] | in, and the wing bends for good from 80% of it |
| The same, pushing | about -5 g. War Thunder [12] | about -6 g. War Thunder [12] | about -7 g. War Thunder [22] | in |
| Flaps | 160 mph. Published [1] | combat 438, take-off 409, landing 260 km/h. War Thunder [12] | take-off 700, landing 310 km/h. War Thunder [22] | warned about, and flaps are blown back |
| Wheels down | 160 mph. Published [1] | 360 km/h. War Thunder [12] | 310 km/h. War Thunder [22] | in: torn off at about 1.5 times that speed (estimated) |
| Yaw and aileron in a dive | not found | both named as overstressing the wing. Quoted [2] | not found | in: strips twist the wing, ailerons add to it |
| Flutter, parts torn off | not found | F W.Nr. 9228: aileron overbalance at about 850 to 890 km/h true. Quoted | not found | in, from War Thunder's speeds: see [damage.md](damage.md) |
| Undercarriage at touchdown | not found | not found | not found | partly: legs give way at about 6 m/s of sink (Spitfire), 5 (109); not worked out for the Fw 190 |

In the sim a full power dive from 9 km reaches Mach 0.83 (Spitfire) and 0.81 (109). Past the safe speeds the ailerons flutter off, at about 810, 830 and 950 km/h indicated (Fw 190 last): see [damage.md](damage.md).

The Fw 190's tail wheel swings freely and is locked straight by holding the stick back. Published: US report EB-104 on a captured one. How far back is an estimate. Landed without that, and with nobody steering, it swings round at about 100 km/h.

## High speed

| Limit | Figures | State |
|---|---|---|
| Drag near the speed of sound | see `checks/trials/`: dives of a PR XI and of a 109 F | in |
| Stiff controls | the sim gives each control a wind pressure where the pilot's strength runs out. See the 109's elevator below | in |
| Wing twist against aileron | Spitfire: roll reverses at 580 mph, quoted from Quill. Bf 109: about 745 km/h indicated, from the roll of an F-2 up to 680 (DVL FB 1951, quoted [27]); other figures quoted are higher, see the README. P-47: 545 mph, worked out by NACA for a C-1 (report 868, figure 4) | in |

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

| Limit | Spitfire | Bf 109 | Fw 190 A-5 | State |
|---|---|---|---|---|
| Full power | 5 minutes, 3,000 rpm, +18 lb. Published [1][5] | 3 minutes, 2,800 rpm, 1.42 ata, by an order of 28 May 1943. Quoted [6]. Before that it was blocked | 3 minutes, 2,700 rpm, 1.42 ata. Published [23] | in |
| Next step down | 1 hour, 2,850 rpm, +12 lb. Published [1] | 30 minutes, 2,600 rpm, 1.3 ata. Quoted (IL-2) | 30 minutes, 2,400 rpm, 1.32 ata. Published [23] | longer than a flight, not modelled |
| Over-revving | 3,150 rpm for 20 s. Published [5] | 3,000 rpm. Estimated | 2,900 rpm. Estimated | in |
| Coolant | 135 C. Published [1][5] | 115 C. Quoted (IL-2); the sim uses 125 | none: cylinder heads 180 C in normal use, 220 at most. Quoted; the sim wears the engine above 225 | in |
| Cold engine | 60 C coolant and 15 C oil before take-off. Published [1] | not found | not found | not yet |

War Thunder publishes no wear rates or inverted times that could be found, so ours stay estimates. What running past a time limit costs: 3% of power a minute, for good. The clock counts power, not lever, because BS.543 climbed to 36,000 ft at full throttle in its trial without tiring.

The Fw 190's engine is cooled by air. Cooling comes from the flow past the cylinders and the fan behind the airscrew, by the rule in NACA report 612, so it runs hottest slow and at full power. The sim gives about 160 C in level flight and 190 in a climb at emergency power. The shape of the rule is published; how much air the fan gives is an estimate set so that these come out near the quoted 180.

## Negative G

Each supply is drawn from the bottom of a vessel. When load stops holding the liquid there, what is in the pipes lasts a while, then that supply stops. Fuel lost: the engine cuts. Oil lost: it wears, and an airscrew held by oil runs to fine pitch. Coolant lost: it heats up. An aircraft is only a list of these with times.

| Aircraft | Fuel metering | A push into negative G | On its back |
|---|---|---|---|
| Spitfire and Hurricane, early Merlin | float carburettor | cuts at once, back several seconds after [7] | no |
| The same from March 1941 | restrictor in the fuel line | short pushes are safe [7] | no |
| **Spitfire LF Mk IX**, Merlin 66 | pressure carburettor | carries on [7] | oil 10 s (from the P-51), fuel 15 s, coolant 20 s: last two estimated |
| P-51, Packard Merlin | pressure carburettor | carries on | 10 s, for loss of oil pressure. Quoted from its manual [8] |
| **Bf 109 G-6**, DB 605 A | direct injection | carries on [7] | fuel about 10 s, quoted; oil 10 s and coolant 20 s, estimated |
| **Fw 190 A-5**, BMW 801 D-2 | direct injection | carries on. General knowledge, not checked | fuel 10 s and oil 10 s, both estimated |
| La-5FN, ASh-82FN | direct injection | carries on. General knowledge, not checked | not found |
| **A6M2 Zero**, Sakae 12 | float carburettor | "The engine will not run under any conditions of negative acceleration, inverted, or in a steep skid." Published [9]. In the sim it cuts after 0.5 s and is back 2 s after pulling, both estimated | oil 10 s, estimated |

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

## P-47D-10

October 1943, R-2800-63, water injection, 56 inHg. The states are as in the tables above.

| Limit | Figure | State |
|---|---|---|
| Safe diving speed, indicated | 500 mph, and 400 above 25,000 ft. Quoted from the handbook [24] | data |
| Mach number | drag rises from Mach 0.69 and the wing lifts less from Mach 0.3 on. Published [25] | in |
| Design load | 8 g at 12,000 lb. Quoted from Republic | data |
| Load where the wing fails | 12 g at 12,000 lb, about 10.5 at full weight. Estimated: the safe load times 1.5. War Thunder has about 13 for the D-22 | in |
| The same, pushing | about -6 g. War Thunder | in |
| Flaps | 195 mph all the way. Quoted [24]. 498 km/h to a third and 469 to a half, War Thunder | warned about, and flaps are blown back |
| Wheels down | 200 mph. Quoted [24] | in |
| Full power | 5 minutes, 2,700 rpm, 56 inHg with water. The tank holds 15 US gallons, about 8 minutes | in |
| Water gone | power falls by about an eighth, by itself | in |
| Turbo | 22,000 rpm at most, reached at about 31,000 ft; above that the power falls away. Published [26] | in |
| Cylinder heads | 232 C for good, 260 at most. From memory of the R-2800's manuals, not checked | in |
| Upside down | direct from the bottom of the tanks: oil 7 s, fuel 15 s. Estimated | in |

In the sim a dive at 63 degrees from 31,000 ft reaches Mach 0.83, and it levels out again about 2,700 ft below where the pull starts. Real P-47s had trouble pulling out above about Mach 0.75, because the tail lost its bite and the nose wanted to drop. That nose heaviness is **not modelled**, so ours comes out of a fast dive more willingly than the real one. The handbook tells the pilot to allow 12,000 ft.

## A6M2 Zero

Model 21, 1941 to 1942, Sakae 12. The states are as in the tables above.

| Limit | Figure | State |
|---|---|---|
| Safe diving speed, indicated | 630 km/h (340 knots) for the early types. Quoted [28]. No fall with height was found | data |
| Parts torn off | 660 km/h. War Thunder [29]. In the sim the tail goes first in a full power dive, at about 695 | in |
| Design load | 7 g, taken at 2,420 kg. Quoted from the manual and from Horikoshi [30] | data |
| Load where the wing fails | 1.8 times that, 12.6 g. Quoted [30] | in |
| The same, pushing | about -7 g. War Thunder [29] | in |
| Ailerons | US pilots could hardly reverse a turn above 300 mph. Published [31]. Full aileron can be held to about 120 mph; quoted from NACA | in |
| Flaps | combat 484, take-off 451, landing 280 km/h. War Thunder [29] | warned about, and flaps are blown back |
| Wheels down | 310 km/h. War Thunder [29] | in: torn off at about 1.5 times that (estimated) |
| Full power | 940 hp for take-off, 2,550 rpm. Quoted. 3 minutes is an estimate | in |
| Cylinder heads | 225 to 228 C measured flat out [9]; the sim wears the engine above 260, an estimate | in |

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
20. Limits of the Fw 190 A as posted on forums: 466, 426 and 360 mph, stepping at 10,000 and 16,000 ft and ending at 26,000
21. Focke-Wulf dive trial of W.Nr. 0022, 24 September 1943: wwiiaircraftperformance.org/fw190/fw190-0022-dive.html
22. War Thunder's figures for the Fw 190 A-5. Weights are not stated, taken as 4,000 kg
23. Focke-Wulf's handbook for the A-5 and A-6, D.(Luft)T.2190
24. P-47 pilot's handbook, as given in the manual of A2A Simulations' P-47
25. NACA ACR L6B21 (wing drag in flight), ACR L4I27 (highest lift against Mach) and ACR 5D20 (wind tunnel): ntrs.nasa.gov
26. Wright Field report Eng-47-1652-A, 11 October 1943: wwiiaircraftperformance.org/p-47/p-47.html
27. The DVL roll chart as posted and read on bbs.hitechcreations.com topic 160997; other reversal speeds in ww2aircraft.net, "Wing breakage: 109 or Spitfire?", posts 37 to 40
28. Japanese Wikipedia, article on the Zero, and ww2aircraft.net
29. wiki.warthunder.com/unit/a6m2_zero. Weights are not stated
30. Horikoshi, *Eagles of Mitsubishi* p. 37, and the manuals of the A6M2 and A6M3, as quoted on ww2aircraft.net
31. Informational Intelligence Summary no. 85, December 1942: wwiiaircraftperformance.org/japan/intelsum85-dec42.pdf
