// Pruebas de la familia «fotos»: fotos a pie de camino (Panoramax, Mapillary) y enlace a Street View
import { test, eq, near, assert, loadApp, arrancada } from '../comun.mjs';

// Respuestas simuladas: dos fotos de Panoramax (a ~10 m y ~200 m) y una de Mapillary (a ~25 m)
const P0 = { lat: 37.9, lng: -4.78 };
const desplaza = (m, rumbo) => {
  const r = rumbo * Math.PI / 180;
  return [P0.lng + m * Math.sin(r) / (111320 * Math.cos(P0.lat * Math.PI / 180)), P0.lat + m * Math.cos(r) / 111320];
};
const resp = (obj, status = 200) => ({ ok: status < 400, status, json: async () => obj, text: async () => JSON.stringify(obj), clone() { return this; } });
const panoOK = () => resp({ features: [
  { id: 'cerca', geometry: { coordinates: desplaza(10, 90) }, properties: { datetime: '2025-05-01T10:00:00Z', 'view:azimuth': 90 },
    assets: { sd: { href: 'https://api.panoramax.xyz/api/pictures/cerca/sd.jpg' } } },
  { id: 'lejos', geometry: { coordinates: desplaza(200, 0) }, properties: {}, assets: { thumb: { href: 'https://x/lejos.jpg' } } }
] });
const mlyOK = () => resp({ data: [
  { id: '123', thumb_1024_url: 'https://mly/123.jpg', captured_at: 1700000000000, compass_angle: 270, geometry: { coordinates: desplaza(25, 180) } }
] });

await test('FV1', 'Fotos: une Panoramax y Mapillary, descarta las lejanas y ordena por distancia', async () => {
  const pedidas = [];
  const app = loadApp({ fetchImpl: u => { const s = String(u); pedidas.push(s); return /panoramax/.test(s) ? panoOK() : mlyOK(); } });
  const a = app.api();
  Object.assign(a.prefs, { ovPano: true, ovMly: true, mlyToken: 'MLY|prueba' });
  const { lista, fallos } = await a.fotosCerca(P0, 50);
  eq(fallos.length, 0, 'sin fallos');
  eq(lista.map(f => f.id).join(','), 'cerca,123', 'la de 200 m se descarta y quedan por distancia');
  near(lista[0].dist, 10, 1.5, 'distancia de la más cercana');
  assert(lista[0].ver.includes('pic=cerca'), 'enlace al visor de Panoramax');
  assert(lista[1].ver.includes('pKey=123'), 'enlace al visor de Mapillary');
  assert(pedidas.some(u => /panoramax\.xyz\/api\/search\?bbox=/.test(u)), 'Panoramax se consulta por caja (STAC)');
  assert(pedidas.some(u => /graph\.mapillary\.com\/images\?access_token=MLY%7Cprueba/.test(u)), 'Mapillary lleva el token codificado');
  return { detail: lista.map(f => `${f.fuente} ${Math.round(f.dist)} m`).join(' · ') };
});

await test('FV2', 'Fotos: si una fuente falla se usan las demás y se informa del fallo', async () => {
  const app = loadApp({ fetchImpl: u => /panoramax/.test(String(u)) ? panoOK() : resp({}, 401) });
  const a = app.api();
  Object.assign(a.prefs, { ovPano: true, ovMly: true, mlyToken: 'malo' });
  const { lista, fallos } = await a.fotosCerca(P0, 50);
  eq(lista.length, 1, 'queda la foto de Panoramax');
  assert(/token de Mapillary no es válido/.test(fallos[0]), 'el fallo explica el problema del token: ' + fallos[0]);
});

await test('FV3', 'Fotos: Mapillary sin token no se consulta y sin capas activas no se busca nada', async () => {
  const pedidas = [];
  const app = loadApp({ fetchImpl: u => { pedidas.push(String(u)); return resp({ features: [] }); } });
  const a = app.api();
  Object.assign(a.prefs, { ovPano: false, ovMly: true, mlyToken: '' });
  eq(a.fotosActivas(), false, 'Mapillary sin token no cuenta como activa');
  await a.mostrarFotos(P0, 0);
  assert(!pedidas.some(u => /mapillary|panoramax\.xyz\/api\/search/.test(u)), 'no se ha pedido ninguna foto');
});

await test('FV4', 'Street View: enlace en el punto con el rumbo normalizado entre 0 y 359', async () => {
  const a = loadApp().api();
  eq(a.enlaceStreetView(37.9, -4.78, -90), 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=37.900000,-4.780000&heading=270', 'rumbo negativo');
  eq(a.enlaceStreetView(37.9, -4.78, 725), 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=37.900000,-4.780000&heading=5', 'rumbo de más de una vuelta');
  eq(a.enlaceStreetView(37.9, -4.78), 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=37.900000,-4.780000', 'sin rumbo');
});

await test('FV5', 'Ficha de fotos: sin resultados avisa y deja el enlace a Street View; una respuesta vieja no pisa a la nueva', async () => {
  let soltarVieja;
  const vieja = new Promise(r => { soltarVieja = r; });
  let n = 0;
  const app = loadApp({ fetchImpl: () => (++n === 1 ? vieja : resp({ features: [] })) });
  const a = app.api();
  a.prefs.ovPano = true;
  const p1 = a.mostrarFotos(P0, 45);               // primera petición: se queda colgada
  const p2 = a.mostrarFotos({ lat: 38, lng: -4 }, 10); // segunda: sin fotos
  await p2;
  soltarVieja(panoOK());
  await p1;
  eq(app.el('fotoCard').hidden, false, 'la ficha se ve');
  eq(app.el('fotoVacia').hidden, false, 'se avisa de que no hay fotos');
  eq(a.FOTOS.lista.length, 0, 'la respuesta vieja (con fotos) no se ha aplicado');
  assert(String(app.el('fotoSV').href).includes('viewpoint=38.000000,-4.000000&heading=10'), 'Street View apunta al punto nuevo: ' + app.el('fotoSV').href);
});

// Street View de Google (como en Cuídate)
const gsvOK = () => resp({ status: 'OK', pano_id: 'PANO1', location: { lat: P0.lat + 0.0001, lng: P0.lng }, date: '2023-05' });

await test('FV6', 'Street View de Google: la panorámica va la primera, con la clave de Cuídate por defecto', async () => {
  const pedidas = [];
  const app = loadApp({ fetchImpl: u => { const s = String(u); pedidas.push(s); return /streetview\/metadata/.test(s) ? gsvOK() : panoOK(); } });
  const a = app.api();
  Object.assign(a.prefs, { ovGsv: true, ovPano: true, gKey: '' });
  eq(a.fotosActivas(), true, 'Street View solo ya cuenta como activa');
  const { lista } = await a.fotosCerca(P0, 50);
  eq(lista[0].fuente, 'Google Street View', 'Google primero aunque Panoramax esté más cerca');
  eq(lista[0].pano, 'PANO1', 'lleva el id de la panorámica');
  assert(pedidas.some(u => u.includes('key=' + encodeURIComponent(a.GKEY_CUIDATE))), 'usa la clave de Cuídate');
  const url = a.urlEmbedStreetView(lista[0], -90);
  assert(url.startsWith('https://www.google.com/maps/embed/v1/streetview?key=') && url.includes('&pano=PANO1') && url.includes('&heading=270'), url);
  a.prefs.gKey = ' MIA ';
  eq(a.claveGoogle(), 'MIA', 'la clave propia manda');
});

await test('FV7', 'Street View de Google: sin imágenes no hay ficha de Google; clave rechazada se explica', async () => {
  let r = resp({ status: 'ZERO_RESULTS' });
  const app = loadApp({ fetchImpl: () => r });
  const a = app.api();
  Object.assign(a.prefs, { ovGsv: true, ovPano: false });
  eq((await a.fotosCerca(P0, 50)).lista.length, 0, 'ZERO_RESULTS → sin fotos');
  r = resp({ status: 'REQUEST_DENIED', error_message: 'API key not authorized' });
  const { fallos } = await a.fotosCerca(P0, 50);
  assert(/visor-pendientes-3d\.vercel\.app/.test(fallos[0]), 'dice qué web añadir a la clave: ' + fallos[0]);
});

await test('FV8', 'Street View en la ruta: muestras cada 150 m y tramos verde/rojo con su resumen', async () => {
  const a = loadApp().api();
  const pts = [];
  for (let i = 0; i <= 100; i++) pts.push({ d: i * 30, lat: P0.lat + i * 0.00027, lon: P0.lng });   // 3 km
  const M = a.muestrasStreetView(pts);
  eq(M.length, 21, '3000 m / 150 m + 1 muestras');
  M.forEach((m, i) => { m.ok = !(i >= 8 && i <= 11); });             // hueco de ~600 m sin imágenes
  const t = a.tramosStreetView(pts, M);
  eq(t.huecos, 1, 'un tramo sin imágenes');
  eq(t.pct, Math.round(17 / 21 * 100), 'porcentaje con imágenes');
  eq(t.geojson.features.map(f => f.properties.color).join(','), '#30d158,#ff3b30,#30d158', 'verde, rojo, verde');
  // Los tramos se tocan: el final de uno es el principio del siguiente
  const f = t.geojson.features;
  eq(JSON.stringify(f[0].geometry.coordinates.at(-1)), JSON.stringify(f[1].geometry.coordinates[0]), 'sin hueco entre tramos');
  // Ruta muy larga: como mucho ~300 consultas
  const largo = [{ d: 0, lat: 0, lon: 0 }, { d: 200000, lat: 1, lon: 0 }];
  assert(a.muestrasStreetView(largo).length <= 302, 'tope de muestras en rutas largas');
});

await test('FV9', 'Street View a pantalla completa: el siguiente punto depende de la velocidad y no repite sitio', async () => {
  const a = loadApp().api();
  eq(a.svfObjetivo(1000, 10, 1, null, 1.5, 5000), 1015, 'a 10 m/s y 1,5 s de carga pide 15 m por delante');
  eq(a.svfObjetivo(1000, 800, 1, 900, 1.5, 5000), 2200, 'a 120x salta lo que se avanza mientras carga');
  eq(a.svfObjetivo(1000, 2, 1, 1000, 1.5, 5000), null, 'despacio: espera a estar 12 m más allá de la última');
  eq(a.svfObjetivo(1000, 10, -1, null, 1.5, 5000), 985, 'marcha atrás pide hacia atrás');
  eq(a.svfObjetivo(200, 10, 1, 3000, 1.5, 5000), 215, 'tras saltar atrás con la barra, sigue desde el punto nuevo');
  eq(a.svfObjetivo(4990, 50, 1, null, 1.5, 5000), 5000, 'no pasa del final');
});

// Google Maps simulado: visores de Street View que guardan lo que se les pide
function googleFalso() {
  const visores = [];
  class SVP {
    constructor(el, o) { this.el = el; this.o = o; this.ev = {}; this.pov = { heading: 0, pitch: 0 }; this.zoom = 1; visores.push(this); }
    addListener(t, cb) { (this.ev[t] = this.ev[t] || []).push(cb); return { t, cb, v: this }; }
    fire(t) { for (const cb of (this.ev[t] || []).slice()) cb(); }
    setPano(p) { this.pano = p; setTimeout(() => this.fire('status_changed'), 5); }
    setPosition(p) { this.pos = p; setTimeout(() => this.fire('status_changed'), 5); }
    getStatus() { return 'OK'; }
    setPov(p) { this.pov = p; this.fire('pov_changed'); }
    getPov() { return this.pov; }
    setZoom(z) { this.zoom = z; this.fire('zoom_changed'); }
    getZoom() { return this.zoom; }
  }
  return { visores, maps: { StreetViewPanorama: SVP, event: { removeListener(l) { const a = l.v.ev[l.t]; a.splice(a.indexOf(l.cb), 1); } } } };
}
function appConTrack(fetchImpl, conGoogle = true) {
  const app = loadApp({ fetchImpl });
  const g = conGoogle ? googleFalso() : null;
  if (g) { app.sandbox.google = g; app.sandbox.window.google = g; }
  const a = app.api();
  a.S.pts = [];
  for (let i = 0; i <= 50; i++) a.S.pts.push({ d: i * 20, lat: P0.lat + i * 0.00018, lon: P0.lng, e: 100 });   // hacia el norte
  a.S.sel = 10;
  return { app, a, g };
}
const espera = ms => new Promise(r => setTimeout(r, ms * 4));
let nPano = 0;
const metaOK = () => resp({ status: 'OK', pano_id: 'P' + (++nPano), location: { lat: P0.lat, lng: P0.lng } });

await test('FV10', 'Street View a pantalla completa: abre con el visor de Google, salta lo que no tiene imágenes y se cierra limpio', async () => {
  let st = 'OK';
  const { app, a, g } = appConTrack(() => st === 'OK' ? metaOK() : resp({ status: st }));
  await a.svfAbrir();
  eq(app.el('svFull').hidden, false, 'se ve a pantalla completa');
  eq(a.SVF.modo, 'js', 'usa el visor de Maps JavaScript API');
  eq(g.visores.length, 2, 'dos visores (el de delante y el que carga la siguiente)');
  await espera(1400);
  assert(g.visores.some(v => /^P/.test(v.pano || '')), 'carga la panorámica del punto');
  st = 'ZERO_RESULTS';
  a.svfIr(30);
  await espera(30);
  eq(app.el('svfBadge').textContent, 'Sin Street View en este tramo', 'avisa del tramo sin imágenes');
  a.svfCerrar();
  eq(app.el('svFull').hidden, true, 'se cierra');
  eq(a.SVF.on, false, 'y deja de pedir imágenes');
});

await test('FV11', 'Street View a pantalla completa: el giro y el zoom hechos con el dedo se mantienen en las imágenes siguientes', async () => {
  const { a, g } = appConTrack(metaOK);
  a.prefs.svOff = 0; a.prefs.svPit = 0; a.prefs.svZoom = 1;
  await a.svfAbrir();
  await espera(1400);
  const frente = g.visores[a.SVF.frente];
  a.SVF.ignorarHasta = 0;
  // El usuario mira 60° a la derecha, un poco hacia abajo, y acerca
  frente.pov = { heading: a.SVF.rumbo[a.SVF.frente] + 60, pitch: -10 }; frente.fire('pov_changed');
  frente.zoom = 2; frente.fire('zoom_changed');
  eq(a.prefs.svOff, 60, 'se guarda el giro respecto a la ruta');
  eq(a.prefs.svPit, -10, 'y la inclinación');
  eq(a.prefs.svZoom, 2, 'y el zoom');
  // Siguiente imagen
  a.svfIr(40);
  await espera(1400);
  const nueva = g.visores[a.SVF.frente];
  assert(nueva !== frente, 'la imagen nueva está en el otro visor');
  near(nueva.pov.heading, (a.SVF.rumbo[a.SVF.frente] + 60) % 360, 0.5, 'la nueva mira igual de girada');
  eq(nueva.pov.pitch, -10, 'con la misma inclinación');
  eq(nueva.zoom, 2, 'y el mismo zoom');
  a.svfCerrar();
});

await test('FV12', 'Street View a pantalla completa: si el visor de Google no carga, usa el incrustado con la vista guardada', async () => {
  const { app, a } = appConTrack(metaOK, false);
  a.prefs.svOff = -30; a.prefs.svPit = 5; a.prefs.svZoom = 2;
  await a.svfAbrir();
  eq(a.SVF.modo, 'embed', 'pasa al Street View incrustado');
  eq(app.el('svfGiros').hidden, false, 'con los botones de giro y zoom');
  await espera(30);
  const fr = app.el('svfA').children.concat(app.el('svfB').children).find(n => /embed\/v1\/streetview/.test(n.src || ''));
  assert(fr, 'hay un visor incrustado cargando');
  fr.onload && fr.onload();
  assert(/&pitch=5&fov=45/.test(fr.src), 'lleva la inclinación y el zoom guardados: ' + fr.src);
  a.svfCerrar();
});

await test('RP1', 'Reproductor: la × lo oculta (y pausa) y se vuelve a mostrar desde Ajustes', async () => {
  const app = loadApp();
  const a = app.api();
  a.S.pts = [{ d: 0, lat: P0.lat, lon: P0.lng, e: 1 }, { d: 100, lat: P0.lat + 0.001, lon: P0.lng, e: 2 }];
  a.prefs.player = true; a.showPlayer();
  eq(app.el('player').hidden, false, 'visible con track');
  app.el('playerCerrar').click();
  eq(app.el('player').hidden, true, 'la × lo oculta');
  eq(a.prefs.player, false, 'y se recuerda');
  eq(app.el('showPlayerChk').checked, false, 'la casilla de Ajustes queda desmarcada');
  app.el('showPlayerChk').checked = true;
  for (const cb of app.el('showPlayerChk')._ev.change) cb({ target: app.el('showPlayerChk') });
  eq(app.el('player').hidden, false, 'desde Ajustes vuelve a verse');
});

await test('FV13', 'Street View a pantalla completa: ‹ › pasan a la imagen anterior o siguiente, paran la reproducción y mueven el punto', async () => {
  // Panorámicas cada 40 m a lo largo del track (latitud → número de panorámica)
  const { app, a, g } = appConTrack(u => {
    const lat = Number(/location=([-\d.]+)/.exec(String(u))[1]);
    return resp({ status: 'OK', pano_id: 'Q' + Math.floor((lat - P0.lat) / 0.00036), location: { lat, lng: P0.lng } });
  });
  await a.svfAbrir();
  await espera(1400);
  const antes = a.SVF.pano, dAntes = a.SVF.dFrente;
  a.PLAY.on = true;
  await a.svfManual(1);
  await espera(1400);
  eq(a.PLAY.on, false, 'la reproducción se para');
  assert(a.SVF.pano !== antes, `otra panorámica (${antes} → ${a.SVF.pano})`);
  assert(a.SVF.dFrente > dAntes && a.SVF.dFrente - dAntes <= 48, `la siguiente, no una lejana (${dAntes} → ${a.SVF.dFrente} m)`);
  near(a.S.pts[a.S.sel].d, a.SVF.dFrente, 20, 'el punto de la reproducción pasa a esa imagen');
  const sig = a.SVF.pano;
  await a.svfManual(-1);
  await espera(1400);
  assert(a.SVF.pano !== sig && a.SVF.dFrente < dAntes + 48, 'y ‹ vuelve hacia atrás: ' + a.SVF.pano);
  a.svfCerrar();
});

await test('RP2', 'Perfil: tocarlo durante la reproducción salta a ese punto sin pararla', async () => {
  const { a } = appConTrack(metaOK);
  a.PLAY.on = true; a.PLAY.x = 0;
  const antes = a.PLAY.x;
  try { a.selectAt(400, false); } catch (e) {}
  eq(a.PLAY.on, true, 'sigue reproduciendo');
  assert(a.PLAY.x !== antes || a.S.sel != null, 'la posición pasa al punto tocado');
  a.PLAY.on = false;
});

await test('FV14', 'Toque en el mapa: lejos del track enseña la imagen de ese punto; cerca, marca el track', async () => {
  // Google devuelve la panorámica en el mismo punto que se le pregunta
  const { app, a } = appConTrack(u => { const [la, lo] = /location=([-\d.]+),([-\d.]+)/.exec(String(u)).slice(1).map(Number); return resp({ status: 'OK', pano_id: 'X', location: { lat: la, lng: lo } }); });
  // Proyección simple: 1 px = 1 m aprox. alrededor de P0
  const m = app.mapStub;
  m.project = ([lon, lat]) => ({ x: (lon - P0.lng) * 88000, y: -(lat - P0.lat) * 111000 });
  m.unproject = ([x, y]) => ({ lng: P0.lng + x / 88000, lat: P0.lat - y / 111000 });
  m.getLayer = () => null;   // la capa del track aún no pintada: se mide con el punto más cercano
  eq(a.tocaTrack([10, -200]), true, 'a 10 px del track cuenta como tocar el track');
  eq(a.tocaTrack([300, -200]), false, 'a 300 px es otro punto del mapa');
  // Lejos del track con Street View activo: se busca la imagen de ese punto
  a.prefs.ovGsv = true;
  const ll = m.unproject([300, -200]);
  await a.mostrarFotos(ll, 0);
  eq(a.FOTOS.ll.lng, ll.lng, 'la ficha es del punto tocado, no del track');
  eq(a.FOTOS.lista[0].fuente, 'Google Street View', 'con la panorámica de Google');
});

await test('FV15', 'Ficha de fotos: con varias fuentes salen botones para elegir y llevan a la primera de cada una', async () => {
  const app = loadApp({ fetchImpl: u => { const s = String(u); return /streetview\/metadata/.test(s) ? gsvOK() : /panoramax/.test(s) ? panoOK() : mlyOK(); } });
  const a = app.api();
  Object.assign(a.prefs, { ovGsv: true, ovPano: true, ovMly: true, mlyToken: 'MLY|x' });
  await a.mostrarFotos(P0, NaN);
  const html = app.el('fotoFuentes').innerHTML;
  eq(app.el('fotoFuentes').hidden, false, 'se ven los botones');
  assert(/Google · 1/.test(html) && /Panoramax · 1/.test(html) && /Mapillary · 1/.test(html), html);
  a.FOTOS.idx = a.FOTOS.lista.findIndex(f => f.fuente === 'Mapillary'); a.pintarFoto();
  assert(/data-fuente="Mapillary" class="on"/.test(app.el('fotoFuentes').innerHTML), 'marca la fuente que se ve');
});

await test('AJ1', 'Copia de ajustes: guarda token y clave, y al leerla rechaza archivos que no son suyos', async () => {
  const a = loadApp().api();
  Object.assign(a.prefs, { mlyToken: 'MLY|abc', gKey: 'MIA', ovGsv: true, exag: 2 });
  const copia = JSON.parse(JSON.stringify(a.copiaAjustes()));
  eq(copia.app, 'pendientes3d-ajustes', 'identifica la app');
  const leidas = a.leerCopiaAjustes(JSON.stringify(copia));
  eq(leidas.mlyToken, 'MLY|abc', 'token de Mapillary');
  eq(leidas.gKey, 'MIA', 'clave de Google');
  eq(leidas.exag, 2, 'y el resto de ajustes');
  let msg = '';
  try { a.leerCopiaAjustes('{"app":"otra","prefs":{}}'); } catch (e) { msg = e.message; }
  assert(/no es una copia de ajustes de Pendientes 3D/.test(msg), msg);
  try { a.leerCopiaAjustes('no es json'); } catch (e) { msg = e.message; }
  assert(/no es una copia de ajustes válida/.test(msg), msg);
});

await test('FV16', 'Visor de fotos: ⇄ pone la imagen a pantalla completa y el mapa en recuadro, y vuelve; el tamaño se recuerda', async () => {
  const app = loadApp({ fetchImpl: () => gsvOK() });
  const a = app.api();
  a.prefs.ovGsv = true;
  await a.mostrarFotos(P0, 0);
  let redim = 0; app.mapStub.resize = () => { redim++; };
  app.el('fotoInvertir').click();
  const body = app.sandbox.document.body;
  eq(body.classList.contains('foto-grande'), true, 'imagen grande');
  eq(app.el('fotoInvertir').getAttribute('aria-pressed'), 'true', 'el botón queda marcado');
  await new Promise(r => setTimeout(r, 10));
  assert(redim > 0, 'se avisa al mapa de su nuevo tamaño');
  app.el('fotoInvertir').click();
  eq(body.classList.contains('foto-grande'), false, 'vuelve el mapa a pantalla completa');
  app.el('fotoInvertir').click();
  app.el('fotoCerrar').click();
  eq(body.classList.contains('foto-grande'), false, 'al cerrar la ficha también vuelve');
  a.prefs.fotoTam = { w: 420, h: 260 }; a.aplicarTamFoto();
  eq(app.el('fotoCard').style.width, '420px', 'ancho guardado');
  eq(app.el('fotoCard').classList.contains('con-tam'), true, 'alto propio en lugar de 4:3');
});

await test('FV17', 'Visor de fotos: el asa ✥ lo mueve y la posición se guarda', async () => {
  const app = loadApp();
  const a = app.api();
  const grip = app.el('fotoGrip');
  const ev = (x, y) => ({ clientX: x, clientY: y, pointerId: 1, preventDefault() {}, stopPropagation() {} });
  for (const cb of grip._ev.pointerdown) cb(ev(10, 10));
  for (const cb of grip._ev.pointermove) cb(ev(410, 210));
  for (const cb of grip._ev.pointerup) cb(ev(410, 210));
  assert(a.prefs.layout.foto, 'se guarda la posición del visor');
  near(a.prefs.layout.foto.x * 1280, 400, 2, 'se ha movido a la derecha');
});

await test('FV18', 'Vista invertida: las asas mueven y redimensionan el recuadro del mapa, no la imagen grande', async () => {
  const app = loadApp({ fetchImpl: () => gsvOK() });
  const a = app.api();
  a.prefs.ovGsv = true;
  await a.mostrarFotos(P0, 0);
  a.fotoGrande(true);
  const mapa = app.el('map');
  const grip = mapa.children.find(n => n.id === 'mapaGrip'), tam = mapa.children.find(n => n.id === 'mapaTam');
  assert(grip && tam, 'el recuadro del mapa tiene sus dos asas');
  const ev = (x, y) => ({ clientX: x, clientY: y, pointerId: 1, preventDefault() {}, stopPropagation() {} });
  const arrastra = (b, x0, y0, x1, y1) => { for (const cb of b._ev.pointerdown) cb(ev(x0, y0)); for (const cb of b._ev.pointermove) cb(ev(x1, y1)); for (const cb of b._ev.pointerup) cb(ev(x1, y1)); };
  arrastra(tam, 0, 0, 100, 50);
  eq(mapa.style.width, '900px', 'más ancho (800 px del simulador + 100)');
  eq(mapa.style.height, '220px', 'más alto (170 + 50)');
  await new Promise(r => setTimeout(r, 400));
  arrastra(grip, 0, 0, 200, 100);
  eq(mapa.style.left, '200px', 'movido a la derecha');
  eq(mapa.style.top, '100px', 'y hacia abajo');
  eq(a.prefs.layout.foto, undefined, 'la imagen grande no se ha movido');
  a.fotoGrande(false);
  eq(mapa.style.width, '', 'al volver, el mapa ocupa toda la pantalla');
  a.fotoGrande(true);
  eq(mapa.style.width, '900px', 'y al invertir otra vez recuerda el recuadro');
});

/* Street View en la ficha con dos visores */
const dosVisores = async () => {
  const app = loadApp({ fetchImpl: u => /streetview\/metadata/.test(String(u)) ? resp({ status: 'OK', pano_id: 'p' + /location=([\d.-]+)/.exec(String(u))[1],
    location: { lat: +/location=([\d.-]+)/.exec(String(u))[1], lng: +/location=[\d.-]+,([\d.-]+)/.exec(String(u))[1] } }) : resp({}) }), a = app.api();
  a.FGSV.asentar = 5; a.FGSV.tope = 300; a.FGSV.modo = 'embed';
  Object.assign(a.prefs, { ovGsv: true });
  return { app, a, v: [app.el('fotoGsv'), app.el('fotoGsv2')], espera: ms => new Promise(r => setTimeout(r, ms)) };
};
await test('FV30', 'Ficha de Street View: la imagen anterior sigue hasta que la nueva ha cargado', async () => {
  const { a, v, espera } = await dosVisores();
  await a.mostrarFotos({ lat: 37, lng: -3 }, 0);
  assert(!v[0].classList.contains('frente'), 'la primera no se enseña en blanco');
  v[0].onload(); await espera(15);
  assert(v[0].classList.contains('frente'), 'primera visible');
  const url = v[0].src;
  await a.mostrarFotos({ lat: 37.001, lng: -3 }, 0);
  assert(v[0].classList.contains('frente') && v[0].src === url && !v[1].classList.contains('frente'), 'se mantiene la anterior');
  assert(/p37\.001/.test(v[1].src), 'la nueva carga detrás');
  v[1].onload(); await espera(15);
  assert(v[1].classList.contains('frente') && !v[0].classList.contains('frente'), 'cambio');
});
await test('FV31', 'Ficha de Street View: en la reproducción se pide por delante, y al pausar se descarta', async () => {
  const { a, v, espera } = await dosVisores();
  await arrancada(a);
  await a.loadTrack('R', Array.from({ length: 200 }, (_, i) => ({ lat: 37 + i * 0.0001, lon: -3, ele: 1 })), false);
  a.PLAY.speed = 6; a.FGSV.lat = 2;
  near(a.S.pts[a.idxAdelantado(10)].d - a.S.pts[10].d, 6 * 20 / 3.6 * 2, 12, 'metros por delante');
  a.PLAY.speed = -6; assert(a.idxAdelantado(100) < 100, 'marcha atrás'); a.PLAY.speed = 6;
  await a.mostrarFotosTrack(10, { reproduccion: true });
  assert(a.FGSV.busy, 'cargando');
  a.pausePlay(); v[0].onload && v[0].onload(); await espera(15);
  assert(!v[0].classList.contains('frente') && !v[1].classList.contains('frente'), 'descartada');
});

await test('FV32', 'Street View en la ruta: descarta las fotos de particulares (interiores) y usa la de la calle más próxima', async () => {
  const lat0 = 37.001;
  const { a } = appConTrack(u => {
    const lat = Number(/location=([-\d.]+)/.exec(String(u))[1]), bar = Math.abs(lat - lat0) < 0.0001;
    return resp({ status: 'OK', pano_id: bar ? 'BAR' : 'CALLE', copyright: bar ? '© Bar Pepe' : '© Google', location: { lat, lng: -3 } });
  });
  a.S.pts = Array.from({ length: 21 }, (_, i) => ({ lat: 37 + i * 0.0001, lon: -3, e: 1, d: i * 11.12 }));
  Object.assign(a.prefs, { ovGsv: true });
  await a.mostrarFotosTrack(10);
  eq(a.FOTOS.lista[0].pano, 'CALLE', 'en la ruta');
  const soloBar = appConTrack(() => resp({ status: 'OK', pano_id: 'BAR', copyright: '© Bar Pepe', location: { lat: lat0, lng: -3 } })).a;
  soloBar.S.pts = a.S.pts; soloBar.prefs.ovGsv = true;
  await soloBar.mostrarFotosTrack(10, { reproduccion: true });
  eq(soloBar.FOTOS.lista.length, 0, 'si solo hay interiores, ninguna en la reproducción');
  await soloBar.mostrarFotos({ lat: lat0, lng: -3 }, 0);
  eq(soloBar.FOTOS.lista.length, 1, 'tocando un punto suelto del mapa sí se enseña');
});
await test('FV33', 'Street View en la ruta: mira por la calle que sigue la ruta, también tras una esquina y marcha atrás', async () => {
  const { a } = appConTrack(metaOK);
  // 100 m al norte, esquina, 100 m al este (un punto cada 20 m)
  const kx = 111195 * Math.cos(37 * Math.PI / 180), P = [];
  for (let i = 0; i <= 5; i++) P.push([0, i * 20]);
  for (let i = 1; i <= 5; i++) P.push([i * 20, 100]);
  a.S.pts = P.map(([x, y], i) => ({ lat: 37 + y / 111195, lon: -3 + x / kx, e: 1, d: i * 20 }));
  const cerca = (r, b, m) => near(Math.abs(((r - b + 540) % 360) - 180), 0, 3, m);
  cerca(a.rumboCalle(2, 1), 0, 'norte antes de la esquina');
  cerca(a.rumboCalle(6, 1), 90, 'este después');
  cerca(a.rumboCalle(8, -1), 270, 'marcha atrás: oeste');
  cerca(a.rumboCalle(10, 1), 90, 'en el final');
  cerca(a.rumboCalle(4, 1, { lat: a.S.pts[6].lat, lon: a.S.pts[6].lon }), 90, 'la foto está pasada la esquina: manda su sitio');
});

await test('FV34', 'Flecha en el mapa: sigue el giro de la imagen con el dedo, lo mantiene al avanzar y se quita con la ficha', async () => {
  const { app, a, g } = appConTrack(u => { const [la, lo] = /location=([-\d.]+),([-\d.]+)/.exec(String(u)).slice(1).map(Number); return resp({ status: 'OK', pano_id: 'N' + la, copyright: '© Google', location: { lat: la, lng: lo } }); });
  const pts = a.S.pts.map(p => ({ lat: p.lat, lon: p.lon, ele: 100 })); a.S.pts = null; await arrancada(a); await a.loadTrack('Norte', pts, false);   // cuando ya ha cargado el ejemplo del arranque
  a.prefs.ovGsv = true; a.FGSV.asentarJs = 5;
  await a.mostrarFotosTrack(10); await espera(40);
  eq(g.visores.length, 2, 'dos visores');
  near(a.FLECHA.rumbo, 0, 1, 'mira al norte, como la ruta');
  const v = g.visores[a.FGSV.frente];
  v.setPov({ heading: 70, pitch: 0 });
  near(a.FLECHA.rumbo, 70, 0.1, 'gira con la imagen');
  await a.mostrarFotosTrack(20, { reproduccion: true }); await espera(40);
  assert(g.visores[a.FGSV.frente] !== v, 'otro visor');
  near(a.FLECHA.rumbo, 70, 1, 'mantiene el giro en la siguiente');
  await a.mostrarFotosTrack(30); await espera(40);
  near(a.FLECHA.rumbo, 0, 1, 'al tocar otro punto vuelve a mirar por la ruta');
  eq(g.visores.length, 2, 'no crea más visores');
  app.el('fotoCerrar').click();
  eq(a.FLECHA.rumbo, null, 'sin ficha no hay flecha');
});

await test('WM1', 'Wikimedia: pinta los puntos de la zona, no repite la consulta y al tocar uno abre esa foto con autor y licencia', async () => {
  let n = 0;
  const G = [{ pageid: 5, title: 'File:Pico Ruivo.jpg', lat: 32.76, lon: -16.94, dist: 5 }, { pageid: 6, title: 'File:Vereda_do_Areeiro 360.jpg', lat: 32.7601, lon: -16.94, dist: 12 }, { pageid: 7, title: 'File:Mapa.svg', lat: 32.76, lon: -16.94, dist: 1 }];
  const app = loadApp({ fetchImpl: u => { u = String(u); if (!/commons\.wikimedia/.test(u)) return resp({});
    if (/list=geosearch/.test(u)) { n++; return resp({ query: { geosearch: G } }); }
    return resp({ query: { pages: Object.fromEntries(G.slice(0, 2).map(g => [g.pageid, { imageinfo: [{ thumburl: `https://upload/${g.pageid}.jpg`, descriptionurl: 'https://commons/x', extmetadata: { Artist: { value: 'Ana' }, LicenseShortName: { value: 'CC BY-SA 4.0' }, DateTimeOriginal: { value: '2021-05-02 10:00:00' } } }] }])) } }); } }), a = app.api();
  await arrancada(a);
  a.prefs.ovWm = true; await a.applyFotoLayers(); await espera(20);
  eq(a.WM.pts.size, 2, 'puntos (el SVG no es una foto)');
  const antes = n; await a.cargarPuntosWm();
  eq(n, antes, 'la zona ya cargada no se vuelve a pedir');
  app.mapStub.addLayer({ id: 'wm-pt' }); app.mapStub.project = () => ({ x: 100, y: 100 });
  app.mapStub.querySourceFeatures = () => [{ geometry: { coordinates: [-16.94, 32.7601] }, properties: { id: 6 } }];
  n = 0;
  eq(a.tocarPuntoWm([100, 100]), true, 'toque en un punto'); await espera(20);
  eq(n, 0, 'tocar no vuelve a buscar en Wikimedia');
  eq(a.FOTOS.lista[a.FOTOS.idx].id, 6, 'abre la tocada');
  const m = app.el('fotoMeta').textContent;
  assert(/^Vereda do Areeiro 360 · Ana · CC BY-SA 4\.0 · /.test(m), m);
  app.mapStub.querySourceFeatures = () => [];
  eq(a.tocarPuntoWm([100, 100]), false, 'fuera de los puntos sigue el toque normal');
});

await test('WM2', 'Wikimedia: al tocar el número de un grupo se abre en abanico para elegir; si no caben, se acerca hasta que se parte', async () => {
  const app = loadApp({ fetchImpl: () => resp({ query: { pages: {} } }) }), a = app.api(), m = app.mapStub;
  await arrancada(a);
  a.prefs.ovWm = true; m.addLayer({ id: 'wm-pt' }); m.project = () => ({ x: 100, y: 100 });
  const hojas = n => Array.from({ length: n }, (_, i) => ({ geometry: { coordinates: [-3, 37] }, properties: { id: i, t: 'f' + i } }));
  m.getSource = () => ({ getClusterLeaves: async (id, n) => hojas(Math.min(n, 9)), getClusterExpansionZoom: async () => 15, setData() {} });
  const grupo = n => { m.querySourceFeatures = () => [{ geometry: { coordinates: [-3, 37] }, properties: { cluster_id: 1, point_count: n } }]; };
  grupo(9); m._easeTo = [];
  eq(a.tocarPuntoWm([100, 100]), true, 'toque'); await espera(20);
  assert(a.ABANICO.m, 'abierto');
  m.querySourceFeatures = () => [];
  eq(a.tocarPuntoWm([5, 5]), true, 'tocar fuera solo cierra'); eq(a.ABANICO.m, null, 'cerrado');
  grupo(200); m._easeTo = []; a.tocarPuntoWm([100, 100]); await espera(20);
  near(m._easeTo[0].zoom, 15.3, 0.01, 'se acerca a donde se parte');
  const h = a.huecosAbanico(36);
  eq(h.length, 36, 'sitios');
  assert(h.every((p, i) => h.every((q, k) => k === i || Math.hypot(p[0] - q[0], p[1] - q[1]) >= 44)), 'sin pisarse');
  assert(Math.max(...h.map(p => Math.abs(p[0]))) < 170, 'cabe en un móvil');
});

await test('WM3', 'Wikimedia: si el buscador está saturado, los puntos se reintentan solos; y no se tocan los que tapa el monte', async () => {
  let n = 0;
  const app = loadApp({ fetchImpl: u => /geosearch/.test(String(u)) ? (n++, resp({ error: { info: 'Search is currently too busy' } })) : resp({}) }), a = app.api(), m = app.mapStub;
  await arrancada(a);
  a.prefs.ovWm = true; a.LOG.l.length = 0; a.WM.espera = 1; await a.cargarPuntosWm();
  assert(n >= 3 && a.WM.fallos >= 1 && /too busy/.test(a.textoLog()), a.textoLog());
  a.prefs.ovWm = false;
  m.transform.elevation = 0; m.transform.getCameraPosition = () => ({ lngLat: { lng: 0, lat: 0 }, altitude: 500 });
  m.queryTerrainElevation = ([, la]) => 0;
  eq(a.tapadoPorTerreno([0, 0.01]), false, 'llano');
  m.queryTerrainElevation = ([, la]) => Math.abs(la - 0.005) < 0.001 ? 900 : 0;
  eq(a.tapadoPorTerreno([0, 0.01]), true, 'con un monte en medio');
});

await test('FV37', 'Fotos: no espera a la fuente más lenta, descansa de la que falla y no cambia la foto que se mira', async () => {
  let pano = 0, soltar;
  const lenta = new Promise(r => { soltar = r; });
  const app = loadApp({ fetchImpl: u => { u = String(u); if (/panoramax/.test(u)) { pano++; return resp({}, 500); } if (/mapillary/.test(u)) return lenta.then(mlyOK); return /streetview\/metadata/.test(u) ? gsvOK() : resp({}); } });
  const a = app.api(); await arrancada(a);
  Object.assign(a.prefs, { ovGsv: true, ovPano: true, ovMly: true, mlyToken: 'MLY|x' }); a.FGSV.modo = 'embed';
  const p = a.mostrarFotos(P0, NaN); await espera(10);
  eq(a.FOTOS.lista[0] && a.FOTOS.lista[0].fuente, 'Google Street View', 'la de Google sale sin esperar a Mapillary');
  const vista = a.FOTOS.lista[a.FOTOS.idx];
  soltar(); await p;
  assert(a.FOTOS.lista.some(f => f.fuente === 'Mapillary'), 'la lenta se añade después');
  eq(a.FOTOS.lista[a.FOTOS.idx], vista, 'sin cambiar la que se mira');
  const antes = pano; await a.mostrarFotos(P0, NaN);
  eq(pano, antes, 'Panoramax, que falló, descansa un minuto');
});
await test('WM4', 'Wikimedia: la foto tocada se enseña al momento, aunque la API no conteste', async () => {
  const app = loadApp({ fetchImpl: () => new Promise(() => {}) }), a = app.api(); await arrancada(a).catch(() => {});
  a.prefs.ovWm = true;
  a.WM.pts.set(9, { geometry: { coordinates: [-17, 32.7] }, properties: { id: 9, t: 'Pico', titulo: 'Pico Ruivo.jpg' } });
  a.mostrarFotos({ lng: -17, lat: 32.7 }, 0, { elegida: 9 });
  eq(a.FOTOS.lista[0].id, 9, 'ya está en la ficha');
  assert(/FilePath\/Pico_Ruivo\.jpg\?width=960/.test(a.FOTOS.lista[0].img), a.FOTOS.lista[0].img);
  assert(/^Pico/.test(app.el('fotoMeta').textContent), app.el('fotoMeta').textContent);
});

await test('FV38', 'Street View: en ventanas muy anchas abre el campo de visión para no quedar ampliado', () => {
  const a = loadApp().api(), v = (w, h) => a.ajusteZoomSv({ clientWidth: w, clientHeight: h });
  eq(v(384, 800), 0, 'móvil'); eq(v(400, 300), 0, 'ficha');
  // Alto visible con Google: el ángulo horizontal es 180/2^zoom
  const alto = (w, h) => { const H = 180 / Math.pow(2, 1 + v(w, h)); return 2 * Math.atan(Math.tan(H / 2 * Math.PI / 180) * h / w) * 180 / Math.PI; };
  near(alto(3440, 1300), alto(1500, 1000), 0.5, 'a lo alto se ve lo mismo que en una pantalla normal');
});
await test('LG3', 'Registro: se guarda como archivo de texto con nombre y fecha', async () => {
  const a = loadApp().api(); a.log('error', 'x', 'prueba');
  const f = a.archivoLog();
  assert(/^pendientes3d-registro-\d{4}-\d\d-\d\d-\d\d-\d\d\.txt$/.test(f.name), f.name);
});

await test('PS1', 'Paseo: con la reproducción parada, tocar la calle lleva a otra panorámica y se puede volver a la ruta; en marcha no', async () => {
  const { app, a, g } = appConTrack(u => { if (!/location=/.test(String(u))) return resp({}, 404); const [la, lo] = /location=([-\d.]+),([-\d.]+)/.exec(String(u)).slice(1).map(Number); return resp({ status: 'OK', pano_id: 'R' + la.toFixed(5), location: { lat: la, lng: lo } }); });
  await arrancada(a); a.S.sel = 10;       // con el track de ejemplo que carga al arrancar
  a.prefs.ovGsv = true; a.FGSV.asentarJs = 5;
  // El visor simulado, con lo que hace falta para andar
  const P = g.maps.StreetViewPanorama.prototype;
  P.setOptions = function (o) { Object.assign(this.o, o); };
  P.getPano = function () { return this.pano; };
  P.getPosition = function () { return { lat: () => this.la, lng: () => this.lo }; };
  await a.mostrarFotosTrack(10);
  await espera(500);
  const v = g.visores.find(x => x.pano), origen = v.pano;
  assert(origen, 'se ve la panorámica de la ruta');
  eq(v.o.clickToGo, true, 'parada: se puede tocar para ir'); eq(v.o.linksControl, true, 'y salen las flechas');
  eq(app.el('fotoVolver').hidden, true, 'sin haber andado no hay botón de volver');
  const andar = () => { v.pano = 'OTRA'; v.la = a.S.pts[10].lat + 0.00018; v.lo = a.S.pts[10].lon; v.fire('pano_changed'); v.fire('position_changed'); };
  andar(); await espera(50);
  eq(app.el('fotoVolver').hidden, false, 'aparece «A la ruta»');
  assert(/paseando a 20 m/.test(app.el('fotoMeta').textContent), app.el('fotoMeta').textContent);
  assert(app.el('fotoSV').href.includes(v.la.toFixed(6)), 'el enlace a Google Maps es el del sitio nuevo');
  eq(a.S.sel, 10, 'el punto de la ruta no se mueve');
  app.el('fotoVolver').click();
  await espera(500);
  assert(g.visores.some(x => x !== v && x.pano === origen), 'vuelve a la panorámica de la ruta');
  eq(app.el('fotoVolver').hidden, true, 'y el botón se va');
  a.startPlay();
  assert(g.visores.every(x => x.o.clickToGo === false && x.o.linksControl === false), 'reproduciendo no se puede andar');
  a.pausePlay();
  assert(g.visores.every(x => x.o.clickToGo === true), 'al parar, sí');
});
