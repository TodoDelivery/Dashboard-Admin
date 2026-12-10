// =========================================================================
// RECLAMOS EN EL DASHBOARD (bandeja del inicio, campanita y conversación)
// =========================================================================
// Todo pasa por funciones del servidor que exigen la sesión de la central (admin_reclamos,
// admin_reclamo_ver, admin_reclamo_escribir, admin_reclamo_estado). Los cambios llegan en vivo por el
// canal 'reclamos-central' (solo trae el id: los datos se vuelven a pedir).
import { supabase } from './conexion_supabase.js';
import { sesionCentral } from './sesion_admin.js';

const $ = (id) => document.getElementById(id);

const ESTADOS = {
  abierto: { texto: 'Abierto', clase: 'text-brand-accent bg-brand-accent/10 border-brand-accent/30' },
  en_revision: { texto: 'En revisión', clase: 'text-brand-gold bg-brand-gold/10 border-brand-gold/30' },
  resuelto: { texto: 'Resuelto', clase: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' }
};
const ORIGENES = {
  cliente: { texto: 'Cliente', clase: 'text-sky-300 bg-sky-500/10 border-sky-500/30' },
  cadete: { texto: 'Cadete', clase: 'text-violet-300 bg-violet-500/10 border-violet-500/30' }
};

let filtro = 'pendientes';
let lista = [];             // lo que muestra la bandeja
let pendientes = [];        // para la campanita (siempre los no resueltos)
let abierto = null;         // { reclamo, mensajes } del modal
let enviando = false;

function el(tag, clase, texto) {
  const nodo = document.createElement(tag);
  if (clase) nodo.className = clase;
  if (texto != null) nodo.textContent = texto;
  return nodo;
}

function hace(fecha) {
  const seg = Math.max(0, (Date.now() - new Date(fecha).getTime()) / 1000);
  if (seg < 60) return 'recién';
  if (seg < 3600) return `hace ${Math.floor(seg / 60)} min`;
  if (seg < 86400) return `hace ${Math.floor(seg / 3600)} h`;
  return new Date(fecha).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

function hora(fecha) {
  const d = new Date(fecha);
  const hoy = new Date().toDateString() === d.toDateString();
  return d.toLocaleString('es-AR', hoy ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Número para wa.me: solo dígitos y con 549 si es un celular argentino escrito sin código de país */
function numeroWhatsapp(telefono) {
  let d = String(telefono || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = `549${d}`;
  return d;
}

function chip(nodo, def) {
  nodo.textContent = def.texto;
  nodo.className = `text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${def.clase}`;
}

// ---------- Datos ----------

async function pedir(funcion, args) {
  const { data, error } = await supabase.rpc(funcion, args);
  if (error) throw error;
  return data;
}

async function cargarListas() {
  try {
    const [deFiltro, sinResolver] = await Promise.all([
      pedir('admin_reclamos', { p_filtro: filtro }),
      filtro === 'pendientes' ? null : pedir('admin_reclamos', { p_filtro: 'pendientes' })
    ]);
    lista = deFiltro || [];
    pendientes = filtro === 'pendientes' ? lista : (sinResolver || []);
    pintarBandeja();
    pintarCampana();
  } catch (err) {
    console.error('[Reclamos] No se pudieron cargar:', err);
    $('reclamos-lista').replaceChildren(el('p', 'py-8 text-center text-xs text-brand-accent', 'No se pudieron cargar los reclamos.'));
  }
}

// ---------- Bandeja del inicio ----------

function filaReclamo(r, compacta = false) {
  const fila = el('button', compacta
    ? 'w-full text-left px-3 py-2.5 rounded-xl hover:bg-brand-dark transition-all flex items-start gap-3'
    : 'w-full text-left py-3 sm:px-2 hover:bg-brand-dark/60 rounded-xl transition-all flex items-start gap-3');
  fila.type = 'button';
  fila.addEventListener('click', () => abrirReclamo(r.id_reclamo));

  const punto = el('span', `mt-1.5 w-2 h-2 rounded-full shrink-0 ${r.no_leidos > 0 ? 'bg-brand-accent' : 'bg-transparent'}`);
  const cuerpo = el('div', 'min-w-0 flex-1');
  const arriba = el('div', 'flex items-center gap-2 flex-wrap');
  const origen = el('span');
  chip(origen, ORIGENES[r.origen] || ORIGENES.cliente);
  arriba.append(origen);
  if (!compacta) {
    const estado = el('span');
    chip(estado, ESTADOS[r.estado] || ESTADOS.abierto);
    arriba.append(estado);
  }
  arriba.append(el('span', 'text-[11px] text-zinc-500', `#${r.id_reclamo}${r.id_pedido ? ` · Pedido #${r.id_pedido}` : ''}`));

  const titulo = el('p', `mt-1 text-sm truncate ${r.no_leidos > 0 ? 'font-bold text-white' : 'font-semibold text-zinc-200'}`,
    `${r.nombre || 'Sin nombre'} · ${r.motivo}`);
  const ultimo = el('p', 'text-xs text-zinc-500 truncate',
    `${r.ultimo_autor === 'central' ? 'Vos: ' : ''}${r.ultimo_texto || ''}`);
  cuerpo.append(arriba, titulo, ultimo);

  const derecha = el('div', 'flex flex-col items-end gap-1 shrink-0');
  derecha.append(el('span', 'text-[11px] text-zinc-500 whitespace-nowrap', hace(r.actualizado_en)));
  if (r.no_leidos > 0) {
    derecha.append(el('span', 'min-w-[1.25rem] h-5 px-1.5 rounded-full bg-brand-accent text-white text-[10px] font-extrabold flex items-center justify-center', String(r.no_leidos)));
  }
  fila.append(punto, cuerpo, derecha);
  return fila;
}

function pintarBandeja() {
  const cont = $('reclamos-lista');
  $('reclamos-contador').textContent = String(pendientes.length);
  if (!lista.length) {
    const vacio = {
      pendientes: '¡Todo en orden! No hay reclamos pendientes.',
      resueltos: 'Todavía no hay reclamos resueltos.',
      todos: 'Todavía no hay reclamos.'
    }[filtro];
    cont.replaceChildren(el('p', 'py-8 text-center text-xs text-zinc-500', vacio));
    return;
  }
  cont.replaceChildren(...lista.map(r => filaReclamo(r)));
}

function pintarFiltros() {
  document.querySelectorAll('#reclamos-filtros [data-filtro]').forEach(btn => {
    const activo = btn.dataset.filtro === filtro;
    btn.className = `px-3 py-1.5 rounded-lg transition-all ${activo ? 'bg-brand-accent text-white' : 'text-zinc-400 hover:text-white'}`;
    btn.setAttribute('aria-selected', String(activo));
  });
}

// ---------- Campanita ----------

function pintarCampana() {
  const conNovedad = pendientes.filter(r => r.no_leidos > 0);
  const contador = $('campana-contador');
  contador.textContent = conNovedad.length > 9 ? '9+' : String(conNovedad.length);
  contador.classList.toggle('hidden', conNovedad.length === 0);
  contador.classList.toggle('flex', conNovedad.length > 0);
  $('campana-resumen').textContent = pendientes.length === 1 ? '1 pendiente' : `${pendientes.length} pendientes`;

  // Primero los que tienen mensajes sin leer; después el resto de los pendientes
  const orden = [...conNovedad, ...pendientes.filter(r => !(r.no_leidos > 0))].slice(0, 8);
  const cont = $('campana-lista');
  if (!orden.length) {
    cont.replaceChildren(el('p', 'py-6 text-center text-xs text-zinc-500', 'Sin reclamos pendientes.'));
    return;
  }
  cont.replaceChildren(...orden.map(r => filaReclamo(r, true)));
}

window.irAReclamos = function () {
  $('notifications-dropdown')?.classList.add('hidden');
  $('reclamos-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

// ---------- Conversación ----------

function burbuja(m) {
  if (m.autor === 'sistema') {
    const fila = el('div', 'flex justify-center');
    fila.append(el('p', 'text-[11px] text-zinc-500 bg-brand-dark border border-brand-border rounded-full px-3 py-1 text-center', `${m.texto} · ${hora(m.creado_en)}`));
    return fila;
  }
  const deCentral = m.autor === 'central';
  const fila = el('div', `flex ${deCentral ? 'justify-end' : 'justify-start'}`);
  const caja = el('div', `max-w-[85%] rounded-2xl px-3.5 py-2.5 ${deCentral
    ? 'bg-brand-accent text-white rounded-br-md'
    : 'bg-brand-card border border-brand-border text-zinc-100 rounded-bl-md'}`);
  caja.append(el('p', 'text-sm whitespace-pre-wrap break-words', m.texto));
  caja.append(el('p', `mt-1 text-[10px] ${deCentral ? 'text-white/70 text-right' : 'text-zinc-500'}`,
    `${deCentral ? 'Central' : (m.autor === 'cadete' ? 'Cadete' : 'Cliente')} · ${hora(m.creado_en)}`));
  fila.append(caja);
  return fila;
}

function pintarConversacion() {
  if (!abierto) return;
  const { reclamo: r, mensajes } = abierto;
  chip($('reclamo-origen'), ORIGENES[r.origen] || ORIGENES.cliente);
  chip($('reclamo-estado'), ESTADOS[r.estado] || ESTADOS.abierto);
  $('reclamo-pedido').textContent = `Reclamo #${r.id_reclamo}${r.id_pedido ? ` · Pedido #${r.id_pedido}` : ' · Sin pedido'}`;
  $('reclamo-titulo').textContent = r.motivo;
  $('reclamo-quien').textContent = [r.nombre || 'Sin nombre', r.telefono].filter(Boolean).join(' · ');

  $('reclamo-btn-revision').classList.toggle('hidden', r.estado !== 'abierto');
  const resolver = $('reclamo-btn-resolver');
  resolver.textContent = r.estado === 'resuelto' ? 'Reabrir' : 'Marcar resuelto';

  const wa = numeroWhatsapp(r.telefono);
  const enlace = $('reclamo-whatsapp');
  enlace.classList.toggle('hidden', !wa);
  enlace.classList.toggle('inline-flex', Boolean(wa));
  if (wa) {
    const saludo = `Hola${r.nombre ? ` ${r.nombre.split(' ')[0]}` : ''}, te escribimos de la central de Todo Delivery por tu reclamo #${r.id_reclamo}${r.id_pedido ? ` (pedido #${r.id_pedido})` : ''}: "${r.motivo}".`;
    enlace.href = `https://wa.me/${wa}?text=${encodeURIComponent(saludo)}`;
  }

  const cont = $('reclamo-mensajes');
  const alFinal = cont.scrollHeight - cont.scrollTop - cont.clientHeight < 80;
  cont.replaceChildren(...mensajes.map(burbuja));
  if (alFinal || cont.dataset.id !== String(r.id_reclamo)) cont.scrollTop = cont.scrollHeight;
  cont.dataset.id = String(r.id_reclamo);
}

async function abrirReclamo(id) {
  $('notifications-dropdown')?.classList.add('hidden');
  const modal = $('modal-reclamo');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.body.classList.add('overflow-hidden');
  if (!abierto || abierto.reclamo.id_reclamo !== id) {
    abierto = null;
    $('reclamo-mensajes').replaceChildren(el('p', 'py-8 text-center text-xs text-zinc-500', 'Cargando conversación…'));
  }
  try {
    abierto = await pedir('admin_reclamo_ver', { p_id_reclamo: id });
    pintarConversacion();
    cargarListas(); // ya está leído: actualiza contadores
  } catch (err) {
    console.error('[Reclamos] No se pudo abrir:', err);
    $('reclamo-mensajes').replaceChildren(el('p', 'py-8 text-center text-xs text-brand-accent', 'No se pudo abrir el reclamo.'));
  }
}

function cerrarReclamo() {
  const modal = $('modal-reclamo');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  document.body.classList.remove('overflow-hidden');
  abierto = null;
}

async function accion(funcion, args) {
  if (enviando || !abierto) return;
  enviando = true;
  $('reclamo-enviar').disabled = true;
  try {
    abierto = await pedir(funcion, { p_id_reclamo: abierto.reclamo.id_reclamo, ...args });
    pintarConversacion();
    cargarListas();
    return true;
  } catch (err) {
    console.error(`[Reclamos] ${funcion} falló:`, err);
    alert('No se pudo guardar. Revisá la conexión e intentá de nuevo.');
    return false;
  } finally {
    enviando = false;
    $('reclamo-enviar').disabled = false;
  }
}

// ---------- Aviso en vivo ----------

let ctxAudio = null;
function sonar() {
  try {
    ctxAudio ||= new AudioContext();
    const osc = ctxAudio.createOscillator();
    const vol = ctxAudio.createGain();
    osc.frequency.value = 880;
    vol.gain.setValueAtTime(0.08, ctxAudio.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.0001, ctxAudio.currentTime + 0.35);
    osc.connect(vol).connect(ctxAudio.destination);
    osc.start();
    osc.stop(ctxAudio.currentTime + 0.35);
  } catch { /* sin audio, no pasa nada */ }
}

let recarga = null;
function alCambiar(payload) {
  const id = payload?.payload?.id_reclamo;
  const antes = new Map(pendientes.map(r => [r.id_reclamo, r.no_leidos]));
  clearTimeout(recarga);
  recarga = setTimeout(async () => {
    await cargarListas();
    const nuevo = pendientes.find(r => r.id_reclamo === id);
    // Sonido solo si llegó algo de un cliente o cadete (no por lo que acaba de hacer la central)
    if (nuevo && nuevo.no_leidos > (antes.get(id) || 0)) sonar();
    if (abierto && abierto.reclamo.id_reclamo === id) abrirReclamo(id);
  }, 300);
}

// ---------- Inicio ----------

async function iniciar() {
  await sesionCentral;

  document.querySelectorAll('#reclamos-filtros [data-filtro]').forEach(btn => {
    btn.addEventListener('click', () => {
      filtro = btn.dataset.filtro;
      pintarFiltros();
      cargarListas();
    });
  });
  document.querySelectorAll('[data-cerrar-reclamo]').forEach(b => b.addEventListener('click', cerrarReclamo));
  $('modal-reclamo').addEventListener('click', (e) => { if (e.target.id === 'modal-reclamo') cerrarReclamo(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && abierto) cerrarReclamo(); });

  $('reclamo-btn-revision').addEventListener('click', () => accion('admin_reclamo_estado', { p_estado: 'en_revision' }));
  $('reclamo-btn-resolver').addEventListener('click', () => {
    const resuelto = abierto?.reclamo.estado === 'resuelto';
    accion('admin_reclamo_estado', { p_estado: resuelto ? 'abierto' : 'resuelto' });
  });
  const texto = $('reclamo-texto');
  $('reclamo-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const valor = texto.value.trim();
    if (!valor) return;
    if (await accion('admin_reclamo_escribir', { p_texto: valor })) texto.value = '';
  });
  texto.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      $('reclamo-form').requestSubmit();
    }
  });

  pintarFiltros();
  await cargarListas();

  supabase.channel('reclamos-central')
    .on('broadcast', { event: 'reclamo' }, alCambiar)
    .subscribe();

  // Los "hace X min" se refrescan solos
  setInterval(() => { pintarBandeja(); pintarCampana(); }, 60_000);

  // Push: abrir un reclamo directo con ?reclamo=ID
  const id = Number(new URLSearchParams(location.search).get('reclamo'));
  if (id) abrirReclamo(id);
}

iniciar();
