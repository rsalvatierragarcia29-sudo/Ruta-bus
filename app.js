(function () {
  const STORAGE_KEY = "rutabus_saved_routes_v1";

  // Estado principal
  let map;
  let userMarker = null;
  let accuracyCircle = null;
  let searchMarker = null;
  let livePolyline = null;
  let savedPolyline = null;
  let savedStartMarker = null;
  let savedEndMarker = null;

  let isRecording = false;
  let recordingPoints = [];
  let recordingStartTime = null;
  let timerInterval = null;
  let bgWatcherId = null;
  let webWatchId = null;

  // Elementos del DOM
  const searchInput = document.getElementById("search-input");
  const searchBtn = document.getElementById("search-btn");
  const searchResults = document.getElementById("search-results");
  const locateBtn = document.getElementById("locate-btn");
  const startBtn = document.getElementById("start-btn");
  const stopBtn = document.getElementById("stop-btn");
  const folderBtn = document.getElementById("folder-btn");
  const savedCountEl = document.getElementById("saved-count");

  const statsBox = document.getElementById("recording-stats");
  const statTime = document.getElementById("stat-time");
  const statDist = document.getElementById("stat-dist");
  const statPoints = document.getElementById("stat-points");

  const viewingBanner = document.getElementById("viewing-banner");
  const viewingTitle = document.getElementById("viewing-title");
  const viewingMeta = document.getElementById("viewing-meta");
  const exitViewBtn = document.getElementById("exit-view-btn");

  const saveModal = document.getElementById("save-modal");
  const saveForm = document.getElementById("save-form");
  const discardBtn = document.getElementById("discard-btn");

  const folderModal = document.getElementById("folder-modal");
  const closeFolderBtn = document.getElementById("close-folder-btn");
  const exportCsvBtn = document.getElementById("export-csv-btn");
  const routesList = document.getElementById("routes-list");

  // Inicializar mapa (centrado por defecto en Heredia/Costa Rica hasta obtener GPS)
  map = L.map("map", { zoomControl: false }).setView([9.9987, -84.1170], 14);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);

  livePolyline = L.polyline([], { color: "#2563eb", weight: 5 }).addTo(map);

  function getSavedRoutes() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function setSavedRoutes(routes) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(routes));
    savedCountEl.textContent = String(routes.length);
  }

  function updateUserLocation(lat, lng, accuracy, centerMap = false) {
    if (!userMarker) {
      userMarker = L.circleMarker([lat, lng], {
        radius: 8,
        color: "#ffffff",
        weight: 3,
        fillColor: "#2563eb",
        fillOpacity: 1
      }).addTo(map).bindPopup("Tu ubicación actual");
    } else {
      userMarker.setLatLng([lat, lng]);
    }

    if (accuracy && accuracy < 500) {
      if (!accuracyCircle) {
        accuracyCircle = L.circle([lat, lng], {
          radius: accuracy,
          color: "#3b82f6",
          weight: 1,
          fillOpacity: 0.12
        }).addTo(map);
      } else {
        accuracyCircle.setLatLng([lat, lng]);
        accuracyCircle.setRadius(accuracy);
      }
    }

    if (centerMap) {
      map.setView([lat, lng], 16);
    }
  }

  function centerOnCurrentLocation() {
    if (!navigator.geolocation) {
      alert("Tu dispositivo no soporta geolocalización.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateUserLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, true);
      },
      () => {
        alert("Activa el GPS y concede permiso de ubicación para localizarte.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  // Distancia en km (Haversine)
  function haversineKm(p1, p2) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(p2[0] - p1[0]);
    const dLon = toRad(p2[1] - p1[1]);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(p1[0])) * Math.cos(toRad(p2[0])) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function computeTotalKm(points) {
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      total += haversineKm(points[i - 1], points[i]);
    }
    return total;
  }

  function addRecordedPoint(lat, lng, accuracy) {
    updateUserLocation(lat, lng, accuracy, false);
    const last = recordingPoints[recordingPoints.length - 1];
    if (last) {
      const distMeters = haversineKm(last, [lat, lng]) * 1000;
      if (distMeters < 6) return; // Evitar ruido cuando el bus está detenido
    }
    recordingPoints.push([lat, lng]);
    livePolyline.setLatLngs(recordingPoints);
    statPoints.textContent = String(recordingPoints.length);
    statDist.textContent = `${computeTotalKm(recordingPoints).toFixed(2)} km`;
  }

  function formatDuration(ms) {
    const totalSec = Math.floor(ms / 1000);
    const min = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const sec = String(totalSec % 60).padStart(2, "0");
    return `${min}:${sec}`;
  }

  function formatTimeInput(date) {
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function formatDateInput(date) {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  // Obtener plugin nativo de Capacitor BackgroundGeolocation si estamos en Android
  function getBgPlugin() {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BackgroundGeolocation) {
      return window.Capacitor.Plugins.BackgroundGeolocation;
    }
    return null;
  }

  async function startRecording() {
    clearViewedRoute();
    isRecording = true;
    recordingPoints = [];
    recordingStartTime = new Date();
    livePolyline.setLatLngs([]);

    startBtn.classList.add("hidden");
    stopBtn.classList.remove("hidden");
    statsBox.classList.remove("hidden");
    statPoints.textContent = "0";
    statDist.textContent = "0.00 km";
    statTime.textContent = "00:00";

    timerInterval = setInterval(() => {
      statTime.textContent = formatDuration(Date.now() - recordingStartTime.getTime());
    }, 1000);

    const bgPlugin = getBgPlugin();
    if (bgPlugin) {
      try {
        bgWatcherId = await bgPlugin.addWatcher(
          {
            backgroundMessage: "Registrando tu ruta de autobús en segundo plano.",
            backgroundTitle: "RutaBus activo",
            requestPermissions: true,
            stale: false,
            distanceFilter: 8
          },
          (location, error) => {
            if (error) return;
            if (location) {
              addRecordedPoint(location.latitude, location.longitude, location.accuracy);
            }
          }
        );
        return;
      } catch (err) {
        console.warn("Fallo plugin nativo, usando geolocalización web:", err);
      }
    }

    // Respaldo para pruebas en navegador web
    if (navigator.geolocation) {
      webWatchId = navigator.geolocation.watchPosition(
        (pos) => {
          addRecordedPoint(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
        },
        (err) => console.warn(err),
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
      );
    }
  }

  async function stopRecording() {
    if (!isRecording) return;
    isRecording = false;
    clearInterval(timerInterval);

    const bgPlugin = getBgPlugin();
    if (bgPlugin && bgWatcherId !== null) {
      try {
        await bgPlugin.removeWatcher({ id: bgWatcherId });
      } catch (e) {
        console.warn(e);
      }
      bgWatcherId = null;
    }

    if (webWatchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(webWatchId);
      webWatchId = null;
    }

    stopBtn.classList.add("hidden");
    startBtn.classList.remove("hidden");
    statsBox.classList.add("hidden");

    const endTime = new Date();
    document.getElementById("field-route-name").value = "";
    document.getElementById("field-bus-name").value = "";
    document.getElementById("field-bus-route").value = "";
    document.getElementById("field-price").value = "";
    document.getElementById("field-date").value = formatDateInput(recordingStartTime);
    document.getElementById("field-start-time").value = formatTimeInput(recordingStartTime);
    document.getElementById("field-end-time").value = formatTimeInput(endTime);

    saveModal.classList.remove("hidden");
  }

  function resetLiveMap() {
    recordingPoints = [];
    livePolyline.setLatLngs([]);
    centerOnCurrentLocation();
  }

  saveForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const newRoute = {
      id: Date.now().toString(),
      routeName: document.getElementById("field-route-name").value.trim(),
      busName: document.getElementById("field-bus-name").value.trim(),
      busRoute: document.getElementById("field-bus-route").value.trim(),
      price: Number(document.getElementById("field-price").value),
      date: document.getElementById("field-date").value,
      startTime: document.getElementById("field-start-time").value,
      endTime: document.getElementById("field-end-time").value,
      distanceKm: Number(computeTotalKm(recordingPoints).toFixed(2)),
      points: recordingPoints
    };

    const routes = getSavedRoutes();
    routes.unshift(newRoute);
    setSavedRoutes(routes);

    saveModal.classList.add("hidden");
    resetLiveMap();
  });

  discardBtn.addEventListener("click", () => {
    saveModal.classList.add("hidden");
    resetLiveMap();
  });

  // Carpeta de rutas guardadas
  function clearViewedRoute() {
    if (savedPolyline) {
      map.removeLayer(savedPolyline);
      savedPolyline = null;
    }
    if (savedStartMarker) {
      map.removeLayer(savedStartMarker);
      savedStartMarker = null;
    }
    if (savedEndMarker) {
      map.removeLayer(savedEndMarker);
      savedEndMarker = null;
    }
    viewingBanner.classList.add("hidden");
  }

  function showRouteOnMap(route) {
    clearViewedRoute();
    folderModal.classList.add("hidden");

    if (!route.points || route.points.length === 0) {
      alert("Esta ruta no registró suficientes puntos GPS para dibujarse en el mapa.");
      return;
    }

    savedPolyline = L.polyline(route.points, { color: "#16a34a", weight: 6 }).addTo(map);
    const startPt = route.points[0];
    const endPt = route.points[route.points.length - 1];

    savedStartMarker = L.marker(startPt).addTo(map).bindPopup(`Subida: ${route.startTime}`);
    savedEndMarker = L.marker(endPt).addTo(map).bindPopup(`Bajada: ${route.endTime}`);

    map.fitBounds(savedPolyline.getBounds(), { padding: [50, 50] });

    viewingTitle.textContent = `${route.routeName} — ₡${route.price}`;
    viewingMeta.textContent = `${route.busName} (${route.busRoute}) · ${route.date} · ${route.startTime}–${route.endTime} · ${route.distanceKm} km`;
    viewingBanner.classList.remove("hidden");
  }

  function renderFolderList() {
    const routes = getSavedRoutes();
    routesList.innerHTML = "";

    if (routes.length === 0) {
      routesList.innerHTML = '<div class="empty-state">Todavía no hay rutas guardadas en tu carpeta.</div>';
      return;
    }

    routes.forEach((route) => {
      const card = document.createElement("div");
      card.className = "route-item";

      card.innerHTML = `
        <div class="route-item-top">
          <span class="route-item-title">${escapeHtml(route.routeName)}</span>
          <span class="route-item-price">₡${route.price}</span>
        </div>
        <div class="route-item-meta">
          <div><strong>Autobús:</strong> ${escapeHtml(route.busName)} — ${escapeHtml(route.busRoute)}</div>
          <div><strong>Fecha:</strong> ${route.date} · <strong>Subida:</strong> ${route.startTime} · <strong>Bajada:</strong> ${route.endTime}</div>
          <div><strong>Distancia:</strong> ${route.distanceKm} km (${route.points.length} puntos)</div>
        </div>
        <div class="route-item-actions">
          <button type="button" class="btn-small view-route-btn">Ver en el mapa</button>
          <button type="button" class="btn-small btn-ghost delete-route-btn">Eliminar</button>
        </div>
      `;

      card.querySelector(".view-route-btn").addEventListener("click", () => showRouteOnMap(route));
      card.querySelector(".delete-route-btn").addEventListener("click", () => {
        const updated = getSavedRoutes().filter((r) => r.id !== route.id);
        setSavedRoutes(updated);
        renderFolderList();
      });

      routesList.appendChild(card);
    });
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Exportar rutas a CSV
  exportCsvBtn.addEventListener("click", () => {
    const routes = getSavedRoutes();
    if (routes.length === 0) {
      alert("No hay rutas para exportar.");
      return;
    }
    const headers = ["Nombre Ruta", "Autobus", "Ramal/Recorrido", "Precio", "Fecha", "Hora Subida", "Hora Bajada", "Distancia km"];
    const rows = routes.map((r) => [
      r.routeName, r.busName, r.busRoute, r.price, r.date, r.startTime, r.endTime, r.distanceKm
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rutas_autobus.csv";
    a.click();
    URL.revokeObjectURL(url);
  });

  // Buscador de lugares (OpenStreetMap Nominatim)
  async function searchPlace() {
    const query = searchInput.value.trim();
    if (!query) return;

    searchResults.innerHTML = "<li>Buscando...</li>";
    searchResults.classList.remove("hidden");

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`;
      const res = await fetch(url, { headers: { "Accept-Language": "es" } });
      const data = await res.json();

      searchResults.innerHTML = "";
      if (!data.length) {
        searchResults.innerHTML = "<li>No se encontraron resultados.</li>";
        return;
      }

      data.forEach((item) => {
        const li = document.createElement("li");
        li.textContent = item.display_name;
        li.addEventListener("click", () => {
          const lat = parseFloat(item.lat);
          const lon = parseFloat(item.lon);
          if (searchMarker) map.removeLayer(searchMarker);
          searchMarker = L.marker([lat, lon]).addTo(map).bindPopup(item.display_name).openPopup();
          map.setView([lat, lon], 16);
          searchResults.classList.add("hidden");
        });
        searchResults.appendChild(li);
      });
    } catch {
      searchResults.innerHTML = "<li>Error al buscar. Verifica tu conexión a internet.</li>";
    }
  }

  // Eventos UI
  searchBtn.addEventListener("click", searchPlace);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") searchPlace();
  });
  locateBtn.addEventListener("click", centerOnCurrentLocation);
  startBtn.addEventListener("click", startRecording);
  stopBtn.addEventListener("click", stopRecording);

  folderBtn.addEventListener("click", () => {
    renderFolderList();
    folderModal.classList.remove("hidden");
  });
  closeFolderBtn.addEventListener("click", () => folderModal.classList.add("hidden"));
  exitViewBtn.addEventListener("click", () => {
    clearViewedRoute();
    centerOnCurrentLocation();
  });

  // Inicialización al abrir la app
  setSavedRoutes(getSavedRoutes());
  centerOnCurrentLocation();
})();
