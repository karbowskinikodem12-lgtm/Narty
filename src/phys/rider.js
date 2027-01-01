// Narciarz: jedna wspólna symulacja, z której korzystają wszystkie części. Tu jest jej stan i kolejność kroku; zachowania są w osobnych plikach:
//   controller – gałki · lower, upper – zamiary nóg i tułowia · balance – środek masy, nacisk, obszar podparcia · edge – kąt krawędzi
//   legs – siła nóg · joints – mięśnie w stawach · ski, contact, snowsurface – narta i śnieg · air, landing – lot i lądowanie · assist – pomoc · fall – upadek
// Położeń ani prędkości nikt nie ustawia wprost: ciałem poruszają śnieg, grawitacja i praca mięśni. Wyjątkiem jest `place` na starcie przejazdu.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../util.js';
import { RiderPhysics, P, NP } from './body.js';
import { bodyContact, netContact } from './contact.js';
import { SkiPhysics } from './ski.js';
import { V, Q, frame } from './math.js';
import { stance } from './pose.js';
import { TUNE } from './tune.js';
import { RiderController } from './controller.js';
import { RiderBalance } from './balance.js';
import { LowerBodyPhysics } from './lower.js';
import { UpperBodyPhysics } from './upper.js';
import { SkiEdgeController } from './edge.js';
import { LegPhysics } from './legs.js';
import { JointController } from './joints.js';
import { AirPhysics } from './air.js';
import { LandingController } from './landing.js';
import { ImpactPhysics } from './impact.js';
import { AssistanceController } from './assist.js';
import { FallController } from './fall.js';
import { PressController } from './press.js';

const _v = V(), _w = V(), _fq = Q();

export class Rider {
  constructor(world) {
    this.world = world; this.B = new RiderPhysics(); this.ski = [new SkiPhysics(P.skiL), new SkiPhysics(P.skiR)]; this.k = { grip: 1, turn: 1, carve: 1, glide: 0.036, drag: 1, power: 1, stab: 1, float: 1, flexF: 1, flexR: 1, damp: 1 }; this.assist = 1; this.sens = 1; this.trick = 1; this.hit = { trunk: 0, limb: 0 };
    this.tp = Array.from({ length: NP }, V); this.tq = Array.from({ length: NP }, Q); this.tcom = V(); this.n = V(); this.f = V(); this.s = V(); this.t = V(); this.sup = V(); this.Fs = V(); this.g = {}; this.g0 = {}; this.air3 = { u: V(), f: V(), s: V(), w: V(), want: V(), q: Q(), I: 12, left: 0, goal: V(), set: false };
    this.cmd = {}; this.aim = {}; // zamiar kroku i poza docelowa, wspólne dla części
    this.stick = new RiderController(this); this.balance = new RiderBalance(this); this.lower = new LowerBodyPhysics(this); this.upper = new UpperBodyPhysics(this); this.edges = new SkiEdgeController(this); this.legs = new LegPhysics(this); this.joints = new JointController(this);
    this.flight = new AirPhysics(this); this.landing = new LandingController(this); this.aid = new AssistanceController(this); this.down = new FallController(this); this.impact = new ImpactPhysics(this); this.weight = new PressController(this); this.reset();
  }
  reset() {
    Object.assign(this, {
      // gałki
      lx: 0, lxV: 0, ly: 0, rx: 0, ry: 0, crouch: 0, reach: [0, 0], snap: 0, holdP: 0, holdY: 0, did: { p: 0, y: 0 },
      // jazda: prędkość, przechył (+ w lewo), pochylenie (+ w przód), wysokość i obciążenie
      sp: 0, vf: 0, vs: 0, dir: 1, load: 0, phi: 0, phiV: 0, th: 0, thV: 0, psiV: 0, aM: 0, hh: 0.85, hipS: 0.8, hc: 0.8, vn: 0, kmin: 1, cent: 0, touch: false, air: false, airT: 0, gndT: 0, noT: 0, event: null,
      // zamiar: przechył docelowy, krawędzie, skręt nart, hamowanie, nogi
      phiR: 0, phiRV: 0, err: 0, aLat: 0, edgeC: 0, edS: 0, want: [0, 0], psiC: 0, btS: 0, steerY: 0, stP: 0, ahead: 0, over: 0, low: 0, cross: 0, slide: 0, plow: 0, plI: 0, plU: 0, open: 0, split: 0, hock: 0, hockS: 1, hockF: false, hkOn: false, dirH: 1, preH: 0, yc: [0, 0], cop: 0, cops: [0, 0], copT: 0, thr: 0, wind: 0,
      H: 0.64, offZ: 0, Y: 0.8, Yv: 0, share: 0.5, shr: 0, legF: [430, 430], yLeg: 0.8, hipT: 0.8, reachY: 0.9, ext: 0, popT: 9, popK: 0, one: 0,
      // tułów i ręce
      sep: 0, tw: 0, toss: 0, deep: 0, lv: 0, lead: 0, footW: [0, 0], pitC: undefined, pelC: undefined, look: undefined, aero: 0, push: 0, pushP: 0, plant: [0, 0], bob: 0, wob: 0, bal: 0,
      // press i butter
      pr: 0, prV: 0, prT: 0, but: 0, butW: 0, latch: false,
      // lot
      actT: 0, shift: 0, legA: 0, spread: 0, crossA: 0, tuckA: 0, rollC: 0, footZ: 0, ppC: 0.05, gk: null,
      // upadek
      limp: false, lost: null, lostT: 0, rise: null, tum: null });
    this.n.set(0, 1, 0); this.f.set(0, 0, -1); this.Fs.set(0, 1, 0); for (const s of this.ski) s.reset(); this.balance.reset(); this.legs.reset(); this.landing.reset(); this.impact.reset(); this.weight.reset(); this.joints.look = null; this.B.setTone(1);
  }
  /** Stawia narciarza na śniegu w pozycji zjazdowej. */
  place(x, z, yaw, speed = 0) {
    this.reset(); const W = this.world, g = W.ground(x, z, this.g); W.ground(x, z, this.g0); this.n.set(g.nx, g.ny, g.nz); this.f.set(-Math.sin(yaw), 0, -Math.cos(yaw)).addScaledVector(this.n, Math.sin(yaw) * this.n.x + Math.cos(yaw) * this.n.z).normalize(); this.s.crossVectors(this.f, this.n);
    for (let i = 0; i < 60; i++) stance(this, { hx: 0, leg: this.H, edge: [0, 0], yaw: [0, 0], w: 0.175, chest: [0.75, 0, 0], pel: [0.25, 0, 0] }); const fq = frame(_fq, this.s, this.n, this.f), o = _w.set(x, g.h, z).addScaledVector(this.n, 0.045).clone();
    this.B.teleport(this.tp.map((p) => p.clone().applyQuaternion(fq).add(o)), this.tq.map((q) => fq.clone().multiply(q)), _v.copy(this.f).multiplyScalar(speed)); this.joints.drive(); this.sp = speed; this.t.copy(this.f);
  }

  /** Jeden krok symulacji (1/240 s): odczyt stanu → zamiar → mięśnie → śnieg i powietrze → ruch brył. */
  step(inp) {
    const B = this.B; B.tag = 'mięśnie'; const [A, D] = this.ski, W = this.world; this.balance.sense(this.landing.contact()); this.balance.curve(); this.stick.read(inp);
    if (this.rise) this.down.rising(); else if (this.tum) this.down.tumble(); else if (!this.limp) { if (this.air) { this.flight.pose(); this.aid.air(this.land); } else this.ground(inp); this.joints.drive(); }
    B.tag = 'mięśnie'; this.legs.pair(); this.flight.grips(); B.tag = 'śnieg'; this.k.heap = this.air ? 0 : 0.36 * this.plow * smooth(6, 15, this.sp); /* w pługu narty zgarniają przed sobą śnieg: im szybciej, tym mocniej to hamuje */ this.load = A.apply(B, W, this.k, this.sp) + D.apply(B, W, this.k, this.sp);
    B.tag = 'upadek'; bodyContact(B, W, this.hit); this.netIn = netContact(B, W, this.hit, (this.net ||= new THREE.Vector4())) || 0; B.tag = 'powietrze'; this.drag(); B.tag = 'zderzenie'; this.impact.absorb(); B.obstacles(W.near(B.p[0].x, B.p[0].z)); B.step();
  }
  ground(inp) {
    const c = this.cmd, o = this.aim; this.lower.begin(c, inp); this.weight.intent(c); this.lower.brake(c); this.lower.lean(c); this.edges.solve(c); this.lower.steer(c); this.legs.height(c); this.lower.feet(c, o); this.upper.ground(c, o); o.dip = this.legs.dip(); stance(this, o); o.dip = 0;
    this.legs.anchor(c); this.legs.push(c); this.thr = this.upper.takeoff(clamp(this.load / 348, 0, 1)); this.weight.swing(c); this.balance.press(c, this.thr); this.aid.ground(c);
  }
  /** Opór powietrza: rośnie z kwadratem prędkości i zależy od sylwetki. Powyżej ok. 50 km/h narciarz składa się ciaśniej, więc szybka jazda jest naprawdę szybka. */
  drag() { const v = this.B.cv, s = v.length(); if (s < 0.5) return; const tall = clamp((this.H - 0.4) / 0.25, 0, 1), cda = this.limp ? 0.5 : lerp(0.2, 0.52, this.air ? 0.6 : tall) * (this.air ? 1 : 1 - 0.36 * smooth(13, 27, s)) * this.k.drag; _v.copy(v).multiplyScalar(-0.5 * 1.1 * cda * s * 0.5); this.B.force(1, _v); this.B.force(0, _v); }

  getUp(yaw) { this.down.getUp(yaw); }
  /** `hit`: uderzenie w przeszkodę – mięśnie puszczają od razu, bez układania się na śniegu. */
  fall(hit = false) { this.down.start(hit); }
}
