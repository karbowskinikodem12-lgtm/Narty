import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { shapeStick } = await import('../src/input.js');

test('gałka: martwa strefa, płynny wzrost i zachowany kierunek', () => {
  assert.deepEqual(shapeStick(0.05, 0.02), { x: 0, y: 0 }, 'drżenie kciuka nie skręca'); let prev = 0;
  for (let m = 0.08; m <= 1.0001; m += 0.02) { const s = shapeStick(m * 0.6, m * 0.8), k = Math.hypot(s.x, s.y); assert.ok(k >= prev && k - prev < 0.04, `skok krzywej przy ${m.toFixed(2)}`); assert.ok(Math.abs(s.x * 0.8 - s.y * 0.6) < 1e-9, 'kierunek bez zmian'); prev = k; }
  assert.ok(shapeStick(1, 0).x > 0.999, 'pełne wychylenie daje pełny sygnał'); assert.ok(shapeStick(0.1, 0).x < 0.04, 'zaraz za strefą ruch jest delikatny');
});
