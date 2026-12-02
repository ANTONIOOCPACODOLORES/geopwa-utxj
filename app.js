// ---------- Referencias y estado ----------
const $ = (id) => document.getElementById(id);
const RADIO_LLEGADA_M = 30;
const OPCIONES_GPS = { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 };

let map, marcador, circulo, marcadorDestino;
let destino = null;
let watchId = null;
let yaLlego = false;

// ---------- Mapa (se crea UNA sola vez) ----------
function iniciarMapa() {
  map = L.map('mapa').setView([19.4326, -99.1332], 12); // vista inicial (CDMX)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  // Reto: fijar destino tocando el mapa
  map.on('click', (e) => {
    destino = e.latlng;
    yaLlego = false;
    if (marcadorDestino) map.removeLayer(marcadorDestino);
    marcadorDestino = L.marker(destino).addTo(map).bindPopup('Destino').openPopup();
    mostrarEstado('Destino fijado. Inicia el seguimiento para recibir el aviso.', 'ok');
  });
}

// ---------- Utilidades ----------
function mostrarEstado(texto, tipo = '') {
  const el = $('estado');
  el.textContent = texto;
  el.className = tipo;
}

function pintarPosicion(pos) {
  const { latitude, longitude, accuracy } = pos.coords;
  $('coordenadas').textContent =
    `${latitude.toFixed(6)}, ${longitude.toFixed(6)} (±${Math.round(accuracy)} m)`;

  const punto = [latitude, longitude];
  if (!marcador) {
    marcador = L.marker(punto).addTo(map).bindPopup('Ubicación actual');
    circulo = L.circle(punto, { radius: accuracy, color: '#0d9488' }).addTo(map);
  } else {
    marcador.setLatLng(punto);
    circulo.setLatLng(punto).setRadius(accuracy);
  }
  return punto;
}

// Distancia en metros (fórmula de Haversine)
function distanciaM(a, b) {
  const R = 6371000, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
            Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ---------- Paso 6: errores de geolocalización ----------
function manejarError(err) {
  const mensajes = {
    1: 'Permiso denegado: habilita la ubicación en el navegador y el sistema.',
    2: 'Posición no disponible: sin señal satelital o de red.',
    3: 'Tiempo de espera agotado. Intenta de nuevo.'
  };
  mostrarEstado(mensajes[err.code] || `Error: ${err.message}`, 'error');
}

// ---------- Paso 4 y 5: ubicación puntual ----------
$('btn-ubicar').addEventListener('click', () => {
  if (!('geolocation' in navigator)) {
    mostrarEstado('Tu navegador no soporta geolocalización.', 'error');
    return;
  }
  mostrarEstado('Obteniendo ubicación...');
  navigator.geolocation.getCurrentPosition((pos) => {
    const punto = pintarPosicion(pos);
    map.setView(punto, 16);
    marcador.openPopup();
    mostrarEstado('Ubicación obtenida.', 'ok');
  }, manejarError, OPCIONES_GPS);
});

// ---------- Reto: watchPosition + vibración ----------
$('btn-seguir').addEventListener('click', () => {
  if (!('geolocation' in navigator)) {
    mostrarEstado('Tu navegador no soporta geolocalización.', 'error');
    return;
  }

  // Detener seguimiento
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
    $('btn-seguir').textContent = 'Iniciar seguimiento';
    mostrarEstado('Seguimiento detenido.');
    return;
  }

  // Iniciar seguimiento
  $('btn-seguir').textContent = 'Detener seguimiento';
  mostrarEstado('Siguiendo tu movimiento...', 'ok');
  let primera = true;

  watchId = navigator.geolocation.watchPosition((pos) => {
    const punto = pintarPosicion(pos);
    if (primera) { map.setView(punto, 17); primera = false; }
    else map.panTo(punto);

    if (destino && !yaLlego) {
      const d = distanciaM({ lat: punto[0], lng: punto[1] }, destino);
      mostrarEstado(`Distancia al destino: ${Math.round(d)} m`, 'ok');
      if (d <= RADIO_LLEGADA_M) {
        yaLlego = true;
        if ('vibrate' in navigator) navigator.vibrate([300, 100, 300, 100, 600]);
        mostrarEstado('¡Llegaste a tu destino!', 'ok');
      }
    }
  }, manejarError, OPCIONES_GPS);
});

// ---------- Inicio ----------
iniciarMapa();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(() => console.log('Service Worker registrado'))
      .catch((e) => console.error('Error al registrar SW:', e));
  });
}
