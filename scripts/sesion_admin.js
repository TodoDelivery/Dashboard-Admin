// =========================================================================
// SESIÓN DE LA CENTRAL (SUPABASE AUTH)
// =========================================================================
// Cuenta fija de Supabase Auth (ver cuenta_central.js). Todas las páginas de Templates/ cargan este módulo: sin sesión de admin vuelven al ingreso.
import { supabase } from './conexion_supabase.js';
import { esSesionCentral } from './cuenta_central.js';

const PAGINA_INGRESO = new URL('../index.html', import.meta.url).href;

function volverAlIngreso() {
  window.location.replace(PAGINA_INGRESO);
}

/** Se resuelve con la sesión si es de la central; si no, manda al ingreso (y nunca se resuelve) */
export const sesionCentral = (async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (!esSesionCentral(session)) {
    volverAlIngreso();
    return new Promise(() => {});
  }
  return session;
})();

// Si la sesión se cierra en otra pestaña o vence sin poder renovarse, salir
supabase.auth.onAuthStateChange((evento) => {
  if (evento === 'SIGNED_OUT') volverAlIngreso();
});

// "Cerrar sesión" (enlaces con data-cerrar-sesion; no se busca por href porque Netlify reescribe ../index.html a /): cerrar la sesión de Supabase antes de salir.
// Va en captura para adelantarse a la transición de página de cada pantalla.
document.addEventListener('click', async (e) => {
  const enlace = e.target.closest?.('[data-cerrar-sesion]');
  if (!enlace) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  document.body.classList.remove('page-loaded');
  try {
    await supabase.auth.signOut();
  } finally {
    volverAlIngreso();
  }
}, true);
