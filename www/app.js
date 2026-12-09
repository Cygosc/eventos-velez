// ===================== Configuración =====================
const CABA = { lat: -34.6118, lon: -58.4173 };
// Torneos donde pueden jugar de local los equipos porteños. Si alguno falla, se ignora.
const LIGAS_ESPN = ["arg.1", "arg.2", "arg.copa", "conmebol.libertadores", "conmebol.sudamericana"];
const DIAS_A_MOSTRAR = 60;
// Datos publicados en GitHub (los actualiza la tarea programada). Sin internet se usa la última copia guardada.
const DATOS_URL = "https://raw.githubusercontent.com/Cygosc/eventos-velez/main/www/data/";

// Publicidad: un solo banner chico fijo abajo (AdMob). Nada de anuncios a pantalla completa.
// Mientras "prueba" sea true se usan los IDs de prueba de Google (muestran "Test Ad").
// Para publicar: poner el ID real del bloque de anuncios, "prueba: false" y el ID de la app en
// android/app/src/main/res/values/strings.xml (admob_app_id).
const ANUNCIOS = {
  prueba: false,
  bannerId: "ca-app-pub-7512587545135575/2905026519", // bloque "Banner inferior" de Cortes CABA
};
// Aportes voluntarios. Vacío = no se muestra el botón. Ej.: "https://cafecito.app/tu_usuario"
const CAFECITO_URL = "https://cafecito.app/xibo3d";

const TIPOS = {
  partido: { icono: "⚽", nombre: "Partidos", color: "#2f6fd1" },
  recital: { icono: "🎤", nombre: "Recitales", color: "#6b63c9" },
  marcha: { icono: "📣", nombre: "Marchas", color: "#d9455a" },
  corte: { icono: "🚧", nombre: "Cortes y obras", color: "#e08a1e" },
  evento: { icono: "📌", nombre: "Otros eventos", color: "#1b9a8c" },
};

// ===================== Utilidades =====================
const $ = (s) => document.querySelector(s);
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const leer = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const TZ = "America/Argentina/Buenos_Aires";
const fmtDia = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
const fmtHora = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });
const fmtDiaNumero = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", timeZone: TZ });
const fmtCorto =new Intl.DateTimeFormat("es-AR", { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });

// Medianoche de Buenos Aires (UTC-3 fijo, sin horario de verano).
function inicioDiaBA(fecha) {
  const ba = new Date(fecha.getTime() - 3 * 3600e3);
  return new Date(Date.UTC(ba.getUTCFullYear(), ba.getUTCMonth(), ba.getUTCDate()) + 3 * 3600e3);
}
const horas = (n) => n * 3600e3;

function metros(a, b) {
  return Math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 92000);
}
function distPuntoTramo(p, a, b) {
  const ax = a[1] * 92000, ay = a[0] * 111000, bx = b[1] * 92000, by = b[0] * 111000;
  const px = p[1] * 92000, py = p[0] * 111000;
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function corteMasCercano(p, tramos) {
  let mejor = null;
  for (const c of tramos) {
    if (c.coords.length === 1) {
      const d = metros(p, c.coords[0]);
      if (!mejor || d < mejor.d) mejor = { d, corte: c };
    }
    for (let i = 1; i < c.coords.length; i++) {
      const d = distPuntoTramo(p, c.coords[i - 1], c.coords[i]);
      if (!mejor || d < mejor.d) mejor = { d, corte: c };
    }
  }
  return mejor;
}

// ===================== Datos =====================
let LUGARES = {};

// Orden: GitHub (lo más nuevo) → copia guardada en el dispositivo → copia incluida en la app.
async function traerJSON(nombre) {
  try {
    const r = await fetch(DATOS_URL + nombre + "?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    guardar("datos-" + nombre, d);
    return { datos: d, origen: "internet" };
  } catch {
    const cache = leer("datos-" + nombre, null);
    if (cache) return { datos: cache, origen: "guardado" };
    const r = await fetch("data/" + nombre);
    return { datos: await r.json(), origen: "incluido" };
  }
}

async function cargarDatos() {
  // obras.json lo genera la acción de GitHub scripts/obras.mjs (obras largas de la Ciudad). Si falla, se sigue sin obras.
  const [ev, lu, ob] = await Promise.all([traerJSON("eventos-caba.json"), traerJSON("lugares.json"), traerJSON("obras.json").catch(() => null)]);
  LUGARES = Object.fromEntries((lu.datos.lugares || []).map((l) => [l.id, l]));
  return [...(ev.datos.eventos || []), ...(ob?.datos.eventos || [])];
}

async function traerPartidos() {
  const equipos = {};
  for (const l of Object.values(LUGARES)) for (const id of l.equiposEspn || []) equipos[id] = l.id;
  const pedidos = [];
  for (const liga of LIGAS_ESPN) {
    for (const id of Object.keys(equipos)) {
      pedidos.push(fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${liga}/teams/${id}/schedule?fixture=true`)
        .then((r) => (r.ok ? r.json() : { events: [] }))
        .then((d) => ({ d, id }))
        .catch(() => null));
    }
  }
  const res = (await Promise.all(pedidos)).filter(Boolean);
  if (!res.length) {
    const cache = leer("partidos", null);
    return { partidos: cache?.partidos || [], error: true, cacheFecha: cache?.fecha };
  }
  const vistos = new Set();
  const partidos = [];
  for (const { d, id } of res) {
    for (const e of d.events || []) {
      const comp = e.competitions?.[0];
      const local = comp?.competitors?.find((c) => c.homeAway === "home");
      const visita = comp?.competitors?.find((c) => c.homeAway === "away");
      if (!local || local.team?.id !== id || comp.neutralSite || vistos.has(e.id)) continue;
      vistos.add(e.id);
      const nombre = (t) => t?.team?.shortDisplayName?.trim() || t?.team?.displayName || "a definir";
      partidos.push({
        id: "espn-" + e.id,
        titulo: `${nombre(local)} vs ${nombre(visita)}`,
        tipo: "partido",
        lugar: equipos[id],
        inicio: e.date,
        horaConfirmada: e.timeValid !== false,
        confirmado: true,
        fuente: `https://www.espn.com.ar/futbol/partido/_/juegoId/${e.id}`,
        notas: e.seasonType?.name || "",
      });
    }
  }
  guardar("partidos", { partidos, fecha: new Date().toISOString() });
  return { partidos, error: false };
}

// Ventana de cortes por defecto según el tipo de evento y el lugar.
function ventanaCortes(ev, lugar) {
  if (ev.cortes?.desde) return { desde: new Date(ev.cortes.desde), hasta: new Date(ev.cortes.hasta), estimado: false };
  const dia = inicioDiaBA(ev.inicio);
  const fin = ev.fin ? new Date(ev.fin) : null;
  const grande = !lugar || ["estadio", "predio"].includes(lugar.tipo);
  switch (ev.tipo) {
    case "recital":
    case "evento":
      // 13:00 a 04:00 es el horario que publica la Ciudad para los recitales en Vélez; en otros lugares es una estimación.
      if (grande) return { desde: new Date(dia.getTime() + horas(13)), hasta: new Date(dia.getTime() + horas(28)), estimado: !(ev.tipo === "recital" && lugar?.id === "velez") };
      return { desde: new Date(ev.inicio - horas(3)), hasta: fin || new Date(+ev.inicio + horas(4)), estimado: true };
    case "partido":
      if (!ev.horaConfirmada) return { desde: new Date(dia.getTime() + horas(10)), hasta: new Date(dia.getTime() + horas(24)), estimado: true };
      return { desde: new Date(ev.inicio - horas(3)), hasta: new Date(+ev.inicio + horas(2.5)), estimado: true };
    case "marcha":
      return { desde: new Date(ev.inicio - horas(1)), hasta: fin || new Date(+ev.inicio + horas(5)), estimado: !fin };
    case "corte":
      return { desde: ev.inicio, hasta: fin || new Date(+ev.inicio + horas(12)), estimado: !fin };
    default:
      return { desde: new Date(ev.inicio - horas(3)), hasta: fin || new Date(+ev.inicio + horas(5)), estimado: true };
  }
}

function normalizar(ev) {
  const e = { ...ev, inicio: new Date(ev.inicio) };
  e.tipo = TIPOS[e.tipo] ? e.tipo : "evento";
  e.lugarObj = e.lugar ? LUGARES[e.lugar] : null;
  // Tramos: los del evento (operativo publicado) o el perímetro del lugar.
  e.tramos = e.tramos?.length ? e.tramos : e.lugarObj?.cortes || [];
  e.tramosOficiales = !!ev.tramos?.length || (e.lugarObj && !String(e.lugarObj.cortesFuente || "").startsWith("Estimado"));
  // Punto de referencia del evento.
  if (e.ubicacion) e.punto = [e.ubicacion.lat, e.ubicacion.lon];
  else if (e.lugarObj) e.punto = [e.lugarObj.lat, e.lugarObj.lon];
  else if (e.tramos.length) e.punto = e.tramos[0].coords[0];
  e.donde = e.ubicacion?.nombre || e.lugarObj?.nombre || "";
  e.barrio = e.ubicacion?.barrio || e.lugarObj?.barrio || "";
  e.ventana = ventanaCortes(e, e.lugarObj);
  return e;
}

// Distancia de un punto al evento: al tramo cortado más cercano, o al lugar.
function distanciaACasa(ev, casa) {
  if (!casa) return null;
  if (ev.tramos.length) return corteMasCercano(casa, ev.tramos).d;
  return ev.punto ? metros(casa, ev.punto) : null;
}
// Distancia al más cercano de varios puntos ({ nombre, punto }). Devuelve { d, nombre } o null.
function distanciaMinima(ev, puntos) {
  let mejor = null;
  for (const p of puntos || []) {
    const d = distanciaACasa(ev, p.punto);
    if (d !== null && (!mejor || d < mejor.d)) mejor = { d, nombre: p.nombre };
  }
  return mejor;
}

// ===================== Mapa =====================
// Alto del mapa en el celular: se fija en píxeles al abrir y solo cambia si cambia el ancho
// (al abrir el teclado cambia el alto de la ventana y no queremos que el mapa salte).
let anchoPrevio = 0;
function fijarAltoMapa() {
  if (window.innerWidth === anchoPrevio) return;
  anchoPrevio = window.innerWidth;
  document.documentElement.style.setProperty("--alto-mapa", Math.round(Math.max(window.innerHeight, 500) * 0.5) + "px");
}
fijarAltoMapa();
window.addEventListener("resize", fijarAltoMapa);

const mapa = L.map("mapa", { zoomControl: true }).setView([CABA.lat, CABA.lon], 12);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(mapa);

const capaMarcadores = L.layerGroup().addTo(mapa);
const capaCortes = L.layerGroup().addTo(mapa);

const leyenda = L.control({ position: "bottomleft" });
leyenda.onAdd = () => {
  const div = L.DomUtil.create("div", "leyenda");
  div.innerHTML =
    '<div><i style="border-top:5px solid #d62839"></i>Calle cerrada</div>' +
    '<div><i style="border-top:4px dashed #e08a1e"></i>Corte parcial</div>' +
    '<div><i style="border-top:4px dotted #d62839"></i>Estimado (alrededor del lugar)</div>';
  return div;
};
leyenda.addTo(mapa);

function iconoEvento(ev, sel) {
  const t = TIPOS[ev.tipo];
  return L.divIcon({
    className: "pin-evento",
    html: `<div class="pin ${sel ? "sel" : ""}" style="background:${t.color}">${t.icono}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

function dibujarMarcadores(eventos) {
  capaMarcadores.clearLayers();
  for (const ev of eventos) {
    if (!ev.punto) continue;
    L.marker(ev.punto, { icon: iconoEvento(ev, ev === seleccionado), zIndexOffset: ev === seleccionado ? 1000 : 0 })
      .bindTooltip(`${esc(ev.titulo)}<br>${fmtCorto.format(ev.inicio)}`)
      .on("click", () => seleccionar(ev, true))
      .addTo(capaMarcadores);
  }
}

function dibujarCortes(ev, centrar) {
  capaCortes.clearLayers();
  if (!ev) return;
  const capas = [];
  for (const c of ev.tramos) {
    const total = c.tipo === "total";
    const estimado = c.tipo === "estimado";
    const l = L.polyline(c.coords, {
      color: total || estimado ? "#d62839" : "#e08a1e",
      weight: total ? 7 : 5,
      opacity: estimado ? 0.75 : 0.9,
      dashArray: total ? null : estimado ? "2 8" : "8 8",
      lineCap: estimado ? "round" : "butt",
    }).bindTooltip(`<b>${esc(c.calle)}</b><br>${esc(c.tramo)}`, { sticky: true });
    l.addTo(capaCortes);
    capas.push(l);
  }
  if (centrar) {
    if (capas.length) mapa.fitBounds(L.featureGroup(capas).getBounds().pad(0.4), { maxZoom: 16 });
    else if (ev.punto) mapa.setView(ev.punto, 15);
  }
}

// ===================== Punto de referencia: mis lugares, dónde estoy o una dirección =====================
// Mis lugares (casa y frecuentes) quedan guardados en el dispositivo. "Dónde estoy", una dirección buscada y
// mantener presionado el mapa son temporales: cambian la lista, el radio y el mapa, pero los avisos siempre se
// calculan con mis lugares.
let referencia = null; // { tipo: "gps" | "direccion" | "zona", lat, lon, nombre, precision }
let marcadorRef = null;
const NOMBRE_REF = {
  gps: "donde estás", direccion: "esa dirección", zona: "ese punto",
  get lugares() {
    const l = misLugares();
    if (l.length !== 1) return "tus lugares";
    return l[0].id === "casa" ? "tu casa" : l[0].nombre;
  },
};
const ICONO_REF = { gps: "📡", direccion: "🔎", zona: "👆" };

// Puntos desde donde se miden las distancias: el temporal (si hay) o todos mis lugares.
function puntoActivo() {
  if (referencia) return { tipo: referencia.tipo, puntos: [{ nombre: referencia.nombre, punto: [referencia.lat, referencia.lon] }] };
  const l = misLugares();
  return l.length ? { tipo: "lugares", puntos: l.map((x) => ({ nombre: x.nombre, punto: x.punto })) } : null;
}

function fijarReferencia(ref) {
  referencia = ref;
  // Si estaba en "toda CABA", al elegir un punto conviene ver lo cercano.
  if (Number(leer("radio", 3000)) === 0) guardar("radio", 1000);
  $("#resultados").innerHTML = "";
  const chip = $("#referencia");
  chip.hidden = false;
  chip.innerHTML = `${ICONO_REF[ref.tipo]} Cortes cerca de <b>${esc(ref.nombre)}</b>
    <button type="button" id="quitar-ref" aria-label="Quitar">✕</button>`;
  $("#quitar-ref").addEventListener("click", quitarReferencia);
  // Al mantener presionado no se mueve el mapa (el usuario ya está mirando esa zona).
  if (ref.tipo !== "zona") mapa.setView([ref.lat, ref.lon], 15);
  refrescar();
}

function quitarReferencia() {
  referencia = null;
  $("#referencia").hidden = true;
  $("#direccion").value = "";
  const l = misLugares();
  if (l.length === 1) mapa.setView(l[0].punto, 14);
  else if (l.length) mapa.fitBounds(L.latLngBounds(l.map((x) => x.punto)).pad(0.3), { maxZoom: 14 });
  else mapa.setView([CABA.lat, CABA.lon], 12);
  refrescar();
}

// --- Dónde estoy (GPS) ---
const GEO = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.Geolocation : null;

async function obtenerPosicion() {
  if (GEO) {
    let p = await GEO.checkPermissions();
    if (p.location !== "granted" && p.coarseLocation !== "granted") p = await GEO.requestPermissions();
    if (p.location !== "granted" && p.coarseLocation !== "granted") throw new Error("permiso");
    return GEO.getCurrentPosition({ enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
  }
  if (!navigator.geolocation) throw new Error("sin gps");
  return new Promise((ok, mal) =>
    navigator.geolocation.getCurrentPosition(ok, (e) => mal(new Error(e.code === 1 ? "permiso" : "sin señal")),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }));
}

const controlUbicacion = L.control({ position: "topright" });
controlUbicacion.onAdd = () => {
  const b = L.DomUtil.create("button", "btn-ubicacion");
  b.type = "button";
  b.title = "Dónde estoy";
  b.setAttribute("aria-label", "Mostrar dónde estoy");
  b.textContent = "📡";
  L.DomEvent.disableClickPropagation(b);
  b.addEventListener("click", async () => {
    b.classList.add("buscando");
    try {
      const pos = await obtenerPosicion();
      guardarUbicacion(pos.coords.latitude, pos.coords.longitude);
      fijarReferencia({ tipo: "gps", lat: pos.coords.latitude, lon: pos.coords.longitude, nombre: "donde estás", precision: pos.coords.accuracy });
    } catch (e) {
      alert(e.message === "permiso"
        ? "Para ver dónde estás, permití el acceso a la ubicación en la configuración del celular."
        : "No se pudo obtener tu ubicación. Revisá que el GPS esté activado.");
    } finally {
      b.classList.remove("buscando");
    }
  });
  return b;
};
controlUbicacion.addTo(mapa);

// --- Buscar una dirección (OpenStreetMap / Nominatim, limitado a CABA) ---
const CABA_CAJA = "-58.5315,-34.5265,-58.3351,-34.7051";

async function geocodificar(texto, acotado) {
  const params = new URLSearchParams({ q: texto, format: "json", limit: "5", countrycodes: "ar", "accept-language": "es" });
  if (acotado) { params.set("viewbox", CABA_CAJA); params.set("bounded", "1"); }
  const r = await fetch("https://nominatim.openstreetmap.org/search?" + params);
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

function nombreCorto(r) {
  return r.display_name.split(",").slice(0, 3).join(",").trim();
}

$("#buscador").addEventListener("submit", async (e) => {
  e.preventDefault();
  const texto = $("#direccion").value.trim();
  const ul = $("#resultados");
  if (!texto) return;
  $("#direccion").blur(); // cierra el teclado
  ul.innerHTML = '<li class="vacio">Buscando…</li>';
  try {
    let res = await geocodificar(texto, true);
    if (!res.length) res = await geocodificar(texto + ", Ciudad Autónoma de Buenos Aires", false);
    if (!res.length) { ul.innerHTML = '<li class="vacio">No encontré esa dirección. Probá con "calle número" o una esquina ("Corrientes y Callao").</li>'; return; }
    // Si se está eligiendo la ubicación de un lugar, el resultado se usa para eso.
    const elegir = (r) => (eligiendo
      ? elegirPunto(Number(r.lat), Number(r.lon), nombreCorto(r))
      : fijarReferencia({ tipo: "direccion", lat: Number(r.lat), lon: Number(r.lon), nombre: nombreCorto(r) }));
    if (res.length === 1) { elegir(res[0]); return; }
    ul.innerHTML = "";
    for (const r of res) {
      const li = document.createElement("li");
      li.textContent = nombreCorto(r);
      li.addEventListener("click", () => elegir(r));
      ul.appendChild(li);
    }
  } catch {
    ul.innerHTML = '<li class="vacio">No se pudo buscar la dirección (¿sin internet?).</li>';
  }
});

// --- Mantener presionado el mapa: ver los cortes alrededor de ese punto ---
// En el celular Leaflet convierte la pulsación larga en "contextmenu"; en la PC es el clic derecho.
mapa.on("contextmenu", (e) => {
  if (eligiendo) { elegirPunto(e.latlng.lat, e.latlng.lng); return; }
  if (navigator.vibrate) navigator.vibrate(30);
  fijarReferencia({ tipo: "zona", lat: e.latlng.lat, lon: e.latlng.lng, nombre: "el punto marcado" });
  // Se busca el nombre de la calle para mostrarlo (si falla, queda "el punto marcado").
  const params = new URLSearchParams({ lat: e.latlng.lat, lon: e.latlng.lng, format: "json", zoom: "17", "accept-language": "es" });
  fetch("https://nominatim.openstreetmap.org/reverse?" + params)
    .then((r) => (r.ok ? r.json() : null))
    .then((r) => {
      if (!r?.address || referencia?.lat !== e.latlng.lat) return;
      const a = r.address;
      const calle = [a.road, a.house_number].filter(Boolean).join(" ");
      const nombre = calle ? `${calle}${a.suburb ? ", " + a.suburb : ""}` : a.suburb || "";
      if (!nombre) return;
      referencia.nombre = nombre;
      $("#referencia b").textContent = nombre;
    })
    .catch(() => {});
});

// ===================== Mis lugares: casa y lugares frecuentes =====================
// Todos se comportan igual: la lista muestra los eventos dentro del radio de cualquiera de ellos y los avisos
// se calculan para todos. Se guardan solo en el teléfono ("casa" y "frecuentes" en localStorage).
const MAX_FRECUENTES = 10;
const SUGERENCIAS = ["Trabajo", "Escuela", "Facultad", "Amigos", "Familia", "Gimnasio", "Club"];

function iconoLugar(nombre) {
  const n = (nombre || "").toLowerCase();
  if (/trabaj|oficina|laburo/.test(n)) return "💼";
  if (/escuela|colegio|jard[ií]n/.test(n)) return "🏫";
  if (/facu|universidad|uba|instituto/.test(n)) return "🎓";
  if (/amig/.test(n)) return "🧑‍🤝‍🧑";
  if (/famil|mam[aá]|pap[aá]|abuel|t[ií]a|t[ií]o|herman/.test(n)) return "👪";
  if (/gim|club|deporte|f[uú]tbol/.test(n)) return "🏋️";
  if (/novi|pareja/.test(n)) return "❤️";
  if (/m[eé]dic|hospital|cl[ií]nica/.test(n)) return "🏥";
  return "⭐";
}

const leerFrecuentes = () => leer("frecuentes", []);
const guardarFrecuentes = (l) => guardar("frecuentes", l.slice(0, MAX_FRECUENTES));

// Casa + frecuentes configurados, como puntos para calcular distancias.
function misLugares() {
  const casa = leer("casa", null);
  const lista = casa ? [{ id: "casa", nombre: "Casa", icono: "🏠", punto: casa, direccion: leer("casaDireccion", "") }] : [];
  for (const f of leerFrecuentes()) lista.push({ id: f.id, nombre: f.nombre, icono: iconoLugar(f.nombre), punto: [f.lat, f.lon], direccion: f.direccion || "" });
  return lista;
}

// Nombre corto de una dirección a partir de la respuesta de Nominatim (búsqueda o "reverse").
function direccionDe(r) {
  const a = r?.address;
  if (a) {
    const calle = [a.road, a.house_number].filter(Boolean).join(" ");
    const barrio = a.suburb || a.neighbourhood || a.city_district || "";
    if (calle) return barrio ? `${calle}, ${barrio}` : calle;
  }
  return r?.display_name ? r.display_name.split(",").slice(0, 3).join(",").trim() : "";
}
async function direccionDelPunto(lat, lon) {
  try {
    const params = new URLSearchParams({ lat, lon, format: "json", zoom: "18", "accept-language": "es" });
    const r = await fetch("https://nominatim.openstreetmap.org/reverse?" + params);
    return r.ok ? direccionDe(await r.json()) : "";
  } catch { return ""; }
}

// --- Elegir una ubicación: con el dedo en el mapa, manteniendo presionado o con el buscador ---
let eligiendo = null; // { lugarId: "casa" | id | "nuevo", alElegir(lat, lon, direccion) }

function empezarAElegir(lugarId, texto, alElegir) {
  eligiendo = { lugarId, alElegir };
  const aviso = $("#eligiendo");
  aviso.hidden = false;
  aviso.innerHTML = `<span>📍 ${esc(texto)}</span><button type="button" id="cancelar-eleccion">Cancelar</button>`;
  $("#cancelar-eleccion").addEventListener("click", terminarDeElegir);
  mapa.getContainer().classList.add("eligiendo-mapa");
  if (window.innerWidth <= 820) $(".mapa-wrap").scrollIntoView({ behavior: "smooth" });
}
function terminarDeElegir() {
  eligiendo = null;
  $("#eligiendo").hidden = true;
  mapa.getContainer().classList.remove("eligiendo-mapa");
}
async function elegirPunto(lat, lon, direccion) {
  if (!eligiendo) return false;
  const { alElegir } = eligiendo;
  terminarDeElegir();
  $("#resultados").innerHTML = "";
  $("#direccion").value = "";
  if (navigator.vibrate) navigator.vibrate(30);
  await alElegir(lat, lon, direccion || (await direccionDelPunto(lat, lon)));
  return true;
}
mapa.on("click", (e) => { if (eligiendo) elegirPunto(e.latlng.lat, e.latlng.lng); });

// --- Ventana para nombrar / editar un lugar ---
function abrirDialogo({ titulo, direccion, nombre, conNombre, puedeBorrar, puedeMover }) {
  return new Promise((resolver) => {
    const d = $("#dialogo");
    $("#dialogo-titulo").textContent = titulo;
    $("#dialogo-direccion").textContent = direccion ? "📍 " + direccion : "";
    $("#dialogo-nombre-wrap").hidden = !conNombre;
    $("#dialogo-sugerencias").hidden = !conNombre;
    const input = $("#dialogo-nombre");
    input.value = nombre || "";
    $("#dialogo-sugerencias").innerHTML = SUGERENCIAS
      .map((s) => `<button type="button" class="sugerencia">${iconoLugar(s)} ${s}</button>`).join("");
    $("#dialogo-sugerencias").querySelectorAll("button").forEach((b, i) =>
      b.addEventListener("click", () => { input.value = SUGERENCIAS[i]; }));
    $("#dialogo-ubicacion").hidden = !puedeMover;
    $("#dialogo-borrar").hidden = !puedeBorrar;
    $("#dialogo-acciones").hidden = !puedeBorrar && !puedeMover;
    d.hidden = false;
    if (conNombre && !nombre) setTimeout(() => input.focus(), 50);

    const cerrar = (resultado) => {
      d.hidden = true;
      $("#dialogo-form").onsubmit = $("#dialogo-cancelar").onclick = $("#dialogo-borrar").onclick = $("#dialogo-ubicacion").onclick = null;
      input.blur();
      resolver(resultado);
    };
    $("#dialogo-form").onsubmit = (e) => {
      e.preventDefault();
      const n = input.value.trim();
      if (conNombre && !n) { input.focus(); input.classList.add("falta"); return; }
      input.classList.remove("falta");
      cerrar({ accion: "guardar", nombre: n });
    };
    $("#dialogo-cancelar").onclick = () => cerrar({ accion: "cancelar" });
    $("#dialogo-ubicacion").onclick = () => cerrar({ accion: "mover", nombre: input.value.trim() });
    $("#dialogo-borrar").onclick = () => {
      if (confirm("¿Borrar este lugar?")) cerrar({ accion: "borrar" });
    };
  });
}

// --- Acciones sobre los lugares ---
function agregarFrecuente() {
  if (leerFrecuentes().length >= MAX_FRECUENTES) return;
  empezarAElegir("nuevo", "Tocá el mapa o buscá la dirección del nuevo lugar", async (lat, lon, direccion) => {
    const r = await abrirDialogo({ titulo: "¿Cómo se llama este lugar?", direccion, nombre: "", conNombre: true });
    if (r.accion !== "guardar") return;
    const lista = leerFrecuentes();
    lista.push({ id: "f" + Date.now().toString(36), nombre: r.nombre, lat, lon, direccion });
    guardarFrecuentes(lista);
    alCambiarLugares();
  });
}

function marcarCasa() {
  empezarAElegir("casa", "Tocá tu casa en el mapa o buscá su dirección", (lat, lon, direccion) => {
    guardar("casa", [lat, lon]);
    guardar("casaDireccion", direccion || "");
    alCambiarLugares();
  });
}

async function editarLugar(id, cambios = {}) {
  const esCasa = id === "casa";
  const actual = misLugares().find((l) => l.id === id);
  if (!actual) return;
  const lat = cambios.lat ?? actual.punto[0], lon = cambios.lon ?? actual.punto[1];
  const direccion = cambios.direccion ?? actual.direccion;
  const r = await abrirDialogo({
    titulo: esCasa ? "🏠 Casa" : "Editar lugar",
    direccion, nombre: cambios.nombre ?? actual.nombre,
    conNombre: !esCasa, puedeBorrar: true, puedeMover: true,
  });
  if (r.accion === "mover") {
    empezarAElegir(id, `Tocá el mapa o buscá la nueva dirección de ${esCasa ? "tu casa" : actual.nombre}`,
      (la, lo, dir) => editarLugar(id, { lat: la, lon: lo, direccion: dir, nombre: r.nombre || cambios.nombre }));
    return;
  }
  if (r.accion === "borrar") {
    if (esCasa) { localStorage.removeItem("casa"); localStorage.removeItem("casaDireccion"); }
    else guardarFrecuentes(leerFrecuentes().filter((f) => f.id !== id));
  } else if (r.accion === "guardar") {
    if (esCasa) { guardar("casa", [lat, lon]); guardar("casaDireccion", direccion || ""); }
    else guardarFrecuentes(leerFrecuentes().map((f) => (f.id === id ? { ...f, nombre: r.nombre, lat, lon, direccion } : f)));
  } else return;
  alCambiarLugares();
}

function alCambiarLugares() {
  if (leer("radio", null) === null) guardar("radio", 3000);
  dibujarLugares();
  refrescar();
  avisarAlertas(); // el runner necesita los lugares nuevos para revisar en segundo plano
}

// --- Lista "Mis lugares" ---
function dibujarLugares() {
  const ul = $("#lista-lugares");
  const casa = leer("casa", null);
  const frecuentes = leerFrecuentes();
  const fila = (id, icono, nombre, detalle, vacio) => `
    <li class="lugar ${vacio ? "vacio-lugar" : ""}" data-id="${id}">
      <span class="lugar-ico">${icono}</span>
      <span class="lugar-texto"><b>${esc(nombre)}</b><small>${esc(detalle)}</small></span>
      ${vacio ? '<span class="lugar-mas">＋</span>' : `<button type="button" class="lugar-editar" data-editar="${id}" aria-label="Editar ${esc(nombre)}">✏️</button>`}
    </li>`;
  let html = casa
    ? fila("casa", "🏠", "Casa", leer("casaDireccion", "") || "Ubicación marcada en el mapa")
    : fila("casa", "🏠", "Casa", "Tocá para marcarla en el mapa", true);
  if (frecuentes.length) {
    for (const f of frecuentes) html += fila(f.id, iconoLugar(f.nombre), f.nombre, f.direccion || "Ubicación marcada en el mapa");
  } else {
    // Por defecto se muestra un lugar frecuente vacío, listo para configurar.
    html += fila("nuevo", "⭐", "Lugar frecuente", "Trabajo, escuela, amigos… Tocá para agregarlo", true);
  }
  ul.innerHTML = html;
  const boton = $("#agregar-lugar");
  boton.hidden = frecuentes.length === 0 || frecuentes.length >= MAX_FRECUENTES;
  boton.textContent = `＋ Agregar lugar frecuente (${frecuentes.length}/${MAX_FRECUENTES})`;

  ul.querySelectorAll(".lugar").forEach((li) => li.addEventListener("click", (e) => {
    const id = li.dataset.id;
    if (e.target.closest("[data-editar]")) { editarLugar(id); return; }
    if (id === "nuevo") { agregarFrecuente(); return; }
    if (id === "casa" && !casa) { marcarCasa(); return; }
    // Lugar ya configurado: mostrarlo en el mapa.
    const l = misLugares().find((x) => x.id === id);
    if (l) {
      mapa.setView(l.punto, 15);
      if (window.innerWidth <= 820) $(".mapa-wrap").scrollIntoView({ behavior: "smooth" });
    }
  }));
}
$("#agregar-lugar").addEventListener("click", agregarFrecuente);

function radioActual() {
  return puntoActivo() ? Number(leer("radio", 3000)) : 0;
}
$("#radio").addEventListener("change", (e) => {
  guardar("radio", Number(e.target.value));
  refrescar();
});

let marcadoresLugares = [], circulosRadio = [];

function iconoMarcadorLugar(icono) {
  return L.divIcon({ className: "pin-lugar", html: `<div class="pin-lugar-in">${icono}</div>`, iconSize: [32, 32], iconAnchor: [16, 16] });
}

function mostrarReferencia(eventos) {
  const activo = puntoActivo();
  const info = $("#info-casa");
  const sel = $("#radio");
  const nombreZona = NOMBRE_REF[activo?.tipo || "lugares"];
  sel.disabled = !activo;
  sel.options[0].textContent = `a 1 km de ${nombreZona}`;
  sel.options[1].textContent = `a 3 km de ${nombreZona}`;
  sel.options[2].textContent = `a 6 km de ${nombreZona}`;
  sel.value = String(radioActual());
  for (const m of [...marcadoresLugares, ...circulosRadio, marcadorRef]) if (m) m.remove();
  marcadoresLugares = []; circulosRadio = []; marcadorRef = null;

  for (const l of misLugares()) {
    marcadoresLugares.push(L.marker(l.punto, { icon: iconoMarcadorLugar(l.icono), zIndexOffset: 500 })
      .bindTooltip(esc(l.nombre)).addTo(mapa));
  }
  if (referencia) {
    const p = [referencia.lat, referencia.lon];
    marcadorRef = referencia.tipo === "gps"
      ? L.layerGroup([
          L.circle(p, { radius: Math.min(referencia.precision || 30, 300), color: "#1a73e8", weight: 1, fillOpacity: 0.12, interactive: false }),
          L.circleMarker(p, { radius: 8, color: "#fff", fillColor: "#1a73e8", fillOpacity: 1, weight: 3 }).bindTooltip("Estás acá"),
        ])
      : L.marker(p, { title: referencia.nombre }).bindTooltip(esc(referencia.nombre));
    marcadorRef.addTo(mapa);
  }
  const r = radioActual();
  if (activo && r) {
    for (const p of activo.puntos) {
      circulosRadio.push(L.circle(p.punto, { radius: r, color: "#1d5fbf", weight: 1.5, dashArray: "6 6", fillColor: "#3d8fd6", fillOpacity: 0.05, interactive: false }).addTo(mapa));
    }
  }

  if (!activo) {
    info.classList.remove("afectada");
    info.textContent = "Agregá tu casa o tus lugares frecuentes, buscá una dirección, tocá 📡 o mantené presionado el mapa para ver lo que pasa cerca.";
    return;
  }
  const ahora = Date.now();
  const cerca = eventos.filter((e) => e.dist !== null && e.dist < 300);
  const ya = cerca.filter((e) => e.ventana.desde <= ahora);
  const donde = (e) => (activo.tipo === "lugares" && activo.puntos.length > 1 ? ` · ${esc(e.distLugar)}` : "");
  info.classList.toggle("afectada", cerca.length > 0);
  info.innerHTML = cerca.length
    ? `🚧 ${ya.length ? `Ahora hay cortes a menos de 300 m de ${nombreZona}: ` : `${cerca.length === 1 ? "Un evento va a cortar" : cerca.length + " eventos van a cortar"} calles a menos de 300 m de ${nombreZona}: `}` +
      (ya.length ? ya : cerca).map((e) => `<b>${esc(e.titulo)}</b> (${e.obra ? "obra en curso" : fmtCorto.format(e.ventana.desde)}${donde(e)})`).join(", ") + "."
    : `Ningún evento próximo corta calles a menos de 300 m de ${nombreZona}.`;
}

// ===================== Filtros por tipo =====================
function tiposActivos() {
  return leer("tipos", Object.keys(TIPOS));
}
function dibujarFiltros() {
  const activos = tiposActivos();
  $("#tipos").innerHTML = Object.entries(TIPOS)
    .map(([k, t]) => `<button data-tipo="${k}" style="--c:${t.color}" class="chip-filtro ${activos.includes(k) ? "activo" : ""}">${t.icono} ${t.nombre}</button>`)
    .join("");
  $("#tipos").querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      const a = new Set(tiposActivos());
      a.has(b.dataset.tipo) ? a.delete(b.dataset.tipo) : a.add(b.dataset.tipo);
      guardar("tipos", [...a]);
      dibujarFiltros();
      refrescar();
    }));
}

// ===================== Avisos =====================
// En la APK: notificaciones nativas programadas (llegan aunque la app esté cerrada).
// En el navegador: Notification API (solo con la página abierta).
const LN = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.LocalNotifications : null;

async function permisoAvisos() {
  if (LN) return (await LN.checkPermissions()).display;
  if (!("Notification" in window)) return "no";
  return Notification.permission;
}
// Con el permiso dado, el botón prende y apaga los avisos de la app (sin tocar el permiso de Android).
const avisosApagados = () => leer("avisosApagados", false);
async function avisosActivos() {
  return !avisosApagados() && (await permisoAvisos()) === "granted";
}
async function actualizarBotonAvisos() {
  const b = $("#btn-avisos");
  const p = await permisoAvisos();
  b.classList.toggle("activo", p === "granted" && !avisosApagados());
  if (p === "no") { b.disabled = true; b.textContent = "Avisos no disponibles"; }
  else if (p === "granted") b.textContent = avisosApagados() ? "🔕 Avisos desactivados" : "🔔 Avisos activados";
  else if (p === "denied") b.textContent = LN ? "🔕 Avisos bloqueados: activalos en Ajustes" : "🔕 Avisos bloqueados";
  else b.textContent = "🔔 Activar avisos";
}
$("#btn-avisos").addEventListener("click", async () => {
  // Si ya se rechazaron, Android no vuelve a mostrar el cartel de permiso: se abren los ajustes de notificaciones
  // de la app. Al volver, "visibilitychange" vuelve a iniciar y actualiza el botón y los avisos.
  if (LN && (await permisoAvisos()) === "denied") {
    try { await window.Capacitor.Plugins.Ajustes.abrirAvisos(); } catch {}
    return;
  }
  if ((await permisoAvisos()) === "granted") guardar("avisosApagados", !avisosApagados());
  else {
    if (LN) await LN.requestPermissions();
    else if ("Notification" in window) await Notification.requestPermission();
    guardar("avisosApagados", false);
  }
  await actualizarBotonAvisos();
  avisar(avisables);
  avisarAlertas();
});

// Al tocar una notificación se abre la app: la de un corte selecciona el evento en el mapa y la de una alerta del SMN
// abre su tarjeta. Si la app estaba cerrada, se muestra cuando terminan de cargar los eventos o las alertas.
let eventoTocado = null;
let eventoFijado = null; // el de la notificación queda seleccionado aunque esté fuera del radio o los filtros
let alertaTocada = false;
function mostrarEventoTocado() {
  if (!eventoTocado || !todos.length) return;
  const ev = todos.find((e) => e.id === eventoTocado);
  eventoTocado = null; // si el evento ya terminó no está en la lista y no se hace nada
  if (!ev) return;
  eventoFijado = ev.id;
  seleccionar(ev, true);
  $(".mapa-wrap").scrollIntoView({ behavior: "smooth" });
}
function mostrarAlertaTocada() {
  const tarjeta = alertaTocada && $("#alertas details");
  if (!tarjeta) return;
  alertaTocada = false;
  tarjeta.open = true;
  tarjeta.scrollIntoView({ behavior: "smooth", block: "start" });
}
if (LN) {
  LN.addListener("localNotificationActionPerformed", ({ notification }) => {
    eventoTocado = notification?.extra?.evento || null;
    mostrarEventoTocado();
  });
}
window.Capacitor?.Plugins?.Ajustes?.addListener?.("alertaTocada", () => {
  alertaTocada = true;
  mostrarAlertaTocada();
});

function idAviso(texto) {
  let h = 0;
  for (const ch of texto) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h) % 2000000000;
}
function textoAviso(ev) {
  const v = ev.ventana;
  const lugar = (ev.donde ? ` (${ev.donde})` : "") + (ev.lugarAviso ? `, cerca de ${ev.lugarAviso}` : "");
  return `${fmtDia.format(ev.inicio)}${lugar}. Cortes ${fmtCorto.format(v.desde)} a ${fmtCorto.format(v.hasta)}${v.estimado ? " (estimado)" : ""}.`;
}

async function programarAvisosNativos(eventos) {
  if ((await LN.checkPermissions()).display !== "granted") return;
  const pendientes = await LN.getPending();
  if (pendientes.notifications.length) await LN.cancel({ notifications: pendientes.notifications.map((n) => ({ id: n.id })) });
  if (avisosApagados()) return;
  const ahora = Date.now();
  const lista = [];
  const fin = {}; // id del aviso → cuándo terminan los cortes (para borrar los avisos viejos de la bandeja)
  for (const ev of eventos) {
    const v = ev.ventana;
    // El día anterior a las 20:00 y 2 horas antes de que empiecen los cortes.
    // Los títulos dicen el día y la hora, nunca "mañana" u "hoy": si el teléfono se reinicia o Android demora la
    // alarma, el plugin muestra juntos los avisos atrasados y un "Mañana" llegaría el mismo día del evento.
    const diaAntes = new Date(inicioDiaBA(v.desde).getTime() - horas(4));
    const avisos = [
      [diaAntes, `El ${fmtDiaNumero.format(v.desde)} cortan calles: ${ev.titulo}`],
      [new Date(v.desde - horas(2)), `Desde las ${fmtHora.format(v.desde)} cortan calles: ${ev.titulo}`],
    ];
    for (const [cuando, titulo] of avisos) {
      if (cuando.getTime() <= ahora) continue;
      const id = idAviso(ev.id + cuando.toISOString());
      fin[id] = v.hasta.getTime();
      lista.push({ id, title: titulo, body: textoAviso(ev), schedule: { at: cuando, allowWhileIdle: true }, extra: { evento: ev.id } });
    }
  }
  // Android limita la cantidad de alarmas por app: se programan las 40 más próximas.
  lista.sort((a, b) => a.schedule.at - b.schedule.at);
  if (lista.length) await LN.schedule({ notifications: lista.slice(0, 40) });
  await limpiarAvisosViejos({ ...leer("avisosFin", {}), ...fin }, ahora);
}

// Saca de la bandeja los avisos de eventos cuyos cortes ya terminaron.
async function limpiarAvisosViejos(fin, ahora) {
  const vigentes = Object.fromEntries(Object.entries(fin).filter(([, hasta]) => hasta > ahora - horas(24)));
  guardar("avisosFin", vigentes);
  const { notifications: entregados } = await LN.getDeliveredNotifications();
  const viejos = entregados.filter((n) => fin[n.id] && fin[n.id] < ahora);
  if (viejos.length) await LN.removeDeliveredNotifications({ notifications: viejos });
}

function avisar(eventos) {
  if (LN) { programarAvisosNativos(eventos).catch(console.error); return; }
  if (!("Notification" in window) || Notification.permission !== "granted" || avisosApagados()) return;
  const yaAvisados = leer("avisados", []);
  const ahora = Date.now();
  for (const ev of eventos) {
    const falta = ev.ventana.desde - ahora;
    if (falta > horas(36) || ev.ventana.hasta < ahora || yaAvisados.includes(ev.id)) continue;
    new Notification(`${TIPOS[ev.tipo].icono} ${ev.titulo}`, { body: textoAviso(ev), tag: ev.id });
    yaAvisados.push(ev.id);
  }
  guardar("avisados", yaAvisados.slice(-100));
}

// ===================== Alertas meteorológicas del SMN =====================
// Una acción de GitHub (scripts/alertas.mjs) baja cada 10 minutos las alertas del SMN que tocan CABA a
// www/data/alertas.json. La app muestra y avisa las que cubren alguno de mis lugares o el último lugar donde estuve.
// En Android, www/runners/alertas.js (plugin Background Runner) las revisa cada 15 minutos con la app cerrada.
const BR = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.CapacitorBackgroundRunner : null;
const RUNNER = "ar.cygosc.cortescaba.alertas";
const NIVEL_ALERTA = { amarillo: { texto: "amarilla", color: "#e0b100" }, naranja: { texto: "naranja", color: "#e8730c" }, rojo: { texto: "roja", color: "#d62839" } };
const capaAlertas = L.layerGroup().addTo(mapa);
let alertasSMN = [];

function dentroPoligono([lat, lon], poli) {
  let adentro = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [yi, xi] = poli[i], [yj, xj] = poli[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) adentro = !adentro;
  }
  return adentro;
}

// Dónde estoy: la última ubicación que vio la app sirve para las alertas durante 6 horas.
function guardarUbicacion(lat, lon) {
  guardar("ultimaUbicacion", { lat, lon, t: Date.now() });
}
async function ubicacionSinPreguntar() {
  // Solo si el permiso ya está dado: nunca muestra el cartel de permiso al abrir la app.
  try {
    if (GEO) {
      const p = await GEO.checkPermissions();
      if (p.location !== "granted" && p.coarseLocation !== "granted") return;
      const pos = await GEO.getCurrentPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 15 * 60e3 });
      guardarUbicacion(pos.coords.latitude, pos.coords.longitude);
    } else if (navigator.permissions && navigator.geolocation) {
      if ((await navigator.permissions.query({ name: "geolocation" })).state !== "granted") return;
      navigator.geolocation.getCurrentPosition((pos) => { guardarUbicacion(pos.coords.latitude, pos.coords.longitude); dibujarAlertas(); },
        () => {}, { enableHighAccuracy: false, timeout: 10000, maximumAge: 15 * 60e3 });
    }
  } catch {}
}

// Puntos que cuentan para las alertas: mis lugares y dónde estuve hace poco.
function puntosAlertas() {
  const puntos = misLugares().map((l) => ({ nombre: l.nombre, lat: l.punto[0], lon: l.punto[1] }));
  const u = leer("ultimaUbicacion", null);
  if (u && Date.now() - u.t < horas(6)) puntos.push({ nombre: "donde estás", lat: u.lat, lon: u.lon, hasta: u.t + horas(6) });
  return puntos;
}

function alertasVigentes(puntos) {
  const ahora = Date.now();
  return alertasSMN
    .filter((a) => !a.hasta || Date.parse(a.hasta) > ahora)
    .map((a) => ({ ...a, afecta: [...new Set(puntos.filter((p) => a.poligonos.some((poli) => dentroPoligono([p.lat, p.lon], poli))).map((p) => p.nombre))] }))
    .filter((a) => !puntos.length || a.afecta.length);
}

// "Alerta" es femenino y "aviso" (corto plazo) masculino: "alerta amarilla", "aviso amarillo".
const tituloAlerta = (a) => `${a.corto ? `⚠️ Aviso ${a.nivel}` : `⛈️ Alerta ${NIVEL_ALERTA[a.nivel].texto}`} por ${a.evento.toLowerCase()}`;
const enumerar = (l) => (l.length <= 1 ? l.join("") : `${l.slice(0, -1).join(", ")} y ${l.at(-1)}`);

function dibujarAlertas() {
  const puntos = puntosAlertas();
  // Una dirección buscada o un punto del mapa también muestran sus alertas (pero no generan avisos).
  if (referencia) puntos.push({ nombre: referencia.nombre, lat: referencia.lat, lon: referencia.lon });
  const vigentes = alertasVigentes(puntos);
  const caja = $("#alertas");
  caja.hidden = !vigentes.length;
  caja.innerHTML = vigentes.map((a, i) => `
    <details class="alerta-smn ${a.nivel}">
      <summary>${esc(tituloAlerta(a))}
        <small>${a.desde && Date.parse(a.desde) > Date.now() ? `Desde ${fmtCorto.format(new Date(a.desde))} · ` : ""}Hasta ${fmtCorto.format(new Date(a.hasta))} · ${a.afecta.length ? `cerca de ${esc(enumerar(a.afecta))}` : "en CABA"}</small>
      </summary>
      ${a.descripcion ? `<p>${esc(a.descripcion)}</p>` : ""}
      ${a.instruccion ? `<p><b>Qué hacer:</b> ${esc(a.instruccion)}</p>` : ""}
      <p><a href="${esc(a.web)}" target="_blank" rel="noopener">Ver en el Servicio Meteorológico Nacional</a></p>
      <button type="button" class="btn-compartir" data-alerta="${i}">📤 Compartir alerta</button>
    </details>`).join("");
  caja.querySelectorAll("[data-alerta]").forEach((b) =>
    b.addEventListener("click", () => abrirCompartir(compartibleAlerta(vigentes[b.dataset.alerta]))));
  capaAlertas.clearLayers();
  for (const a of vigentes) {
    const c = NIVEL_ALERTA[a.nivel].color;
    L.polygon(a.poligonos, { color: c, weight: 1.5, fillColor: c, fillOpacity: 0.12, dashArray: a.corto ? "4 4" : null })
      .bindTooltip(esc(tituloAlerta(a))).addTo(capaAlertas).bringToBack();
  }
  mostrarAlertaTocada();
}

async function cargarAlertas() {
  try {
    const { datos } = await traerJSON("alertas.json");
    alertasSMN = datos.alertas || [];
  } catch { alertasSMN = []; }
  dibujarAlertas();
  avisarAlertas();
}

async function avisarAlertas() {
  const puntos = puntosAlertas();
  if (BR) {
    // El runner guarda los lugares para revisar en segundo plano y no repite avisos que ya mandó.
    const avisos = await avisosActivos();
    try { await BR.dispatchEvent({ label: RUNNER, event: "revisarAlertas", details: { puntos, avisos, alertas: alertasSMN } }); }
    catch (e) { console.warn("Alertas en segundo plano", e); }
    return;
  }
  if (!("Notification" in window) || Notification.permission !== "granted" || avisosApagados()) return;
  const avisadas = leer("alertasAvisadas", {});
  const ahora = Date.now();
  for (const a of alertasVigentes(puntos)) {
    const clave = [a.evento, a.nivel, a.corto ? "acp" : "al"].join("|");
    if (avisadas[clave] && ahora - avisadas[clave] < horas(a.corto ? 1 : 6)) continue;
    avisadas[clave] = ahora;
    new Notification(tituloAlerta(a), { body: `${a.afecta.length ? `Cerca de ${enumerar(a.afecta)}. ` : ""}Hasta ${fmtCorto.format(new Date(a.hasta))}.`, tag: clave });
  }
  for (const c in avisadas) if (ahora - avisadas[c] > horas(48)) delete avisadas[c];
  guardar("alertasAvisadas", avisadas);
}

// ===================== Render =====================
let todos = [], visibles = [], avisables = [], seleccionado = null, estadoCarga = {};

// Las obras no tienen hora ni fecha de fin publicada: se muestra desde cuándo están.
const fmtMesAnio = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: TZ });
const textoObra = (ev) => `Obra en curso desde ${fmtMesAnio.format(ev.inicio)} · sin fecha de fin publicada`;
function textoVentana(ev) {
  if (ev.obra) return textoObra(ev);
  const v = ev.ventana;
  return `${v.estimado ? "Cortes estimados" : "Cortes"}: ${fmtCorto.format(v.desde)} → ${fmtCorto.format(v.hasta)}`;
}
// Hay varios puntos de referencia (por ejemplo casa y trabajo): se aclara de cuál está cerca cada evento.
function varios() {
  const a = puntoActivo();
  return a?.tipo === "lugares" && a.puntos.length > 1;
}
function textoCercaDe(ev) {
  const a = puntoActivo();
  if (!a) return "";
  if (a.tipo === "lugares") return a.puntos.length > 1 ? ev.distLugar : NOMBRE_REF.lugares;
  return NOMBRE_REF[a.tipo];
}
function textoDist(d) {
  if (d === null || d === undefined) return "";
  return d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace(".", ",")} km`;
}

function seleccionar(ev, centrar) {
  seleccionado = ev;
  document.querySelectorAll(".evento").forEach((li) => li.classList.toggle("sel", li.dataset.id === ev?.id));
  dibujarMarcadores(visibles);
  dibujarCortes(ev, centrar);
  const det = $("#detalle");
  if (!ev) { det.innerHTML = "No hay eventos para mostrar con estos filtros."; return; }
  const oficiales = ev.tramos.filter((c) => c.tipo !== "estimado");
  const estimados = ev.tramos.filter((c) => c.tipo === "estimado");
  const callesEst = [...new Set(estimados.map((c) => c.calle))];
  det.innerHTML = `
    <b>${TIPOS[ev.tipo].icono} ${esc(ev.titulo)}</b><br>
    ${ev.donde ? esc(ev.donde) + (ev.barrio ? ` · ${esc(ev.barrio)}` : "") + "<br>" : ""}
    ${ev.obra ? "" : `${fmtDia.format(ev.inicio)}, ${ev.horaConfirmada ? fmtHora.format(ev.inicio) + " h" : "hora a confirmar"}<br>`}
    ${textoVentana(ev)}
    ${ev.dist !== null ? `<br>A ${textoDist(ev.dist)} de ${esc(textoCercaDe(ev))}.` : ""}
    ${oficiales.length ? `<ul>${oficiales.map((c) => `<li><b>${esc(c.calle)}</b> ${esc(c.tramo)}${c.tipo === "parcial" ? " (parcial)" : ""}</li>`).join("")}</ul>` : ""}
    ${callesEst.length ? `<p class="estimado">Calles que probablemente se corten (alrededor del lugar): ${callesEst.map(esc).join(", ")}.</p>` : ""}
    ${!ev.tramos.length ? "<p class='estimado'>Todavía no hay calles publicadas para este evento.</p>" : ""}
    ${ev.notas ? `<div>${esc(ev.notas)}</div>` : ""}
    ${ev.fuente ? `<a href="${esc(ev.fuente)}" target="_blank" rel="noopener">Ver fuente</a>` : ""}
    <button type="button" class="btn-compartir">📤 Compartir este corte</button>`;
  det.querySelector(".btn-compartir").addEventListener("click", () => abrirCompartir(compartibleEvento(ev)));
}

function refrescar() {
  const activo = puntoActivo();
  const radio = radioActual();
  const tipos = tiposActivos();
  const zona = radio ? `cerca de ${NOMBRE_REF[activo.tipo]}` : "en CABA";
  for (const e of todos) {
    const m = distanciaMinima(e, activo?.puntos);
    e.dist = m ? m.d : null;
    e.distLugar = m ? m.nombre : "";
  }
  visibles = todos.filter((e) => tipos.includes(e.tipo) && (!radio || (e.dist !== null && e.dist <= radio)));
  mostrarReferencia(visibles);

  // Los avisos siempre se calculan con mis lugares (no con "dónde estoy" ni una dirección buscada).
  const lugares = misLugares().map((l) => ({ nombre: l.nombre, punto: l.punto }));
  const radioLugares = lugares.length ? Number(leer("radio", 3000)) : 0;
  avisables = todos.filter((e) => {
    if (!tipos.includes(e.tipo)) return false;
    e.lugarAviso = "";
    if (!radioLugares) return true;
    const m = distanciaMinima(e, lugares);
    if (!m || m.d > radioLugares) return false;
    if (lugares.length > 1) e.lugarAviso = m.nombre;
    return true;
  });

  const lista = $("#lista");
  lista.innerHTML = "";
  $("#cuantos").textContent = `(${visibles.length})`;
  if (!visibles.length) lista.innerHTML = `<li class="vacio">No hay eventos ${zona} en los próximos días.</li>`;
  for (const ev of visibles) {
    const li = document.createElement("li");
    li.className = "evento";
    li.style.setProperty("--c", TIPOS[ev.tipo].color);
    li.dataset.id = ev.id;
    li.innerHTML = `
      <div class="ico">${TIPOS[ev.tipo].icono}</div>
      <div class="cuerpo">
        <div class="t">${esc(ev.titulo)}
          ${ev.confirmado === false ? '<span class="chip warn">a confirmar</span>' : ""}
          ${!ev.horaConfirmada && !ev.obra ? '<span class="chip">hora a definir</span>' : ""}</div>
        <div class="f">${ev.obra ? "Obra" : fmtDia.format(ev.inicio)}${ev.horaConfirmada ? " · " + fmtHora.format(ev.inicio) + " h" : ""}
          ${ev.donde ? " · " + esc(ev.donde) : ""}${ev.dist !== null ? ` · <span class="dist">${textoDist(ev.dist)}${varios() ? " de " + esc(ev.distLugar) : ""}</span>` : ""}</div>
        <div class="c">${textoVentana(ev)}</div>
      </div>`;
    li.addEventListener("click", () => {
      seleccionar(ev, true);
      // En el celular el mapa está arriba de la lista: subir para verlo.
      if (window.innerWidth <= 820) $(".mapa-wrap").scrollIntoView({ behavior: "smooth" });
    });
    lista.appendChild(li);
  }
  if (estadoCarga.error) {
    const li = document.createElement("li");
    li.className = "vacio";
    li.textContent = estadoCarga.cacheFecha
      ? `No se pudo actualizar el fixture; se muestran los partidos guardados el ${fmtCorto.format(new Date(estadoCarga.cacheFecha))}.`
      : "No se pudo consultar el fixture (¿sin internet?).";
    lista.appendChild(li);
  }

  // Estado general
  const estado = $("#estado");
  const ahora = Date.now();
  // Las obras duran meses: en el estado de arriba solo cuentan si se está filtrando cerca de un lugar.
  const activos = visibles.filter((e) => e.ventana.desde <= ahora && e.ventana.hasta >= ahora && (!e.obra || radio));
  const proximo = visibles.find((e) => e.ventana.desde > ahora);
  estado.className = "estado";
  if (activos.length) {
    estado.classList.add("alerta");
    estado.textContent = `🚧 Ahora ${zona}: ${activos.map((e) => e.titulo).join(" · ")}`;
  } else if (proximo && proximo.ventana.desde - ahora < horas(48)) {
    estado.classList.add("pronto");
    estado.textContent = `⚠️ ${proximo.titulo}: cortes desde ${fmtCorto.format(proximo.ventana.desde)}.`;
  } else if (proximo) {
    estado.classList.add("tranqui");
    estado.textContent = `✅ Sin cortes ${zona} por ahora. Próximo: ${proximo.titulo}, ${fmtDia.format(proximo.inicio)}.`;
  } else {
    estado.classList.add("tranqui");
    estado.textContent = `✅ No hay eventos cargados ${zona} en los próximos días.`;
  }

  const sigue = seleccionado && (visibles.find((e) => e.id === seleccionado.id) ||
    (seleccionado.id === eventoFijado ? todos.find((e) => e.id === eventoFijado) : null));
  seleccionar(sigue || activos[0] || visibles[0] || null, false);
  avisar(avisables);
  dibujarAlertas();
  mostrarEventoTocado();
}

// ===================== Publicidad y aportes =====================
const ADMOB = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.AdMob : null;
let estadoBanner = "nada"; // nada | cargando | visible | reintentar

async function iniciarAnuncios() {
  if (!ADMOB) return;
  if (estadoBanner === "reintentar") {
    estadoBanner = "visible";
    try {
      await ADMOB.showBanner({ adId: ANUNCIOS.bannerId, adSize: "ADAPTIVE_BANNER", position: "BOTTOM_CENTER", margin: 0, isTesting: ANUNCIOS.prueba });
    } catch { estadoBanner = "reintentar"; }
    return;
  }
  if (estadoBanner !== "nada") return;
  estadoBanner = "cargando";
  try {
    await ADMOB.initialize({ initializeForTesting: ANUNCIOS.prueba });
    // Formulario de consentimiento de Google (solo aparece en las regiones que lo exigen).
    try {
      const info = await ADMOB.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === "REQUIRED") await ADMOB.showConsentForm();
    } catch (e) { console.warn("Consentimiento de AdMob", e); }
    // Se deja lugar abajo para que el banner no tape la lista.
    await ADMOB.addListener("bannerAdSizeChanged", (t) => {
      document.body.style.paddingBottom = Math.round(t?.height || 0) + "px";
    });
    // Si no hay anuncio para mostrar (por ejemplo "No fill" o sin internet), se libera el lugar
    // y se vuelve a intentar la próxima vez que se abre o se actualiza la app.
    await ADMOB.addListener("bannerAdFailedToLoad", async () => {
      document.body.style.paddingBottom = "0px";
      try { await ADMOB.removeBanner(); } catch {}
      estadoBanner = "reintentar";
    });
    await ADMOB.showBanner({ adId: ANUNCIOS.bannerId, adSize: "ADAPTIVE_BANNER", position: "BOTTOM_CENTER", margin: 0, isTesting: ANUNCIOS.prueba });
    estadoBanner = "visible";
  } catch (e) {
    // Sin internet al abrir, por ejemplo: se reintenta la próxima vez que se actualiza la app.
    console.warn("AdMob", e);
    estadoBanner = "nada";
  }
}

// Abre un link en el navegador del teléfono (dentro de la app, un link común no sale de la app).
function abrirAfuera(url) {
  if (window.Capacitor?.isNativePlatform?.()) location.href = url;
  else window.open(url, "_blank", "noopener");
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[target=_blank]");
  if (!a || !window.Capacitor?.isNativePlatform?.()) return;
  e.preventDefault();
  abrirAfuera(a.href);
});
if (CAFECITO_URL) {
  const b = $("#cafecito");
  b.hidden = false;
  b.addEventListener("click", () => abrirAfuera(CAFECITO_URL));
}

// ===================== Compartir =====================
// Cada corte y cada alerta del SMN se pueden compartir; el mensaje termina con el link a Play Store para que
// quien lo recibe baje la app. En la APK "Más opciones" abre el menú de Android (plugin @capacitor/share), que
// incluye Instagram, Gmail, SMS y el resto de las apps instaladas.
const PLAY_URL = "https://play.google.com/store/apps/details?id=ar.cygosc.cortescaba";
const INVITACION = "📲 Mirá todos los cortes de CABA y recibí avisos con la app gratis Cortes CABA:";
const RECOMENDACION = "Te recomiendo Cortes CABA 🚧: muestra en un mapa las calles que se cortan en la Ciudad por partidos, " +
  "recitales, marchas y obras, y te avisa antes si hay cortes cerca de tu casa o tu trabajo. Además avisa las alertas " +
  "del Servicio Meteorológico. Es gratis.";
const SHARE = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins.Share : null;
const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const recortar = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

// Cada contenido: titulo (del menú), cuerpo (sin el link) y corto (para X, que admite 280 caracteres).
function compartibleEvento(ev) {
  const l = [`${TIPOS[ev.tipo].icono} ${ev.titulo}`];
  if (ev.donde) l.push(`📍 ${ev.donde}${ev.barrio && ev.barrio !== ev.donde ? ` · ${ev.barrio}` : ""}`);
  if (!ev.obra) l.push(`📅 ${mayuscula(fmtDia.format(ev.inicio))}${ev.horaConfirmada ? `, ${fmtHora.format(ev.inicio)} h` : " (hora a confirmar)"}`);
  l.push(`🚧 ${textoVentana(ev)}`);
  const oficiales = [...new Set(ev.tramos.filter((c) => c.tipo !== "estimado").map((c) => c.calle))];
  const estimadas = [...new Set(ev.tramos.filter((c) => c.tipo === "estimado").map((c) => c.calle))];
  const calles = oficiales.length ? oficiales : estimadas;
  if (calles.length) {
    l.push(`${oficiales.length ? "Calles cortadas" : "Calles que probablemente se corten"}: ${calles.slice(0, 8).join(", ")}${calles.length > 8 ? "…" : ""}`);
  }
  const corto = [l[0], ev.donde ? `📍 ${ev.donde}` : "", `🚧 ${textoVentana(ev)}`].filter(Boolean).join("\n");
  return { titulo: "Compartir corte", cuerpo: l.join("\n"), corto };
}

function compartibleAlerta(a) {
  const futura = a.desde && Date.parse(a.desde) > Date.now();
  const cuando = `${futura ? `Desde ${fmtCorto.format(new Date(a.desde))} · ` : ""}Hasta ${fmtCorto.format(new Date(a.hasta))}`;
  const l = [`${tituloAlerta(a)} en CABA`, `🕒 ${cuando}`];
  if (a.descripcion) l.push(recortar(a.descripcion, 300));
  if (a.instruccion) l.push(`Qué hacer: ${recortar(a.instruccion, 200)}`);
  if (a.web) l.push(`Más info: ${a.web}`);
  return { titulo: "Compartir alerta", cuerpo: l.join("\n"), corto: `${l[0]}\n🕒 ${cuando}` };
}

const compartibleApp = () => ({ titulo: "Recomendar la app", cuerpo: "", corto: "Cortes CABA 🚧: los cortes de calles de la Ciudad en un mapa, con avisos. Gratis." });

// Texto completo: el contenido y, al final, la invitación con el link a Play Store.
function textoCompleto(c) {
  return c.cuerpo ? `${c.cuerpo}\n\n${INVITACION}\n${PLAY_URL}` : `${RECOMENDACION}\n${PLAY_URL}`;
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Respaldo para WebViews sin acceso al portapapeles asíncrono.
    const t = document.createElement("textarea");
    t.value = texto;
    t.setAttribute("readonly", "");
    t.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    t.remove();
    return ok;
  }
}

let timerToast = null;
function toast(texto) {
  const t = $("#toast");
  t.textContent = texto;
  t.hidden = false;
  clearTimeout(timerToast);
  timerToast = setTimeout(() => { t.hidden = true; }, 2800);
}

const enc = encodeURIComponent;
const OPCIONES_COMPARTIR = {
  whatsapp: (c) => abrirAfuera(`https://wa.me/?text=${enc(textoCompleto(c))}`),
  telegram: (c) => abrirAfuera(`https://t.me/share/url?url=${enc(PLAY_URL)}&text=${enc(c.cuerpo ? `${c.cuerpo}\n\n${INVITACION}` : RECOMENDACION)}`),
  x: (c) => abrirAfuera(`https://x.com/intent/post?text=${enc(`${c.corto}\n\n📲 Cortes CABA: ${PLAY_URL}`)}`),
  // Facebook no deja precargar texto: se copia para pegarlo en la publicación.
  facebook: async (c) => {
    if (await copiar(textoCompleto(c))) toast("Texto copiado: pegalo en tu publicación");
    setTimeout(() => abrirAfuera(`https://www.facebook.com/sharer/sharer.php?u=${enc(PLAY_URL)}`), 600);
  },
  copiar: async (c) => toast((await copiar(textoCompleto(c))) ? "Texto copiado ✔" : "No se pudo copiar"),
  link: async () => toast((await copiar(PLAY_URL)) ? "Link de la app copiado ✔" : "No se pudo copiar"),
  mas: async (c) => {
    const texto = textoCompleto(c);
    try {
      if (SHARE) await SHARE.share({ title: "Cortes CABA", text: texto, dialogTitle: c.titulo });
      else if (navigator.share) await navigator.share({ title: "Cortes CABA", text: texto });
      else OPCIONES_COMPARTIR.copiar(c);
    } catch {} // el usuario cerró el menú sin elegir
  },
};

let compartiendo = null;
function abrirCompartir(c) {
  compartiendo = c;
  $("#compartir-titulo").textContent = c.titulo;
  $("#compartir-vista").textContent = textoCompleto(c);
  $("#compartir").hidden = false;
}
const cerrarCompartir = () => { $("#compartir").hidden = true; compartiendo = null; };
$("#compartir-cerrar").addEventListener("click", cerrarCompartir);
$("#compartir").addEventListener("click", (e) => { if (e.target.id === "compartir") cerrarCompartir(); });
document.querySelectorAll("#compartir [data-red]").forEach((b) => b.addEventListener("click", () => {
  const c = compartiendo;
  if (!c) return;
  cerrarCompartir();
  OPCIONES_COMPARTIR[b.dataset.red](c);
}));
$("#recomendar").addEventListener("click", () => abrirCompartir(compartibleApp()));

async function iniciar() {
  actualizarBotonAvisos();
  ubicacionSinPreguntar().finally(cargarAlertas);
  dibujarLugares();
  iniciarAnuncios();
  dibujarFiltros();
  const manuales = await cargarDatos();
  const { partidos, error, cacheFecha } = await traerPartidos();
  estadoCarga = { error, cacheFecha };
  const ahora = Date.now();
  const limite = ahora + horas(24 * DIAS_A_MOSTRAR);
  todos = [...manuales, ...partidos]
    .map(normalizar)
    .filter((e) => e.ventana.hasta >= ahora && e.inicio.getTime() <= limite)
    // Las obras (duran meses) van al final de la lista, después de los eventos con fecha.
    .sort((a, b) => !!a.obra - !!b.obra || a.ventana.desde - b.ventana.desde);
  refrescar();
}

iniciar();
// Re-chequear cada 30 minutos si la página queda abierta, y al volver a la app.
setInterval(iniciar, 30 * 60e3);
// Las alertas cambian más rápido que los eventos: con la app abierta se revisan cada 10 minutos.
setInterval(cargarAlertas, 10 * 60e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden) iniciar(); });
