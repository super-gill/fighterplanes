/** A light 4x4 made from the same kinds of part, to keep the sim honest about not knowing what it is moving. */
import type { Blueprint, Contact } from '../sim/parts';

export function truck(): Blueprint {
  const wheel = (id: string, x: number, z: number): Contact => ({
    kind: 'contact', id, at: [x, -0.55, z], mass: 35, size: [0.7, 0.7, 0.2], k: 42000, c: 4200, travel: 0.28, grip: 0.8, roll: 0.02,
    brake: { on: 'brakes', grip: 0.7 }, steer: x > 0 ? { on: 'steering', angle: 0.55 } : undefined, drive: { shaft: 'gearbox', gear: 7, radius: 0.37 }, hp: 60,
  });
  return {
    name: 'Light truck', takes: 400 /* an estimate: square into something solid at 100 km/h */, shafts: [{ id: 'gearbox', inertia: 0.6 }], stores: [{ id: 'fuel', amount: 40, unitMass: 1 }],
    actuators: [{ id: 'steering', input: 'yaw', rate: 2.5 }, { id: 'brakes', input: 'brake', rate: 5 }],
    parts: [
      { kind: 'motor', id: 'engine', at: [1.25, 0.1, 0], mass: 220, size: [0.8, 0.6, 0.5], hp: 50, shaft: 'gearbox', gear: 1, rated: 400, power: [[[50000, 24000], [101325, 48000]]], ram: 0,
        lever: [[0, 0], [1, 1]], throttle: 'throttle', ignition: 'ignition', fuel: 'fuel', feeds: [{ id: 'float chamber', what: 'fuel', below: 0.1, lasts: 0.4, back: 2 }], burn: 9e-8, jet: 0, heat: { cap: 60000, make: 0.4, lose: 260, wind: 12, limit: 125 } },
      { kind: 'lump', id: 'frame', at: [-0.1, -0.05, 0], mass: 760, size: [3.6, 0.5, 1.5], drag: [1.6, 6, 5], hp: 120 },
      { kind: 'lump', id: 'driver', at: [-0.1, 0.7, -0.35], mass: 80, size: [0.4, 0.9, 0.4], hp: 25, brain: true },
      { kind: 'lump', id: 'tank', at: [-1.2, 0, 0], mass: 20, size: [0.4, 0.4, 0.8], store: 'fuel', hp: 25 },
      wheel('wheel FR', 1.15, 0.72), wheel('wheel FL', 1.15, -0.72), wheel('wheel RR', -1.15, 0.72), wheel('wheel RL', -1.15, -0.72),
      { kind: 'contact', id: 'roof', at: [-0.2, 1.1, 0], k: 60000, c: 5000, travel: 0.2, grip: 0.6, limit: 60000, breaks: ['driver'] },
      { kind: 'contact', id: 'front bumper', at: [1.9, 0, 0], k: 60000, c: 5000, travel: 0.2, grip: 0.6 },
      { kind: 'contact', id: 'rear bumper', at: [-1.9, 0, 0], k: 60000, c: 5000, travel: 0.2, grip: 0.6 },
    ],
  };
}
