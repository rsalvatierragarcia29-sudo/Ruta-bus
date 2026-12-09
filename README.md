# RutaBus — App Android (APK) para registrar rutas de autobús

Esta carpeta contiene el proyecto completo listo para compilarse como una aplicación Android (`.apk`) usando **Capacitor** y seguimiento de GPS en segundo plano.

## Funciones incluidas
- **Ubicación en tiempo real** al abrir la app (mapa OpenStreetMap con Leaflet, sin claves de pago).
- **Buscador de lugares** para encontrar cualquier parada o destino en el mapa.
- **Grabación en segundo plano:** Al tocar *Iniciar ruta*, activa un servicio en primer plano de Android (`@capacitor-community/background-geolocation`) con notificación persistente para seguir grabando aunque salgas de la app o bloquees la pantalla.
- **Registro al detener:** Al tocar *Detener*, pide nombre de la ruta, autobús/empresa, recorrido, precio (`₡`), fecha y horas de subida/bajada.
- **Carpeta de rutas guardadas:** Al guardar, el mapa vuelve a quedar limpio. Al abrir *Carpeta* y tocar cualquier ruta, se dibuja automáticamente en el mapa. Incluye exportación a CSV.

## Cómo generar el archivo `.apk` gratis (sin instalar Android Studio)
1. Crea una cuenta gratuita en **GitHub** (github.com) y crea un repositorio nuevo (puede ser privado o público).
2. Sube todos los archivos de esta carpeta a ese repositorio.
3. Ve a la pestaña **Actions** dentro de tu repositorio en GitHub y ejecuta el flujo **Compilar APK de RutaBus**.
4. Cuando termine (tarda ~3 minutos), entra a la ejecución y descarga el archivo **`RutaBus-APK`** desde la sección **Artifacts**, descomprímelo e instala `app-debug.apk` en tu teléfono Android.

## Cómo compilarlo en tu propia computadora (opcional)
Requiere Node.js 20+ y Android Studio instalados:
```bash
npm install
npx cap add android
python3 scripts/inject_permissions.py
npx cap sync android
cd android && ./gradlew assembleDebug
```
El archivo `.apk` quedará en `android/app/build/outputs/apk/debug/app-debug.apk`.
