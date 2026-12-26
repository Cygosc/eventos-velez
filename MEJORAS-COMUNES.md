# Mejoras comunes a todas las APK de Xibo Soluciones

Cambios que se hacen igual en todos los juegos y aplicaciones desde la sesión "Mejoras cruzadas" (carpeta
`XiboSolucionesWeb`). Las mejoras propias de esta app **no los tienen que sacar ni cambiar** sin que Diego lo pida.

## 1. Accesos "Juegos" y "Aplicaciones" (2026-12-26)

- **Qué es:** dos botones que abren en el navegador las listas con descripción y descarga de todo lo que hacemos:
  - https://xibosoluciones.com/juegos/
  - https://xibosoluciones.com/apps/
- **Dónde se ven acá:** al final de la lista de eventos.
- **Archivos:** `www/index.html`, `www/styles.css`.
- **Enlace:** termina en `?utm_source=cortes-caba&utm_medium=app`, para saber desde qué app llegan las visitas.
- **La lista no está en la app:** se edita en `XiboSolucionesWeb/herramientas/catalogo.mjs`. Si esta app cambia de
  estado (sale a prueba o a Google Play), avisar a la sesión de la web para actualizarla.
- **Para que les llegue a los usuarios:** falta subir el número de versión y publicarla. Recién publicar cuando esas dos
  páginas estén en línea.
