// Baja las obras de larga duración que la Ciudad publica en mapas de Google My Maps dentro de sus páginas oficiales
// (hoy: "Cortes y desvíos por obra" del TramBus) y deja en www/data/obras.json un evento tipo "corte" por mapa,
// con los tramos afectados dibujados. La app lo descarga junto con eventos-caba.json.
// Lo corre la acción de GitHub .github/workflows/obras.yml una vez por día (no usa Claude).
// Uso: node scripts/obras.mjs [salida.json]
//
// Solo se toman las líneas (LineString) de cada mapa, que son los tramos de calle afectados; los puntos (frentistas,
// paradas, garajes) se ignoran. Las obras cuyo "Inicio estimado" todavía no llegó no se muestran. La Ciudad no publica
// fecha de fin: una obra se muestra mientras siga en el mapa oficial.
import fs from "node:fs";

const SALIDA = process.argv[2] || "www/data/obras.json";
const UA = "CortesCABA/1.7 (+https://github.com/Cygosc/eventos-velez)";
// Páginas oficiales con mapas de My Maps incrustados. Se leen los mapas que tenga la página cada día, así que si la
// Ciudad agrega o saca uno, se refleja solo. "etiqueta" se agrega al título de cada obra.
const FUENTES = [
  { url: "https://buenosaires.gob.ar/gcaba_historico/cortes-y-desvios-por-obra", etiqueta: "TramBus" },
];
// Hasta cuándo vale la ventana de cortes de una obra: si la acción deja de correr, las obras desaparecen solas.
const DIAS_VIGENCIA = 4;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

async function traer(url, intentos = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } catch (e) {
      if (i >= intentos) throw new Error(`${url}: ${e.message}`);
      await new Promise((ok) => setTimeout(ok, 5000 * i));
    }
  }
}

const desescapar = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");
const limpiar = (s) => desescapar(s.replace(/<!\[CDATA\[|\]\]>/g, "")).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
  .replace(/\p{Extended_Pictographic}|️/gu, "").split("\n").map((l) => l.trim().replace(/\s+/g, " ")).filter(Boolean);
const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const etiqueta = (xml, tag) => xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] ?? "";

// Mapas de una página: [{ mid, titulo }] con el título del <h3> que los precede.
function mapasDePagina(html) {
  const mapas = [];
  let titulo = "";
  for (const m of html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>|google\.com\/maps\/d\/(?:u\/\d\/)?embed\?mid=([\w-]+)/g)) {
    if (m[1] !== undefined) titulo = limpiar(m[1]).join(" ");
    else if (!mapas.some((x) => x.mid === m[2])) mapas.push({ mid: m[2], titulo });
  }
  return mapas;
}

// "Inicio estimado: mediados de enero de 2026" → fecha (principios = 1, mediados = 15, fines = 25).
function inicioEstimado(lineas) {
  const l = lineas.find((x) => /inicio/i.test(x)) || "";
  const m = l.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .match(/(principios?|comienzos?|mediados|fines|finales)?\s*(?:de\s+)?(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+(?:de\s+)?(\d{4})/);
  if (!m) return null;
  const mes = m[2] === "setiembre" ? 8 : MESES.indexOf(m[2]);
  const dia = /mediados/.test(m[1] || "") ? 15 : /fin/.test(m[1] || "") ? 25 : 1;
  return `${m[3]}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

// Tramos (líneas) de un KML de My Maps.
function tramosDeKml(kml) {
  const tramos = [];
  for (const [p] of kml.matchAll(/<Placemark>[\s\S]*?<\/Placemark>/g)) {
    const lineas = [...p.matchAll(/<LineString>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/g)];
    if (!lineas.length) continue;
    const nombre = limpiar(etiqueta(p, "name")).join(" ").replace(/^obra\s+[^-–]*[-–]\s*/i, "");
    const desc = limpiar(etiqueta(p, "description"));
    for (const [, c] of lineas) {
      const coords = c.trim().split(/\s+/).map((t) => t.split(",").map(Number)).filter((x) => x.length >= 2 && x.every(Number.isFinite))
        .map(([lon, lat]) => [+lat.toFixed(6), +lon.toFixed(6)]);
      if (coords.length >= 2) tramos.push({ nombre, desc, coords, inicio: inicioEstimado(desc) });
    }
  }
  return tramos;
}

// "Av. La Plata entre Metán y Rondeau" → calle "Av. La Plata", tramo "entre Metán y Rondeau".
function partirNombre(nombre) {
  const m = nombre.match(/^(.*?)\s+((?:e\/|entre|altura|y)\s.*)$/i);
  return m ? { calle: m[1], tramo: m[2].replace(/^e\//i, "entre") } : { calle: nombre, tramo: "" };
}

function hoyBA() {
  return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
}

async function main() {
  const hoy = hoyBA();
  let anterior = { eventos: [] };
  try { anterior = JSON.parse(fs.readFileSync(SALIDA, "utf8")); } catch {}
  const inicioAnterior = Object.fromEntries((anterior.eventos || []).map((e) => [e.id, e.inicio]));

  const eventos = [];
  const errores = [];
  let mapasLeidos = 0;
  for (const fuente of FUENTES) {
    let mapas;
    try {
      mapas = mapasDePagina(await traer(fuente.url));
    } catch (e) { errores.push(e.message); continue; }
    if (!mapas.length) { errores.push(`${fuente.url}: la página no tiene mapas de My Maps (¿cambió el formato?)`); continue; }
    for (const mapa of mapas) {
      let kml;
      try {
        kml = await traer(`https://www.google.com/maps/d/kml?mid=${mapa.mid}&forcekml=1`);
      } catch (e) { errores.push(e.message); continue; }
      mapasLeidos++;
      const titulo = mapa.titulo || limpiar(etiqueta(kml, "name")).join(" ");
      const id = `obra-${slug(fuente.etiqueta)}-${slug(titulo.replace(/^obras?\s+(en\s+)?/i, ""))}`;
      // Solo las obras que ya empezaron (o sin fecha publicada).
      const tramos = tramosDeKml(kml).filter((t) => !t.inicio || t.inicio <= hoy);
      if (!tramos.length) continue;
      const fechas = tramos.map((t) => t.inicio).filter(Boolean).sort();
      const inicio = (fechas[0] ? `${fechas[0]}T00:00:00-03:00` : inicioAnterior[id]) || `${hoy}T00:00:00-03:00`;
      const centro = tramos[Math.floor(tramos.length / 2)].coords[0];
      eventos.push({
        id,
        titulo: `${titulo} (${fuente.etiqueta})`,
        tipo: "corte",
        obra: true,
        ubicacion: { nombre: `${titulo.replace(/^obras?\s+(en\s+)?/i, "")} (${tramos.length} ${tramos.length === 1 ? "tramo" : "tramos"})`, barrio: "", lat: centro[0], lon: centro[1] },
        inicio,
        horaConfirmada: false,
        confirmado: true,
        fuente: fuente.url,
        notas: "Inicio estimado por la Ciudad; no publica fecha de fin. Se muestra mientras la obra siga en el mapa oficial.",
        tramos: tramos.map((t) => {
          const { calle, tramo } = partirNombre(t.nombre);
          const detalle = t.desc.filter((l) => /reducci|afecta|bocacalle|carril|vereda/i.test(l)).join(". ").replace(/\.\./g, ".");
          return { calle, tramo: [tramo, detalle && `: ${detalle}`].filter(Boolean).join(""), tipo: /afectaci[oó]n total|corte total/i.test(t.desc.join(" ")) && !/carril|vereda/i.test(t.desc.join(" ")) ? "total" : "parcial", coords: t.coords };
        }),
      });
    }
  }
  for (const e of errores) console.error("Aviso:", e);
  if (!mapasLeidos) {
    console.error("No se pudo leer ningún mapa: se deja obras.json como estaba.");
    process.exit(1);
  }
  // La ventana dura unos días desde hoy: la acción la renueva cada día.
  const hasta = new Date(Date.parse(`${hoy}T23:59:00-03:00`) + DIAS_VIGENCIA * 86400e3);
  const hastaISO = new Date(hasta - 3 * 3600e3).toISOString().slice(0, 16) + ":00-03:00";
  for (const e of eventos) e.cortes = { desde: e.inicio, hasta: hastaISO };

  // Si no cambió nada más que la vigencia, no se reescribe salvo que falten 2 días o menos para que venza
  // (así no hay un commit por día).
  const sinVigencia = (lista) => JSON.stringify(lista.map(({ cortes, ...e }) => e));
  const venceAnterior = Date.parse(anterior.eventos?.[0]?.cortes?.hasta || 0);
  if (sinVigencia(eventos) === sinVigencia(anterior.eventos || []) && anterior.actualizado && (!eventos.length || venceAnterior - Date.now() > 2 * 86400e3)) {
    console.log(`Sin cambios (${eventos.length} obras).`);
    return;
  }
  const datos = { actualizado: hoy, fuente: FUENTES.map((f) => f.url), eventos };
  fs.writeFileSync(SALIDA, JSON.stringify(datos, null, 2) + "\n");
  console.log(`${eventos.length} obras con ${eventos.reduce((n, e) => n + e.tramos.length, 0)} tramos → ${SALIDA}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
