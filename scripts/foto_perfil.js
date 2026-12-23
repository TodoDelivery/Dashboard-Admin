// Fotos de perfil: <img> para poner dentro del círculo de iniciales (que debe ser `relative`).
// Tapa las iniciales; sin foto, o si no carga, quedan las iniciales.
import { SUPABASE_URL } from './conexion_supabase.js';

const imagen = (url) => `<img src="${url}" alt="" referrerpolicy="no-referrer" onerror="this.remove()"
  style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit">`;

// El formato de los dos valores lo controla la base (cadetes_foto_valida y clientes_foto_valida)
export const fotoCadete = (ruta) => (ruta ? imagen(`${SUPABASE_URL}/storage/v1/object/public/fotos-cadetes/${ruta}`) : '');
export const fotoCliente = (url) => (url ? imagen(url) : '');
