// Pruebas de la familia «fotos»: fotos a pie de camino (Panoramax, Mapillary) y enlace a Street View
import { test, eq, near, assert, loadApp } from '../comun.mjs';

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
