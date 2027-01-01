import { Game } from './game.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { profile } from './save.js';
import { loadAssets } from './assets.js';
import { initPhysics } from './phys/body.js';

const $ = (s) => document.querySelector(s);
const fail = (t, p) => { const l = $('#loader'); l.hidden = false; l.classList.remove('off'); $('.bar', l)?.remove(); const b = $('.load-in'); b.querySelectorAll('h2, p').forEach((e) => e.remove()); b.insertAdjacentHTML('beforeend', '<h2></h2><p></p>'); l.querySelector('h2').textContent = t; l.querySelector('p').textContent = p; };

async function boot() {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) return fail('Brak WebGL 2', 'Włącz akcelerację sprzętową w ustawieniach przeglądarki albo użyj aktualnej wersji Chrome, Edge, Firefox lub Safari.');
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const ui = new UI(), input = new Input(document.body), audio = new Audio(); audio.setVolume({ master: profile.d.settings.master, music: profile.d.settings.music, sfx: profile.d.settings.sfx });
  const fonts = document.fonts ? Promise.race([Promise.all(['700 40px', 'italic 800 40px', 'italic 700 40px', '600 40px', '500 40px'].map((f) => document.fonts.load(`${f} "Barlow Condensed"`, 'Aąęśżź'))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}) : null; await fonts;
  ui.progress(0.02, 'Wczytywanie modeli i tekstur'); await Promise.all([loadAssets((k) => ui.progress(0.02 + k * 0.4)), initPhysics()]); ui.progress(0.43, 'Budzenie gór'); await new Promise((r) => setTimeout(r, 30));
  const game = new Game($('#view'), input, audio, ui); ui.attach(game); window.__pk = game;
  input.on = { pause: () => { const s = game.state; if (s === 'ride' || s === 'countdown') game.pause(); else if (s === 'results') ui.toMenu(game.cfg.event ? 'career' : 'main'); else ui.back(); }, restart: () => game.restart(), rewind: () => game.rewind(), camera: (v) => game.cycleCamera(v), variant: () => game.cameraVariant(), map: () => ui.openMap(), physics: () => ui.toast('Podgląd fizyki', game.physicsView() ? 'Włączony. F wyłącza' : 'Wyłączony') };
  await game.loadTrail('alp1', (k, s) => ui.progress(0.43 + k * 0.57, s)); game.showMenu(); ui.show('title'); ui.loader(false); $('#fps').hidden = !profile.d.settings.fps;

  let rt = 0; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => game.view.resize(), 80); }; addEventListener('resize', onResize); addEventListener('orientationchange', onResize);
  document.addEventListener('visibilitychange', () => { audio.pauseAll(document.hidden); if (document.hidden && (game.state === 'ride' || game.state === 'countdown')) game.pause(); });
  addEventListener('pointerdown', () => audio.start(), { passive: true });
  $('#view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('Utracono kontekst grafiki', 'Odśwież stronę, aby wrócić na stok.'); });

  let last = performance.now(), ft = 0;
  const frame = (now) => { requestAnimationFrame(frame); const dt = Math.max(0, (now - last) / 1000); last = now; game.update(dt); if (profile.d.settings.fps && (ft += dt) > 0.4) { ft = 0; $('#fps').textContent = `${Math.round(game.fps)} kl./s, ${Math.round(game.view.scale * 100)}%`; } };
  requestAnimationFrame(frame);
}
boot().catch((e) => { console.error(e); fail('Nie udało się uruchomić gry', String(e?.message || e)); });
