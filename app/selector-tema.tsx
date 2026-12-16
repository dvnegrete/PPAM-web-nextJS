'use client';

import { useEffect, useState } from 'react';
import { applyTheme, readTheme, type Theme } from '@/lib/theme';

const OPCIONES: Array<{ valor: Theme; etiqueta: string }> = [
  { valor: 'system', etiqueta: 'Sistema' },
  { valor: 'light', etiqueta: 'Claro' },
  { valor: 'dark', etiqueta: 'Oscuro' },
];

/** «Tema: Sistema / Claro / Oscuro», para el menú de la cuenta. */
export function SelectorTema() {
  const [tema, setTema] = useState<Theme>('system');

  // Se lee al montar: en el servidor no hay `localStorage`.
  useEffect(() => {
    setTema(readTheme());
  }, []);

  function elegir(valor: Theme) {
    applyTheme(valor);
    setTema(valor);
  }

  return (
    <div className="selector-tema" role="group" aria-label="Tema">
      <span className="selector-tema-titulo">Tema</span>
      <div className="selector-tema-opciones">
        {OPCIONES.map((opcion) => (
          <button
            key={opcion.valor}
            type="button"
            aria-pressed={tema === opcion.valor}
            className={tema === opcion.valor ? 'activo' : ''}
            onClick={() => elegir(opcion.valor)}
          >
            {opcion.etiqueta}
          </button>
        ))}
      </div>
    </div>
  );
}
