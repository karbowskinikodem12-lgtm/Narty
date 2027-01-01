// Wspólne drobiazgi obliczeniowe: robocze wektory i układanie kości.
import * as THREE from 'three';
import { clamp } from '../util.js';

export const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), PI = Math.PI, UP = new THREE.Vector3(0, 1, 0), I4 = Q();
const _a = V(), _b = V(), _c = V(), _x = V(), _y = V(), _z = V(), _eu = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4();
/** Obrót z kątów: pochylenie `x`, skręt `y`, przechył `z`. */
export const euler = (o, x, y, z) => o.setFromEuler(_eu.set(x, y, z, 'YXZ'));
/** Układ współrzędnych: `s` w prawo, `n` w górę, `f` do przodu. */
export const frame = (q, s, n, f) => q.setFromRotationMatrix(_m.makeBasis(s, n, _a.copy(f).negate()));
/** Ustawia bryłę wzdłuż odcinka A→M, przodem w stronę zgięcia. */
function along(q, A, M, front) { _y.subVectors(A, M).normalize(); _z.copy(front).negate(); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z); q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
/** Dwie kości między A i C (kolano lub łokieć wskazuje `pole`). */
export function limb(q1, q2, A, C, la, lb, pole, mid) {
  const d = _a.subVectors(C, A), L = clamp(d.length(), Math.abs(la - lb) + 0.05, la + lb - 0.003); d.normalize();
  const x = (la * la - lb * lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, la * la - x * x)), p = _b.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
  mid.copy(A).addScaledVector(d, x).addScaledVector(p, h); _c.copy(A).addScaledVector(d, L); along(q1, A, mid, p); along(q2, mid, _c, p);
}
