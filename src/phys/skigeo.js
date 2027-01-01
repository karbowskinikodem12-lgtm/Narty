// Geometria i sprężystość narty: taliowanie, długość, sztywność zginania i skręcania, rozłożenie mas.
import { clamp } from '../util.js';

/**
 * Wymiary w metrach, EI w N·m², GJ w N·m²/rad, masa w kg. `waist`: połowa szerokości pod butem, `side`: głębokość taliowania, `half`: połowa długości krawędzi,
 * `clampF`/`clampR`: miejsca, w których but usztywnia nartę. Promień z samego taliowania to half² / (2·side) ≈ 20 m, a ciaśniejszy łuk daje dopiero ugięcie i kąt krawędzi.
 */
export const SKI = { waist: 0.041, side: 0.013, half: 0.72, zc: -0.1, tip: 0.052, clampF: -0.17, clampR: 0.19, EI: 340, EIt: 70, GJ: 95, GJt: 40, camber: 0.004, mass: 1.05, zeta: 0.005, tors: 0.2 };
/** Położenie siedmiu przekrojów wzdłuż narty (− przód): dziób, przednia część, środek, tylna część, piętka. */
export const ZS = [-0.88, -0.64, -0.38, -0.12, 0.14, 0.4, 0.64], NS = ZS.length, TIP = ZS[0], TAIL = ZS[NS - 1], RADIUS = SKI.half ** 2 / (2 * SKI.side);
/** Połowa szerokości, jej zmiana wzdłuż narty (kierunek krawędzi) i kształt swobodnej narty (wygięcie w górę). */
export const HW = ZS.map((z, i) => (i ? SKI.waist + SKI.side * ((z - SKI.zc) / SKI.half) ** 2 : SKI.tip)), DW = ZS.map((z) => (2 * SKI.side * clamp(z - SKI.zc, -SKI.half, SKI.half)) / SKI.half ** 2), ROCK = [0.026, -SKI.camber, -SKI.camber * 0.45, 0, 0, -SKI.camber * 0.45, -SKI.camber * 0.7];
