// LowerBodyPhysics: lewa gałka. Z wychylenia powstaje zamiar (jak mocno skręcić, czym hamować, jak głęboko stać), a z niego cele dla nóg:
// pochylenie ciała, skręt stóp, rozstaw, wysunięcie nart. O tym, dokąd narciarz pojedzie, decyduje potem śnieg.
import { clamp, lerp, sat, smooth } from '../util.js';
import { DT, G, TOTAL } from './body.js';
import { RADIUS } from './skigeo.js';
import { V } from './math.js';
import { TUNE } from './tune.js';

const _v = V(), _r = V();

export class LowerBodyPhysics {
  constructor(r) { this.r = r; }

  /** Warunki kroku wspólne dla wszystkich części: ciężar w układzie stoku, składowa grawitacji w bok, kierunek jazdy. */
  begin(c, inp) { const r = this.r, k = TUNE; c.sp = r.sp; c.d = r.dir; c.g0 = Math.max(4, G * r.n.y); c.gn = clamp(c.g0 + r.cent + r.ext * k.gPop, c.g0 * k.gLo, c.g0 * k.gHi); c.gl = G * r.s.y; c.hold = inp.hold ? 1 : 0; c.own = 1 - sat(r.assist * 1.5); /* 1: narciarz radzi sobie całkiem sam */ c.br = sat(-r.ly) * (1 - r.ext); r.weight.measure();
    c.fa = r.ly > 0 ? r.ly * k.faF : r.ly * k.faB * (1 - r.hock) * lerp(0.4, 1, r.crouch); /* gałka przenosi ciężar: od siebie na dzioby, do siebie na piętki (z przysiadem mocniej, do wybicia z piętek) */ }

  /** Hamowanie: gałka do siebie to pług, a z wychyleniem w bok hamowanie w poprzek stoku. */
  brake(c) {
    const r = this.r, k = TUNE, B = r.B, { sp, d, br } = c, fast = smooth(9, 15, sp), side = smooth(lerp(0.35, 0.12, fast), lerp(0.8, 0.42, fast), Math.abs(r.lx)); // albo pług, albo hamowanie bokiem: w pół drogi jedna narta stałaby w poprzek, a druga na wprost
    r.hkOn = br > 0.05 && side > (r.hkOn ? 0.15 : 0.5); const want = r.hkOn ? br * lerp(0.6, 1, side) * smooth(k.hkV0, k.hkV1, sp) : 0, turn = r.hock > 0.2 && !r.hockF && r.lx * r.hockS > 0.1; // gałka poszła w drugą stronę: narty najpierw wracają na wprost, a potem ustawiają się odwrotnie
    // najpierw ciało kładzie się do środka, a narty wysuwają się przed nie; dopiero wtedy nogi obracają je w poprzek. Bez tego hamujące narty zostałyby z tyłu, a ciało poleciałoby dalej
    const hs = r.hock < 0.05 ? -Math.sign(r.lx) : r.hockS, sit = k.hkT < 0 ? lerp(1, smooth(0.3, 0.8, (r.th - (c.dec0 || 0)) / k.hkT), k.hkR) : 1, rdy = Math.max(smooth(k.hk0, k.hk1, r.phi * hs * d) * sit, smooth(0.15, 0.5, r.hock), smooth(5, 3, sp)); r.hock += ((turn ? 0 : want * rdy) - r.hock) * (turn ? 0.07 : 0.035);
    if (r.hock < 0.2) { r.hockF = false; if (want > 0.1) r.hockS = -Math.sign(r.lx); } else if (d !== r.dirH) { r.hockS *= -1; r.hockF = true; } r.dirH = d; // jazda tyłem: narty przechodzą przez poprzek i wracają przodem
    // rozjeżdżające się nogi: pług się zwęża, zanim zrobi się szpagat
    const ex = _v.copy(B.p[12]).sub(B.p[11]).dot(r.s) - 2 * (0.175 + r.plow * k.plW) - (r.one || 0) * 0.3; r.split = sat((ex - k.sp0) * k.spK);
    r.plow += (br * (1 - Math.max(r.hock, r.hkOn ? smooth(k.hkV0, k.hkV1, sp) : 0)) * lerp(0.35, 1, smooth(1.5, 5, sp)) * (1 - r.split) - r.plow) * (r.split > 0.3 ? 0.09 : 0.05);
  }

  /**
   * Skręt: gałka zadaje przyspieszenie boczne, a z niego wynika pochylenie, przy którym siły się równoważą.
   * Pochylenie może zmieniać się tylko tak szybko, jak pozwala na to siła boczna krawędzi: najpierw trzeba rozpędzić ciało, a potem je wyhamować.
   */
  lean(c) {
    const r = this.r, k = TUNE, { sp, d, g0, gn, gl, own } = c, aTop = lerp(k.aMaxA, k.aMax, own), rTop = lerp(k.rateA, k.rateMax, own), w0 = lerp(k.w0A, k.w0, own), brk = lerp(k.brkA, k.brk, own); // z asystą narciarz może kłaść się głębiej i szybciej, bo ma czym się podeprzeć
    // narty zaczynają się ześlizgiwać w szybkim łuku: narciarz to czuje i prostuje się, zamiast kłaść się dalej bez podparcia
    const so = r.vf * d > 1 ? Math.max(0, Math.atan2(r.vs, r.vf * d) * d * -Math.sign(r.phi)) : 0, slW = smooth(k.sl0, k.sl1, so) * (1 - r.hock) * (1 - r.plow) * smooth(0.25, 0.6, Math.abs(r.phi)); r.slide += (slW - r.slide) * (slW > r.slide ? k.slT : 0.01);
    // ciało kładzie się głębiej, niż zamierzało, czyli śnieg nie daje już dość siły: narciarz rozluźnia łuk, zanim straci oparcie
    const ov = r.phi * r.phiR > 0 ? sat((Math.abs(r.phi) - Math.abs(r.phiR) - k.gv0) * k.gvK) * smooth(0.35, 0.6, Math.abs(r.phi)) : 0; r.over += (ov - r.over) * (ov > r.over ? k.gvU : k.gvD);
    r.deep += (smooth(k.pw0, 0.82, (r.ski[0].pow + r.ski[1].pow) * 0.5) - r.deep) * 0.05; // głęboki puch: narty skręcają w nim już przy małym pochyleniu, a na mocne nie dają oparcia
    const aMax = (1 - own * r.deep * k.pwA) * (1 - r.slide * k.slA) * (1 - r.over * k.gvA) * Math.min(Math.min(g0, gn) * aTop * r.k.turn, sp * lerp(lerp(k.aV0, k.aVo, c.own), k.aV1, sat(sp / 20))) * smooth(0.3, 2.5, sp), aB = r.hkOn && sp > 3 ? Math.min(aMax, k.hkA * gn) : aMax, a = -r.lx * aB * d * (1 - r.hock) * (1 - r.plow);
    const aH = r.hockS * d * k.hkA * gn * sat(Math.abs(Math.sin(Math.atan2(r.vs, r.vf))) * 1.3) * smooth(0.2, 2.5, sp) * r.k.grip; let want = (c.want = Math.atan((lerp(a, aH, r.hock) - gl) / gn)); if (c.pr > 0.05 && sp > 1) { const q = r.vs / sp; c.want = want = lerp(want, Math.atan(k.buF * q), Math.min(1, c.pr * 1.5) * smooth(0.15, 0.5, Math.abs(q))); } // narty w poprzek w butterze: zsuwają się płasko, więc ciało kładzie się tylko tyle, ile wymaga ich tarcie
   
    const le = (c.le = r.hh + 11 / (TOTAL * r.hh)), side = (sg) => { const t = r.phiR * sg + k.ang * k.angR; return t <= 0 ? 0 : Math.min(k.aCap * gn, gn * Math.tan(Math.min(1.2, t))); }, st = r.assist * k.asA + (c.foot = (gn * k.stW * sat(r.load / 300)) / le) /* tyle daje samo przeniesienie ciężaru z nogi na nogę */, gs = gn * Math.sin(r.phiR), cs = Math.cos(r.phiR), aLo = Math.min(-1, (gs - side(1) * cs) / le - st), aHi = Math.max(1, (gs + side(-1) * cs) / le + st);
    const dl = want - r.phiR, stop = Math.max(1, dl > 0 ? -aLo : aHi) * brk, vw = Math.sign(dl) * Math.min(Math.abs(dl) * w0, Math.sqrt(2 * stop * Math.abs(dl)), rTop); c.acc = clamp((vw - r.phiRV) * 2 * w0, aLo, aHi); r.phiRV = clamp(r.phiRV + c.acc * DT, -rTop, rTop); r.phiR += r.phiRV * DT;
    // przejście z krawędzi na krawędź: nogi miękną i się uginają, więc narty przechodzą pod ciałem, a ciało nie jest wybijane w górę (na najeździe skoczni nogi zostają twarde)
    const back = r.phiR * r.phiRV < 0 ? 1 : 1 - smooth(0.12, 0.5, Math.abs(r.phiR)), x = smooth(k.xR0, k.xR1, Math.abs(r.phiRV)) * back * (1 - r.hock) * (1 - smooth(k.cn0, k.cn1, r.cent)); r.cross += (x - r.cross) * (x < r.cross ? 0.3 : 0.12); c.back = back;
    c.trav = Math.atan2(r.vs, r.vf * d) * d; // o ile narty są skręcone w lewo względem toru jazdy
    c.str = (1 - smooth(k.st0, k.st1, Math.max(Math.abs(r.phiR), Math.abs(c.want)))) * (1 - r.hock) * (1 - r.plow); // na wprost: sztywniejsze biodra i szybsze przenoszenie ciężaru, bo płaskie narty nie pomagają trzymać pionu
    c.e = r.phiR - r.phi; c.ev = r.phiRV - r.phiV; r.err = c.e;
    // z asystą śnieg skręca narciarza od pierwszej chwili, a ciało, zanim się położy, podtrzymuje jej moment; bez asysty trzeba się najpierw przechylić
    const led = gn * (Math.tan(clamp(want, -1.2, 1.2)) - Math.tan(clamp(r.phiR, -1.2, 1.2))), lm = (r.hkOn ? 0 : k.asL) * r.assist * (1 - r.hock) * (1 - r.plow) * smooth(k.asV0, k.asV1, sp) * sat(r.load / 400); r.lead += (clamp(led, -lm, lm) - r.lead) * k.asT; c.lead = r.lead;
  }

  /** Skręt nóg: tempo, w jakim narty mają się obracać, i ustawienie stóp pod ciałem. */
  steer(c) {
    const r = this.r, k = TUNE, { sp, d, gn, gl, trav, aF } = c, lo = 1 - smooth(k.pv0, lerp(k.pv1, k.pv1o, c.own), sp), pvK = lerp(k.pvK, 1, c.own); r.low += (lo * Math.abs(r.lx) - r.low) * 0.1;
    const piv = -r.lx * Math.abs(r.lx) * k.pvR * lerp(k.pvO, 1, r.assist) * d * lo * smooth(0.5, 1.5, sp) * (1 - smooth(k.pvT * 0.5, k.pvT, c.ahead)); // przy małej prędkości nogi po prostu obracają narty, a te podążają za nimi zsuwem
    const vv = Math.max(2.2, sp), aR = gn * Math.tan(clamp(r.phiR, -1.2, 1.2)) + c.lead, need = lerp(aR, aF, k.btA), tight = Math.max(0, Math.abs(need) / (vv * vv) - 1 / (RADIUS * Math.max(0.3, Math.cos(r.edgeC)))), bt = (clamp(need / 4, -1, 1) * k.b0 + Math.sign(need) * Math.min(0.35, tight * k.b1) + clamp((aF + gl - r.aM) * k.b2, -k.b2m, k.b2m) * smooth(0.05, 0.3, Math.abs(r.phi))) * d; r.btS += (bt - r.btS) * k.btF; // narty ustawione o kilka stopni ciaśniej niż tor: tyle ześlizgu potrzeba, żeby cała krawędź pchała w stronę łuku, a w łuku ciaśniejszym niż promień narty odpowiednio więcej; gdy śnieg pcha mocniej, niż trzeba do równowagi, narty wracają bliżej toru
    r.psiC = (sp > 1 ? (lerp(aR + gl, r.aM, k.psF) * d) / vv + piv - r.lx * r.plow * k.plR * d + clamp(r.btS - trav, -0.5, 0.5) * k.trK * sat(sp / 4) * (1 - lo * pvK * Math.abs(r.lx)) : -r.lx * 0.9 * d) * (1 - r.hock); r.psiC = lerp(r.psiC, -r.lx * 0.9 * d - clamp(trav, -0.5, 0.5) * k.plT, r.plow * (1 - r.hock));
    // zmiana krawędzi: w połowie drogi narty leżą płasko i śnieg nie ma jak obrócić narciarza, więc trzeba to zrobić wcześniej, póki trzyma jeszcze stara krawędź:
    // cel to taki obrót, z jakim narty same dojadą do nowego łuku w chwili, gdy ciało przejdzie na drugą stronę
    const go = c.want * r.phiR < 0 || r.phiR * r.phiRV < 0 ? smooth(0.3, 0.9, Math.abs(r.phiRV)) : 0; r.ahead += (go - r.ahead) * (go > r.ahead ? 0.15 : k.ldB); const w = r.ahead * k.ldW * (1 - r.hock) * (1 - r.plow) * (1 - lo * k.ldL), left = (Math.max(0, -r.phiR * Math.sign(r.phiRV)) + 0.12) / Math.max(0.3, Math.abs(r.phiRV)), psiT = (r.aM * d * k.ldP) / vv + clamp((Math.sign(r.phiRV) * d * k.ldA - trav) / clamp(left, k.ldT, 0.6), -k.ldM, k.ldM); r.psiC = lerp(r.psiC, psiT, w);
    // nogi obracają narty względem tułowia: kąt między nimi narasta, dopóki narty nie obracają się tak, jak trzeba, a potem powoli wraca
    if (c.pr > 0.01 || r.but > 0.01) r.weight.turn(c); // press i butter: skręt zadaje prawa gałka, a nogi same pilnują, żeby narty jechały prosto
    const er = c.pr > 0.1 ? clamp(r.psiC - r.psiV, -lerp(k.buX, k.buS, r.but), lerp(k.buX, k.buS, r.but)) : r.psiC - r.psiV; _v.set(0, 0, -1).applyQuaternion(r.B.q[0]); const has = Math.atan2(_r.crossVectors(_v, r.f).dot(r.n), _v.dot(r.f)) + (r.aim.pel?.[1] || 0); // jak bardzo nogi już są skręcone względem miednicy: cel nie ucieka im daleko, więc mięśnie nie szarpią
    r.steerY = clamp(r.steerY + DT * (er * k.stI - r.steerY * k.stL), Math.max(-k.psCm, Math.min(has, k.psCm) - k.stM), Math.min(k.psCm, Math.max(has, -k.psCm) + k.stM)); r.stP += (clamp(er * k.psP, -0.3, 0.3) - r.stP) * k.stY;
    c.psiL = lerp(r.psiC, (lerp((gn * Math.tan(clamp(c.want, -1, 1)) + gl) * d / vv, r.psiC, r.hock)), k.ldY); c.psiL = lerp(c.psiL, psiT, w); if (c.pr > 0.01) c.psiL = lerp(c.psiL, c.psiW, Math.max(c.pr, r.but)); // dokąd ma zmierzać obrót całego ciała: gałka już poszła w drugą stronę, więc trzeba go wyhamować, póki śnieg jeszcze trzyma
    // hamowanie w poprzek: nogi obracają obie narty pod ciałem, aż staną niemal prostopadle do toru jazdy
    // liczy się kąt, do którego narty dojadą z obecnym obrotem: nogi zwalniają zawczasu, bo rozpędzone narty przeleciałyby poza poprzek
    c.yawH = 0; if (r.hock > 0.02) { const off = clamp(r.hockS * (d < 0 ? 1.9 : k.skA) - trav - r.psiV * k.hkTau, -1.2, 1.2) * smooth(0.6, 3, sp); c.yawH = clamp(off, -0.5, 0.5) * r.hock; r.psiC = lerp(r.psiC, clamp(off * 6, -k.hkW, k.hkW), r.hock); }
  }

  /** Rozstaw i wysunięcie nart, jazda na jednej narcie, biodra nad nartami. Wpisuje cele nóg do `o` (poza). */
  feet(c, o) {
    const r = this.r, k = TUNE, B = r.B, { d, e, ev, sp } = c, lift = [r.reach[0] * (r.reach[1] < 0.5 ? 1 : 0), r.reach[1] * (r.reach[0] < 0.5 ? 1 : 0)], one = (c.one = lift[1] - lift[0]); r.one = Math.abs(one); // przycisk dłoni na śniegu unosi nogę
    const w = 0.175 + r.plow * k.plW * lerp(1, r.open, k.plO) + r.wob * 0.05 + k.wX * smooth(0.2, 0.9, Math.abs(r.phi)) * (1 - r.plow) /* w głębokim łuku szerzej */, py = Math.min(r.plow * k.plY, Math.asin(clamp((w - 0.055) / 0.9, 0, 0.6))) * d /* dzioby zbliżają się, ale się nie krzyżują */, lead = (clamp(r.phi, -0.9, 0.9) * 0.12 - r.lx * k.ldX * (1 - r.hock) * (1 - r.plow)) * d /* narta wewnętrzna wysuwa się do przodu, jeszcze zanim ciało się położy: przygotowanie do skrętu */, yaw = r.steerY + r.stP + c.yawH;
    // środek masy przed albo za butami: tyle, ile trzeba, żeby hamowanie nie przewróciło ciała, plus wychylenie gałki
    c.dec = clamp(Math.atan2(r.Fs.dot(r.f), Math.max(0.3, r.Fs.dot(r.n))), -0.5, 0.35); c.dec0 = c.dec; const fore = -Math.tan(c.dec) * 0.85 - c.fa;
    // biodra: noga nie narzuca pochylenia (robi to jazda), tylko dopycha w stronę równowagi
    _r.copy(B.p[11]).add(B.p[12]).multiplyScalar(0.5); const qa = r.ski[1].load / Math.max(150, r.load); r.shr += (clamp(k.qP * (qa - r.share) * sat(r.load / 300) * (1 - r.one), -k.qM, k.qM) - r.shr) * k.qF; // zmierzony podział ciężaru między narty: biodra dopychają, aż zgodzi się z zamierzonym
    const sl = Math.sin(lerp(r.phi, r.phiR, k.hxP)), h0 = -sl * Math.max(0.3, r.H - 0.08 * Math.abs(sl)) * lerp(lerp(k.hxK, k.hkH, r.hock), k.pwH, r.plow), hc = lerp(lerp(k.hxC, k.hkS, r.hock), k.pwS, r.plow) * lerp(1, k.stC, c.str) /* w pługu nogi są szeroko, więc biodra trzymają się środka */, hm = clamp(_v.copy(B.p[0]).sub(_r).dot(r.s), h0 - hc, h0 + hc);
    const hx0 = lerp(hm, h0, lerp(k.stLo, k.stHi, smooth(2, 9, sp)));
    Object.assign(o, { hx0, hx: hx0 - clamp(k.hipK * e + k.hipD * ev, -k.hipM, k.hipM) + r.shr + one * 0.1, y: r.hipS, leg: r.H, free: one > 0.3 ? 1 : one < -0.3 ? 0 : -1, fore: clamp(fore + r.preH * k.hkT * 0.85 - r.hh * Math.sin(r.prT), -0.35 - 0.35 * Math.max(0, r.pr), 0.4 + 0.25 * Math.max(0, -r.pr)), w, edge: r.want, yaw: [yaw - py, yaw + py], foot: [[one < 0 ? 0 : -one * 0.12, lift[0] * 0.2, -lead], [one > 0 ? 0 : -one * 0.12, lift[1] * 0.2, lead]], knee: 0.12 - r.plow * 0.5, pit: c.pr > 0.01 ? [r.weight.pitch, r.weight.pitch] : null });
  }
}
