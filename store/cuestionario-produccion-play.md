# Cuestionario para pedir acceso a Producción en Google Play

Guía para cualquier app nueva. Play Console lo pide en **Panel → Solicitar acceso a producción**, después de la prueba
cerrada con 12 testers durante 14 días. Tiene 3 secciones y 9 preguntas. Las de texto admiten **hasta 300 caracteres**
(contados con espacios). Las respuestas no se muestran en Play Store.

Ejemplo real: **Cortes CABA**, enviado el 2026-12-02 (quedó en revisión).

## Consejos generales

- Escribí **en primera persona y con hechos concretos**: qué probaron, qué reportaron, qué versión lo corrigió.
- Google valora que los cambios **hayan salido de los testers**. Si algo lo encontraste vos probando, decilo así
  ("los testers y yo encontramos…"); no inventes comentarios.
- Mantené **coherencia con lo declarado en Play Console** (público objetivo, edades, permisos, anuncios).
- No pongas afirmaciones que no puedas sostener (modelos de teléfono o versiones de Android que no probaste).
- Prepará las respuestas antes, en un archivo, y contá los caracteres: el formulario corta a 300.

---

## 1. Acerca de la prueba cerrada

### 1.1 ¿Cómo reclutaste usuarios para la prueba cerrada?
Amigos y familia, comunidad, proveedor pago, etc. (máx. 300)

> Invité por WhatsApp y correo a amigos, familiares y vecinos de CABA que se mueven por la Ciudad y quieren saber qué
> calles se cortan. Les mandé el link de la prueba con instrucciones para instalarla y qué probar. No usé ningún
> proveedor de pruebas pago.

### 1.2 ¿Qué tan fácil fue reclutar verificadores?
Opciones: Muy difícil · Difícil · Ni fácil ni difícil · Fácil · Muy fácil. Elegí la que refleje lo que pasó.

### 1.3 Nivel de participación de los verificadores
Si usaron todas las funciones y si el uso fue como el de un usuario real; si no, qué diferencias esperás. (máx. 300)

> Usaron las funciones principales: la lista de eventos y el mapa con los cortes, sus lugares (casa, trabajo) con el
> radio, la búsqueda de direcciones, "Dónde estoy" y los avisos. Es el uso que espero de un usuario real: abrirla antes
> de salir y recibir avisos de cortes cerca de sus lugares.

### 1.4 Resumen de los comentarios de los verificadores y cómo los recopilaste
(máx. 300)

> Me escribieron por WhatsApp con capturas y videos. Pidieron que el botón de avisos funcione en algunos teléfonos y se
> pueda apagar, que tocar un aviso abra la app en ese corte y ver obras y alertas del SMN. Corregí todo en las
> versiones 1.1 a 1.5, probadas en emulador y teléfonos reales.

---

## 2. Acerca de tu app

### 2.1 ¿Cuál es el público objetivo de tu app?
Tiene que coincidir con las edades declaradas en **Contenido de la app → Público objetivo**. (máx. 300)

> Adultos (18 años o más) que viven en la Ciudad de Buenos Aires o se mueven por ella en auto, colectivo, bici o a pie,
> y quieren saber con anticipación qué calles se cortan por partidos, recitales, marchas, carreras u obras, sobre todo
> cerca de su casa o su trabajo.

### 2.2 Describe cómo tu app ofrece un valor para los usuarios
Qué problema resuelve y qué la diferencia. (máx. 300)

> Junta en un mapa los cortes de calles de CABA, que hoy están dispersos: partidos, recitales, marchas, obras y alertas
> del SMN, con horarios. Avisa el día antes y 2 horas antes si un corte está cerca de tus lugares. Es gratis, no pide
> cuenta y los datos se actualizan solos varias veces por semana.

### 2.3 ¿Cuántas instalaciones esperas en el primer año?
Opciones: entre 0 y 10,000 · entre 10,000 y 100,000 · entre 100,000 y 1 millón · Más de 1 millón · No lo sé.
Para una app nueva sin publicidad paga, lo realista es **entre 0 y 10,000**. No limita nada.

---

## 3. Nivel de preparación para publicar en producción

### 3.1 ¿Qué cambios hiciste en tu app según lo que aprendiste durante la prueba cerrada?
Lo ideal: cambios concretos con su origen (comentario de tester o prueba propia). (máx. 300)

> Arreglé el botón de avisos, que no respondía en algunos teléfonos, y lo hice un interruptor. Tocar un aviso ahora abre
> la app en ese corte. Sumé alertas del SMN y obras de la Ciudad, la búsqueda manteniendo presionado el mapa, "Dónde
> estoy" y amplié la cobertura de Vélez a toda CABA.

### 3.2 ¿Cómo decidiste que tu app está lista para producción?
Pruebas hechas, errores pendientes, estabilidad, cómo vas a detectar problemas. (máx. 300)

> Los testers la usaron 14 días y corregí todo lo que reportaron, sin errores pendientes. La probé en el emulador y en
> teléfonos reales, con permisos concedidos y denegados, con la app abierta y cerrada. Los datos se actualizan solos
> varias veces por semana y recibo un mail si algo falla.

---

## Después de enviarlo

- Google responde en unos días (por mail y en el Panel).
- Si lo aprueba: **Producción → Crear versión → Agregar desde biblioteca** (el último AAB) → países → **Enviar cambios
  para revisión**.
- Si lo rechaza: suele pedir otros 14 días de prueba cerrada con más participación. Sumá testers activos, pediles
  comentarios concretos y publicá al menos una actualización durante la prueba.
- Con la app ya visible en Play Store, vinculá AdMob (si tiene anuncios).
