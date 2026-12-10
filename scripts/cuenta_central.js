// =========================================================================
// CUENTA DE LA CENTRAL (sin efectos: la usan el ingreso y sesion_admin.js)
// =========================================================================
// El dashboard entra con una cuenta fija de Supabase Auth. En el ingreso se escribe "Diana" o el email.
// La base solo la reconoce como central si tiene app_metadata.rol = 'admin' (lo pone el servidor, el
// usuario no lo puede cambiar; ver es_admin() en la migración de reclamos).
export const EMAIL_CENTRAL = 'tododelivery24@gmail.com';

export function esSesionCentral(sesion) {
  return sesion?.user?.app_metadata?.rol === 'admin';
}
