# Versión 1.5 (versionCode 9) — notas para Play Console

> Si la 1.4 (versionCode 8) todavía no se subió a Play Console, se puede saltear y subir directamente esta, que la
> incluye (Play acepta saltos de versionCode).

- **Tocar una notificación abre la app:**
  - Aviso de corte: abre Cortes CABA con ese evento seleccionado y sus calles cortadas en el mapa, aunque esté
    fuera del radio o de los filtros.
  - Alerta del SMN: antes no hacía nada (el plugin Background Runner usa la acción `.NOTIFICATION_CLICKED`, que
    ninguna pantalla recibía). Ahora `MainActivity` la acepta en el manifiesto, la app se abre y muestra la tarjeta
    de la alerta abierta arriba de todo.
  - Funciona con la app abierta, en segundo plano o cerrada (probado en el emulador).
- **Obras de la Ciudad:** la app muestra las obras del TramBus (6 obras, con sus tramos cortados en el mapa) que
  publica la Ciudad en "Cortes y desvíos por obra". Las baja la acción de GitHub `obras.yml` dos veces por día (sin
  Claude). Van al final de la lista como "Obra en curso desde …", sin hora, y no generan avisos.
- Los nombres de las alertas del SMN son más cortos: "Alerta amarilla por calor extremo" en lugar de "… por
  temperaturas extremas calor - alerta amarilla" (cambio en la acción de GitHub; llega también a la 1.4).

## Cómo generar el AAB

1. Pausá OneDrive.
2. Android Studio → **Build → Generate Signed App Bundle or APK** → Android App Bundle → tu clave de
   `H:\OneDrive\Diego\Claves\` (la misma de siempre) → `release`.
3. El archivo queda en `android/app/release/app-release.aab`. Avisame y lo reviso antes de subirlo.

## Política de privacidad, seguridad de los datos y ficha

No cambian: no hay permisos ni datos nuevos.

## Nombre de la versión

```
1.5
```

## Notas de la versión

```
<es-419>
• Al tocar un aviso se abre la app en ese corte o en esa alerta del SMN.
• El botón de avisos ahora es un interruptor: tocalo para desactivar o volver a activar los avisos.
• Ahora también se ven las obras de la Ciudad que cortan calles, como las del TramBus.
</es-419>
```
