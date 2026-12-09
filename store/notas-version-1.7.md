# Versión 1.7 (versionCode 11) — notas para Play Console

- **Compartir cortes y alertas:**
  - El detalle de cada corte tiene el botón **📤 Compartir este corte** y cada alerta del SMN el botón
    **📤 Compartir alerta**.
  - Se abre un menú con: WhatsApp, Telegram, X, Facebook, Copiar texto, Copiar link y Más opciones (el menú de
    Android, con Instagram, Gmail, SMS y el resto de las apps instaladas; plugin nuevo `@capacitor/share`).
  - El mensaje trae el evento (lugar, día, horario de los cortes y calles) o la alerta (nivel, hasta cuándo, qué
    hacer y link al SMN) y termina con una invitación a bajar la app y el link a Play Store:
    `https://play.google.com/store/apps/details?id=ar.cygosc.cortescaba`.
  - X recibe una versión corta (límite de 280 caracteres). Facebook no deja precargar texto: se copia solo y se
    comparte el link de la app.
- **Recomendar la app:** botón **📲 Recomendá la app a tus amigos** al final de la lista, con el mismo menú y un
  mensaje que explica para qué sirve la app.
- Probado en el navegador y en el emulador con un APK de release (con R8): menú propio, menú nativo de Android,
  link de WhatsApp y copiar texto.

## Cómo generar el AAB

1. Pausá OneDrive.
2. Android Studio → **Build → Generate Signed App Bundle or APK** → Android App Bundle → tu clave de
   `H:\OneDrive\Diego\Claves\` (la misma de siempre) → `release`.
3. El archivo queda en `android/app/release/app-release.aab`. Avisame y lo reviso antes de subirlo.

## Política de privacidad, seguridad de los datos y ficha

No cambian: no hay permisos nuevos y compartir lo hace el usuario con las apps que elige; la app no envía datos.

## Nombre de la versión

```
1.7
```

## Notas de la versión

```
<es-419>
• Nuevo: compartí un corte o una alerta del SMN por WhatsApp, Telegram, X, Facebook o cualquier app, o copiá el texto.
• Recomendá la app a tus amigos con un toque.
</es-419>
```
