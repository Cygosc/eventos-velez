# Versión 1.6 (versionCode 10) — notas para Play Console

- **Código ofuscado (R8):** Play Console avisó "La optimización del código DEX está por debajo de nuestro umbral —
  Ofuscación (0%)". Ahora la compilación de release activa `minifyEnabled true`: R8 achica y renombra el código
  (94% de las clases quedan con nombre ofuscado). Reglas en `android/app/proguard-rules.pro`:
  - Capacitor ya trae las suyas para los plugins (`@CapacitorPlugin`, `@PluginMethod`).
  - Se conservan los métodos `@JavascriptInterface` (puente entre la página y Java), el motor de JavaScript del
    Background Runner (`io.ionic.android_js_engine`, que llama a Java por JNI) y el plugin propio (`Ajustes`).
  - Probado en el emulador con un APK de release: carga de datos, mapa, "Dónde estoy", anuncio, avisos programados,
    tarea de alertas en segundo plano y apertura al tocar una alerta.
- **Archivo de desofuscación:** el AAB lleva el `mapping.txt` adentro, así que desaparece la advertencia "no hay un
  archivo de desofuscación asociado" y los informes de fallas se leen con los nombres reales.
- **Pantalla de borde a borde (advertencia, sin cambios):** las APIs obsoletas que marca Play
  (`setStatusBarColor`, `setNavigationBarColor`, `setDecorFitsSystemWindows`…) no están en el código de la app sino
  en bibliotecas: AndroidX (`activity` EdgeToEdge, `core-splashscreen`, `browser`), el SDK de anuncios de Google y
  el de consentimiento. Es una recomendación, no bloquea la publicación; se va cuando esas bibliotecas se actualicen.

## Cómo generar el AAB

1. Pausá OneDrive.
2. Android Studio → **Build → Generate Signed App Bundle or APK** → Android App Bundle → tu clave de
   `H:\OneDrive\Diego\Claves\` (la misma de siempre) → `release`.
3. El archivo queda en `android/app/release/app-release.aab`. Avisame y lo reviso antes de subirlo.

## Política de privacidad, seguridad de los datos y ficha

No cambian: no hay permisos ni datos nuevos.

## Nombre de la versión

```
1.6
```

## Notas de la versión

```
<es-419>
• Mejoras de rendimiento y estabilidad: la app es más liviana y rápida.
</es-419>
```
