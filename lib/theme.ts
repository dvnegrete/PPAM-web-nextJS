/**
 * Tema del panel: claro, oscuro o el del sistema.
 *
 * Se recuerda en el navegador, no en la cuenta: es una preferencia del
 * dispositivo —el teléfono en oscuro, la PC en claro—. El atributo `data-theme`
 * de `<html>` es lo que lee la hoja de estilos; el script de `layout.tsx` lo
 * fija antes de pintar para que no haya destello al recargar.
 */
export type Theme = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'tema';

const THEMES: readonly Theme[] = ['system', 'light', 'dark'];

function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

/** El tema elegido en este navegador; «sistema» si no hay o no se puede leer. */
export function readTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

/** Lo aplica de inmediato y lo recuerda; si no se puede guardar, solo lo aplica. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // En una ventana privada puede fallar: el tema dura hasta cerrar la pestaña.
  }
}

/**
 * Script en línea para `<head>`: fija el tema antes del primer pintado. Va como
 * texto porque corre antes que React; si algo falla, queda «sistema».
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t==='light'||t==='dark'||t==='system'){document.documentElement.dataset.theme=t;}}catch(e){}})();`;
