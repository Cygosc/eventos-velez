package ar.cygosc.eventosvelez;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Ajustes")
public class AjustesPlugin extends Plugin {
    // Acción que usa el plugin Background Runner al tocar sus notificaciones (las de alertas del SMN). El manifiesto
    // la acepta en MainActivity para que abra la app; acá se avisa a la página para que muestre la alerta.
    static final String ALERTA_TOCADA = ".NOTIFICATION_CLICKED";

    @Override
    public void load() {
        revisar(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        revisar(intent);
    }

    private void revisar(Intent intent) {
        if (intent == null || !ALERTA_TOCADA.equals(intent.getAction())) return;
        intent.setAction(Intent.ACTION_MAIN); // que no se repita al volver a crear la actividad
        // retainUntilConsumed: si la página todavía no cargó, el evento espera a que se registre el listener.
        notifyListeners("alertaTocada", new JSObject(), true);
    }

    // Abre los ajustes de notificaciones de la app. Cuando el usuario ya rechazó los avisos, Android no vuelve a mostrar
    // el cartel de permiso y la única forma de activarlos es desde ahí.
    @PluginMethod
    public void abrirAvisos(PluginCall call) {
        String paquete = getContext().getPackageName();
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, paquete);
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", paquete, null));
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().startActivity(intent);
        call.resolve();
    }
}
