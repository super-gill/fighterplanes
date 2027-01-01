/** Every moving surface: does the drawing swing the way the sim says, and does it push the way it should? */
import { Machine } from '../src/sim/machine';
import { Model } from '../src/render/model';
import { rig } from './_lab';
import { spitfire } from '../src/vehicles/spitfire';
import { bf109 } from '../src/vehicles/bf109';
import { fw190 } from '../src/vehicles/fw190';
import { p47 } from '../src/vehicles/p47';
import { a6m2 } from '../src/vehicles/a6m2';
let bad = 0; const say = (ok: boolean, t: string) => { console.log(`  ${ok ? 'ok ' : 'BAD'} ${t}`); if (!ok) bad++; };
for (const make of [spitfire, bf109, fw190, p47, a6m2]) {
  const plan = make(), m = new Machine(plan, [0, 1000, 0], [0, 0, 0, 1], [100, 0, 0]), model = new Model(m);
  for (const id of ['flaps', 'ailerons', 'elevator', 'rudder']) for (const s of id === 'flaps' ? [1] : [1, -1]) {
    m.act.fill(0); m.act[m.actIndex[id]] = s; model.update([0, 1000, -20], 0, 0); let n = 0, right = 0;
    model.moving.forEach((k) => {
      if (k.act !== m.actIndex[id]) return; const p = k.mesh.position.clone().set(-0.3, 0, 0).applyQuaternion(k.mesh.quaternion), lift = s > 0 ? k.up : k.down; if (Math.abs(lift) < 1e-6) return;
      n++; const off = p.y * k.lift[1] + p.z * k.lift[2]; if (Math.sign(off) === -Math.sign(lift)) right++; // trailing edge away from the side it lifts towards
    });
    say(n > 0 && right === n, `${plan.name}: ${id} ${s > 0 ? '+' : '-'} drawn the way the sim has them, ${right} of ${n} pieces`);
  }
  if (model.slides.length) {
    const out = (deg: number) => { for (const f of m.foils) f.alpha = deg * Math.PI / 180; model.update([0, 1000, -20], 0, 0); return model.slides.filter((k) => k.o.position.x > 0.05).length; }, shut = out(3), open = out(15);
    say(!shut && open === model.slides.length, `${plan.name}: slats shut at 3 degrees, ${open} of ${model.slides.length} pieces out at 15`);
  }
  m.act.fill(0);
  say(m.feel('pitch', 2) > 0 && m.feel('roll', 0) > 0 && m.feel('yaw', 1) < 0, `${plan.name}: pull lifts the nose, right stick drops the right wing, right pedal swings right`);
  const l = rig(make(), 1000, 60).m, up = l.lift(0.05, 60); l.act[l.actIndex.flaps] = 1; const down = l.lift(0.05, 60); say(down > up * 1.3, `${plan.name}: flaps down at the same angle and speed lift ${(down / up).toFixed(2)} times as much`);
}
process.exit(bad ? 1 : 0);
