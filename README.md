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
name: Compilar APK de RutaBus

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-android:
    runs-on: ubuntu-latest
    steps:
      - name: Descargar código
        uses: actions/checkout@v4

      - name: Configurar Node.js 20
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Configurar Java 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'

      - name: Organizar carpetas
        run: |
          mkdir -p www scripts
          if [ -f index.html ]; then mv index.html www/; fi
          if [ -f styles.css ]; then mv styles.css www/; fi
          if [ -f app.js ]; then mv app.js www/; fi
          if [ -f inject_permissions.py ]; then mv inject_permissions.py scripts/; fi

      - name: Instalar dependencias
        run: npm install

      - name: Crear proyecto Android con Capacitor
        run: |
          npx cap add android
          python3 scripts/inject_permissions.py
          npx cap sync android

      - name: Compilar APK Debug
        working-directory: android
        run: |
          chmod +x gradlew
          ./gradlew assembleDebug

      - name: Subir APK listo para descargar
        uses: actions/upload-artifact@v4
        with:
          name: RutaBus-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk
```
El archivo `.apk` quedará en `android/app/build/outputs/apk/debug/app-debug.apk`.
