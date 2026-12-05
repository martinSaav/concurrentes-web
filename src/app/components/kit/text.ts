/**
 * Textos que repiten casi todos los widgets (controles de reproducción, reiniciar…).
 * Cada widget los mezcla en su propio diccionario: { ...COMMON_ES, title: … }.
 */
export const COMMON_ES = {
  play: 'Reproducir',
  pause: 'Pausa',
  replay: 'Repetir',
  reset: 'Reiniciar',
  speed: 'Velocidad',
  prevStep: 'Paso anterior',
  nextStep: 'Paso siguiente',
  goToStep: (i: number) => `Ir al paso ${i}`,
  end: 'fin',
  /** separador decimal de las velocidades (0,5×) */
  decimal: ',',
};

export const COMMON_EN: typeof COMMON_ES = {
  play: 'Play',
  pause: 'Pause',
  replay: 'Replay',
  reset: 'Reset',
  speed: 'Speed',
  prevStep: 'Previous step',
  nextStep: 'Next step',
  goToStep: (i) => `Go to step ${i}`,
  end: 'end',
  decimal: '.',
};
