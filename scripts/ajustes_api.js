import { supabase } from './conexion_supabase.js';

// Variables globales de tarifas
let BASE_FEE = 1200;
let PRICE_PER_KM = 350;
let SURGE_PRICE_PERCENT = 20; // 20%
let COMISION_EMPRESA = 40; // % de cada pedido que el cadete rinde a la empresa
let WHATSAPP_CENTRAL = '';
let cotizId = 1;

// Recargos por vehículo (tabla Recargos_vehiculos)
const TIPOS_VEHICULO = ['auto', 'moto', 'bicicleta'];
const NOMBRES_VEHICULO = { auto: 'Auto', moto: 'Moto', bicicleta: 'Bicicleta' };
let RECARGOS = { auto: 0, moto: 0, bicicleta: 0 };
let RECARGOS_FECHA = { auto: null, moto: null, bicicleta: null };

export async function initAjustes() {
  await Promise.all([fetchCotiz(), fetchRecargos()]);
  iniciarSuscripciones();
}

function iniciarSuscripciones() {
  supabase.channel('cotiz-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'Datos_cotiz' }, () => {
      fetchCotiz();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'Recargos_vehiculos' }, () => {
      fetchRecargos();
    })
    .subscribe();

  // Respaldo por si la tabla no emite cambios por Realtime (ej: editada desde el panel de Supabase)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { fetchCotiz(); fetchRecargos(); }
  });
  setInterval(() => { fetchCotiz(); fetchRecargos(); }, 60000);
}

async function fetchRecargos() {
  const { data, error } = await supabase
    .from('Recargos_vehiculos')
    .select('tipo_vehiculo, recargo, actualizado_en');

  if (error) {
    console.error('Error al consultar Recargos_vehiculos:', error);
  } else {
    for (const fila of data || []) {
      if (!TIPOS_VEHICULO.includes(fila.tipo_vehiculo)) continue;
      const monto = parseFloat(fila.recargo);
      RECARGOS[fila.tipo_vehiculo] = Number.isFinite(monto) ? monto : 0;
      RECARGOS_FECHA[fila.tipo_vehiculo] = fila.actualizado_en || null;
    }
  }
  pintarRecargos();
}

function pintarRecargos() {
  for (const tipo of TIPOS_VEHICULO) {
    const monto = document.getElementById(`display-recargo-${tipo}`);
    const fecha = document.getElementById(`display-recargo-${tipo}-fecha`);
    if (monto) monto.innerText = RECARGOS[tipo] > 0 ? `+ $${RECARGOS[tipo].toLocaleString('es-AR')}` : 'Sin recargo';
    if (fecha) {
      fecha.innerText = RECARGOS_FECHA[tipo]
        ? `Actualizado: ${new Date(RECARGOS_FECHA[tipo]).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}`
        : '';
    }
  }
}

// Con un campo, el modal muestra solo ese valor; sin campo (botón "Editar"), todos
const TITULOS_CAMPO = {
  bajada: ['Bajada de Bandera', 'Costo fijo de cada pedido'],
  km: ['Precio por Kilómetro', 'Se multiplica por la distancia del recorrido'],
  dinamica: ['Tarifa Dinámica (Nocturna)', '% que se suma a los pedidos de 00:00 a 05:59'],
  comision: ['Comisión de la Empresa', 'Lo que el cadete rinde de cada pedido'],
  whatsapp: ['WhatsApp de la Central', 'Número al que los cadetes envían la rendición'],
  auto: ['Recargo de Auto', 'Monto fijo en $ que se suma a cada envío en auto'],
  moto: ['Recargo de Moto', 'Monto fijo en $ que se suma a cada envío en moto'],
  bicicleta: ['Recargo de Bicicleta', 'Monto fijo en $ que se suma a cada envío en bicicleta']
};

function mostrarCampos(idForm, campo, idTitulo, idSub, tituloTodos, subTodos) {
  const backdrop = document.getElementById(idForm);
  backdrop?.querySelectorAll('[data-campo]').forEach(el => {
    el.classList.toggle('hidden', Boolean(campo) && el.dataset.campo !== campo);
  });
  const [titulo, sub] = campo && TITULOS_CAMPO[campo] ? TITULOS_CAMPO[campo] : [tituloTodos, subTodos];
  const t = document.getElementById(idTitulo);
  const st = document.getElementById(idSub);
  if (t) t.innerText = titulo;
  if (st) st.innerText = sub;
  // Con un solo campo, el cursor queda listo para escribir
  const input = campo ? backdrop?.querySelector(`[data-campo="${campo}"] input`) : null;
  if (input) setTimeout(() => { input.focus(); input.select?.(); }, 80);
}

window.openRecargosModal = (campo) => {
  for (const tipo of TIPOS_VEHICULO) {
    const input = document.getElementById(`input-recargo-${tipo}`);
    if (input) input.value = RECARGOS[tipo];
  }
  mostrarCampos('recargos-modal-backdrop', campo, 'recargos-modal-titulo', 'recargos-modal-sub',
    'Recargos por Vehículo', 'Monto fijo en $ que se suma a cada envío');
  const m = document.getElementById('recargos-modal-backdrop');
  const c = document.getElementById('recargos-modal-container');
  if (m && c) {
    m.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
    setTimeout(() => {
      m.classList.add('opacity-100');
      c.classList.remove('scale-95');
    }, 10);
  }
};

window.closeRecargosModal = () => {
  const m = document.getElementById('recargos-modal-backdrop');
  const c = document.getElementById('recargos-modal-container');
  if (m && c) {
    m.classList.remove('opacity-100');
    c.classList.add('scale-95');
    document.body.classList.remove('overflow-hidden');
    setTimeout(() => m.classList.add('hidden'), 300);
  }
};

window.handleSaveRecargos = async (e) => {
  e.preventDefault();
  const submitBtn = e.target.querySelector('button[type="submit"]');
  const originalText = submitBtn ? submitBtn.innerText : '';
  const restaurarBoton = () => {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = originalText;
    }
  };

  const nuevos = {};
  for (const tipo of TIPOS_VEHICULO) {
    const valor = parseFloat(document.getElementById(`input-recargo-${tipo}`)?.value);
    if (!Number.isFinite(valor) || valor < 0) {
      alert(`El recargo de ${NOMBRES_VEHICULO[tipo]} tiene que ser un monto mayor o igual a 0.`);
      return;
    }
    nuevos[tipo] = Math.round(valor * 100) / 100;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = 'Guardando...';
  }

  // Solo se actualizan las filas que cambiaron (la tabla tiene una fila fija por vehículo).
  // .select() devuelve las filas tocadas: si RLS lo bloquea (sesión sin rol admin) vuelve vacío.
  for (const tipo of TIPOS_VEHICULO) {
    if (nuevos[tipo] === RECARGOS[tipo]) continue;
    const { data, error } = await supabase
      .from('Recargos_vehiculos')
      .update({ recargo: nuevos[tipo] })
      .eq('tipo_vehiculo', tipo)
      .select('tipo_vehiculo, recargo, actualizado_en');

    if (error || !data?.length) {
      restaurarBoton();
      alert(`No se pudo guardar el recargo de ${NOMBRES_VEHICULO[tipo]}: ${error?.message || 'sin permiso (volvé a iniciar sesión como central)'}`);
      await fetchRecargos();
      return;
    }
    RECARGOS[tipo] = parseFloat(data[0].recargo) || 0;
    RECARGOS_FECHA[tipo] = data[0].actualizado_en;
  }

  restaurarBoton();
  pintarRecargos();
  window.closeRecargosModal();
};

async function fetchCotiz() {
  const { data, error } = await supabase
    .from('Datos_cotiz')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    console.error("Error al consultar Datos_cotiz id=1:", error);
  } else if (data) {
    cotizId = 1;
    BASE_FEE = parseFloat(data.bajada_band) || 0;
    PRICE_PER_KM = parseFloat(data.tarifa_km) || 0;
    SURGE_PRICE_PERCENT = parseFloat(data.porc_tarif_dinamica) || 0;
    const comision = parseFloat(data.Porc_Comision);
    if (Number.isFinite(comision)) COMISION_EMPRESA = comision;
    WHATSAPP_CENTRAL = data.whatsapp_central || '';
  }

  pintarTarifas();
}

// Actualizar UI de tarjetas de tarifa
function pintarTarifas() {
  const displayBase = document.getElementById("display-base-price");
  const displayKm = document.getElementById("display-km-price");
  const displaySurge = document.getElementById("display-surge-price");
  const displayComision = document.getElementById("display-comision");
  const detalleComision = document.getElementById("display-comision-detalle");

  if (displayBase) displayBase.innerText = `$${BASE_FEE.toLocaleString('es-AR')}`;
  if (displayKm) displayKm.innerText = `$${PRICE_PER_KM.toLocaleString('es-AR')}`;
  if (displaySurge) displaySurge.innerText = `+ ${SURGE_PRICE_PERCENT}%`;
  if (displayComision) displayComision.innerText = `${COMISION_EMPRESA}%`;
  if (detalleComision) detalleComision.innerText = `El cadete rinde ${COMISION_EMPRESA}% a la empresa y se queda con ${Math.round((100 - COMISION_EMPRESA) * 100) / 100}%.`;
  const displayWhatsapp = document.getElementById("display-whatsapp");
  if (displayWhatsapp) displayWhatsapp.innerText = WHATSAPP_CENTRAL ? `+${WHATSAPP_CENTRAL}` : 'Sin cargar';
}

window.openCotizModal = (campo) => {
  const m = document.getElementById('cotiz-modal-backdrop');
  const c = document.getElementById('cotiz-modal-container');
  
  // Set current values
  const inputBajada = document.getElementById('input-bajada');
  const inputKm = document.getElementById('input-km');
  const inputDinamica = document.getElementById('input-dinamica');
  const inputComision = document.getElementById('input-comision');

  if (inputBajada) inputBajada.value = BASE_FEE;
  if (inputKm) inputKm.value = PRICE_PER_KM;
  if (inputDinamica) inputDinamica.value = SURGE_PRICE_PERCENT;
  if (inputComision) inputComision.value = COMISION_EMPRESA;
  const inputWhatsapp = document.getElementById('input-whatsapp');
  if (inputWhatsapp) inputWhatsapp.value = WHATSAPP_CENTRAL;
  mostrarCampos('cotiz-modal-backdrop', campo, 'cotiz-modal-titulo', 'cotiz-modal-sub',
    'Editar Tarifas Globales', 'Modifica los valores base de la DB');

  if (m && c) {
    m.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
    setTimeout(() => {
      m.classList.add('opacity-100');
      c.classList.remove('scale-95');
    }, 10);
  }
};

window.closeCotizModal = () => {
  const m = document.getElementById('cotiz-modal-backdrop');
  const c = document.getElementById('cotiz-modal-container');
  if (m && c) {
    m.classList.remove('opacity-100');
    c.classList.add('scale-95');
    document.body.classList.remove('overflow-hidden');
    setTimeout(() => m.classList.add('hidden'), 300);
  }
};

window.handleSaveCotiz = async (e) => {
  e.preventDefault();
  
  const submitBtn = e.target.querySelector('button[type="submit"]');
  const originalText = submitBtn ? submitBtn.innerText : '';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerText = "Guardando...";
  }

  const newBajada = parseFloat(document.getElementById('input-bajada').value) || 0;
  const newKm = parseFloat(document.getElementById('input-km').value) || 0;
  const newDinamica = parseFloat(document.getElementById('input-dinamica').value) || 0;
  const newComision = parseFloat(document.getElementById('input-comision').value);
  const newWhatsapp = (document.getElementById('input-whatsapp')?.value || '').replace(/\D/g, '');

  const rechazar = (mensaje) => {
    alert(mensaje);
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerText = originalText;
    }
  };
  if (!Number.isFinite(newComision) || newComision < 0 || newComision > 100) {
    return rechazar("La comisión tiene que ser un porcentaje entre 0 y 100.");
  }
  if (newWhatsapp && (newWhatsapp.length < 10 || newWhatsapp.length > 15)) {
    return rechazar("El WhatsApp tiene que tener entre 10 y 15 dígitos, con código de país y área (ej: 5492644123456).");
  }

  const { error } = await supabase
    .from('Datos_cotiz')
    .upsert({
      id: 1,
      bajada_band: newBajada,
      tarifa_km: newKm,
      porc_tarif_dinamica: newDinamica,
      Porc_Comision: newComision,
      whatsapp_central: newWhatsapp || null
    });

  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.innerText = originalText;
  }

  if (error) {
    alert("Error al actualizar tarifas en base de datos: " + error.message);
  } else {
    BASE_FEE = newBajada;
    PRICE_PER_KM = newKm;
    SURGE_PRICE_PERCENT = newDinamica;
    COMISION_EMPRESA = newComision;
    WHATSAPP_CENTRAL = newWhatsapp;

    pintarTarifas();

    window.closeCotizModal();
  }
};

window.addEventListener('DOMContentLoaded', () => {
  initAjustes();
});
