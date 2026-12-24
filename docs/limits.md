# What limits these aircraft

Spitfire LF Mk IX (full span, Merlin 66, +18 lb) and Bf 109 G-6 (spring 1943, DB 605 A, no gun pods).

**Grade:** *published* was read in the document itself, or in a transcription or tables taken straight from it. *Quoted* is second hand, usually a forum post naming a document. *Estimated* has no source, or a different aircraft's.
**State:** *in* works in the game, *data* is stored in `src/vehicles/book.ts` and warned about but breaks nothing, *partly* and *not yet* say what they say.

## Airframe (what bends and breaks belongs to the damage model)

| Limit | Spitfire | Bf 109 | State |
|---|---|---|---|
| Safe diving speed, indicated | 450 mph to 20,000 ft, 430 to 25,000, 390 to 30,000, 340 to 35,000, then 310. Published [1] | 750 km/h to 3 km, 700 at 5, 575 at 7, 450 at 9, 400 at 11. Quoted [2] | data |
| Design load | about 8.2 g at 2,812 kg, 6.9 at 3,359 kg. Estimated from the failing load over 1.5 | 6.2 g at 3,100 kg, early G-6; 7 once strengthened. Quoted [3] | data |
| Load where the wing fails | 12.3 and 13 g in two tests of early wings, about 10.3 g at our weight. Quoted [4] | about 11 g. Estimated: design load times a remembered 1.8 | partly: the sim breaks wings by bending load, at 10.4 to 10.8 g (Spitfire) and 10.2 g (109) at full weight |
| Flaps, wheels down | 160 mph, both. Published [1] | 300 and 350 km/h. Estimated, no document found | data; flaps are also blown back |
| Yaw and aileron in a dive | not found | both named as overstressing the wing. Quoted [2] | not yet: only bending counts, no twist |
| Flutter, parts torn off | not found | F W.Nr. 9228: aileron overbalance at about 850 to 890 km/h true. Quoted | not yet |
| Undercarriage at touchdown | not found | not found | partly: legs give way at about 6 m/s of sink (Spitfire), 5 (109) |

In the sim a full power dive from 9 km reaches Mach 0.83 (Spitfire) and 0.81 (109), and passes both safe speeds with nothing breaking. That is for the damage model.

## High speed

| Limit | Figures | State |
|---|---|---|
| Drag near the speed of sound | see `checks/trials/`: dives of a PR XI and of a 109 F | in |
| Stiff controls | the sim gives each control a wind pressure where the pilot's strength runs out. 109: about 4 g at 500 km/h for an ordinary pilot, quoted [3]; the sim allows 6.2, so the 109's elevator is probably too light | in, figure open |
| Wing twist against aileron | Spitfire: roll reverses at 580 mph, quoted from Quill | in |

## Engine

| Limit | Spitfire | Bf 109 | State |
|---|---|---|---|
| Full power | 5 minutes, 3,000 rpm, +18 lb. Published [1][5] | 3 minutes, 2,800 rpm, 1.42 ata, by an order of 28 May 1943. Quoted [6]. Before that it was blocked | in |
| Next step down | 1 hour, 2,850 rpm, +12 lb. Published [1] | 30 minutes, 2,600 rpm, 1.3 ata. Quoted (IL-2) | longer than a flight, not modelled |
| Over-revving | 3,150 rpm for 20 s. Published [5] | 3,000 rpm. Estimated | in |
| Coolant | 135 C. Published [1][5] | 115 C. Quoted (IL-2); the sim uses 125 | in |
| Cold engine | 60 C coolant and 15 C oil before take-off. Published [1] | not found | not yet |

What running past a time limit costs is an estimate: 3% of power a minute, for good. The clock counts power, not lever, because BS.543 climbed to 36,000 ft at full throttle in its trial without tiring.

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
| Greying, blackout, passing out | relaxed, load rising 1 g/s: 4.1, 4.7 and 5.4 g on average over 1,000 people. Published [10] | in: 4.0, 4.8, 6.0 for a relaxed person |
| Trained and tensed, tiring | gain and time are estimates | in: 5 g is held for about a minute, 7 g darkens in a second and puts you out in 3 to 4 |
| Out cold | 12 s. Estimated | in |
| Red out | -3 g for 5 s is the usual limit. Published [10] | in |
| Known gap | from grey to out at 2.5 g/s takes 2.8 s on average. Published [11] | 1.4 s |

## Agreed, not built yet

Guns jamming under G or freezing; gyro gunsight and instruments toppling; canopy misting after a dive; carburettor and wing icing; tank order and drop tanks; warm-up; battery, hydraulic and air pressure loss (on the Mk IX air works flaps, radiator flaps, blower gear, brakes and guns [1]); fuel and ammunition already change weight and balance.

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
