// Niebo, słońce, księżyc, chmury, zorza, pogoda i cykl dnia.
import * as THREE from 'three';
import { lerp, sat, smooth, damp, clamp } from './util.js';
import { shared, fogU } from './terrain.js';
import { WEATHERS } from './data.js';
import { setNight } from './props.js';

const C = (h) => new THREE.Color(h);
// Kolory według wysokości słońca (w stopniach).
const KEYS = [
  { e: -12, top: C('#060b1c'), hor: C('#1a2745'), sun: C('#b4c6ee'), si: 1.25, sky: C('#46598a'), gnd: C('#2a3450'), ai: 0.95 },
  { e: -4, top: C('#14224f'), hor: C('#a5627a'), sun: C('#93b0f0'), si: 0.12, sky: C('#5068a8'), gnd: C('#4c3f5c'), ai: 0.85 },
  { e: 1, top: C('#2c4f96'), hor: C('#f09a62'), sun: C('#ff8b4a'), si: 1.3, sky: C('#7f94cf'), gnd: C('#9a7a7a'), ai: 0.95 },
  { e: 8, top: C('#2f69b5'), hor: C('#f3cfa6'), sun: C('#ffc48a'), si: 3.0, sky: C('#8fb2ec'), gnd: C('#b5aaa4'), ai: 1.0 },
  { e: 22, top: C('#2468bd'), hor: C('#b4d3ee'), sun: C('#fff6ea'), si: 3.7, sky: C('#a9c8f0'), gnd: C('#cdd5df'), ai: 1.12 },
];
const GREY_TOP = C('#8c9cb0'), GREY_HOR = C('#c3ced9'), GREY_SUN = C('#dfe6ee');

export class Environment {
  constructor(scene, quality) {
    this.scene = scene; this.hour = 11; this.speed = 0; this.night = 0;
    this.w = { ...WEATHERS.clear }; this.target = WEATHERS.clear; this.weatherId = 'clear'; this.dynamic = false; this.nextChange = 70;
    scene.fog = new THREE.FogExp2(0xffffff, 0.0001);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); scene.add(this.sun, this.sun.target);
    this.valley = -200; this.thin = 1; this.setShadow(quality);
    this.u = { uTop: { value: C('#000') }, uHor: { value: C('#000') }, uSunCol: { value: C('#fff') }, uSunDir: shared.uSunDir, uMoonDir: { value: new THREE.Vector3(-0.42, 0.5, -0.76).normalize() }, uCloud: { value: 0.3 }, uTime: shared.uTime, uNight: shared.uNight, uFogK: { value: 0 }, uCloudCol: { value: C('#fff') } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: true,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`
        varying vec3 vD; uniform vec3 uTop, uHor, uSunCol, uSunDir, uMoonDir, uCloudCol; uniform float uCloud, uTime, uNight, uFogK;
        float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += n2(p) * a; p = p * 2.07 + vec2(13.1, 7.7); a *= 0.5; } return s; }
        void main(){
          vec3 d = normalize(vD); float y = max(d.y, 0.0), s = max(dot(d, uSunDir), 0.0);
          float k = 1.0 - pow(1.0 - y, 3.2);
          vec3 c = mix(uHor, uTop, k);
          float up = smoothstep(-0.12, 0.05, uSunDir.y), clearK = 1.0 - uCloud * uCloud;
          c += uSunCol * (pow(s, 6.0) * 0.16 + pow(s, 40.0) * 0.28) * up * (0.25 + 0.75 * clearK);
          // gwiazdy i księżyc
          if (uNight > 0.02) {
            vec3 q = d * 210.0; vec2 sp = vec2(atan(d.z, d.x) * 90.0, d.y * 150.0); vec2 id = floor(sp), f = fract(sp) - 0.5; float h = h2(id);
            float tw = 0.65 + 0.35 * sin(uTime * (1.5 + h * 4.0) + h * 40.0);
            c += vec3(0.85, 0.92, 1.0) * step(0.965, h) * smoothstep(0.32, 0.0, length(f)) * tw * uNight * smoothstep(0.02, 0.35, d.y) * clearK * 1.3;
            float m = dot(d, uMoonDir); c += vec3(0.95, 0.96, 1.0) * (smoothstep(0.99962, 0.99972, m) * 2.4 * (0.75 + 0.25 * n2(d.xy * 90.0)) + pow(max(m, 0.0), 220.0) * 0.22 + pow(max(m, 0.0), 14.0) * 0.05) * uNight * clearK;
            // zorza
            float az = atan(d.x, -d.z); float w = fbm(vec2(az * 2.2 + uTime * 0.015, uTime * 0.03)) - 0.5;
            float band = d.y - 0.30 - w * 0.34; float ray = 0.55 + 0.45 * n2(vec2(az * 34.0 + w * 20.0, uTime * 0.35));
            float au = smoothstep(0.0, 0.035, band) * exp(-max(band, 0.0) * 7.0) * ray * smoothstep(1.9, 0.5, abs(az));
            c += mix(vec3(0.08, 0.95, 0.5), vec3(0.42, 0.22, 0.95), smoothstep(0.03, 0.32, band)) * au * uNight * clearK * 0.55;
          }
          // tarcza słońca
          c += uSunCol * smoothstep(0.99945, 0.99985, s) * 14.0 * up * clearK;
          // chmury
          if (d.y > 0.0) {
            vec2 p = d.xz / (d.y + 0.12) * 1.1 + uTime * 0.0045; float f = fbm(p * 1.25 + fbm(p * 0.6) * 0.9);
            float cv = smoothstep(0.78 - uCloud * 0.62, 1.02 - uCloud * 0.45, f + 0.12) * smoothstep(0.0, 0.16, d.y);
            float lit = 0.62 + 0.38 * smoothstep(0.75, 0.35, f);
            vec3 cc = uCloudCol * lit + uSunCol * pow(s, 9.0) * 0.45 * up * clearK;
            c = mix(c, cc, cv * (0.55 + uCloud * 0.45));
          }
          float fogBand = 1.0 - smoothstep(-0.03, 0.10 + uFogK * 1.0, d.y);
          c = mix(c, uHor, clamp(fogBand * (0.65 + uFogK), 0.0, 1.0));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), mat); this.dome.frustumCulled = false; this.dome.renderOrder = 3; /* po wszystkim, co je zasłania: liczą się tylko widoczne piksele */ scene.add(this.dome);
  }
  setShadow(q) {
    const s = this.sun, size = q === 'low' ? 0 : q === 'medium' ? 1024 : q === 'high' ? 2048 : 4096, R = q === 'ultra' ? 90 : q === 'medium' ? 52 : 70;
    s.castShadow = size > 0; if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; }
    if (size) { s.shadow.mapSize.set(size, size); Object.assign(s.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 420 }); s.shadow.camera.updateProjectionMatrix(); s.shadow.bias = -0.00012; s.shadow.normalBias = 0.09; s.shadow.intensity = 0.93; }
    this.shadowR = R; this.shadowSize = size;
  }
  set(hour, weather, instant = true) { this.hour = hour; this.setWeather(weather, instant); }
  setWeather(id, instant) { this.weatherId = id; this.target = WEATHERS[id]; if (instant) Object.assign(this.w, this.target); }
  /** Losowa zmiana pogody w trybie swobodnym. */
  autoWeather(dt) {
    this.nextChange -= dt; if (this.nextChange > 0) return null;
    this.nextChange = 55 + Math.random() * 60; const opts = ['clear', 'clear', 'cloudy', 'snow', 'fog', 'blizzard'].filter((w) => w !== this.weatherId);
    this.setWeather(opts[Math.floor(Math.random() * opts.length)], false); return this.target.name;
  }
  update(dt, focus, camera) {
    shared.uTime.value += dt; if (shared.uTime.value > 7200) shared.uTime.value -= 7200;
    this.hour = (this.hour + dt * this.speed) % 24;
    const w = this.w, t = this.target; for (const k of ['cloud', 'snow', 'fog', 'wind', 'sun', 'amb']) w[k] = damp(w[k], t[k], 0.22, dt);
    const clear = 1 - (this.clear || 0); /* gogle przebijają część mgły */ const f = (this.hour - 7) / 10, a = f * Math.PI, el = this.hour > 5 && this.hour < 19 ? Math.sin(a) * 34 : -30, E = clamp(el, -12, 22);
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].e < E) i++; const A = KEYS[i], B = KEYS[i + 1], k = sat((E - A.e) / (B.e - A.e));
    const night = 1 - smooth(-7, 1.5, el), moon = el < -4; this.night = night; shared.uNight.value = night; shared.uWind.value = w.wind;
    const er = (Math.max(el, -14) * Math.PI) / 180, az = lerp(-1.05, 1.05, sat(f)); // rano z lewej, wieczorem z prawej, zawsze trochę z przodu
    const sd = shared.uSunDir.value.set(Math.sin(az) * Math.cos(er), Math.sin(er), -Math.cos(az) * Math.cos(er) * 0.8).normalize();
    const grey = smooth(0.35, 0.95, w.cloud), dark = lerp(1, 0.10, night);
    const u = this.u; u.uTop.value.lerpColors(A.top, B.top, k).lerp(_c.copy(GREY_TOP).multiplyScalar(dark), grey * 0.85); u.uHor.value.lerpColors(A.hor, B.hor, k).lerp(_c.copy(GREY_HOR).multiplyScalar(dark), grey * 0.8);
    u.uSunCol.value.lerpColors(A.sun, B.sun, k); u.uCloud.value = w.cloud; u.uFogK.value = sat(w.fog / 0.0085);
    u.uCloudCol.value.lerpColors(u.uHor.value, _c.set(0xffffff), 0.45 * (1 - night)).multiplyScalar(lerp(0.95, 0.75, grey) * lerp(1, 0.9, night));
    this.scene.fog.color.copy(u.uHor.value); this.scene.fog.density = w.fog * clear * lerp(this.thin, 1, smooth(0.0002, 0.0015, w.fog));
    // w dolinie zalega mgła, najgęstsza rano, wieczorem i przy złej pogodzie
    const F = fogU.fogH.value; F.z = this.valley; F.x = lerp(0.0004, 0.0011, Math.max(smooth(20, 6, el) * (1 - night), sat(w.fog / 0.004))) * lerp(1, 0.6, night); F.w = (1 - grey * 0.8) * (1 - night * 0.7); const fs = fogU.fogSun.value;
    const li = lerp(A.si, B.si, k) * lerp(1, w.sun, night > 0.5 ? 0.6 : 1);
    this.sun.color.copy(u.uSunCol.value).lerp(GREY_SUN, grey * 0.6); this.sun.intensity = li * smooth(0.0, 2.2, Math.abs(el + 4));
    this.hemi.color.lerpColors(A.sky, B.sky, k).lerp(_c.copy(GREY_HOR).multiplyScalar(lerp(1, 0.25, night)), grey * 0.6); this.hemi.groundColor.lerpColors(A.gnd, B.gnd, k); this.hemi.intensity = lerp(A.ai, B.ai, k) * w.amb * lerp(1, 1.35, grey * (1 - night)) * 1.25;
    fs.x = this.sun.color.r * this.sun.intensity * 0.12; fs.y = this.sun.color.g * this.sun.intensity * 0.12; fs.z = this.sun.color.b * this.sun.intensity * 0.12; const fd = fogU.fogDir.value;
    // światło dla śniegu: kolor nieba do odbić i jedno odbicie słońca oraz nieba od sąsiedniego śniegu
    const L0 = moon ? u.uMoonDir.value : sd, sE = Math.max(0.05, L0.y); shared.uLitDir.value.copy(L0); fd.x = L0.x; fd.y = L0.y; fd.z = L0.z; shared.uSkyT.value.copy(u.uTop.value); shared.uSkyH.value.copy(u.uHor.value); shared.uSunTan.value = sE / Math.max(0.05, Math.hypot(L0.x, L0.z)); shared.uBounce.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * sE * 0.255).add(_c.copy(this.hemi.color).multiplyScalar(this.hemi.intensity * 0.12));
    // cień podąża za graczem z zaokrągleniem do teksela (bez migotania)
    const L = moon ? u.uMoonDir.value : sd, tx = this.sun.target.position; tx.copy(focus);
    if (this.shadowSize) { const s = (this.shadowR * 2) / this.shadowSize * 4; tx.set(Math.round(focus.x / s) * s, Math.round(focus.y / s) * s, Math.round(focus.z / s) * s); }
    this.sun.position.copy(tx).addScaledVector(_v.copy(L).setY(Math.max(L.y, 0.12)).normalize(), 210); this.sun.target.updateMatrixWorld();
    setNight(smooth(0.35, 0.95, night)); shared.uNight.value = night;
    this.light = lerp(1, 0.2, night) * lerp(1, 0.8, grey);
  }
}
const _c = new THREE.Color(), _v = new THREE.Vector3();

/** Prosta mapa otoczenia dla odbić na kasku, goglach i nartach. */
export function envTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#3d7ecb'); q.addColorStop(0.42, '#cfe2f5'); q.addColorStop(0.5, '#ffffff'); q.addColorStop(0.53, '#8fa3bd'); q.addColorStop(1, '#eef3fa'); g.fillStyle = q; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#4b5a70'; g.beginPath(); g.moveTo(0, 66); for (let x = 0; x <= 256; x += 8) g.lineTo(x, 52 + 9 * Math.sin(x * 0.12) + 6 * Math.sin(x * 0.31)); g.lineTo(256, 66); g.fill();
  const s = g.createRadialGradient(170, 32, 0, 170, 32, 24); s.addColorStop(0, '#fff'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(140, 0, 60, 64);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
