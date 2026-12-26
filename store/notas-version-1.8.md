# Versión 1.8 (versionCode 12) — notas para Play Console

- **Accesos "Aplicaciones" y "Juegos"** (mejora común a todas las APK de Xibo Soluciones, ver `MEJORAS-COMUNES.md`):
  dos botones al final de la lista de eventos, debajo del cafecito, que abren en el navegador
  https://xibosoluciones.com/apps/ y https://xibosoluciones.com/juegos/ (con `?utm_source=cortes-caba&utm_medium=app`
  para saber desde qué app llegan las visitas). Las dos páginas ya están en línea (comprobado el 2026-12-26).
- Probado en el navegador: los botones se ven y apuntan a las páginas correctas.

## Cómo generar el AAB

1. Pausá OneDrive.
2. Android Studio → **Build → Generate Signed App Bundle or APK** → Android App Bundle → tu clave de
   `H:\OneDrive\Diego\Claves\` (la misma de siempre) → `release`.
3. El archivo queda en `android/app/release/app-release.aab`. Avisame y lo reviso antes de subirlo.

## Política de privacidad, seguridad de los datos y ficha

No cambian: no hay permisos ni datos nuevos (los botones solo abren páginas web en el navegador).

## Nombre de la versión

```
1.8
```

## Notas de la versión

```
<es-419>
• Nuevo: conocé las otras aplicaciones y juegos de Xibo Soluciones desde los botones al final de la lista.
</es-419>
```
