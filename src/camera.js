// Kamery podczas jazdy: kamera na głowie narciarza (POV), za plecami (TPP) i filmowa. Żadna nie dotyka fizyki: tylko patrzą na to, co robi ciało.
import * as THREE from 'three';
import { lerp, sat, smooth, damp, clamp, wrapPi } from './util.js';
import { profile, CAM_DEFAULTS } from './save.js';
import { BONE } from './skier.js';

/** Widoki zza pleców: nazwa, odległość i wysokość (m). */
export const TPP = { chase: ['Pościgowa', 5.9, 2.25], far: ['Daleka', 9.6, 3.7], close: ['Bliska', 4.0, 1.7], low: ['Niska', 4.7, 0.85] };
/** Ujęcia kamery filmowej, które można wybrać na stałe. */
export const SHOTS = { auto: 'Reżyser', side: 'Z boku', front: 'Z przodu', rear: 'Z tyłu', drone: 'Z drona', post: 'Przy trasie' };
export const viewOf = (c) => (c === 'fpp' ? 'pov' : c === 'film' ? 'film' : 'tpp');

const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion(), _a = V(), _b = V(), _c = V(), _t = V(), _u = V(), _q = Qn(), _body = Qn(), _cam = Qn(), _dq = Qn(), _inv = Qn(), _to = Qn(), _I = Qn(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
/** Szerokość obrazu 16:9 w stopniach na pionowy kąt kamery. */
const vert = (h, k = 1) => (2 * Math.atan((Math.tan((h * Math.PI) / 360) * 0.5625) / k) * 180) / Math.PI, LENS = 0.7;
/** Sprężyna drugiego rzędu: rusza i zatrzymuje się z bezwładnością, jak głowa na karku. `ff` to prędkość celu: dzięki niej w długim skręcie nic się nie spóźnia. */
const spring = (s, to, dt, w, z, ff = 0, round = false) => { const n = Math.ceil(dt / 0.008), h = dt / n; for (let i = 0; i < n; i++) { const e = round ? wrapPi(to - s.x) : to - s.x; s.v += (w * w * e + 2 * z * w * (ff - s.v)) * h; s.x += s.v * h; } return s.x; };
const S0 = () => ({ x: 0, v: 0 });
/** Powolny, nieregularny ruch: oddech i praca karku albo ręka operatora. */
const drift = (t, s) => Math.sin(t * 0.83 + s) * 0.5 + Math.sin(t * 1.37 + s * 2.3) * 0.32 + Math.sin(t * 2.21 + s * 4.1) * 0.18;

export class CameraRig {
  constructor(g) {
    this.g = g; this.T = { d: 5.9, h: 2.25, fp: 0, sl: 0 }; this.pos = V(); this.q = Qn(); this.look = V(); this.fov = 60; this.near = 0.35; this.lens = 0; this.cut = false;
    this.H = { yaw: S0(), pit: S0(), rol: S0(), nod: S0(), tw: S0(), off: Qn(), rv: 0, k: 0, b: Qn(), on: false, pos: V(), q: Qn(), at: null }; this.F = { shot: '', t: 0, dur: 0, side: 1, n: 0, bad: 0, pos: V(), look: V(), at: V(), fov: 42 };
  }
  get S() { return profile.d.settings; }

  // ---------------------------------------------------------------- PRZEŁĄCZANIE
  /** POV → zza pleców → filmowa. `v`: konkretny widok. */
  swap(v) {
    const S = this.S, now = viewOf(S.camera), L = ['pov', 'tpp', 'film'], to = v || L[(L.indexOf(now) + 1) % 3]; if (now === 'tpp') S.camTp = S.camera; if (to === now) return to;
    S.camera = to === 'pov' ? 'fpp' : to === 'film' ? 'film' : TPP[S.camTp] ? S.camTp : 'chase'; this.changed(now === 'film' || to === 'film'); return to;
  }
  /** Kolejny wariant bieżącego widoku; zwraca jego nazwę. */
  variant() {
    const S = this.S, v = viewOf(S.camera), next = (o, k) => { const L = Object.keys(o); return L[(L.indexOf(k) + 1) % L.length]; };
    if (v === 'tpp') { S.camera = S.camTp = next(TPP, S.camera); this.changed(); return TPP[S.camera][0]; } if (v === 'film') { S.filmShot = next(SHOTS, S.filmShot); this.F.shot = ''; this.changed(); return SHOTS[S.filmShot]; }
    S.povTrick = S.povTrick === 'real' ? 'soft' : 'real'; this.changed(); return S.povTrick === 'real' ? 'Triki jak na GoPro' : 'Triki ze stałym horyzontem';
  }
  changed(snap) { profile.save(); this.g.orb.y = this.g.orb.p = 0; if (snap) { this.g.camSnap = true; this.F.shot = ''; } }

  // ---------------------------------------------------------------- ZDARZENIA Z JAZDY
  /** Lądowanie: głowa kiwa się w dół i zaraz wraca. */
  land(v) { const k = this.S.camShake, H = this.H; H.nod.v -= clamp(v - 1.2, 0, 11) * 0.085 * k; H.tw.v += (Math.random() - 0.5) * clamp(v - 3, 0, 9) * 0.06 * k; }
  /** Wybicie: głowa unosi się razem z ciałem. */
  jump(pop) { this.H.nod.v += pop ? 0.34 : 0.16; }
  crash() { const k = this.S.camShake; this.H.nod.v -= 0.5 * k; this.H.tw.v += (Math.random() < 0.5 ? -1 : 1) * 0.5 * k; }

  // ---------------------------------------------------------------- WSPÓLNE
  /**
   * Punkt, za którym jedzie kamera. Oko, tak jak u prawdziwego narciarza, nie skacze po każdej nierówności: z terenu przed nartami i za nimi liczymy
   * wygładzoną linię stoku i zdejmujemy z położenia to, co wystaje ponad nią. Ruch po samym stoku, garbach i w locie zostaje bez opóźnienia.
   */
  anchor(dt, snap, hs, keep = 0) {
    const P = this.g.player, A = (this.anc ||= V()), T = this.T, W = this.g.world.tiles || this.g.world.terrain; let want = 0; /* sam teren, bez skoczni: najazd i próg mają być czuć */ if (snap) T.dh = 0;
    if (!P.crashed && !P.seat && P.airT < 0.06 && hs > 3) { const L = clamp(hs * 0.6, 3, 20), ux = (P.vel.x / hs) * L, uz = (P.vel.z / hs) * L, h0 = W.height(P.pos.x, P.pos.z); let S = 2 * h0, w = 2; for (let i = 1; i < 7; i++) { const q = 1 + Math.cos((Math.PI * i) / 7), u = i / 7; S += q * (W.height(P.pos.x + ux * u, P.pos.z + uz * u) + W.height(P.pos.x - ux * u, P.pos.z - uz * u)); w += 2 * q; } const r = P.pos.y - P.g.h; T.ride = snap || T.ride === undefined ? r : damp(T.ride, r, 2.5, dt); want = h0 - S / w + r - T.ride; /* razem z drobnym ruchem ciała nad śniegiem */ want *= 1 - smooth(0.5, 1.3, Math.abs(want)); } else T.ride = undefined;
    const m = (P.airT > 0.06 || P.crashed ? 0.9 : 2.5) * dt, was = T.dh || 0; T.dh = was + clamp(want - was, -m, m); T.dv = dt > 0 ? damp(T.dv || 0, (T.dh - was) / dt, 30, dt) : 0; A.copy(P.pos); A.y -= T.dh * (1 - keep); return A;
  }
  /** Jedna klatka jazdy: wynik w pos, q, fov, near i lens. */
  ride(dt, snap) {
    const g = this.g, P = g.player, S = this.S, T = this.T, K = g.input.look, o = g.orb, v = viewOf(S.camera), sp = P.speed, seat = P.seat, hs = Math.hypot(P.vel.x, P.vel.z); this.cut = snap;
    // rozglądanie się palcem, myszą (PPM) albo krzyżakiem; wzrok sam wraca na trasę
    if (K && (K.x || K.y || K.held)) { o.y = clamp(o.y - K.x * 0.0052, -9, 9); o.p = clamp(o.p + K.y * 0.0035, -0.75, 0.75); o.t = 1.1; } else if ((o.t -= dt) < 0 && !seat) { o.y = damp(wrapPi(o.y), 0, 2.6 * S.camSens, dt); o.p = damp(o.p, 0, 2.6 * S.camSens, dt); } if (snap) o.y = o.p = 0;
    const D = (k, v, r) => { T[k] = snap || T[k] === undefined ? v : damp(T[k], v, r, dt); }, was = T.fp; D('fp', v === 'pov' ? 1 : 0, 6.5); if (v === 'pov' ? T.fp > 0.985 : T.fp < 0.015) T.fp = v === 'pov' ? 1 : 0;
    const A = this.anchor(dt, snap, hs, 1 - Math.min(1, S.camStab * 1.34)); D('air', P.air ? sat(P.airT * 1.6) : 0, P.air ? 5 : 2.2); D('up', P.air ? Math.max(0, P.pos.y - P.g.h) : 0, P.air ? 4 : 2.5);
    if (v === 'film') this.film(dt, snap, A, hs, D); else if (T.fp < 1) this.chase(dt, snap, A, hs, D); else this.warmed = false;
    if (T.fp > 0) { this.pov(dt, snap || was === 0 || !this.H.on, A, hs, D); const f = smooth(0, 1, T.fp); this.pos.lerp(this.H.pos, f); this.q.slerp(this.H.q, f); this.fov = lerp(this.fov, this.H.fov, f); this.lens = f * S.povLens * LENS; this.near = T.fp > 0.6 ? (this.g.camera.aspect < 1 ? 0.28 : 0.25) : 0.35; } else { this.H.on = false; this.lens = 0; this.near = 0.35; }
    return v;
  }

  // ---------------------------------------------------------------- KAMERA NA GŁOWIE (POV)
  /**
   * Kierunek patrzenia prowadzi bezwładna głowa: wyprzedza skręt, trzyma wzrok na śniegu przed nartami i pochyla się tylko trochę, bo kark prostuje horyzont.
   * Nierówności przechodzą na obraz w takiej części, na jaką pozwala stabilizacja. W locie widok obraca się razem z ciałem.
   */
  pov(dt, snap, A, hs, D) {
    const g = this.g, P = g.player, R = P.rider, S = this.S, T = this.T, H = this.H, F = g.feel, W = g.world, sp = P.speed, o = g.orb, seat = P.seat, down = P.crashed, live = !seat && !down, se = S.camSens, t = g.time;
    const stab = lerp(S.camStab, 1, 0.35 * smooth(12, 28, sp)), loose = (1 - stab) * S.camShake, fx = S.speedFx ? 1 : 0;
    // kierunek: tam, dokąd jadą narty, z wyprzedzeniem skrętu
    const yr = live && !P.air && hs > 3 ? clamp(F.l / Math.max(sp, 4), -2.5, 2.5) : 0, head = live && hs > 3 ? Math.atan2(-P.vel.x, -P.vel.z) : down ? H.yaw.x : P.yaw, lead = clamp(yr * 0.3 + (live && !P.air ? P.steer * 0.07 * sat(sp / 6) : 0), -0.34, 0.34);
    if (snap) { H.yaw.x = head; H.yaw.v = 0; } else if (!down) spring(H.yaw, head + lead, dt, (P.air ? 3.5 : 8) * se, 1, yr, true); const cy = Math.cos(H.yaw.x), sy = Math.sin(H.yaw.x);
    // pochylenie: śnieg kilkanaście metrów przed nartami, a w locie kierunek lotu i miejsce lądowania
    let pit = seat ? 0.06 : -0.3; if (live) { const L = clamp(hs * 0.85, 7, 26); let s = 0; for (const k of [0.45, 0.75, 1.1]) s += (W.height(A.x - sy * L * k, A.z - cy * L * k) - Math.min(A.y, P.g.h + 1)) / (L * k) / 3; pit = clamp(Math.atan(s) * 0.72 - lerp(0.34, 0.18, sat(hs / 17)), -0.95, 0.35); if (T.air > 0) pit = lerp(pit, clamp(Math.atan2(P.vel.y, Math.max(hs, 4)) * 0.62 - 0.1 - 0.1 * sat(T.up / 6), -0.95, 0.4), T.air); }
    if (snap) { H.pit.x = pit; H.pit.v = 0; } else spring(H.pit, pit, dt, (P.air ? 5 : 5.5) * se, 1); D('acc', live && fx ? clamp(F.a * 0.0042, -0.05, 0.024) : 0, 4);
    // przechył: kark oddaje mniej więcej trzecią część pochylenia ciała
    const rol = live && !P.air ? clamp(F.l * 0.0115, -0.2, 0.2) * S.camTilt : 0; if (snap) { Object.assign(H.rol, { x: rol, v: 0 }); H.nod.x = H.nod.v = H.tw.x = H.tw.v = 0; } else spring(H.rol, rol, dt, 6 * se, 0.95); spring(H.nod, 0, dt, 12, 0.5); spring(H.tw, 0, dt, 10, 0.5);
    // drgania: prawdziwy kształt śniegu pod nartami, drżenie nart na lodzie i w ześlizgu oraz powolna praca karku
    const gr = P.g, chat = live && !P.air ? sat((sp - 5) / 20) * (0.12 + 0.7 * (gr.ru || 0) + 0.5 * (gr.ic || 0) + 0.9 * Math.min(1, Math.abs(P.slip) + P.brakeK)) * 0.0034 * loose : 0, idle = 0.0042 * (1 - 0.55 * S.camStab) * Math.min(1, S.camShake);
    const jp = clamp(-(T.dv || 0) * 0.024, -0.03, 0.03) * loose + chat * (Math.sin(t * 61) * 0.6 + Math.sin(t * 43 + 1) * 0.5) + idle * drift(t, 1), jy = chat * 0.6 * Math.sin(t * 53 + 2) + idle * 1.3 * drift(t * 0.8, 4), jr = chat * 0.8 * Math.sin(t * 47 + 3) + idle * drift(t * 0.7, 7);
    _q.setFromEuler(_e.set(clamp(H.pit.x + T.acc + H.nod.x + jp + o.p * (Math.cos(o.y) < 0 ? 0.6 : 1), -1.45, 1.45), H.yaw.x + o.y + jy, H.rol.x * Math.cos(o.y) + H.tw.x + jr));
    this.spin(dt, snap, _q); H.q.copy(H.off).multiply(_q);
    // obiektyw: nad czołem, lekko przed twarzą
    const b = g.skier.bones[BONE.head]; b.getWorldPosition(_a); _a.sub(A); const at = (H.at ||= _a.clone()); if (snap) at.copy(_a); else at.lerp(_a, 1 - Math.exp(-lerp(lerp(48, 10, stab), 34, Math.max(H.k, down ? 0.7 : 0)) * dt));
    _b.set(0, 0.155, 0.085 - T.acc * 1.2).applyQuaternion(H.q); H.pos.copy(A).add(at).add(_b); H.pos.y += clamp(T.dh || 0, -0.12, 0.12) * loose; const floor = W.height(H.pos.x, H.pos.z) + (down ? 0.24 : 0.5); D('pf', Math.max(0, floor - H.pos.y), 14); H.pos.y = Math.max(H.pos.y + T.pf, floor - 0.1);
    /* ustawiony kąt to szerokość gotowego obrazu, więc pod wygięcie obiektywu trzeba narysować trochę więcej */ H.fov = vert(S.povFov, (1 + S.povLens * LENS * 0.76) / (1 + S.povLens * LENS)) + (live ? (fx ? Math.pow(sat(sp / 34), 1.2) * 8.5 + clamp(F.a * 0.45, -2, 2.6) + T.air * 2 : sat(sp / 38) * 3) : 0) - g.punch * 3; H.on = true;
  }
  /**
   * Obrót widoku względem patrzenia przed siebie (H.off). „Jak na GoPro”: w trikach kamera obraca się z ciałem, a po lądowaniu głowa wraca wzrokiem na trasę.
   * „Stały horyzont”: widok patrzy przed siebie i tylko się pochyla. W upadku obraz idzie za głową.
   */
  spin(dt, snap, ahead) {
    const P = this.g.player, H = this.H, S = this.S, L = P.P, T = this.T; if (snap || P.seat || P.still) { H.off.identity(); H.k = H.rv = T.tr = T.tp = 0; if (!snap) return; }
    // układ ciała: od nart do klatki piersiowej i przód bioder
    _u.addVectors(L[11], L[12]).multiplyScalar(-0.5).add(L[1]).normalize(); _c.set(0, 0, 1).applyQuaternion(P.Q[0]); _c.addScaledVector(_u, -_c.dot(_u)).normalize(); _t.crossVectors(_u, _c); _body.setFromRotationMatrix(_m.makeBasis(_t, _u, _c)); if (snap) H.b.copy(_body); _inv.copy(ahead).invert();
    const turn = P.air ? Math.hypot(P.flipV, P.spinV) : 0, k = P.crashed ? 1 - 0.92 * smooth(0.55, 1.1, P.crashT) /* potem narciarz podnosi głowę i patrzy w dół stoku */ : P.air && S.povTrick !== 'soft' ? smooth(H.k > 0.3 ? 0.25 : 0.9, H.k > 0.3 ? 1.1 : 2.3, turn) : 0; H.k = damp(H.k, k, k > H.k ? 12 : P.air ? 3 : 16, dt); if (H.k < 0.002) H.k = 0;
    if (H.k) { // tyle samo obrotu, ile zrobiło ciało, i powolne dociąganie do osi ciała
      _cam.copy(H.off).multiply(ahead); _dq.copy(_body).multiply(H.b.invert()); _cam.premultiply(_to.identity().slerp(_dq, H.k)); _to.copy(P.crashed ? P.Q[2] : _body).multiply(_dq.setFromEuler(_e.set(-0.16 + this.g.orb.p, this.g.orb.y, 0))); _cam.slerp(_to, 1 - Math.exp(-(P.crashed ? 5 : 2.6) * H.k * dt)); H.off.copy(_cam).multiply(_inv);
    }
    // powrót wzroku na trasę: z rozbiegiem i ograniczoną prędkością, więc po obrocie 180 głowa odwraca się, zamiast przeskoczyć
    const a = 2 * Math.acos(Math.min(1, Math.abs(H.off.w))); H.rv = Math.min((1 - H.k) * a * 7, H.rv + 34 * dt, 6.5); if (a > 1e-3) H.off.slerp(_I, Math.min(1, (H.rv * dt) / a)); else H.off.identity(); H.b.copy(_body);
    // sama zapowiedź obrotu w przechyle, gdy horyzont ma zostać na miejscu
    const soft = P.air && S.povTrick === 'soft' ? S.camTilt : 0; T.tr = damp(T.tr || 0, clamp(P.spinV * 0.034, -0.2, 0.2) * soft, 5, dt); T.tp = damp(T.tp || 0, clamp(P.flipV * 0.03, -0.17, 0.17) * soft, 5, dt); if (Math.abs(T.tr) + Math.abs(T.tp) > 1e-4) ahead.multiply(_dq.setFromEuler(_e.set(T.tp, 0, T.tr)));
  }

  // ---------------------------------------------------------------- KAMERA ZZA PLECÓW (TPP)
  chase(dt, snap, A, hs, D) {
    const g = this.g, P = g.player, S = this.S, T = this.T, F = g.feel, W = g.world, sp = P.speed, seat = P.seat, o = g.orb, se = S.camSens, M = TPP[S.camera] || TPP[S.camTp] || TPP.chase, fx = S.speedFx && !seat ? 1 : 0;
    const head = seat ? P.yaw + 2.45 : hs > 3 && !P.crashed ? Math.atan2(-P.vel.x, -P.vel.z) : P.crashed ? g.camYaw : P.yaw; g.camYaw = snap ? head : g.camYaw + wrapPi(head - g.camYaw) * (1 - Math.exp(-(P.air ? 1.8 : seat ? 1.6 : 6.8) * se * dt));
    const sl = seat ? 0 : (W.open ? -W.pitch(P.pos.x, P.pos.z, g.camYaw) : -W.course.slope(-P.pos.z)) * 0.78; D('sl', sl, 2.5);
    // skręt: kamera odsuwa się na zewnątrz łuku, patrzy w jego środek i kładzie się razem z narciarzem; im mocniejszy łuk, tym jest niżej
    D('roll', !P.crashed && !seat ? clamp(F.l * 0.0052, -0.062, 0.062) * S.camTilt : 0, 3.2 * se); D('lead', fx * clamp(-F.l * 0.07, -0.95, 0.95), 3 * se); D('swing', fx * !P.crashed * clamp(-F.l * 0.011, -0.15, 0.15), 2.4 * se);
    // skok: im wyżej, tym dalej i szerzej, z odrobiną widoku z boku, a w kadrze zostaje śnieg, na którym narciarz wyląduje
    const big = sat((T.up - 0.8) / 3.5); D('side', P.air && P.airT > 0.2 ? big * 0.3 * (P.spin < -0.5 ? -1 : 1) : 0, P.air ? 1.6 : 2.2);
    D('d', ((seat ? 4.6 : M[1]) * S.camDist + T.air * 0.35 + clamp(T.up * 0.3, 0, 3.4)) * (1 - fx * 0.13 * sat(sp / 34)) + sp * (fx ? 0.01 : 0.018) + fx * clamp(F.a * 0.1, -0.45, 0.75), 4.5); D('h', (seat ? 1.9 : M[2]) * S.camHeight * (1 - 0.1 * sat(Math.abs(F.l) / 14) * fx) + T.air * 0.5 + clamp(T.up * 0.1, 0, 1), 4.5);
    const yaw = g.camYaw + o.y + T.swing + T.side, pit = o.p, cp = Math.cos(pit); _c.set(-Math.sin(yaw) * cp, T.sl - Math.sin(pit), -Math.cos(yaw) * cp).normalize();
    _a.copy(A).addScaledVector(_c, -T.d); _a.y += T.h; _b.copy(A).addScaledVector(_c, (seat ? 0 : 4.2 + sp * 0.07) * (1 - T.air * 0.85) * Math.cos(o.y)); _b.x += Math.cos(yaw) * T.lead; _b.z -= Math.sin(yaw) * T.lead; _b.y += lerp(1.2, 0.95, T.air) - clamp(T.up * 0.2, 0, 1.5);
    // teren między kamerą a narciarzem nie może go zasłonić
    let up = 0; for (const k of [1, 0.75, 0.5]) { const x = lerp(A.x, _a.x, k), z = lerp(A.z, _a.z, k), y = lerp(A.y + 1, _a.y, k), h = W.height(x, z) + lerp(0.5, 1.0, k) * Math.min(1, 0.35 + M[2] * S.camHeight * 0.5); if (h > y) up = Math.max(up, (h - y) / k); } _a.y += up; this.dodge(_a);
    if (snap || !this.off) { this.off = _a.clone().sub(A); this.lo = _b.clone().sub(A); } else { const k = 1 - Math.exp(-9 * Math.sqrt(se) * dt); this.off.lerp(_t.subVectors(_a, A), k); this.lo.lerp(_t.subVectors(_b, A), k); }
    // bezwładność w pionie: przy wybiciu narciarz wyskakuje w kadrze, a przy lądowaniu kamera siada za nim, zamiast stanąć w miejscu
    const vy = dt > 0 && T.py !== undefined ? clamp((A.y - T.py) / dt, -60, 60) : P.vel.y; if (dt > 0) { T.py = A.y; if (snap || seat || P.crashed) { T.vy = vy; T.sag = snap ? 0 : (T.sag || 0) * Math.exp(-6 * dt); } else { T.vy = damp(T.vy ?? vy, vy, 10, dt); T.sag = clamp(((T.sag || 0) + (T.vy - vy) * dt) * Math.exp(-6 * dt), -0.4, 0.4); } }
    this.pos.addVectors(A, this.off); this.look.addVectors(A, this.lo); if (T.sag) { this.pos.y += T.sag; this.look.y += T.sag * 0.8; } const low = Math.min(0.65, M[2] * S.camHeight * 0.62), h2 = W.height(this.pos.x, this.pos.z), need = Math.max(0, h2 + low - this.pos.y); T.lift = snap ? need : damp(T.lift || 0, need, need > (T.lift || 0) ? 18 : 4, dt); this.pos.y = Math.max(this.pos.y + T.lift, h2 + low * 0.62);
    this.aim(T.roll); const sm = fx ? Math.pow(sat(sp / 36), 1.25) * 18 + clamp(F.a * 0.35, -1.5, 2.5) : sat(sp / 38) * 11; this.fov = vert(S.camFov) + sm - g.punch * 5 + big * 3;
  }
  /** Skały, budynki i ściany: kamera wychodzi nad nie albo obok. */
  dodge(p) { for (const q of this.g.world.near(p.x, p.z)) if (!q.tree && (q.r > 1.4 || q.tall) && p.y < q.top + 0.6) { const l = Math.hypot(q.x - p.x, q.z - p.z), m = q.r + 0.6; if (l >= m) continue; if (!q.tall || q.top - p.y < 2) p.y = q.top + 0.6; else { p.x = q.x + (p.x - q.x) * m / (l || 1); p.z = q.z + (p.z - q.z) * m / (l || 1); } } }
  aim(roll = 0) { _m.lookAt(this.pos, this.look, UP); this.q.setFromRotationMatrix(_m); if (roll) this.q.multiply(_dq.setFromAxisAngle(_t.set(0, 0, 1), roll)); }

  // ---------------------------------------------------------------- KAMERA FILMOWA
  /** Ujęcie: [położenie, punkt patrzenia, pionowy kąt, minimalna wysokość nad śniegiem]. `t`: czas ujęcia, `s`: strona. */
  shot(n, t, s, A, hs) {
    const S = this.S, F = this.F, P = this.g.player, dx = S.camDist, hy = S.camHeight, y = this.g.camYaw, f = (v) => -Math.sin(y) * v, r = (v) => Math.cos(y) * v, sl = this.T.fs || 0, at = (fw, side, up) => _a.set(A.x + f(fw) + r(side), A.y + up + sl * fw, A.z - Math.cos(y) * fw - Math.sin(y) * side), see = (fw, up) => _b.set(A.x + f(fw), A.y + up + sl * fw, A.z - Math.cos(y) * fw);
    const run = sat(hs / 20), zoom = clamp(t / 7, 0, 1); // powolny ruch wózka w trakcie ujęcia
    if (n === 'side') { at(lerp(2.6, -0.8, zoom), s * 5.2 * dx, 1.15 * hy); see(0.9 + run * 0.9, 0.95); return [44, 0.55]; }
    if (n === 'front') { at(lerp(7.4, 5.2, zoom) * dx + run * 0.8, s * 1.7, 1.15 * hy); see(0, 1.0); return [43, 0.6]; }
    if (n === 'quarter') { const a = s * lerp(0.55, 1.5, zoom), q = 5.6 * dx; at(Math.cos(a) * q, Math.sin(a) * q, 1.0 * hy); see(0.3, 0.95); return [46, 0.55]; }
    if (n === 'rear') { at(-3.7 * dx, s * lerp(0.5, 1.3, zoom), 0.62 * hy); see(3.2 + run * 2, 0.95); return [60, 0.42]; }
    if (n === 'drone') { at(-8.5 * dx, s * lerp(5.5, 2, zoom), 7.2 * hy); see(3.5 + run * 3, 0.6); return [46, 3]; }
    if (n === 'air') { const a = s * (1.25 + t * 0.35), q = (5.4 + this.T.up * 0.25) * dx; at(Math.cos(a) * q, Math.sin(a) * q, 0.35 - clamp(this.T.up * 0.35, 0, 1.6)); see(0, 0.95); return [50, 0.5]; }
    // przy trasie: kamera stoi, obraca się za narciarzem i przybliża go z daleka
    _a.copy(F.at); see(0, 0.95); return [clamp(700 / Math.max(6, F.at.distanceTo(P.pos)), 15, 56), 0];
  }
  /** Czy widać narciarza: ani stok, ani drzewo, ani skała nie stoi między nim a kamerą. */
  clear(a, A) {
    const W = this.g.world; for (const k of [0, 0.3, 0.6, 0.85]) { const x = lerp(a.x, A.x, k), y = lerp(a.y, A.y + 1, k), z = lerp(a.z, A.z, k); if (W.height(x, z) + 0.15 > y) return false; for (const q of W.near(x, z)) if (q.top > y - 0.2 && Math.hypot(q.x - x, q.z - z) < q.r + (q.tree ? (k ? 0.5 : 1.3) : 0.3)) return false; } return true;
  }
  /** Miejsce dla kamery przy trasie: z przodu, tam gdzie narciarz będzie za półtorej sekundy. */
  plant(A, s, hs) { const y = this.g.camYaw, W = this.g.world, d = Math.max(9, hs * 1.5), o = s * 4.4 * this.S.camDist; this.F.at.set(A.x - Math.sin(y) * d + Math.cos(y) * o, 0, A.z - Math.cos(y) * d - Math.sin(y) * o); this.F.at.y = W.height(this.F.at.x, this.F.at.z) + 1.25 * this.S.camHeight; }
  /** Reżyser: zmienia ujęcia cięciem co kilka sekund, przy skoku wybiera ujęcie z boku od dołu i nie pokazuje pni zamiast narciarza. */
  film(dt, snap, A, hs, D) {
    const g = this.g, P = g.player, S = this.S, F = this.F, T = this.T, o = g.orb, live = !P.crashed && !P.seat, head = hs > 3 && live ? Math.atan2(-P.vel.x, -P.vel.z) : live ? P.yaw : g.camYaw; g.camYaw = snap ? head : g.camYaw + wrapPi(head - g.camYaw) * (1 - Math.exp(-(P.air ? 1.6 : 3.2) * dt));
    D('fs', P.seat ? 0 : clamp(g.world.open ? -g.world.pitch(P.pos.x, P.pos.z, g.camYaw) : -g.world.course.slope(-P.pos.z), -1, 0.3) * (1 - T.air * 0.7), 2); F.t += dt;
    const fix = S.filmShot !== 'auto', jump = P.air && P.airT > 0.16 && P.vel.y > -3 && (T.up > 0.5 || P.vel.y > 2.5), L = ['side', 'quarter', 'front', 'post', 'rear', 'drone'], ok = (n, s) => { if (n === 'post' && (hs < 7 || P.air)) return false; if (n === 'post') this.plant(A, s, hs); const [, lo] = this.shot(n, 0, s, A, hs); _a.y = Math.max(_a.y, g.world.height(_a.x, _a.z) + lo); return this.clear(_a, A); };
    const cut = (n, s, dur) => { Object.assign(F, { shot: n, side: s, t: 0, dur, bad: 0, fresh: true }); };
    if (!F.shot || (fix && F.shot !== S.filmShot)) { const n = fix ? S.filmShot : 'side'; cut(ok(n, 1) ? n : ok(n, -1) ? n : fix ? n : 'rear', ok(n, 1) ? 1 : -1, 5); if (F.shot === 'post') this.plant(A, F.side, Math.max(hs, 6)); }
    const far = F.shot === 'post' && F.at.distanceTo(P.pos) > 26 && F.t > 1.2 && (F.at.x - A.x) * -Math.sin(g.camYaw) + (F.at.z - A.z) * -Math.cos(g.camYaw) < 0;
    if (!fix && jump && F.shot !== 'air' && F.t > 0.7 && live) { const s = F.side; if (ok('air', s)) cut('air', s, 9); else if (ok('air', -s)) cut('air', -s, 9); }
    else if (F.shot === 'air' ? !P.air && (F.land = (F.land || 0) + dt) > 0.9 : F.t > F.dur || F.bad > 0.3 || far) { // następne ujęcie
      F.land = 0; if (fix) { if (F.shot === 'post') { const s = ok('post', -F.side) ? -F.side : F.side; cut('post', s, 9); this.plant(A, s, Math.max(hs, 6)); } else if (F.bad > 0.3) { F.side *= ok(F.shot, -F.side) ? -1 : 1; F.bad = -1; F.fresh = F.side !== F.was; } }
      else { let n = 'rear', s = -F.side; for (let i = 0; i < L.length * 2; i++) { const q = L[(F.n + (i >> 1)) % L.length], e = i & 1 ? -s : s; if (q !== F.shot && ok(q, e)) { n = q; s = e; F.n = F.n + (i >> 1) + 1; break; } } if (n === 'rear') ok('rear', s); cut(n, s, n === 'post' ? 8 : 4.2 + Math.random() * 2.2); if (n === 'post') this.plant(A, s, hs); }
    } F.was = F.side;
    const [fv, lo] = this.shot(F.shot, F.t, F.side, A, hs), now = snap || F.fresh, post = F.shot === 'post'; if (o.y || o.p) { _t.subVectors(_a, _b); const q = _t.length(); _t.applyAxisAngle(UP, o.y); _t.y += o.p * q; _a.copy(_b).add(_t); }
    if (!post) { _a.y = Math.max(_a.y, g.world.height(_a.x, _a.z) + lo); this.dodge(_a); } else { const x = _a.x - A.x, z = _a.z - A.z, d = Math.hypot(x, z); if (d < 2.6 && d > 0.01) { _a.x = A.x + (x / d) * 2.6; _a.z = A.z + (z / d) * 2.6; _a.y = Math.max(_a.y, g.world.height(_a.x, _a.z) + lo); } } /* narciarz skręcił prosto na operatora: ten robi krok w bok */ if (this.clear(_a, A)) F.bad = Math.max(F.bad > 0 ? 0 : F.bad, F.bad - dt); else F.bad += dt;
    // kamera jedzie na wózku obok narciarza, więc goni go tylko w układzie, który jedzie razem z nim
    _a.sub(A); _b.sub(A); if (now) { F.pos.copy(_a); F.look.copy(_b); F.fov = fv; } else { F.pos.lerp(_a, post ? 1 : 1 - Math.exp(-3.4 * S.camSens * dt)); F.look.lerp(_b, 1 - Math.exp(-6 * S.camSens * dt)); F.fov = damp(F.fov, fv, post ? 2.2 : 3, dt); }
    this.pos.addVectors(A, F.pos); this.look.addVectors(A, F.look); const h = g.world.height(this.pos.x, this.pos.z) + Math.min(lo, 0.42); this.pos.y = Math.max(this.pos.y, h); this.cut = now; F.fresh = false;
    const k = 0.006 * S.camShake * (1 - 0.6 * S.camStab) * this.pos.distanceTo(this.look); this.look.x += drift(g.time, 2) * k; this.look.y += drift(g.time * 1.1, 5) * k; this.aim(drift(g.time * 0.6, 8) * 0.008 * S.camShake + clamp(g.feel.l * 0.0025, -0.03, 0.03) * S.camTilt * (F.shot === 'rear' ? 1 : 0)); this.fov = clamp(F.fov * (vert(S.camFov) / vert(CAM_DEFAULTS.camFov)), 10, 90);
  }
}
