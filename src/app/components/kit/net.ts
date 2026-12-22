/**
 * Dibujo de redes de Petri: lo que comparten el simulador y el grafo de alcance.
 *
 * Distancia desde el centro de la barra de una transición (medio ancho hw, medio alto hh) hasta
 * donde termina un arco que llega en la dirección (ux, uy): apenas afuera de la barra, para que
 * no le tape la punta, y nunca a menos de min.
 */
export function barReach(ux: number, uy: number, hw: number, hh: number, min: number): number {
  return Math.max(min, Math.min(hw / Math.abs(ux), hh / Math.abs(uy)) + 0.6);
}
