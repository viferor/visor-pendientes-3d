# Visor de Pendientes 3D

PWA y app Android para ver tracks GPX en 3D sobre imagen satélite, con el trazo coloreado según el
% de pendiente y el número de la pendiente escrito sobre la línea. También permite dibujar rutas a
mano (siguiendo carreteras, pistas o senderos, o en línea recta), consultar la cartografía oficial de
un punto y guardar el mapa de una ruta para usarla sin cobertura.

## Funciones

### Track y pendientes

- Carga de archivos `.gpx` con el botón, arrastrando el archivo al mapa, o abriéndolo desde el sistema
  (PWA en escritorio y selector de archivos en Android).
- Mapa satélite (Esri) con relieve 3D (Terrain Tiles de AWS) y exageración vertical ajustable (1 a 3).
- Trazo y perfil coloreados por pendiente, en tramos automáticos o fijos de **10 m a 1 km**.
- Etiquetas con el **% de pendiente** sobre la línea, y flechas de dirección con los kilómetros.
- Altitud tomada del **GPX** o del **modelo de terreno**, con la fuente siempre indicada.
- Estadísticas: distancia, desnivel + y −, altitud máxima y mínima y pendiente máxima.
- Sensores del GPX cuando existen: pulso, cadencia, potencia y temperatura.
- Perfil de altitud opcional, con opacidad ajustable y sincronizado con el punto marcado en el mapa.
- **Reproductor** tipo vuelo: velocidad real del track (1x = a la velocidad a la que se hizo), hasta
  60x y marcha atrás, con seguimiento de la vista y panel de datos del momento.
- Pantalla completa, modo «Mover controles» para recolocar los paneles, y transparencia regulable.

### Dibujo de rutas

- Puntos tocando el mapa, arrastrar para moverlos, tocarlos para borrarlos, deshacer y cerrar circuito.
- Modos de cálculo: **carretera** (OSRM bike), **pistas** (BRouter trekking), **senderos**
  (BRouter hiking-mountain) y **recta**, con respaldo automático a OSRM si BRouter no responde.
- Dibujo a mano alzada arrastrando el dedo (con dos dedos se mueve el mapa).
- Exportación a GPX y uso de la hoja de compartir del móvil.

### Lo que Google puede cobrar, solo para el propietario

- Fotos fijas, visores 3D (Maps JavaScript) y teselas de cobertura piden un código personal (Ajustes → Código personal), una
  vez por equipo. Sin él se usan los metadatos y el visor incrustado, gratis. Quien ponga su propia clave paga lo suyo.
- El código está en Vercel, variable `CODIGO_PERSONAL` (10 caracteres o más; tras ponerla hay que volver a publicar), y lo
  comprueba `api/pase.js`. Al cambiarlo caducan los equipos activados, como mucho en un día.
- No protege la clave de Google, visible en la página: el tope de gasto se pone en Google Cloud (Cuotas).

### Ficha de los monumentos

Wikipedia (en español o en otra lengua) → datos de Wikidata (tipo, época, autor, estilo, protección…) → OpenStreetMap (horario,
teléfono, web) → si no hay artículo, los párrafos que lo nombran en el artículo de su pueblo y, si no, la introducción del pueblo.

### Destinos del mundo

- Botón «Destinos del mundo»: 2.006 destinos por regiones, con apartado propio para España (624), Italia (434), Francia (413) y Estados Unidos (386), buscador y «Sorpréndeme». Es una selección propia, sin puntuaciones.
- Al elegir una se crea la ruta con las opciones de «Ruta turística» (la primera vez hace falta conexión) y queda guardada
  en el equipo, hasta 80; desde entonces se abre al instante. También se guardan las creadas con el buscador.

### Mando a distancia (tele)

- En teles y en modo ligero, las flechas eligen botón, OK lo pulsa y Atrás deshace un paso; cuando no queda nada que cerrar, sale.
- Con la imagen en grande: OK pausa o sigue, ◀ ▶ avanzan 200 m (60 m en pausa), ▲ ▼ van a los botones. Con el mapa en
  grande y sin botón elegido, las flechas lo mueven.
- Lo que hace falta es que el navegador entregue las teclas a la página; los que dibujan un puntero propio se las quedan.

### Modo ligero (TV box)

- Ajustes → Rendimiento: automático, completo o ligero. En automático se activa en televisores y TV box, con 2 GB de
  memoria o menos, o si el equipo pierde WebGL dos veces en diez minutos.
- Mapa plano sin relieve, edificios 3D ni capas de cobertura, con 40 teselas en memoria en vez de 1.500; reproducción a
  unos 10 fotogramas por segundo y con la imagen en grande.
- Street View con un solo visor 3D reutilizado (Google cobra por visor creado) y, al reproducir, a pantalla completa. Si el
  equipo pierde la aceleración gráfica o tres imágenes seguidas tardan más de 5 s, pasa solo a fotos fijas. Ajustes → Imagen.
- Street View en foto fija, dos contiguas por vista en pantallas apaisadas porque Google no da más de 640×640 (Street View
  Static API, 10.000 al mes gratis): tope de 5.000 al mes por equipo y después el
  visor incrustado, sin coste.

### Fotos de la zona (Wikimedia Commons)

- Capa de puntos naranjas con las fotos libres que tienen coordenadas (cumbres, miradores, senderos, monumentos), sin
  clave ni coste. Se piden al mover el mapa, desde zoom 10, hasta 10 km alrededor y 500 por consulta; juntas se agrupan,
  y al tocar el número se abren en abanico con miniaturas (hasta 36; si son más, el mapa se acerca hasta que se separan).
- Tocar un punto abre su foto con título, autor y licencia. No se mezclan con Street View durante la reproducción.

### Ruta turística

- Se escribe una ciudad (Nominatim) y se crea un recorrido, a pie o en bici, por sus monumentos más conocidos:
  los elementos de Wikidata cercanos al centro, ordenados por el número de wikis que hablan de ellos y filtrados
  por tipo y descripción. Los que están a menos de 80 m se agrupan en una sola visita.
- Orden de visita: el más corto con distancias reales por calles (matriz de OSRM). Es exacto hasta 16 visitas
  (Held-Karp) y aproximado con más (2-opt y recolocación desde varios comienzos).
- Calles repetidas: en los trayectos que pisan calles ya usadas se piden alternativas y se elige la que menos
  suma contando dos veces los metros repetidos (máximo 8 consultas, 14 con Street View, una por segundo).
- Al reproducir, se para en cada monumento (se puede desactivar), acerca la cámara y abre su ficha: foto, resumen
  de Wikipedia, Street View mirando hacia él y «Seguir». La ficha también se abre tocando su número en el mapa.
- Con «Ir por calles con Street View» se llega a cada monumento por la calle con imagen de Google más cercana (hasta
  90 m), no por su punto central, y los metros sin imagen cuentan doble al elegir entre calles alternativas.
- En los monumentos, con Street View activado, detrás de la imagen de Google se ven con ‹ › las fotos esféricas de
  particulares a menos de 80 m, interiores incluidos, con el nombre de su autor. Sin tope: un barrido por cuadrícula las
  va añadiendo mientras se mira la ficha. En las demás fuentes van antes las de 360°.
- «Recorrer interior» aparece en la ficha de los monumentos con panorámicas de interior enlazadas en Street View y las
  abre dentro de ella (visor incrustado, sin coste). Si solo hay fotos sueltas, el botón es «Fotos del interior».
- La reproducción de una ruta turística se acerca a zoom de calle si el mapa está demasiado lejos (o pegado al suelo).
- Se pueden quitar y añadir monumentos y recalcular. El GPX lleva los monumentos como waypoints.

### Capas cartográficas

- Satélite, híbrido (carreteras y nombres) y CyclOSM, con CyclOSM sobre el satélite y opacidad regulable.
- Pistas, sendas, nombres y cimas de OpenStreetMap (capa vectorial de OpenFreeMap).
- Sendas y caminos (CyclOSM lite).
- Rutas MTB señalizadas y rutas de senderismo GR, PR y SL (Waymarked Trails).
- **Parcelas del Catastro**, con opacidad y consulta al tocar el mapa.
- **Vías pecuarias** y **montes públicos de Andalucía** (REDIAM, Junta de Andalucía).
- Ficha conjunta al tocar el mapa: reúne Catastro, vías pecuarias y montes en una sola consulta visual,
  con un enlace para ver ese punto en Google Street View.
- **Street View de Google** (como en Cuídate): calles con imágenes en azul (Map Tiles API), la ruta rodeada
  de verde donde hay Street View y de rojo donde no (se comprueba cada 150 m, con el % del recorrido), y la
  panorámica de Google en la ficha al tocar el track o el perfil, mirando hacia donde va la ruta.
- **Street View a pantalla completa** (botón 📷 del reproductor): la zona del mapa pasa a ser Street View y las
  imágenes cambian solas según el punto y la velocidad de la reproducción, fundiéndose una con otra.
  Usa el visor de Maps JavaScript API: el giro, la inclinación y el zoom que elijas con el dedo se mantienen
  en las imágenes siguientes (⬆ De frente lo deshace). Si ese visor no carga, usa el incrustado con ↶ ↷ − ＋.
  ‹ › pasan a mano a la imagen anterior o siguiente del track (paran la reproducción y llevan el punto allí).
- Tocar o arrastrar el perfil durante la reproducción salta a ese punto y sigue reproduciendo.
- Con Street View o fotos activados, tocar el mapa lejos del track (a más de 30 px) enseña la imagen de ese
  punto (Street View primero, mirando hacia donde mira el mapa) con un punto azul; cerca del track, marca el track.
- Ficha de fotos: con imágenes de varias fuentes en el punto, botones Google / Particulares / Panoramax / Mapillary para elegir,
  cada uno con sus ‹ › si tiene varias.
  Se mueve con el asa ✥ y se le cambia el tamaño con el asa ⤢ (doble toque en cada una: lo deshace) y ⇄ pone la imagen a pantalla completa con el
  mapa en un recuadro (tocando el recuadro se elige otro punto); en esa vista ✥ y ⤡ mueven y redimensionan el recuadro del mapa.
- Ajustes → Registro de errores: los últimos 300 errores y avisos (red, mapa, visor de Google, por qué no se encontró
  imagen en un punto), guardados en el dispositivo y sin claves, para verlos, guardarlos o compartirlos en .txt o borrarlos.
- Ajustes → Copia de seguridad de los ajustes: guarda y restaura un .json con todas las preferencias (incluidos
  el token de Mapillary y la clave de Google) para otro dispositivo o tras reinstalar.
- **Fotos a pie de camino**: cobertura de **Panoramax** (azul, sin clave) y **Mapillary** (verde, con un
  token de cliente gratuito que pone el usuario). Al tocar el track o el perfil, una ficha movible
  muestra la foto más cercana (prefiere las que miran en el sentido de la marcha), permite pasar a las
  siguientes, ampliarla en su visor y abrir **Street View** en ese punto mirando al rumbo de la ruta.
  Durante la reproducción la foto se actualiza como mucho cada 3 s y cada 60 m. La de Street View usa dos visores
  de Maps JavaScript API, creados una vez y reutilizados (Google cobra por visor creado; si no cargan, el incrustado): la siguiente se pide con antelación (lo que tarda en cargar a esa velocidad) y se carga por detrás,
  y se cambia cuando ya tiene imagen, sin pasar por blanco ni negro.
  Una flecha en el punto del mapa señala hacia dónde se mira, también al girar la imagen con el dedo.
  Con la reproducción parada se puede pasear como en Google Maps: tocar un punto de la calle o una flecha lleva
  hasta allí (el mapa lo sigue); «↩ A la ruta» o ▶ vuelven al recorrido. También en Street View a pantalla completa.
  En la ruta se usan las panorámicas de Google («© Google»), también las que no tiene clasificadas como exteriores
  (puentes, calles peatonales), y no las esféricas de particulares ni las que caen dentro de un edificio del mapa. Donde las de particulares
  tapan a la de Google se le piden solo las suyas (StreetViewService, `sources: GOOGLE`); miran hacia donde sigue la ruta en esa misma calle (25 m por delante).

### Sin cobertura

- La app se instala como PWA y abre sin conexión con las zonas ya visitadas.
- **Guardar mapa de esta ruta**: descarga el mapa elegido, las capas activas y el relieve en un pasillo
  alrededor de la ruta, en una caché aparte que **no se recorta** con el uso normal.
- Antes de descargar se muestra el tamaño estimado y el desglose por capas; al terminar, lo que se ha
  guardado de verdad. La lista de zonas guardadas permite abrirlas, ver ese desglose y borrarlas
  (solo se borran las teselas que no usa otra zona guardada).
- El **cálculo de rutas necesita conexión**: OSRM y BRouter son servicios externos.

## Estructura

```
index.html             la app completa (interfaz, mapa, cálculo y cachés)
manifest.webmanifest   datos de instalación de la PWA
sw.js                  service worker: caché de la app, de las teselas visitadas,
                       de las tipografías y de los mapas guardados a propósito
offline.html           pantalla que muestra la app Android si no hay conexión al abrir
lib/                   MapLibre GL JS 4.7.1
icons/                 iconos de la app
tests/                 pruebas automatizadas (ver más abajo)
scripts/copy-www.mjs   copia la web a www/ para empaquetarla con Capacitor
scripts/compilar-apk.bat  compila y firma el APK en Windows
android/               proyecto Android (Capacitor 8): manifiesto, recursos y firma
.github/workflows/android.yml  ejecuta las pruebas y comprueba que el APK compila
vercel.json            cabeceras de caché y rewrites de los servicios cartográficos
package.json           dependencias de Capacitor y script de pruebas
capacitor.config.json  configuración de la app Android (carga la web publicada)
```

No necesita compilación: la web es un sitio estático.

## Pruebas

```bash
npm test
```

Ejecutan `index.html` y `sw.js` **reales** en un entorno simulado, sin navegador y sin dependencias
(el propio arnés implementa el DOM mínimo, el `DOMParser`, `caches` e IndexedDB). Cubren:

- GPX: válido, sin altitudes, mal formado, vacío, multisegmento, coordenadas imposibles, puntos
  repetidos, sensores `gpxtpx`, y un archivo real de más de 10.000 puntos.
- Cálculo: distancias geodésicas con casos conocidos, cruce del antimeridiano, tramos automáticos y
  fijos, rampas del ±10 %, pendiente nula, altitudes ausentes y desnivel acumulado.
- Altitud del terreno: descodificación Terrarium, teselas de control, fallo de red y cambio de fuente.
- Estado: cargar otra ruta no mezcla datos, protección frente a respuestas tardías de OSRM/BRouter.
- Service worker: precache, versión de caché, activación sin borrar las zonas guardadas, navegación
  sin conexión y prioridad de la caché de mapas guardados.
- Sin cobertura: composición exacta de lo que se guarda por capas y guardado real en la caché.
- Ficha cartográfica: Catastro y capas de la Junta con datos, sin datos, servicio caído y excepción XML.
- Fotos a pie de camino: unión de Panoramax y Mapillary, radio, fallo de una fuente, token ausente,
  respuestas tardías y enlace a Street View; Street View de Google (clave, panorámica, tramos verde/rojo).

El workflow de GitHub Actions las ejecuta **antes** de comprobar la compilación del APK.

## Desarrollo local

```bash
npx serve .
# o
python3 -m http.server 8000
```

El service worker solo se registra al servir la app por http(s); abriendo `index.html` con doble clic
funciona, pero no se instala.

## Despliegue

- **Web:** conectado a Vercel. Cada push a `main` publica en https://visor-pendientes-3d.vercel.app.
  Las demás ramas generan un *preview deployment* (con protección de Vercel: hay que iniciar sesión
  para abrirlo).
- **Caché:** `sw.js` guarda la app en `pendientes3d-app-<VERSION>`. **Al cambiar `index.html`, sube
  `VERSION`** para que los móviles con la app instalada reciban la actualización; al activarse se borran
  solo las cachés de app antiguas. Las teselas visitadas están en `pendientes3d-tiles` (se recortan a
  8.000) y los mapas guardados a propósito en `pendientes3d-offline`, que **nunca se borra**.
- **Android:** la app carga la web publicada (`server.url` en `capacitor.config.json`), así que los
  cambios de la web **no necesitan APK nueva**. Solo hay que recompilar si cambia algo nativo (icono,
  nombre, permisos, plugins o la configuración de Capacitor): ver [LEEME-ANDROID.md](LEEME-ANDROID.md).

## Límites que conviene conocer

- **El cálculo de rutas necesita conexión** (OSRM y BRouter son servicios externos).
- **Sin cobertura** se ve lo que se guardó: satélite, relieve, y las capas que estuvieran activadas al
  guardar (Catastro, vías pecuarias, montes, pistas y nombres). La consulta al tocar el mapa necesita red.
- **La ficha cartográfica es orientativa**: la referencia catastral y las capas de la Junta son
  información de sus fuentes originales y **no acreditan** titularidad, deslinde ni derechos de paso.
  En el Catastro, las parcelas numeradas a partir de 9000 se señalan como **indicio cartográfico** de
  dominio público (caminos, arroyos, carreteras o vías pecuarias), no como una determinación jurídica.
- **Street View de Google** usa la clave de Cuídate (o la que se ponga en Capas), restringida en Google a
  estas webs y a las APIs de Maps. Las calles en azul usan «Map Tiles API».
- Las altitudes del modelo de terreno tienen el detalle de las Terrain Tiles (hasta zoom 15); para
  tramos muy cortos (10-15 m) conviene usar la altitud del propio GPX, y la app lo avisa.

## Datos y créditos

- Imágenes satélite: © Esri, Maxar, Earthstar Geographics. Carreteras y nombres (híbrido): © Esri.
- Mapa ciclista: CyclOSM · © colaboradores de OpenStreetMap.
- Rutas MTB y de senderismo señalizadas: Waymarked Trails (CC BY-SA).
- Pistas, sendas, nombres y cimas (capa vectorial): OpenFreeMap · © colaboradores de OpenStreetMap.
- Parcelas catastrales y consulta de referencias: © Dirección General del Catastro (servicios WMS y de
  coordenadas, a través de Vercel).
- Vías pecuarias y montes públicos de Andalucía: REDIAM, Junta de Andalucía (WMS, a través de Vercel).
- Fotos a pie de camino: Panoramax (cada foto con la licencia de su autor) y © Mapillary (CC BY-SA). Street View © Google.
- Relieve: Terrain Tiles (Mapzen / AWS Open Data).
- Rutas turísticas: Nominatim (© colaboradores de OpenStreetMap) y Wikidata (CC0).
- Cálculo de rutas: OSRM (servidor público de FOSSGIS) y BRouter (brouter.de) · datos © colaboradores
  de OpenStreetMap.
- Mapa: MapLibre GL JS.
