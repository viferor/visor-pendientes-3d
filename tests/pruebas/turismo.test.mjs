// Pruebas de la familia «turismo»: ciudad → monumentos → orden más corto → calles sin repetir
import { test, eq, near, assert, loadApp, arrancada } from '../comun.mjs';

const resp = (obj, status = 200) => ({ ok: status < 400, status, json: async () => obj, text: async () => JSON.stringify(obj), clone() { return this; } });
// Respuesta real de Wikidata para Granada (22-12-2026), recortada: id, nombre, descripción, lon, lat, wikis, tipos
const GRANADA = [
  ['Q8810', 'Granada', 'municipio y capital de la provincia de Granada, España', -3.6, 37.175, 152, 'Q2074737'],
  ['Q47476', 'Alhambra', 'conjunto palaciego en Granada', -3.58821, 37.17634, 96, 'Q16560 Q1107656'],
  ['Q238445', 'Reino nazarí de Granada', 'emirato medieval europeo (1238–1492)', -3.59, 37.1775, 66, 'Q189898'],
  ['Q525811', 'Generalife', 'monumento en Granada, declarado Patrimonio de la Humanidad de la UNESCO', -3.585278, 37.176944, 47, 'Q16560'],
  ['Q1061030', 'edicto de Granada', 'decreto que ordenaba la expulsión de los judíos de las coronas de Castilla y Aragón', -3.58821, 37.17634, 45, 'Q49848'],
  ['Q1232180', 'Universidad de Granada', 'universidad española', -3.600944, 37.184889, 38, 'Q33506 Q875538'],
  ['Q5419362', 'S.A.I. Catedral Metropolitana de la Encarnación', 'catedral católica de Granada, España', -3.59904, 37.17599, 32, 'Q56242215'],
  ['Q574565', 'Nuevo Estadio de Los Cármenes', 'estadio de fútbol en Granada, España', -3.595736, 37.152967, 30, 'Q1154710'],
  ['Q205708', 'Taifa de Granada', 'reino musulmán de Al-Ándalus (1012-1090)', -3.583333, 37.166667, 26, 'Q3024240'],
  ['Q1250132', 'Masacre de Granada de 1066', 'event on 30 December 1066, in which a mob stormed the royal palace in Granada', -3.59, 37.1769, 22, 'Q177716'],
  ['Q429192', 'Capilla Real de Granada', 'bien de interés cultural de Granada, España', -3.599036, 37.175986, 21, 'Q33506'],
  ['Q2467248', 'Capitulaciones de Granada', 'tratados entre Granada y Castilla del año 1491', -3.59, 37.1775, 20, 'Q625298'],
  ['Q14150415', 'Toma de Granada', 'conquista de la ciudad de Granada', -3.600833, 37.178056, 13, 'Q188055'],
  ['Q2452989', 'Puerta de Elvira', 'entrada a la ciudad española de Granada, bien de interés cultural en España', -3.599618, 37.182143, 13, 'Q82117'],
  ['Q2961287', 'Monasterio de la Cartuja', 'bien de interés cultural', -3.599528, 37.191923, 12, 'Q44613'],
  ['Q6594241', 'Palacio de Deportes de Granada', 'edificio, patrimonio histórico de Andalucía', -3.595281, 37.154147, 11, 'Q41176'],
  ['Q3096587', 'estación de Granada', 'estación de ferrocarril de la ciudad de Granada (España)', -3.609148, 37.184008, 11, 'Q55488'],
  ['Q954839', 'Corral del Carbón', 'edificio en Granada', -3.597976, 37.174927, 10, 'Q294422'],
  ['Q97603021', 'Baños árabes del Bañuelo', 'hammam, patrimonio histórico de Andalucía', -3.593076, 37.178449, 10, 'Q28077'],
  ['Q5428859', 'Facultad de Traducción e Interpretación', 'centro de la Universidad de Granada', -3.603611, 37.175556, 5, 'Q180958'],
  ['Q5884650', 'Granada (vino)', 'Spanish wine region', -3.600556, 37.183333, 5, 'Q2140699']
];
const wikidata = filas => resp({ results: { bindings: filas.map(([id, a, b, lon, lat, n, t]) => ({
  item: { value: 'http://www.wikidata.org/entity/' + id }, itemLabel: { value: a }, itemDescription: { value: b },
  loc: { value: `Point(${lon} ${lat})` }, n: { value: String(n) }, tipos: { value: t } })) } });
const nominatim = () => resp([
  { lat: '37.1764', lon: '-3.5991', name: 'Granada', display_name: 'Granada, Andalucía, España' },
  { lat: '37.18', lon: '-3.60', name: 'Granada', display_name: 'Granada, Comarca, España' },
  { lat: '11.93', lon: '-85.95', name: 'Granada', display_name: 'Granada, Nicaragua' }
]);
// OSRM simulado: calles en cuadrícula (primero en longitud y luego en latitud)
const puntosUrl = u => /driving\/([^?]+)/.exec(u)[1].split(';').map(p => p.split(',').map(Number));
const codo = (a, b, alReves) => [a, alReves ? [a[0], b[1]] : [b[0], a[1]], b];
const osrm = u => {
  const p = puntosUrl(u);
  if (u.includes('/table/')) return resp({ code: 'Ok', distances: p.map(a => p.map(b => (Math.abs(a[0] - b[0]) * 88700 + Math.abs(a[1] - b[1]) * 111200))) });
  if (u.includes('steps=true')) return resp({ code: 'Ok', routes: [{ legs: p.slice(1).map((b, i) => ({ steps: [{ geometry: { coordinates: codo(p[i], b) } }] })) }] });
  return resp({ code: 'Ok', routes: p.length === 2 ? [{ geometry: { coordinates: codo(p[0], p[1]) } }, { geometry: { coordinates: codo(p[0], p[1], true) } }] : [] });
};
const red = u => { u = String(u); return u.includes('nominatim') ? nominatim() : u.includes('wikidata') ? wikidata(GRANADA) : u.includes('routing.openstreetmap') ? osrm(u) : resp({}); };
const abrir = (f = red) => { const app = loadApp({ fetchImpl: f }), a = app.api(); a.TUR.espera = 0; return { app, a }; };
const azar = (n, s = 7) => { const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const p = Array.from({ length: n }, () => [r(), r()]); return p.map(a => p.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))); };

await test('TU1', 'Turismo: con datos reales de Granada se quedan los monumentos y se van reinos, estadios y facultades', async () => {
  const { a } = abrir();
  const nombres = (await a.buscarMonumentos({ lat: 37.1764, lon: -3.5991 }, 3, 5)).map(m => m.nombre);
  eq(nombres.join('|'), 'Alhambra|Generalife|S.A.I. Catedral Metropolitana de la Encarnación|Puerta de Elvira|Monasterio de la Cartuja|Corral del Carbón|Baños árabes del Bañuelo', 'monumentos');
});
await test('TU2', 'Turismo: los monumentos pegados son una sola visita', async () => {
  const { a } = abrir();
  const c = (await a.buscarMonumentos({ lat: 37.1764, lon: -3.5991 }, 3, 5)).find(m => /Catedral/.test(m.nombre));
  eq(c.junto.join(), 'Capilla Real de Granada', 'junto a la Catedral');
});
await test('TU3', 'Turismo: el orden exacto es el más corto (comprobado a fuerza bruta), circular y solo ida', () => {
  const { a } = abrir();
  const perms = l => l.length < 2 ? [l] : l.flatMap((x, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map(p => [x, ...p]));
  for (const circular of [true, false]) for (const s of [3, 11, 29]) {
    const M = azar(7, s), mejor = Math.min(...perms([0, 1, 2, 3, 4, 5, 6]).map(p => a.costeOrden(p, M, circular)));
    const o = a.ordenVisitas(M, circular);
    eq(new Set(o).size, 7, 'visita todos una vez');
    near(a.costeOrden(o, M, circular), mejor, 1e-9, 'coste');
  }
});
await test('TU4', 'Turismo: con 20 visitas el orden aproximado pasa por todas y mejora el orden de entrada', () => {
  const { a } = abrir(), M = azar(20), o = a.ordenVisitas(M, true);
  eq(new Set(o).size, 20, 'visitas distintas');
  assert(a.costeOrden(o, M, true) < 0.6 * a.costeOrden([...M.keys()], M, true), 'no mejora');
});
await test('TU5', 'Turismo: cuenta los metros repetidos en los dos sentidos', () => {
  const { a } = abrir();
  near(a.metrosRepetidos([[0, 0], [0, 0.001], [0, 0]]), 111.2, 0.5, 'ida y vuelta');
  eq(a.metrosRepetidos([[0, 0], [0, 0.001], [0.001, 0.001]]), 0, 'sin repetir');
});
await test('TU6', 'Turismo: elige la calle alternativa para no volver por la misma', async () => {
  const { a } = abrir();
  // Ida y vuelta entre dos esquinas: la ruta directa volvería a pasar por un lado ya usado
  const P = [{ lon: 0, lat: 0 }, { lon: 0.003, lat: 0.003 }, { lon: 0.003, lat: 0 }];
  const r = await a.rutaTuristica(P, 'foot', true);
  eq(r.orden.length, 3, 'visitas');
  assert(r.repetido < 1, 'repite ' + r.repetido + ' m');
});
await test('TU7', 'Turismo: de la ciudad al recorrido cargado, con monumentos en el GPX y de vuelta', async () => {
  const { app, a } = abrir();
  await arrancada(a);   // que termine de cargarse el ejemplo del arranque
  a.abrirTour();
  const ciudades = await a.buscarCiudades('Granada');
  eq(ciudades.length, 2, 'Granada (España) sin duplicar y Granada (Nicaragua)');
  a.prefs.tourN = 5;
  await a.elegirCiudad(ciudades[0]);
  eq(a.S.visitas.length, 5, 'visitas: ' + app.el('tourMsg').textContent);
  eq(app.el('tourTools').hidden, false, 'el panel sigue abierto');
  assert(/5 visitas · [\d,]+ km/.test(app.el('tourMsg').textContent), app.el('tourMsg').textContent);
  const g = a.buildGPX('x', a.S.raw.pts.map(p => ({ ...p, e: 1 })), a.S.visitas), leido = a.parseGPX(g);
  eq(leido.visitas.map(v => v.nombre).join(), a.S.visitas.map(v => v.nombre).join(), 'monumentos releídos');
  await a.loadTrack('otro', a.S.raw.pts, false);
  eq(a.S.visitas.length, 0, 'otro track no hereda los monumentos');
  eq(app.el('tourTools').hidden, true, 'y cierra el panel');
});
await test('TU8', 'Turismo: si un servicio falla se dice cuál y no se toca el track cargado', async () => {
  const { app, a } = abrir(u => /routing/.test(String(u)) ? resp({}, 503) : red(u));
  const antes = a.S.raw;
  await a.elegirCiudad({ nombre: 'Granada', lat: 37.1764, lon: -3.5991 });
  assert(/cálculo de rutas no responde/.test(app.el('tourMsg').textContent), app.el('tourMsg').textContent);
  eq(a.S.raw, antes, 'track');
  eq(app.el('tourBuscar').disabled, false, 'se puede reintentar');
});
await test('TU9', 'Turismo: cerrar el panel a mitad descarta lo que llegue después', async () => {
  const { a } = abrir();
  const p = a.elegirCiudad({ nombre: 'Granada', lat: 37.1764, lon: -3.5991 });
  a.cerrarTour(); await p;
  eq(a.S.visitas.length, 0, 'visitas');
});

// Reproduce fotograma a fotograma hasta que se pare sola
const correr = a => { a.startPlay(); for (let k = 0; a.PLAY.on && k < 5000; k++) { a.PLAY.last = -100; a.playFrame(0); } };
const paseo = async (extra) => {
  const { app, a } = abrir(extra);
  await arrancada(a);
  const pts = Array.from({ length: 101 }, (_, i) => ({ lat: 37 + (i <= 50 ? i : 100 - i) * 0.0002, lon: -3, ele: 10 }));   // va y vuelve por la misma calle
  const V = (nombre, i, id) => ({ id, nombre, lat: 37 + i * 0.0002, lon: -3.0001, desc: 'd', junto: [] });
  await a.loadTrack('Paseo', pts, false, '', [V('A', 0, 'Q1'), V('B', 50, 'Q2'), V('C', 20, 'Q3')]);
  a.PLAY.speed = 20;
  return { app, a };
};
await test('TU10', 'Turismo: las paradas respetan el orden aunque la ruta pase dos veces por el mismo sitio', async () => {
  const { a } = await paseo();
  eq(a.paradasTour().join(), '0,50,80', 'C se visita a la vuelta, no a la ida');
});
await test('TU11', 'Turismo: la reproducción se para en cada monumento, enseña su ficha y sigue', async () => {
  const { app, a } = await paseo();
  const visto = [];
  for (let k = 0; k < 4; k++) { correr(a); visto.push(app.el('visitaCard').hidden ? 'fin' : app.el('visitaNombre').textContent); }
  eq(visto.join('|'), '1. A|2. B|3. C|fin', 'paradas');
  correr(a);
  eq(app.el('visitaNombre').textContent, '1. A', 'al repetir vuelve a parar en la salida');
});
await test('TU12', 'Turismo: también para hacia atrás, y no para si se desactiva', async () => {
  const { app, a } = await paseo();
  a.PLAY.speed = -20; correr(a);
  eq(app.el('visitaNombre').textContent, '3. C', 'marcha atrás');
  a.PLAY.x = 0; a.PLAY.speed = 20; a.prefs.tourParar = false; correr(a);
  eq(app.el('visitaCard').hidden, true, 'sin paradas');
  near(a.PLAY.x, a.S.pts[100].d, 0.01, 'llega al final');
});
await test('TU14', 'Turismo: «Seguir» no vuelve a parar en el mismo sitio aunque el primer fotograma llegue con hora atrasada', async () => {
  const { app, a } = await paseo();
  correr(a); correr(a);
  eq(app.el('visitaNombre').textContent, '2. B', 'parada');
  const x = a.PLAY.x;
  a.startPlay(); a.PLAY.last = 5; a.playFrame(0); a.PLAY.last = -100; a.playFrame(0);
  assert(a.PLAY.on && a.PLAY.x > x, 'debería seguir avanzando');
  a.pausePlay();
});
await test('TU13', 'Turismo: la ficha trae el resumen y la foto de Wikipedia, y si falla lo dice y se puede reintentar', async () => {
  let cae = true;
  const wiki = u => { u = String(u);
    if (cae && u.includes('wikidata.org/w/api')) return resp({}, 500);
    if (u.includes('wikidata.org/w/api')) return resp({ entities: { Q2: { sitelinks: { eswiki: { title: 'Torre B' } } } } });
    if (u.includes('es.wikipedia.org')) return resp({ query: { pages: { 7: { extract: 'Una torre.', thumbnail: { source: 'https://upload.wikimedia.org/b.jpg' } } } } });
    return red(u); };
  const { app, a } = await paseo(wiki), pausa = () => new Promise(r => setTimeout(r, 120));
  a.abrirVisita(a.S.visitas[1], 1); await pausa();
  assert(/no responde/.test(app.el('visitaTexto').textContent), app.el('visitaTexto').textContent);
  eq(app.el('visitaSeguir').hidden, true, 'al tocar el número no hay «Seguir»');
  cae = false; app.el('visitaMas').click(); await pausa();
  eq(app.el('visitaTexto').textContent, 'Una torre.', 'texto');
  eq(app.el('visitaFoto').src, 'https://upload.wikimedia.org/b.jpg', 'foto');
  eq(app.el('visitaWiki').href, 'https://es.wikipedia.org/wiki/Torre_B', 'enlace');
  eq(a.parseGPX(a.buildGPX('x', a.S.raw.pts.map(p => ({ ...p, e: 1 })), a.S.visitas)).visitas[1].id, 'Q2', 'el GPX conserva el identificador');
});

/* Trazado por calles con Street View: calle con imagen en lon = 0; el resto, sin ella salvo fotos de particulares */
const kLon = 111320, svCalle = (u, ajenas = true) => {
  const [lat, lon] = /location=([-\d.]+),([-\d.]+)/.exec(u).slice(1).map(Number), r = +/radius=(\d+)/.exec(u)[1];
  if (ajenas && Math.abs(lon - 0.0004) < 0.00005) return resp({ status: 'OK', pano_id: 'BAR', copyright: '© Bar', location: { lat, lng: lon } });
  if (Math.abs(lon) * kLon <= r) return resp({ status: 'OK', pano_id: 'G' + lat.toFixed(4), copyright: '© Google', location: { lat, lng: 0 } });
  return resp({ status: 'ZERO_RESULTS' });
};
await test('TU15', 'Turismo: encuentra la imagen de Google aunque lo más cercano sea una foto de un particular', async () => {
  const { a } = abrir(u => /streetview/.test(String(u)) ? svCalle(String(u)) : red(u));
  const m = await a.oficialCerca(0.001, 0.0004, 90);     // a 44 m de la calle, rodeado de fotos ajenas
  assert(m && /^G/.test(m.pano), 'la de la calle: ' + JSON.stringify(m));
  near(m.dist, 46, 5, 'metros');
  eq(await a.oficialCerca(0.001, 0.01, 90), null, 'donde no hay nada, null');
  const lista = [{ lat: 0.001, lon: 0.0004 }];
  await a.buscarAccesos(lista);
  near(lista[0].acceso.lon, 0, 1e-6, 'se llega al monumento por la calle con imágenes');
});
await test('TU16', 'Turismo: el trazado pasa por la calle con Street View si el rodeo compensa', async () => {
  const P = [{ lon: 0, lat: 0 }, { lon: 0, lat: 0.004 }];
  // La ruta directa va por una calle paralela a 60 m sin imágenes; pasando por la buena se va recto por ella
  const fuera = [[0, 0], [0.00054, 0], [0.00054, 0.004], [0, 0.004]];
  const f = u => { u = String(u);
    if (/streetview/.test(u)) return svCalle(u, false);
    if (u.includes('/table/')) return osrm(u);
    if (u.includes('steps=true')) return resp({ code: 'Ok', routes: [{ legs: [{ steps: [{ geometry: { coordinates: fuera } }] }] }] });
    const p = puntosUrl(u); return resp({ code: 'Ok', routes: [{ geometry: { coordinates: p.length > 2 ? p : fuera } }] }); };
  const { a } = abrir(f), sin = await a.rutaTuristica(P, 'foot', false), con = await a.rutaTuristica(P, 'foot', false, undefined, undefined, true);
  assert(sin.coords.some(c => c[0] > 0.0005), 'sin la opción, la ruta de OSRM');
  assert(con.coords.every(c => Math.abs(c[0]) < 0.0001), 'con ella, por la calle con imágenes: ' + JSON.stringify(con.coords));
  eq(con.sinSv, 0, 'todo con imagen');
});

await test('TU17', 'Turismo: en un monumento sale primero la imagen de Google y después las de particulares; en la ruta, solo Google', async () => {
  const f = u => { u = String(u); if (!/streetview/.test(u)) return red(u);
    const [lat, lon] = /location=([-\d.]+),([-\d.]+)/.exec(u).slice(1).map(Number);
    if (Math.abs(lon + 3) < 0.00002) return resp({ status: 'OK', pano_id: 'CALLE', copyright: '© Google', location: { lat, lng: -3 } });
    return resp({ status: 'OK', pano_id: lat > 37.01 ? 'NAVE' : 'PATIO', copyright: '© Ana', location: { lat, lng: lon } }); };
  const { app, a } = await paseo(f);
  a.prefs.ovGsv = true; a.FGSV.modo = 'embed';
  const v = { ...a.S.visitas[1], lon: -3.0003 };
  await a.mostrarFotosMonumento(v, 50);
  eq(a.FOTOS.lista[0].pano, 'CALLE', 'primero Google');
  eq(a.FOTOS.lista.slice(1).map(x => x.pano).sort().join(), 'NAVE,PATIO', 'después las de particulares, sin repetir');
  assert(/data-de="Street View de particulares" data-paso="1"/.test(app.el('fotoFuentes').innerHTML), 'los ‹ › van en la pestaña de particulares');
  a.pasarFoto('Street View de particulares', 1);
  assert(/^Foto de Ana · /.test(app.el('fotoMeta').textContent), app.el('fotoMeta').textContent);
  await a.mostrarFotosTrack(50);
  eq(a.FOTOS.lista.map(x => x.pano).join(), 'CALLE', 'en la ruta no hay fotos ajenas');
});

/* Interiores: SALA1 y SALA2 son de un mismo recorrido, SUELTA no está enlazada y PLAZA es exterior */
const conInterior = async () => {
  const sitios = [['SALA1', 37.01, '© Museo'], ['SALA2', 37.01022, '© Museo'], ['SUELTA', 37.0098, '© Ana'], ['PLAZA', 37.0105, '© Google']];
  const f = u => { u = String(u); if (!/streetview/.test(u)) return red(u);
    const lat = +/location=([-\d.]+)/.exec(u)[1], r = +/radius=(\d+)/.exec(u)[1], fuera = /source=outdoor/.test(u);
    const c = sitios.filter(s => !fuera || s[0] === 'PLAZA').map(s => ({ s, d: Math.abs(s[1] - lat) * 111195 })).filter(x => x.d <= r).sort((a, b) => a.d - b.d)[0];
    return c ? resp({ status: 'OK', pano_id: c.s[0], copyright: c.s[2], location: { lat: c.s[1], lng: -3.0001 } }) : resp({ status: 'ZERO_RESULTS' }); };
  const x = await paseo(f);
  const g = { maps: { StreetViewPanorama: class {}, StreetViewService: class { async getPanorama({ pano }) { return { data: { links: /^SALA/.test(pano) ? [{ pano: 'OTRA', heading: 120 }] : [] } }; } } } };
  x.app.sandbox.google = g; x.app.sandbox.window.google = g;
  // El edificio del monumento: de 37.0095 a 37.0104
  const caja = (la0, la1) => ({ geometry: { type: 'Polygon', coordinates: [[[-3.001, la0], [-2.999, la0], [-2.999, la1], [-3.001, la1], [-3.001, la0]]] } });
  x.app.mapStub.querySourceFeatures = () => [caja(37.0095, 37.0104)]; x.a.EDIF.t = 0;
  return x;
};
await test('TU18', 'Turismo: distingue los interiores y pone primero el que se puede recorrer, una entrada por autor', async () => {
  const { a } = await conInterior();
  const l = await a.interioresDe(a.S.visitas[1]);
  eq(l.map(m => m.pano + (m.recorrido ? '+' : '')).join(), 'SALA1+,SUELTA', 'interiores');
});
await test('TU19', 'Turismo: el interior se ve dentro de la ficha, y el botón solo sale si lo hay', async () => {
  const { app, a } = await conInterior(), pausa = () => new Promise(r => setTimeout(r, 60));
  a.abrirVisita(a.S.visitas[1], 1); await pausa();
  eq(app.el('visitaVerInt').hidden, false, 'hay botón');
  eq(app.el('visitaVerInt').textContent, 'Recorrer interior', 'texto');
  app.el('visitaVerInt').click();
  eq(app.el('visitaInterior').hidden, false, 'se despliega');
  assert(/pano=SALA1&heading=120/.test(app.el('visitaIntMarco').src), app.el('visitaIntMarco').src);
  app.el('visitaIntSig').click();
  assert(/pano=SUELTA/.test(app.el('visitaIntMarco').src) && /Foto fija/.test(app.el('visitaIntTxt').textContent), 'siguiente');
  app.el('visitaMas').click();
  eq(app.el('visitaInterior').hidden, true, 'al abrir la información se cierra el interior');
  eq(app.el('visitaIntMarco').src, 'about:blank', 'y se descarga');
  a.abrirVisita({ ...a.S.visitas[2], lat: 37.0112 }, 2); await pausa();
  eq(app.el('visitaVerInt').hidden, true, 'un monumento sin interiores no lleva botón');
});

await test('TU20', 'Turismo: en un puente usa la imagen de Google aunque no la dé como exterior y haya fotos ajenas más cerca', async () => {
  // Lo que pasaba en el Ponte Vecchio: pidiendo «outdoor» no hay nada, y sin filtro lo más cercano es de un particular
  let dentro = false;
  const f = u => { u = String(u); if (!/streetview/.test(u)) return red(u);
    if (/source=outdoor/.test(u)) return resp({ status: 'ZERO_RESULTS' });
    const [lat, lon] = /location=([-\d.]+),([-\d.]+)/.exec(u).slice(1).map(Number);
    return Math.abs(lat - 37.01) < 0.00003 && Math.abs(lon + 3) < 0.00003 ? resp({ status: 'OK', pano_id: 'TURISTA', copyright: '© Ana', location: { lat, lng: lon } })
      : resp({ status: 'OK', pano_id: 'PUENTE', copyright: '© Google', location: { lat, lng: lon } }); };
  const { app, a } = await paseo(f);
  a.prefs.ovGsv = true; a.FGSV.modo = 'embed';
  await a.mostrarFotosTrack(50, { reproduccion: true });
  eq(a.FOTOS.lista[0] && a.FOTOS.lista[0].pano, 'PUENTE', 'en la reproducción');
  // La misma imagen, si cae dentro de un edificio, es un interior y no sirve para la calle
  a.SV_OFICIAL.clear(); a.EDIF.t = 0;
  app.mapStub.querySourceFeatures = () => [{ geometry: { type: 'Polygon', coordinates: [[[-3.01, 37], [-2.99, 37], [-2.99, 37.02], [-3.01, 37.02], [-3.01, 37]]] } }];
  eq((await a.panoramaDeCalle(50)).estado, 'no', 'interior de Google descartado');
  // Tocando el punto se ofrecen las de particulares en vez de decir que no hay nada
  await a.mostrarFotosTrack(50);
  assert(a.FOTOS.lista.some(x => x.pano === 'TURISTA' && x.ajena), 'las de particulares');
});
await test('TU21', 'Turismo: enEdificio distingue dentro, patio, fuera y zona sin cargar', () => {
  const { app, a } = abrir(), c = (x0, x1) => [[x0, x0], [x1, x0], [x1, x1], [x0, x1], [x0, x0]];
  app.mapStub.querySourceFeatures = () => [{ geometry: { type: 'Polygon', coordinates: [c(0, 0.001), c(0.0004, 0.0006)] } }];
  a.EDIF.t = 0;
  eq([a.enEdificio(0.0002, 0.0002), a.enEdificio(0.0005, 0.0005), a.enEdificio(0.0012, 0.0002), a.enEdificio(1, 1)].join(), 'true,false,false,', 'casos');
});

await test('LG1', 'Registro de errores: agrupa los repetidos, no guarda claves y tiene un máximo', () => {
  const { a } = abrir(); a.LOG.l.length = 0;
  a.log('error', 'red', 'https://x/api?a=1&key=SECRETO123&b=2 AIzaSyA12345678901234567890 MLY|123|abc');
  a.log('error', 'red', 'https://x/api?a=1&key=SECRETO123&b=2 AIzaSyA12345678901234567890 MLY|123|abc');
  eq(a.LOG.l.length, 1, 'agrupados'); eq(a.LOG.l[0].n, 2, 'contados');
  assert(!/SECRETO|AIza|MLY/.test(a.textoLog()) && /b=2/.test(a.textoLog()), a.textoLog());
  for (let i = 0; i < 400; i++) a.log('info', 'x', 'm' + i);
  eq(a.LOG.l.length, 300, 'máximo');
});
await test('LG2', 'Registro de errores: apunta por qué no hay imagen en un punto y los fallos de los servicios; se ve y se borra', async () => {
  const { app, a } = await paseo(u => { u = String(u); if (!/streetview/.test(u)) return red(u);
    return /source=outdoor/.test(u) ? resp({ status: 'ZERO_RESULTS' }) : resp({ status: 'OK', pano_id: 'X', copyright: '© Ana', location: { lat: 37.01, lng: -3 } }); });
  a.prefs.ovGsv = true; a.FGSV.modo = 'embed'; a.LOG.l.length = 0;
  await a.mostrarFotosTrack(50, { reproduccion: true });
  const t = a.textoLog();
  assert(/sin imagen de la calle en 37\.\d+,-3\.00000 \(km 1\.\d+\) reproduciendo · exterior a 45 m: nada×1 \| todas a 45 m: particulares×1 \| alrededor: particulares×12/.test(t), t);
  app.el('logVer').click();
  assert(/sin imagen/.test(app.el('diagTexto').textContent) && !app.el('diag').hidden, 'se ve');
  app.el('logBorrar').click();
  assert(/No hay nada registrado/.test(app.el('diagTexto').textContent), 'se borra');
});

await test('TU22', 'Turismo: rodeado de fotos de visitantes, le pide a Google solo las suyas (caso del Ponte Vecchio)', async () => {
  const { app, a } = await paseo(u => /streetview/.test(String(u)) ? resp({ status: 'OK', pano_id: 'TURISTA', copyright: '© Pipa', location: { lat: 37.01, lng: -3 } }) : red(u));
  const pedidas = []; let modo = 'puente';
  const g = { maps: { StreetViewPanorama: class {}, StreetViewSource: { GOOGLE: 'google', OUTDOOR: 'outdoor' }, StreetViewPreference: { NEAREST: 'nearest' },
    StreetViewService: class { async getPanorama(q) { pedidas.push(q.sources.join('+'));
      if (modo === 'nada' || q.sources.length === 2) throw Object.assign(new Error('x'), { code: 'ZERO_RESULTS' });
      return { data: { copyright: '© 2025 Google', imageDate: '2025-03', location: { pano: 'PUENTE', latLng: { lat: () => q.location.lat, lng: () => q.location.lng } } } }; } } } };
  app.sandbox.google = g; app.sandbox.window.google = g;
  a.prefs.ovGsv = true; a.FGSV.modo = 'embed';
  await a.mostrarFotosTrack(50, { reproduccion: true });
  eq(a.FOTOS.lista[0].pano, 'PUENTE', 'la de Google');
  eq(pedidas.join(), 'google+outdoor,google', 'primero exteriores y después todas las de Google');
  modo = 'nada'; a.LOG.l.length = 0;
  await a.mostrarFotosTrack(20);
  assert(/solo Google: nada/.test(a.textoLog()), a.textoLog());
});

await test('RP3', 'Reproductor: la cámara sigue la altitud del terreno y, en rutas turísticas, usa zoom de calle', async () => {
  const { app, a } = await paseo(), m = app.mapStub, saltos = [];
  m.queryTerrainElevation = () => 300 - m.transform.elevation;     // el terreno está a 300 m
  m.jumpTo = o => saltos.push(o);
  a.prefs.tourParar = false; a.PLAY.x = 100;
  a.startPlay(); a.PLAY.last = -100; a.playFrame(0);
  near(m.transform.elevation, 300, 0.1, 'altitud del centro');
  assert(saltos[0].zoom > 13, 'se acerca desde zoom 13: ' + saltos[0].zoom);
  a.pausePlay();
  a.S.visitas = []; saltos.length = 0;
  a.startPlay(); a.PLAY.last = -100; a.playFrame(0);
  eq(saltos[0].zoom, undefined, 'en un track normal no se toca el zoom');
  a.pausePlay();
});

await test('FV35', 'Fotos: los ‹ › de una pestaña recorren solo esa fuente, en círculo', () => {
  const { app, a } = abrir(), P = 'Street View de particulares';
  const f = (fuente, id) => ({ fuente, id, img: 'x' + id, dist: 1, ver: '' });
  a.FOTOS.lista = [f('Google Street View', 1), f(P, 2), f(P, 3), f(P, 4)]; a.FOTOS.idx = 0; a.FOTOS.ll = { lat: 37, lng: -3 };
  const pasos = [1, 1, 1, 1, -1].map(s => { a.pasarFoto(P, s); return a.FOTOS.lista[a.FOTOS.idx].id; });
  eq(pasos.join(), '2,3,4,2,4', 'orden');
  assert(/Particulares · 3\/3/.test(app.el('fotoFuentes').innerHTML), 'marca por cuál va');
});

await test('TU23', 'Turismo: el barrido encuentra decenas de fotos de particulares, no solo 12, sin mover la que se mira', async () => {
  // 49 fotos en cuadrícula de 9 m alrededor del monumento
  const M = { lat: 37.01, lon: -3 }, kx = 111320 * Math.cos(37.01 * Math.PI / 180), F = [];
  for (let x = -27; x <= 27; x += 9) for (let y = -27; y <= 27; y += 9) F.push({ id: `F${x}_${y}`, x, y });
  let n = 0;
  const f = u => { u = String(u); if (!/streetview/.test(u)) return red(u);
    n++;
    const [lat, lon] = /location=([-\d.]+),([-\d.]+)/.exec(u).slice(1).map(Number), r = +/radius=(\d+)/.exec(u)[1], x = (lon - M.lon) * kx, y = (lat - M.lat) * 110540;
    const c = F.map(p => ({ p, d: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.d - b.d)[0];
    return c.d <= r ? resp({ status: 'OK', pano_id: c.p.id, copyright: '© Ana', location: { lat: M.lat + c.p.y / 110540, lng: M.lon + c.p.x / kx } }) : resp({ status: 'ZERO_RESULTS' }); };
  const { app, a } = await paseo(f);
  a.prefs.ovGsv = true; a.FGSV.modo = 'embed';
  await a.mostrarFotosMonumento({ ...M, nombre: 'B' }, 50);
  const antes = a.FOTOS.lista.length, vista = a.FOTOS.lista[a.FOTOS.idx];
  for (let k = 0; k < 100 && !a.BARRIDO.cache.size; k++) await new Promise(r => setTimeout(r, 10));
  assert(a.FOTOS.lista.length >= 47, `${antes} al abrir y ${a.FOTOS.lista.length} de 49 tras el barrido, con ${n} consultas`);
  eq(new Set(a.FOTOS.lista.map(x => x.pano)).size, a.FOTOS.lista.length, 'sin repetir');
  eq(a.FOTOS.lista[a.FOTOS.idx], vista, 'la foto que se mira no cambia');
  assert(n < 1300, 'consultas: ' + n);
  return { detail: `${antes} al abrir, ${a.FOTOS.lista.length} de 49 al terminar, ${n} consultas` };
});
await test('FV36', 'Fotos: entre las de otras fuentes van antes las de 360°', () => {
  const { a } = abrir();
  eq([{ id: 'plana' }, { id: '360', esferica: true }, { id: 'ajena', gsv: true, ajena: true }, { id: 'google', gsv: true }].sort((x, y) => a.rangoFoto(x) - a.rangoFoto(y)).map(f => f.id).join(), 'google,ajena,360,plana', 'orden');
});

await test('RP4', 'Reproductor en montaña: ignora el relieve que falta y levanta la cámara si la ladera la tapa', () => {
  const { app, a } = abrir(), m = app.mapStub;
  a.prefs.exag = 1; m.transform.elevation = 1500; m.transform.cameraToCenterDistance = 1734;
  m.queryTerrainElevation = () => -1500;                 // tesela sin cargar: altitud 0
  eq(a.altitudTerreno(-17, 32.75, 1520), 1520, 'sin relieve manda la altitud del track');
  m.queryTerrainElevation = () => 30;
  eq(a.altitudTerreno(-17, 32.75, 1520), 1530, 'si cuadra, la del terreno');
  m.queryTerrainElevation = () => 0;                     // llano
  eq(a.inclinacionLibre(-17, 32.75, 0, 16.8, 60, 1500), 60, 'en llano no se toca');
  m.queryTerrainElevation = ([, la]) => Math.max(0, (32.75 - la) * 110540) * 1.2;   // ladera del 120 % hacia el sur, detrás de la cámara
  const p = a.inclinacionLibre(-17, 32.75, 0, 16.8, 60, 1500);
  assert(p > 20 && p < 45, 'se levanta: ' + p);
});

await test('ML1', 'Modo ligero: Street View en foto fija, se gira con los botones y cuenta las del mes', async () => {
  const { app, a } = await paseo(u => { u = String(u); if (!/streetview/.test(u)) return red(u);
    const [lat, lng] = /location=([-\d.]+),([-\d.]+)/.exec(u).slice(1).map(Number); return resp({ status: 'OK', pano_id: 'P' + lat, copyright: '© Google', location: { lat, lng } }); });
  a.prefs.svTele = 'fijas'; a.LIGERO.on = true; a.prefs.ovGsv = true; const antes = (a.gastoFijas(0), a.FIJAS.n);
  await a.mostrarFotosTrack(10);
  const v = app.el('fotoFija_0');
  assert(/maps\/api\/streetview\?size=640x480&pano=P37\.\d+&heading=0&pitch=0&fov=90/.test(v.src), v.src);
  v.onload(); near(a.FLECHA.rumbo, 0, 1, 'flecha');
  a.fgsvGirar(45);
  const v2 = app.el('fotoFija2_0'); assert(/heading=45/.test(v2.src), v2.src);
  v2.onload(); near(a.FLECHA.rumbo, 45, 1, 'la flecha gira');
  eq(a.FIJAS.n - antes, 2, 'dos fotos contadas');
  a.FIJAS.n = 5000;
  await a.mostrarFotosTrack(30);
  eq(a.FGSV.modo, 'embed', 'al llegar al tope, el visor sin coste');
});
await test('ML2', 'Modo ligero: reproduce a pocos fotogramas, con la imagen en grande y sin girar el mapa', async () => {
  const { app, a } = await paseo(), saltos = []; app.mapStub.jumpTo = o => saltos.push(o);
  a.LIGERO.on = true; a.prefs.ovGsv = true; a.prefs.tourParar = false;
  a.PLAY.x = 100; a.startPlay();
  assert(app.sandbox.document.body.classList.contains('foto-grande'), 'imagen en grande');
  saltos.length = 0;
  a.PLAY.last = 1000; a.playFrame(1016); eq(saltos.length, 0, 'se salta el fotograma');
  a.playFrame(1100); eq(saltos.length, 1, 'y pinta a los 100 ms'); eq(saltos[0].bearing, 0, 'norte arriba');
  a.pausePlay();
});
await test('CP1', 'Sin el código personal no se usa nada que Google cobre, ni en modo ligero', async () => {
  const pedidas = [], cabeza = [];
  const app = loadApp({ sinPase: true, fetchImpl: u => { u = String(u); pedidas.push(u); if (!/streetview/.test(u)) return red(u);
    const [lat, lng] = /location=([-\d.]+),([-\d.]+)/.exec(u).slice(1).map(Number); return resp({ status: 'OK', pano_id: 'P' + lat, copyright: '© Ana', location: { lat, lng } }); } });
  const a = app.api(); await arrancada(a);
  await a.loadTrack('P', Array.from({ length: 60 }, (_, i) => ({ lat: 37 + i * 0.0002, lon: -3, ele: 10 })), false, '');
  eq(a.dePago(), false, 'sin permiso');
  for (const ligero of [false, true]) {
    a.LIGERO.on = ligero; a.FGSV.modo = ''; a.prefs.ovGsv = true;
    await a.mostrarFotosTrack(ligero ? 40 : 10);
    a.fgsvMostrar({ pano: 'X' + ligero, lat: 37, lon: -3 }, 0, false);
    eq(a.FGSV.modo, 'embed', 'visor incrustado');
  }
  eq(await a.sesionMapTiles('clave12345'), null, 'sin teselas de cobertura'); eq(await a.servicioSV(), null, 'sin servicio');
  let no = false; await a.cargarMapsJs('k').catch(() => { no = true; }); assert(no, 'no carga Maps JavaScript');
  assert(!pedidas.some(u => /tile\.googleapis|api\/js|streetview\?/.test(u)), 'nada de pago: ' + pedidas.filter(u => /google/.test(u)).slice(0, 3));
  assert(!/streetview\?size/.test(app.el('fotoFija_0').src || ''), 'sin foto fija');
  a.prefs.gKey = 'propia'; eq(a.dePago(), true, 'con clave propia, cada uno paga lo suyo');
});
await test('CP2', 'El servidor solo da el pase con el código correcto', async () => {
  const { createRequire } = await import('node:module'), h = createRequire(import.meta.url)('../../api/pase.js');
  const pide = async (body, method = 'POST') => { const r = { setHeader() {}, status(c) { r.c = c; return r; }, json(j) { r.j = j; return r; } }; await h({ method, body }, r); return r; };
  const antes = process.env.CODIGO_PERSONAL;
  delete process.env.CODIGO_PERSONAL; eq((await pide({ codigo: '' })).c, 503, 'sin configurar no entra nadie');
  process.env.CODIGO_PERSONAL = 'corto'; eq((await pide({ codigo: 'corto' })).c, 503, 'demasiado corto');
  process.env.CODIGO_PERSONAL = 'un-codigo-largo';
  eq((await pide({ codigo: 'otro' })).c, 401, 'incorrecto'); eq((await pide(null)).c, 401, 'vacío'); eq((await pide({}, 'GET')).c, 405, 'GET');
  const ok = await pide({ codigo: ' un-codigo-largo ' }); eq(ok.c, 200, 'correcto');
  eq((await pide({ pase: ok.j.pase })).c, 200, 'el pase sigue valiendo');
  process.env.CODIGO_PERSONAL = 'otro-codigo-nuevo'; eq((await pide({ pase: ok.j.pase })).c, 401, 'al cambiar el código caduca');
  if (antes == null) delete process.env.CODIGO_PERSONAL; else process.env.CODIGO_PERSONAL = antes;
});

await test('ML3', 'Foto fija en la tele: dos contiguas que cubren toda la vista, con más detalle y sin pasar de 640', () => {
  const { a } = abrir();
  const R = a.repartoFijas(942, 405, true); eq(R.fotos.length, 2, 'dos fotos');
  for (const q of R.fotos) {
    assert(q.w <= 640 && q.h <= 640, q.w + 'x' + q.h);
    const mx = Math.tan(q.fov / 2 * Math.PI / 180), my = mx * q.h / q.w, g = q.g * Math.PI / 180;
    for (let x = 0; x <= 1.0001; x += 0.05) {       // cada punto del borde de su mitad cae dentro de la foto
      const X = Math.sign(q.g) * x * R.W, z = Math.cos(g) + X * Math.sin(g), px = (X * Math.cos(g) - Math.sin(g)) / z, py = R.H / z;
      assert(Math.abs(px) <= mx + 1e-9 && py <= my + 1e-9, 'hueco en x=' + x.toFixed(2));
    }
  }
  const q = R.fotos[0], antes = 320 / Math.tan(57 * Math.PI / 180);      // una sola de 640 px con 114°, como en la v71
  assert(q.w / 2 / Math.tan(q.fov / 2 * Math.PI / 180) > 2 * antes, 'más del doble de detalle');
  eq(a.repartoFijas(300, 225, false).fotos.length, 1, 'en pequeño basta una');
});
await test('DT1', 'El recuadro de km, pendiente y altitud se quita y se pone según el ajuste guardado', () => {
  const { app, a } = abrir(), chk = app.el('showLive'), cl = app.sandbox.document.body.classList;
  assert(chk.checked && !cl.contains('sin-datos'), 'de serie se ve');
  a.prefs.live = false; a.aplicarDatos();
  assert(cl.contains('sin-datos') && !chk.checked, 'se quita');
  a.prefs.live = true; a.aplicarDatos();
  assert(!cl.contains('sin-datos') && chk.checked, 'se vuelve a poner');
});

await test('MD1', 'Mando: con la imagen en grande, OK pausa y sigue y las flechas avanzan por la ruta', async () => {
  const { app, a } = await paseo(), cl = app.sandbox.document.body.classList;
  const pulsa = key => { let p = false; a.mandoTecla({ key, preventDefault() { p = true; }, stopPropagation() {} }); return p; };
  a.prefs.ovGsv = false; a.PLAY.x = 100;
  eq(pulsa('ArrowRight'), false, 'en un equipo normal no toca las teclas');
  a.LIGERO.on = true; cl.add('foto-grande');
  assert(pulsa('ArrowRight'), 'atiende la flecha'); assert(a.PLAY.x > 130, 'avanza: ' + a.PLAY.x);
  a.MANDO.t = 0; const x = a.PLAY.x; pulsa('ArrowLeft'); assert(a.PLAY.x < x, 'retrocede');
  pulsa('Enter'); eq(a.PLAY.on, true, 'OK reproduce'); pulsa('Enter'); eq(a.PLAY.on, false, 'OK pausa');
  eq(a.mandoAtras(), true, 'Atrás vuelve al mapa'); assert(!cl.contains('foto-grande'), 'sin imagen en grande');
});
await test('MD2', 'Mando: la flecha elige el botón más cercano y alineado', () => {
  const { a } = abrir(), c = (left, top) => ({ left, top, right: left + 40, bottom: top + 40 }), de = c(100, 100);
  const l = [c(160, 100), c(220, 100), c(105, 160), c(300, 150), c(40, 100)];
  eq(a.mandoElegir(de, l, 'ArrowRight'), 0, 'derecha'); eq(a.mandoElegir(de, l, 'ArrowDown'), 2, 'abajo');
  eq(a.mandoElegir(de, l, 'ArrowLeft'), 4, 'izquierda'); eq(a.mandoElegir(de, l, 'ArrowUp'), null, 'arriba no hay nada');
});

await test('BD1', 'Destinos: la lista es coherente y sin repetidos', () => {
  const { a } = abrir(), l = a.BIB.lista;
  eq(new Set(l.map(a.bibClave)).size, l.length, 'sin repetir sitio');
  const es = l.filter(c => c.region === 'España'); eq(es.length, 624, 'España'); eq(l.length, 2006, 'en total');
  const it = l.filter(c => c.region === 'Italia'); eq(it.length, 434, 'Italia'); eq(new Set(it.map(c => c.zona)).size, 20, 'regiones');
  for (const c of it) assert(c.pais === 'Italia' && c.lat > 35 && c.lat < 47.1 && c.lon > 6.6 && c.lon < 18.6, 'fuera de Italia: ' + JSON.stringify(c));
  assert(!l.some(c => ['España', 'Italia', 'Francia', 'Estados Unidos'].includes(c.pais) && c.region !== c.pais), 'sin repetir en los continentes');
  const fr = l.filter(c => c.region === 'Francia'), us = l.filter(c => c.region === 'Estados Unidos');
  eq(fr.length, 413, 'Francia'); eq(new Set(fr.map(c => c.zona)).size, 13, 'regiones'); eq(us.length, 386, 'Estados Unidos'); eq(new Set(us.map(c => c.estado)).size, 51, 'los 50 estados y Washington D. C.');
  for (const c of fr) assert(c.lat > 41.3 && c.lat < 51.2 && c.lon > -5 && c.lon < 9.7, 'fuera de Francia: ' + JSON.stringify(c));
  for (const c of us) assert(c.lat > 18.8 && c.lat < 65 && c.lon < -66.9 && c.lon > -160 && c.estado, 'fuera de EE. UU.: ' + JSON.stringify(c));
  for (const [z, x] of [['Europa', 40], ['América', 25], ['Oceanía', 8]]) assert(l.filter(c => c.region === z).length >= x, z);
  eq(l.filter(c => c.top).slice(0, 3).map(c => c.nombre).join(), 'Córdoba,Granada,Sevilla', 'orden de las imprescindibles');
  eq(new Set(es.map(c => c.zona)).size, 18, 'comunidades'); eq(new Set(es.map(c => c.nombre)).size > 620, true, 'nombres');
  for (const c of es) assert(c.zona === 'Canarias' ? c.lat > 27 && c.lat < 29.5 && c.lon < -13 : c.lat > 35 && c.lat < 43.9 && c.lon > -9.4 && c.lon < 4.4, 'fuera de España: ' + JSON.stringify(c));
  for (const c of l) assert(c.nombre && c.pais && Math.abs(c.lat) < 70 && Math.abs(c.lon) <= 180 && [0, 3, 6].includes(c.radio), JSON.stringify(c));
});
await test('BD2', 'Destinos: la primera vez crea la ruta y la siguiente la abre sin pedir nada', async () => {
  const pedidas = [], { app, a } = abrir(u => { pedidas.push(String(u)); return red(u); }); await arrancada(a);
  const c = a.BIB.lista.find(x => x.nombre === 'Granada');
  await a.bibViajar(c);
  assert(/Granada turística/.test(a.S.name) && a.S.visitas.length > 1, 'ruta creada: ' + a.S.name);
  assert(!pedidas.some(u => /nominatim/.test(u)), 'no hace falta buscar la ciudad');
  for (let i = 0; i < 40 && !a.BIB.indice.length; i++) await new Promise(r => setTimeout(r, 25));
  eq(a.BIB.indice.length, 1, 'guardada');
  const n = a.S.visitas.map(v => v.id).join(), pts = a.S.pts.length; pedidas.length = 0;
  await a.loadTrack('Otro', [{ lat: 37, lon: -3, ele: 1 }, { lat: 37.01, lon: -3, ele: 1 }], false, '');
  await a.bibViajar(c);
  eq(a.S.visitas.map(v => v.id).join(), n, 'mismos monumentos'); eq(a.S.pts.length, pts, 'misma ruta');
  assert(!pedidas.some(u => /wikidata|routing/.test(u)), 'sin volver a calcular');
  await a.bibBorrar(a.bibClave(c)); eq(a.BIB.indice.length, 0, 'se puede quitar');
});

await test('BD3', 'Destinos: en un pueblo con pocos monumentos se buscan también los que no tienen artículo', async () => {
  const minimos = [], { a } = abrir(u => { u = decodeURIComponent(String(u)); const m = /\?n>=(\d)/.exec(u); if (m) { minimos.push(+m[1]); return wikidata(+m[1] ? GRANADA.slice(1, 3) : GRANADA); } return red(u); });
  const l = await a.buscarMonumentos({ lat: 37.1764, lon: -3.5991 }, 3, 12);
  eq(minimos.join(), '4,1,0', 'baja el listón'); assert(l.length >= 5, 'más monumentos: ' + l.length);
});

await test('BD4', 'Destinos: desde una ruta abierta se vuelve a la biblioteca, en la misma región', async () => {
  const { app, a } = abrir(); await arrancada(a);
  eq(app.el('playerDestinos').hidden, true, 'sin ruta turística no sale');
  a.BIB.tab = 'España'; a.BIB.zona = 'Andalucía';
  await a.bibViajar(a.BIB.lista.find(x => x.nombre === 'Granada'));
  eq(app.el('playerDestinos').hidden, false, 'botón en el reproductor');
  for (const id of ['playerDestinos', 'tourDestinos']) {
    app.el('biblio').hidden = true; app.el(id).click(); await new Promise(r => setTimeout(r, 30));
    eq(app.el('biblio').hidden, false, id + ' abre la biblioteca');
  }
  eq(a.BIB.zona, 'Andalucía', 'recuerda la comunidad');
});

await test('ML4', 'Modo ligero: un solo visor 3D y, si el equipo no puede, fotos fijas y se recuerda', async () => {
  const { app, a } = await paseo(); a.LIGERO.on = true;
  eq(a.usaFijas(), false, 'de entrada, visor 3D');
  let creados = 0; class SV { constructor() { creados++; } addListener() { return {}; } setPano() {} setPov() {} setZoom() {} getPov() { return { heading: 0, pitch: 0 }; } getZoom() { return 1; } getStatus() { return 'OK'; } }
  app.sandbox.google = { maps: { StreetViewPanorama: SV, event: { removeListener() {} } } };
  a.fgsvCrearVisores(); eq(creados, 1, 'un visor'); eq(a.FGSV.modo, 'js', 'modo');
  a.fgsvAFijas('prueba'); eq(a.FGSV.modo, 'fijo', 'pasa a fotos fijas'); eq(a.usaFijas(), true, 'y lo recuerda');
  a.prefs.svTele = 'visor'; eq(a.usaFijas(), false, 'si lo elige el usuario, manda él');
});

const val = (v, extra = {}) => ({ rank: 'normal', mainsnak: { datavalue: { value: v } }, ...extra });
const ERMITA = { Q50: { sitelinks: {}, claims: { P31: [val({ id: 'Q1' })], P571: [val({ time: '+1600-00-00T00:00:00Z', precision: 7 })], P1435: [val({ id: 'Q2' })], P131: [val({ id: 'Q3' })],
  P149: [val({ id: 'Q4' }, { rank: 'deprecated' })], P856: [val('javascript:alert(1)')], P18: [val('Ermita vieja.jpg')] } } };
const NOMBRES = { Q1: { labels: { es: { value: 'ermita' } } }, Q2: { labels: { es: { value: 'Bien de Interés Cultural' } } }, Q3: { labels: { es: { value: 'Zuheros' } }, sitelinks: { eswiki: { title: 'Zuheros' } } }, Q4: { labels: { es: { value: 'MAL' } } } };
const fuentes = ({ busca = [], articulos = {}, osm = [] }) => u => { u = decodeURIComponent(String(u));
  if (u.includes('wikidata.org/w/api')) return resp({ entities: u.includes('props=sitelinks|claims') ? ERMITA : NOMBRES });
  if (u.includes('overpass')) return resp({ elements: osm });
  if (u.includes('list=search')) return resp({ query: { search: busca.map(title => ({ title })) } });
  if (u.includes('es.wikipedia.org')) return resp({ query: { pages: { 1: { extract: articulos[u.split('titles=')[1]] || '' } } } });
  return red(u); };
const ERM = { id: 'Q50', nombre: 'Ermita de la Virgen de Rute', lat: 37.5, lon: -4.3 };
await test('IN1', 'Ficha sin artículo: datos de Wikidata, horario de OpenStreetMap y lo que cuenta el artículo del pueblo', async () => {
  const { app, a } = abrir(fuentes({ busca: ['Ermita de la Virgen de Rute (Lucena)', 'Zuheros'],
    articulos: { 'Ermita de la Virgen de Rute (Lucena)': 'La ermita de la Virgen de Rute es una ermita de Lucena, en la provincia de Córdoba, muy conocida en la comarca.',
      Zuheros: 'Zuheros es un municipio de Córdoba.\n== Historia ==\nFue villa.\n=== Ermita de la Virgen de Rute ===\nSe levantó en el siglo XVI junto al camino y conserva una portada de piedra muy sencilla.' },
    osm: [{ tags: { name: 'Bar Ermita', opening_hours: '24/7' } }, { tags: { wikidata: 'Q50', opening_hours: 'Sa-Su 10:00-14:00; PH off', website: 'https://zuheros.es' } }] }));
  const i = await a.infoMonumento(ERM); const d = () => Object.fromEntries(i.datos);
  eq(d()['Tipo'], 'ermita', 'tipo'); eq(d()['Época'], 'siglo XVI', 'época'); eq(d()['Protección'], 'Bien de Interés Cultural', 'protección'); eq(d()['Estilo'], undefined, 'lo descartado no sale');
  eq(i.web, '', 'un enlace peligroso no se usa'); assert(/Special:FilePath\/Ermita_vieja\.jpg/.test(i.foto), i.foto);
  await i.mas;
  eq(d()['Horario'], 'sá-do 10:00-14:00 · festivos cerrado', 'horario'); eq(i.web, 'https://zuheros.es', 'web');
  eq(i.extra.rotulo, 'En el artículo «Zuheros»', 'el de Zuheros, no el de Lucena'); assert(/portada de piedra/.test(i.extra.texto), i.extra.texto);
  a.abrirVisita({ ...ERM, desc: '', junto: [] }, 0); await new Promise(r => setTimeout(r, 80));
  assert(!app.el('visitaDatos').hidden && !app.el('visitaExtra').hidden && !app.el('visitaBuscar').hidden, 'la ficha lo enseña');
});
await test('IN2', 'Ficha sin artículo ni menciones: cuenta algo del pueblo; y si falla todo lo demás, quedan los datos', async () => {
  const { a } = abrir(fuentes({ articulos: { Zuheros: 'Zuheros es un municipio de la provincia de Córdoba.' } }));
  const i = await a.infoMonumento(ERM); await i.mas; eq(i.extra.rotulo, 'Sobre Zuheros', 'pueblo');
  const f = fuentes({}), { app, a: b } = abrir(u => /overpass|wikipedia/.test(String(u)) ? resp({}, 500) : f(u));
  b.abrirVisita({ ...ERM, desc: '', junto: [] }, 0); await new Promise(r => setTimeout(r, 120));
  assert(/datos registrados/.test(app.el('visitaTexto').textContent), app.el('visitaTexto').textContent); eq(app.el('visitaDatos').hidden, false, 'con datos');
});
await test('IN3', 'Fechas y horarios se escriben en español', () => {
  const { a } = abrir(), f = (time, precision) => a.wdFecha({ time, precision });
  eq(f('+1248-05-01T00:00:00Z', 11), '1248', 'año'); eq(f('-0050-00-00T00:00:00Z', 9), '50 a. C.', 'a. C.'); eq(f('+1550-00-00T00:00:00Z', 8), 'década de 1550', 'década'); eq(f('+1801-00-00T00:00:00Z', 7), 'siglo XIX', 'siglo');
  eq(a.horarioOsm('24/7'), 'Siempre abierto', 'siempre');
});
