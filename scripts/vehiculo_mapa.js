// =========================================================================
// VEHÍCULO DEL CADETE PARA LOS MAPAS (moto o auto), EN 2D Y EN 3D
// =========================================================================
// El mismo archivo está en los tres repos (SistemaCadetes/Scripts, SistemaClientes/scripts y
// Dashboard-Admin/scripts): si se cambia un dibujo, cambiarlo en los tres.
//   * Visto desde arriba con la trompa hacia arriba: con rumbo 0 mira al norte, así el marcador lo gira
//     con setRotation(rumbo).
//   * 2D: un solo SVG plano (svgVehiculo). Es lo que usa el radar del panel.
//   * 3D: el mismo vehículo armado con capas apiladas a distinta altura (translateZ). Con el marcador
//     apoyado en el mapa (pitchAlignment 'map'), la inclinación del mapa le da volumen y sigue girando con
//     el rumbo. Necesita transform-style: preserve-3d desde la raíz del marcador (ver mapa_td.css).
//   * Sin filtros CSS a propósito (rinde en celulares): la sombra es un degradado y los costados ya
//     vienen con el color oscurecido.
//   * Colores de la marca: naranja #FF5A1F y la caja de reparto #FF7A00.

const NARANJA = '#FF5A1F';
const NARANJA_LADO = '#B33F16';
const CAJA = '#FF7A00';
const CAJA_LADO = '#B35600';

// 'Moto - ABC123', 'Auto', 'Camioneta'… → 'auto' | 'moto' (todo lo demás, bici u "Otro" incluidos, va como moto)
export function tipoVehiculo(texto) {
  return /auto|camioneta|utilitario|furg|pick ?up/i.test(String(texto || '')) ? 'auto' : 'moto';
}

// ---------------- Piezas ----------------
const CUERPO_MOTO = 'M12 6.5c2.8 0 4.3 1.7 4.3 4.3v16.4c0 2.2-1.8 3.8-4.3 3.8s-4.3-1.6-4.3-3.8V10.8c0-2.6 1.5-4.3 4.3-4.3z';
const ruedasMoto = (f) => `<rect x="10" y="1" width="4" height="11" rx="2" fill="${f}"/><rect x="10" y="36" width="4" height="11" rx="2" fill="${f}"/>`;
const ruedasAuto = (f) => `<g fill="${f}"><rect x="2" y="8" width="4" height="9" rx="1.5"/><rect x="22" y="8" width="4" height="9" rx="1.5"/><rect x="2" y="32" width="4" height="9" rx="1.5"/><rect x="22" y="32" width="4" height="9" rx="1.5"/></g>`;
const LUCES_AUTO = '<ellipse cx="8.3" cy="3.7" rx="2.3" ry="1.1" fill="#FEF9C3"/><ellipse cx="19.7" cy="3.7" rx="2.3" ry="1.1" fill="#FEF9C3"/>'
  + '<rect x="6.6" y="44" width="4.2" height="1.5" rx=".75" fill="#EF4444"/><rect x="17.2" y="44" width="4.2" height="1.5" rx=".75" fill="#EF4444"/>';
const CASCO_TOPE = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#1F2937" stroke="#fff" stroke-width=".9"/>`
  + `<path d="M${cx - 2.4} ${cy - 1.6}a3 3 0 0 1 4.8 0" stroke="#9CA3AF" stroke-width="1.1" stroke-linecap="round" fill="none"/>`;

const VEHICULOS = {
  moto: {
    caja: '0 0 24 48',
    // Sombra: forma suave hecha con degradado (sin desenfoque)
    sombra: '<ellipse cx="12" cy="25" rx="8" ry="23.5" fill="url(#td-sombra-v)"/><ellipse cx="12" cy="21" rx="10" ry="6" fill="url(#td-sombra-v)"/>',
    plano: `
      <g stroke="#fff" stroke-width="1.2" stroke-linejoin="round">
        <rect x="9.5" y="0.8" width="5" height="11" rx="2.5" fill="#1F2937"/>
        <rect x="9.5" y="36" width="5" height="11.2" rx="2.5" fill="#1F2937"/>
        <path d="${CUERPO_MOTO}" fill="${NARANJA}"/>
        <rect x="5.5" y="28.5" width="13" height="12" rx="2.4" fill="${CAJA}"/>
      </g>
      <path d="M8 32h8" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
      <rect x="2.5" y="11.6" width="19" height="2.4" rx="1.2" fill="#1F2937" stroke="#fff" stroke-width="1"/>
      <path d="M7.2 20.5 4.6 13.4M16.8 20.5l2.6-7.1" stroke="#374151" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="12" cy="21.8" rx="6" ry="3.6" fill="#374151" stroke="#fff" stroke-width="1"/>
      ${CASCO_TOPE(12, 19.3, 3.6)}`,
    // [desde, hasta, costado, tope]: repite el costado de `desde` a `hasta - 1` y pone el tope en `hasta` (1 unidad = 1 px)
    capas: [
      [0, 11, ruedasMoto('#0B0F17'), ruedasMoto('#374151')],
      [8, 17, `<path d="${CUERPO_MOTO}" fill="${NARANJA_LADO}"/>`, `<path d="${CUERPO_MOTO}" fill="${NARANJA}" stroke="#fff" stroke-width="1"/>`],
      [18, 19, '<rect x="11" y="11.6" width="2" height="2.4" fill="#111827"/>', '<rect x="2.5" y="11.6" width="19" height="2.4" rx="1.2" fill="#1F2937" stroke="#fff" stroke-width=".8"/>'],
      [12, 30, `<rect x="5.5" y="28.5" width="13" height="12" rx="2.4" fill="${CAJA_LADO}"/>`,
        `<rect x="5.5" y="28.5" width="13" height="12" rx="2.4" fill="${CAJA}" stroke="#fff" stroke-width="1"/><path d="M8 32h8" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>`],
      [15, 28, '<ellipse cx="12" cy="22" rx="5.4" ry="3.3" fill="#262E3A"/>',
        '<path d="M7.2 20.5 4.6 13.4M16.8 20.5l2.6-7.1" stroke="#4B5563" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="12" cy="21.8" rx="6" ry="3.6" fill="#4B5563" stroke="#fff" stroke-width=".9"/>'],
      [28, 34, '<circle cx="12" cy="19.3" r="3.4" fill="#0B0F17"/>', CASCO_TOPE(12, 19.3, 3.6)]
    ]
  },
  auto: {
    caja: '0 0 28 48',
    sombra: '<rect x="1.5" y="0" width="25" height="48.5" rx="10" fill="url(#td-sombra-v)"/>',
    plano: `
      ${ruedasAuto('#1F2937')}
      <ellipse cx="3.2" cy="17" rx="2.2" ry="1.4" fill="${NARANJA}" stroke="#fff" stroke-width="1"/>
      <ellipse cx="24.8" cy="17" rx="2.2" ry="1.4" fill="${NARANJA}" stroke="#fff" stroke-width="1"/>
      <rect x="4" y="1.5" width="20" height="45" rx="7.5" fill="${NARANJA}" stroke="#fff" stroke-width="1.4"/>
      <path d="M6.5 7Q14 4 21.5 7" stroke="#000" stroke-width="1" opacity=".18" fill="none"/>
      <path d="M7 16.5Q14 13 21 16.5L19.6 22.5Q14 21 8.4 22.5Z" fill="#111827"/>
      <rect x="8.6" y="23.5" width="10.8" height="11.5" rx="2" fill="#000" opacity=".14"/>
      <path d="M8.6 36.5Q14 37.6 19.4 36.5L20.6 40.6Q14 42.6 7.4 40.6Z" fill="#111827"/>
      ${LUCES_AUTO}`,
    capas: [
      [0, 8, ruedasAuto('#0B0F17'), ruedasAuto('#374151')],
      [3, 14, `<rect x="4" y="1.5" width="20" height="45" rx="7.5" fill="${NARANJA_LADO}"/>`,
        `<rect x="4" y="1.5" width="20" height="45" rx="7.5" fill="${NARANJA}" stroke="#fff" stroke-width="1.2"/><path d="M6.5 7Q14 4 21.5 7" stroke="#000" stroke-width="1" opacity=".18" fill="none"/>${LUCES_AUTO}`],
      [15, 16, '', `<ellipse cx="3.6" cy="17" rx="2" ry="1.3" fill="${NARANJA}" stroke="#fff" stroke-width=".8"/><ellipse cx="24.4" cy="17" rx="2" ry="1.3" fill="${NARANJA}" stroke="#fff" stroke-width=".8"/>`],
      [14, 22, '<path d="M8 15.5Q14 13 20 15.5L21 40Q14 42 7 40Z" fill="#0A1020"/>',
        `<path d="M9 19Q14 18 19 19L19.4 36Q14 37.2 8.6 36Z" fill="${NARANJA}" stroke="#fff" stroke-width=".9"/><rect x="10.5" y="23" width="7" height="9" rx="1.5" fill="#000" opacity=".12"/>`]
    ]
  }
};

// Degradado de la sombra (negro al centro, transparente en el borde)
const DEGRADADO_SOMBRA = '<defs><radialGradient id="td-sombra-v"><stop offset="0" stop-color="#000" stop-opacity=".6"/>'
  + '<stop offset=".6" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>';

const svg = (caja, dibujo) => `<svg viewBox="${caja}" aria-hidden="true">${dibujo}</svg>`;

// SVG plano del vehículo (acepta 'moto' / 'auto' o el texto de vehiculo_cad)
export function svgVehiculo(vehiculo) {
  const v = VEHICULOS[tipoVehiculo(vehiculo)];
  return svg(v.caja, v.plano);
}

// Sombra + versión plana + versión en capas. El CSS muestra una u otra según la clase es-3d del puck.
export function htmlVehiculoMapa(vehiculo) {
  const v = VEHICULOS[tipoVehiculo(vehiculo)];
  let capas = '';
  for (const [desde, hasta, costado, tope] of v.capas) {
    if (costado) for (let z = desde; z < hasta; z++) capas += `<div class="td-veh3d__capa" style="transform: translateZ(${z}px)">${svg(v.caja, costado)}</div>`;
    capas += `<div class="td-veh3d__capa" style="transform: translateZ(${hasta}px)">${svg(v.caja, tope)}</div>`;
  }
  return `<div class="td-veh-sombra">${svg(v.caja, DEGRADADO_SOMBRA + v.sombra)}</div>`
    + `<div class="td-veh2d">${svg(v.caja, v.plano)}</div>`
    + `<div class="td-veh3d">${capas}</div>`;
}

// Puck completo (halo, cono de rumbo y vehículo) para un maplibregl.Marker con
// rotationAlignment 'map' y pitchAlignment 'map'. Devuelve la raíz y el puck.
export function crearPuckVehiculo(vehiculo, { sinRumbo = true } = {}) {
  const raiz = document.createElement('div');
  raiz.className = 'td-puck-raiz';
  raiz.innerHTML = `<div class="td-puck${sinRumbo ? ' sin-rumbo' : ''}" data-vehiculo="${tipoVehiculo(vehiculo)}">`
    + `<div class="td-puck__halo"></div><div class="td-puck__cono"></div>${htmlVehiculoMapa(vehiculo)}</div>`;
  return { raiz, puck: raiz.firstElementChild };
}

// Cambia el vehículo de un puck ya creado (no hace nada si es el mismo)
export function cambiarVehiculoPuck(puck, vehiculo) {
  if (!puck) return;
  const tipo = tipoVehiculo(vehiculo);
  if (puck.dataset.vehiculo === tipo) return;
  puck.dataset.vehiculo = tipo;
  puck.querySelectorAll('.td-veh-sombra, .td-veh2d, .td-veh3d').forEach((el) => el.remove());
  puck.insertAdjacentHTML('beforeend', htmlVehiculoMapa(tipo));
}

// Rumbo del puck: la sombra lo necesita para caer siempre hacia el mismo lado del mapa
export function rumboPuck(puck, grados) {
  puck?.style.setProperty('--rumbo', `${Number(grados) || 0}deg`);
}

// 2D o 3D según lo inclinado que esté el mapa (sirve igual para el botón y para inclinar con dos dedos)
export function modoPuck(puck, map) {
  if (!puck || !map) return;
  const es3d = map.getPitch() > 15;
  if (puck.classList.contains('es-3d') !== es3d) puck.classList.toggle('es-3d', es3d);
}
