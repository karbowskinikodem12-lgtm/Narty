// Ciało narciarza: 16 brył z masą i bezwładnością połączonych stawami. Mięśnie to silniki stawów (Rapier).
import * as THREE from 'three';
import RAPIER from 'rapier';
import { clamp } from '../util.js';

export const HZ = 240, DT = 1 / HZ, G = 9.81;
/** Wymiary szkieletu (m), zgodne z modelem w assets/skier.glb. */
export const DIM = { thigh: 0.4243, shin: 0.3925, arm: 0.3175, fore: 0.2485, ankle: [0, 0.135, 0.03], hip: [0.096, -0.036, 0], shoulder: [0.179, 0.182, 0.021], lumP: [0, 0.125, 0], lumS: [0, 0, 0], thoS: [0, 0.09, 0], thoC: [0, -0.066, -0.01], neckC: [0, 0.289, 0.001], neckH: [0, -0.054, 0.021] };
export const P = { pelvis: 0, chest: 1, head: 2, armL: 3, armR: 4, foreL: 5, foreR: 6, thighL: 7, thighR: 8, shinL: 9, shinR: 10, skiL: 11, skiR: 12, spine: 13, footL: 14, footR: 15 }, NP = 16;
// [masa kg, środek masy, momenty bezwładności kg·m²]
export const MASS = [
  [12, [0, 0.03, 0], [0.09, 0.12, 0.12]], [18, [0, 0.13, 0], [0.22, 0.24, 0.32]], [5.5, [0, 0.03, 0], [0.032, 0.03, 0.032]],
  [2.3, [0, -0.14, 0], [0.024, 0.008, 0.024]], [2.3, [0, -0.14, 0], [0.024, 0.008, 0.024]], [2.2, [0, -0.17, 0], [0.034, 0.016, 0.034]], [2.2, [0, -0.17, 0], [0.034, 0.016, 0.034]],
  [8.8, [0, -0.19, 0], [0.14, 0.035, 0.14]], [8.8, [0, -0.19, 0], [0.14, 0.035, 0.14]], [3.6, [0, -0.17, 0], [0.052, 0.014, 0.052]], [3.6, [0, -0.17, 0], [0.052, 0.014, 0.052]],
  [2.4, [0, 0.02, -0.04], [0.5, 0.51, 0.014]], [2.4, [0, 0.02, -0.04], [0.5, 0.51, 0.014]], [9, [0, 0.045, 0], [0.06, 0.08, 0.08]], [2.8, [0, 0.09, 0.03], [0.024, 0.024, 0.014]], [2.8, [0, 0.09, 0.03], [0.024, 0.024, 0.014]],
];
const _sh = new THREE.Vector3();
export const TOTAL = MASS.reduce((a, m) => a + m[0], 0);
// kto z kim się zderza: przeszkody, tułów, każda noga, ręka i narta osobno (narta nie zderza się z własną golenią, bo trzyma ją but);
// ręce i uda opierają się o szczuplejszy rdzeń tułowia, bo tuż przy stawie część ciała zawsze dotyka sąsiedniej
const OBS = 2, SKI = [4, 8], LEG = [16, 32], TRUNK = 64, THIGH = [128, 256], ARM = [512, 1024], CORE = 2048, PELV = 4096, ARMS = 512 | 1024, LEGS = 16 | 32, grp = (own, hit) => ((own << 16) | hit) >>> 0, T_ = grp(1 | TRUNK, OBS | SKI[0] | SKI[1]), G_ = (e, th) => grp(1 | LEG[e] | (th ? THIGH[e] : 0), OBS | SKI[1 - e] | LEG[1 - e] | (th ? SKI[e] : 0) | CORE | ARMS), A_ = (e, up) => grp(ARM[e] | (up ? 0 : 1), (up ? 0 : OBS | ARM[1 - e]) | CORE | PELV | LEGS), C_ = grp(CORE, LEGS | ARMS), P_ = grp(PELV, ARMS), S_ = (e) => grp(SKI[e], SKI[1 - e] | LEG[1 - e] | THIGH[e] | TRUNK);
// kapsuły ciała: [część, połowa długości, promień, środek, grupy]
export const HULL = [[0, 0.06, 0.15, [0, 0, 0], T_], [1, 0.12, 0.17, [0, 0.05, 0], T_], [2, 0.02, 0.14, [0, 0.04, 0], T_], [7, 0.15, 0.075, [0, -0.21, 0], G_(0, 1)], [8, 0.15, 0.075, [0, -0.21, 0], G_(1, 1)], [9, 0.12, 0.06, [0, -0.18, 0], G_(0)], [10, 0.12, 0.06, [0, -0.18, 0], G_(1)], [5, 0.09, 0.045, [0, -0.14, 0], A_(0)], [6, 0.09, 0.045, [0, -0.14, 0], A_(1)], [3, 0.08, 0.042, [0, -0.21, 0], A_(0, 1)], [4, 0.08, 0.042, [0, -0.21, 0], A_(1, 1)], [1, 0.08, 0.125, [0, 0.035, 0], C_], [2, 0.03, 0.105, [0, 0.055, 0], C_], [0, 0.04, 0.13, [0, 0.01, 0], P_]];
/** Narta to płaskie pudełko, a but kapsuła nad nią. */
export const SKIBOX = { half: [0.041, 0.011, 0.76], at: [0, 0.011, -0.12], bootH: 0.06, bootR: 0.052, boot: [0, 0.13, 0.03] };
/** Siła mięśni: [sztywność Nm/rad, tłumienie Nms/rad, największy moment Nm]. */
export const MUSCLE = { lumbar: [2600, 130, 520], thorax: [2600, 110, 420], neck: [240, 17, 120], shoulder: [110, 9, 100], elbow: [80, 5, 70], hip: [1700, 170, 800], knee: [2100, 200, 2400], ankle: [1300, 40, 520] };

/**
 * Zakres ruchu w stawach (stopnie): zgięcie, skręt i odchylenie w bok [od, do]; wartości dla lewej strony, prawa jest odbiciem.
 * But trzyma goleń: pozwala na pochylenie w przód, a prawie nie daje się skręcić ani wygiąć w bok.
 */
export const LIMIT = { ankle: [[-14, 44], [-16, 16], [-28, 28]], hip: [[-30, 128], [-42, 42], [-42, 30]], lumbar: [[-45, 22], [-28, 28], [-18, 18]], thorax: [[-42, 20], [-36, 36], [-17, 17]], neck: [[-55, 50], [-70, 70], [-35, 35]], shoulder: null };

export const AX = [3, 4, 5];
const X3 = (a) => ({ x: a[0], y: a[1], z: a[2] }), I4 = { x: 0, y: 0, z: 0, w: 1 };
let ready = null;
export const initPhysics = () => (ready ||= RAPIER.init());

/** RiderPhysics: bryły, stawy, masa, środek masy i moment pędu. Jedyne miejsce, w którym symulacja robi krok. */
export class RiderPhysics {
  constructor() {
    const w = (this.w = new RAPIER.World({ x: 0, y: -G, z: 0 })); w.timestep = DT; w.integrationParameters.numSolverIterations = 6; w.integrationParameters.numInternalPgsIterations = 2;
    this.O = new THREE.Vector3(); // przesunięcie układu: liczymy blisko zera, więc bez błędów zaokrągleń daleko od startu
    this.b = MASS.map(([m, c, I]) => w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setAdditionalMassProperties(m, X3(c), X3(I), I4).setCanSleep(false).setLinearDamping(0).setAngularDamping(0)));
    for (const [k, h, r, c, gr] of HULL) w.createCollider(RAPIER.ColliderDesc.capsule(h, r).setTranslation(...c).setDensity(0).setFriction(0.5).setRestitution(0.1).setCollisionGroups(gr), this.b[k]);
    for (const e of [0, 1]) for (const [d, t, k] of [[RAPIER.ColliderDesc.cuboid(...SKIBOX.half), SKIBOX.at, P.skiL], [RAPIER.ColliderDesc.capsule(SKIBOX.bootH, SKIBOX.bootR), SKIBOX.boot, P.footL]]) w.createCollider(d.setTranslation(...t).setDensity(0).setFriction(0.12).setRestitution(0).setCollisionGroups(S_(e)), this.b[k + e]);
    this.obs = new Map(); this.joints(); this.p = Array.from({ length: NP }, () => new THREE.Vector3()); this.q = Array.from({ length: NP }, () => new THREE.Quaternion()); this.v = Array.from({ length: NP }, () => new THREE.Vector3()); this.o = Array.from({ length: NP }, () => new THREE.Vector3());
    this.pp = this.p.map((v) => v.clone()); this.pq = this.q.map((v) => v.clone()); this.com = new THREE.Vector3(); this.cv = new THREE.Vector3(); this.L = new THREE.Vector3(); this.hands = [null, null]; this.tone = 1; this.log = null; this.tag = ''; this.k = 0; // `log`: zapis sił dla podglądu fizyki
  }
  joints() {
    const S = RAPIER.SphericalImpulseJoint.prototype, D = DIM, ball = (a, b, A, B, m) => { const j = this.w.createImpulseJoint(RAPIER.JointData.spherical(X3(A), X3(B)), this.b[a], this.b[b], true); for (const f of ['configureMotorModel', 'configureMotor', 'setMotorMaxForce']) j[f] = S[f]; for (const x of AX) j.configureMotorModel(x, RAPIER.MotorModel.ForceBased); return { j, m, a, b, ball: true }; };
    const hinge = (a, b, A, m, lo, hi) => { const j = this.w.createImpulseJoint(RAPIER.JointData.revolute(X3(A), { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }), this.b[a], this.b[b], true); j.configureMotorModel(RAPIER.MotorModel.ForceBased); j.setLimits(lo, hi); return { j, m, a, b, ball: false }; };
    const M = MUSCLE, e = [-1, 1]; this.j = { lumbar: ball(0, 13, D.lumP, D.lumS, M.lumbar), thorax: ball(13, 1, D.thoS, D.thoC, M.thorax), neck: ball(1, 2, D.neckC, D.neckH, M.neck), shoulder: e.map((s, i) => ball(1, 3 + i, [s * D.shoulder[0], D.shoulder[1], D.shoulder[2]], [0, 0, 0], M.shoulder)), elbow: e.map((s, i) => hinge(3 + i, 5 + i, [0, -D.arm, 0], M.elbow, -2.5, -0.03)), hip: e.map((s, i) => ball(0, 7 + i, [s * D.hip[0], D.hip[1], D.hip[2]], [0, 0, 0], M.hip)), knee: e.map((s, i) => hinge(7 + i, 9 + i, [0, -D.thigh, 0], M.knee, -2.45, -0.02)), ankle: e.map((s, i) => ball(9 + i, 14 + i, [0, -D.shin, 0], D.ankle, M.ankle)) };
    this.bindings = e.map((s, i) => this.w.createImpulseJoint(RAPIER.JointData.fixed({ x: 0, y: 0.02, z: 0 }, I4, { x: 0, y: 0.02, z: 0 }, I4), this.b[14 + i], this.b[11 + i], true)); // wiązanie: but i narta to dwie bryły spięte sztywnym stawem
    this.all = Object.values(this.j).flat(); this.setTone(1); const J = this.j; for (const [n, L] of Object.entries(LIMIT)) if (L) { if (Array.isArray(J[n])) J[n].forEach((q, i) => this.bound(q, L, i)); else this.bound(J[n], L, 0); }
  }
  /** Granice stawu działają zawsze, także gdy mięśnie puszczą: to więz liczony razem ze stawem, a nie poprawka pozy. */
  bound(J, L, i) {
    const [A, B] = [J.j.anchor1(), J.j.anchor2()], j = this.w.createImpulseJoint(RAPIER.JointData.generic(A, B, { x: 1, y: 0, z: 0 }, 0), this.b[J.a], this.b[J.b], true), R = Math.PI / 180; J.lim = j;
    J.L = []; L.forEach(([a, b], k) => { if (i && k) [a, b] = [-b, -a]; J.L.push([Math.sin(a * R * 0.5) * 0.97, Math.sin(b * R * 0.5) * 0.97]); j.rawSet.jointSetLimits(j.handle, AX[k], a * R, b * R); });
  }
  /** Napięcie mięśni: 1 to pełna kontrola, blisko 0 to bezwładne ciało. */
  setTone(k, legs = k) { this.tone = k; for (const J of this.all) { const t = J.m === MUSCLE.hip || J.m === MUSCLE.knee ? legs : k, [s, d, f] = J.m; J.s = s * t; J.d = d * Math.max(0.06, Math.sqrt(t)) * (t < 0.3 ? 0.5 : 1); J.f = f * Math.max(0.05, t); if (J.ball) for (const x of AX) { J.j.setMotorMaxForce(x, J.f); J.j.configureMotor(x, 0, 0, J.s, J.d); } else J.j.setMotorMaxForce(J.f); J.wv = null; } }
  /** Ustawia całe ciało w podanej pozie i nadaje mu prędkość. */
  teleport(pos, quat, vel) { for (const J of this.all) { J.pq = J.wv = null; J.pa = undefined; J.w = J.ball ? [0, 0, 0] : 0; } this.release(0); this.release(1); this.O.set(Math.round(pos[0].x), Math.round(pos[0].y), Math.round(pos[0].z)); this.clearObs(); this.b.forEach((b, i) => { b.setTranslation({ x: pos[i].x - this.O.x, y: pos[i].y - this.O.y, z: pos[i].z - this.O.z }, true); b.setRotation(quat[i], true); b.setLinvel(vel, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); }); this.read(); this.keep(); }
  /** Przepisuje stan brył do tablic (współrzędne świata). */
  read() {
    const O = this.O; let m = 0; this.com.set(0, 0, 0); this.cv.set(0, 0, 0);
    for (let i = 0; i < NP; i++) { const b = this.b[i], t = b.translation(), r = b.rotation(), v = b.linvel(), o = b.angvel(); this.p[i].set(t.x + O.x, t.y + O.y, t.z + O.z); this.q[i].set(r.x, r.y, r.z, r.w); this.v[i].set(v.x, v.y, v.z); this.o[i].set(o.x, o.y, o.z); const M = MASS[i], c = _a.set(M[1][0], M[1][1], M[1][2]).applyQuaternion(this.q[i]); m += M[0]; this.com.addScaledVector(c, M[0]).addScaledVector(this.p[i], M[0]); this.cv.addScaledVector(this.v[i], M[0]); }
    this.com.divideScalar(m); this.cv.divideScalar(m);
  }
  /** Całkowity moment pędu względem środka masy i bezwładność wokół osi u. */
  momentum(u) {
    this.L.set(0, 0, 0); let I = 0; for (let i = 0; i < NP; i++) { const [m, c, J] = MASS[i], q = this.q[i]; _a.set(c[0], c[1], c[2]).applyQuaternion(q).add(this.p[i]).sub(this.com); _b.copy(this.v[i]).sub(this.cv); this.L.addScaledVector(_c.crossVectors(_a, _b), m); _q.copy(q).invert(); _b.copy(this.o[i]).applyQuaternion(_q); _b.set(_b.x * J[0], _b.y * J[1], _b.z * J[2]).applyQuaternion(q); this.L.add(_b); if (u) { I += m * _c.crossVectors(u, _a).lengthSq(); _c.copy(u).applyQuaternion(_q); I += J[0] * _c.x ** 2 + J[1] * _c.y ** 2 + J[2] * _c.z ** 2; } }
    return I;
  }
  keep() { for (let i = 0; i < NP; i++) { this.pp[i].copy(this.p[i]); this.pq[i].copy(this.q[i]); } }
  mass(i) { return MASS[i][0]; }
  force(i, F, at) { if (this.log) this.log.push({ i, step: this.k, tag: this.tag, f: F.clone(), at: at ? at.clone() : null }); const O = this.O; at ? this.b[i].applyImpulseAtPoint({ x: F.x * DT, y: F.y * DT, z: F.z * DT }, { x: at.x - O.x, y: at.y - O.y, z: at.z - O.z }, true) : this.b[i].applyImpulse({ x: F.x * DT, y: F.y * DT, z: F.z * DT }, true); }
  /** Zmienia prędkość całego ciała o `d` razy `k`, nie ruszając go w stawach. */
  nudge(d, k) { for (let i = 0; i < MASS.length; i++) this.force(i, _sh.copy(d).multiplyScalar((k * MASS[i][0]) / DT)); }
  /** Jednakowe przyspieszenie w poziomie dla całego ciała, bez obracania go. */
  shove(x, z) { for (let i = 0; i < MASS.length; i++) { _sh.set(x * MASS[i][0], 0, z * MASS[i][0]); this.force(i, _sh); } }
  torque(i, T, k = 1) { if (this.log) this.log.push({ i, step: this.k, tag: this.tag, t: T.clone().multiplyScalar(k) }); const s = DT * k; this.b[i].applyTorqueImpulse({ x: T.x * s, y: T.y * s, z: T.z * s }, true); }
  /**
   * Więzadła barku: ręka nie sięga dalej za plecy ani nie skręca się poza zakres, jaki ma człowiek.
   * To moment siły między klatką a ramieniem (akcja i reakcja), działa także podczas upadku.
   */
  slings() {
    for (const e of [0, 1]) {
      const c = this.q[1], a = this.q[3 + e], s = e ? 1 : -1, r = _q.copy(c).invert().multiply(a), d = _a.set(0, -1, 0).applyQuaternion(r), T = _b.set(0, 0, 0); let on = false;
      // w tył: przy opuszczonej ręce około 55°, przy podniesionej w bok lub w górę dużo mniej
      const zm = 0.8 - 0.4 * clamp((d.y + 0.95) / 0.9, 0, 1), back = d.z - zm; if (back > 0) { T.set(-d.y, d.x, 0).normalize().multiplyScalar(90 * back); on = true; }
      const over = -d.x * s - 0.82; if (over > 0) { _c.set(0, d.z * s, -d.y * s).normalize(); T.addScaledVector(_c, 90 * over); on = true; }
      // skręt ramienia wokół własnej osi względem naturalnego ustawienia łokcia
      if (d.y < 0.9) { _q2.setFromUnitVectors(_dn, d).invert().multiply(r); let t = 2 * Math.atan2(_q2.y, _q2.w); t -= Math.PI * 2 * Math.round((t - Math.PI) / (Math.PI * 2)) + Math.PI; const m = Math.abs(t) - 1.5; if (m > 0) { T.addScaledVector(d, Math.sign(t) * Math.min(m, 1.2) * 16 * Math.min(1, (0.9 - d.y) * 5)); on = true; } }
      if (!on) continue; T.applyQuaternion(c); _c.subVectors(this.o[3 + e], this.o[1]); T.addScaledVector(_c, -0.9); this.torque(3 + e, T); this.torque(1, T, -1);
    }
  }
  step() { this.tag = 'mięśnie'; this.slings(); this.k++; this.w.step(); this.keep(); this.read(); if (Math.abs(this.p[0].x - this.O.x) + Math.abs(this.p[0].z - this.O.z) + Math.abs(this.p[0].y - this.O.y) > 90) this.shift(); }
  shift() { const d = { x: Math.round(this.p[0].x - this.O.x), y: Math.round(this.p[0].y - this.O.y), z: Math.round(this.p[0].z - this.O.z) }; this.O.x += d.x; this.O.y += d.y; this.O.z += d.z; for (const b of this.b) { const t = b.translation(); b.setTranslation({ x: t.x - d.x, y: t.y - d.y, z: t.z - d.z }, true); } this.clearObs(); }

  /** Przeszkody w zasięgu ręki stają się prawdziwymi, nieruchomymi bryłami. */
  obstacles(list) {
    const O = this.O, seen = _seen; seen.clear(); for (const o of list) { if (Math.hypot(o.x - this.p[0].x, o.z - this.p[0].z) > o.r + 4) continue; seen.add(o); if (this.obs.has(o)) continue; const h = 6; this.obs.set(o, this.w.createCollider(RAPIER.ColliderDesc.cylinder(h, o.r).setTranslation(o.x - O.x, o.top - h - O.y, o.z - O.z).setFriction(0.6).setRestitution(0).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min).setCollisionGroups(0x00020001))); }
    for (const [o, c] of this.obs) if (!seen.has(o)) { this.w.removeCollider(c, false); this.obs.delete(o); }
  }
  clearObs() { for (const c of this.obs.values()) this.w.removeCollider(c, false); this.obs.clear(); }

  /** Dłoń zaciska się na narcie: powstaje prawdziwy staw między przedramieniem a nartą. */
  hold(e, ski, point) { if (this.hands[e]) return; const f = 5 + e, s = 11 + ski, h = _a.set(0, -DIM.fore - 0.04, 0), l = _b.copy(point).sub(this.p[s]).applyQuaternion(_q.copy(this.q[s]).invert()); const j = this.w.createImpulseJoint(RAPIER.JointData.spring(0.03, 2600, 60, X3([h.x, h.y, h.z]), X3([l.x, l.y, l.z])), this.b[f], this.b[s], true); this.hands[e] = { j, ski, z: l.z }; }
  release(e) { const h = this.hands[e]; if (h) { this.w.removeImpulseJoint(h.j, true); this.hands[e] = null; } }
  hand(e, out) { return out.set(0, -DIM.fore - 0.04, 0).applyQuaternion(this.q[5 + e]).add(this.p[5 + e]); }
}
/** Położenia brył wynikające z samych obrotów i miejsca miednicy (przejścia między pozami bez rozciągania kończyn). */
export function placeParts(p, q) {
  const at = (o, a, v, s = 1) => o.addScaledVector(_c.set(s * v[0], v[1], v[2]).applyQuaternion(q[a]), 1), back = (o, a, v) => o.sub(_c.fromArray(v).applyQuaternion(q[a]));
  at(p[13].copy(p[0]), 0, DIM.lumP); back(at(p[1].copy(p[13]), 13, DIM.thoS), 1, DIM.thoC); back(at(p[2].copy(p[1]), 1, DIM.neckC), 2, DIM.neckH);
  for (const e of [0, 1]) { const s = e ? 1 : -1; at(p[3 + e].copy(p[1]), 1, DIM.shoulder, s); at(p[5 + e].copy(p[3 + e]), 3 + e, [0, -DIM.arm, 0]); at(p[7 + e].copy(p[0]), 0, DIM.hip, s); at(p[9 + e].copy(p[7 + e]), 7 + e, [0, -DIM.thigh, 0]); back(at(p[11 + e].copy(p[9 + e]), 9 + e, [0, -DIM.shin, 0]), 11 + e, DIM.ankle); p[14 + e].copy(p[11 + e]); }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _dn = new THREE.Vector3(0, -1, 0), _seen = new Set();
