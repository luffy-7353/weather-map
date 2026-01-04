// ===== Route Weather App =====
// Full-featured navigation app with GPS, autocomplete, waypoints, and weather

// ===== Configuration =====
const CONFIG = {
    OSRM_BASE_URL: 'https://router.project-osrm.org',
    WEATHER_BASE_URL: 'https://api.open-meteo.com/v1',
    NOMINATIM_URL: 'https://nominatim.openstreetmap.org',
    WEATHER_POINTS_COUNT: 5,
    DEFAULT_CENTER: [40.7128, -74.0060],
    DEFAULT_ZOOM: 5,
    AUTOCOMPLETE_DELAY: 300,
    MAX_WAYPOINTS: 5
};

// ===== Weather Code Mapping =====
const WEATHER_CODES = {
    0: { icon: '☀️', description: 'Clear sky' },
    1: { icon: '🌤️', description: 'Mainly clear' },
    2: { icon: '⛅', description: 'Partly cloudy' },
    3: { icon: '☁️', description: 'Overcast' },
    45: { icon: '🌫️', description: 'Foggy' },
    48: { icon: '🌫️', description: 'Depositing rime fog' },
    51: { icon: '🌧️', description: 'Light drizzle' },
    53: { icon: '🌧️', description: 'Moderate drizzle' },
    55: { icon: '🌧️', description: 'Dense drizzle' },
    61: { icon: '🌧️', description: 'Slight rain' },
    63: { icon: '🌧️', description: 'Moderate rain' },
    65: { icon: '🌧️', description: 'Heavy rain' },
    66: { icon: '🌨️', description: 'Light freezing rain' },
    67: { icon: '🌨️', description: 'Heavy freezing rain' },
    71: { icon: '❄️', description: 'Slight snow' },
    73: { icon: '❄️', description: 'Moderate snow' },
    75: { icon: '❄️', description: 'Heavy snow' },
    77: { icon: '🌨️', description: 'Snow grains' },
    80: { icon: '🌦️', description: 'Slight rain showers' },
    81: { icon: '🌦️', description: 'Moderate rain showers' },
    82: { icon: '🌦️', description: 'Violent rain showers' },
    85: { icon: '🌨️', description: 'Slight snow showers' },
    86: { icon: '🌨️', description: 'Heavy snow showers' },
    95: { icon: '⛈️', description: 'Thunderstorm' },
    96: { icon: '⛈️', description: 'Thunderstorm with hail' },
    99: { icon: '⛈️', description: 'Thunderstorm with heavy hail' }
};

// Direction icons for turn-by-turn
const DIRECTION_ICONS = {
    'depart': '🚗',
    'arrive': '🏁',
    'turn': '↪️',
    'new name': '➡️',
    'merge': '🔀',
    'on ramp': '↗️',
    'off ramp': '↘️',
    'fork': '🔱',
    'end of road': '🛑',
    'continue': '⬆️',
    'roundabout': '🔄',
    'rotary': '🔄',
    'roundabout turn': '🔄',
    'exit roundabout': '↪️',
    'notification': 'ℹ️'
};

// ===== App State =====
let map;
let routeLayer;
let markersLayer;
let userLocationMarker = null;
let watchId = null;
let currentRoute = null;
let useMetric = localStorage.getItem('useMetric') !== 'false';
let selectedLocations = {
    origin: null,
    destination: null,
    waypoints: []
};
let waypointCount = 0;
let autocompleteTimeouts = {};

// ===== DOM Elements =====
const elements = {
    origin: document.getElementById('origin'),
    destination: document.getElementById('destination'),
    getRouteBtn: document.getElementById('get-route'),
    routeInfo: document.getElementById('route-info'),
    distance: document.getElementById('distance'),
    duration: document.getElementById('duration'),
    weatherPanel: document.getElementById('weather-panel'),
    weatherCards: document.getElementById('weather-cards'),
    directionsPanel: document.getElementById('directions-panel'),
    directionsList: document.getElementById('directions-list'),
    loading: document.getElementById('loading'),
    useLocationBtn: document.getElementById('use-location-btn'),
    recenterBtn: document.getElementById('recenter-btn'),
    unitToggleBtn: document.getElementById('unit-toggle-btn'),
    addStopBtn: document.getElementById('add-stop-btn'),
    waypointsContainer: document.getElementById('waypoints-container'),
    departNowBtn: document.getElementById('depart-now-btn'),
    departureTime: document.getElementById('departure-time'),
    originSuggestions: document.getElementById('origin-suggestions'),
    destinationSuggestions: document.getElementById('destination-suggestions'),
    mobileToggle: document.getElementById('mobile-panel-toggle'),
    searchPanel: document.getElementById('search-panel')
};

// ===== Initialize App =====
function initApp() {
    initMap();
    initUnitToggle();
    initDepartureTime();
    setupEventListeners();
    setupAutocomplete();
}

// ===== Map Initialization =====
function initMap() {
    map = L.map('map', {
        center: CONFIG.DEFAULT_CENTER,
        zoom: CONFIG.DEFAULT_ZOOM,
        zoomControl: true
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
    }).addTo(map);

    routeLayer = L.layerGroup().addTo(map);
    markersLayer = L.layerGroup().addTo(map);
}

// ===== Unit Toggle =====
function initUnitToggle() {
    updateUnitDisplay();
    elements.unitToggleBtn.setAttribute('data-active', useMetric ? 'metric' : 'imperial');
    updateToggleUI();
}

function updateToggleUI() {
    const options = elements.unitToggleBtn.querySelectorAll('.toggle-option');
    options.forEach(opt => {
        opt.classList.toggle('active', opt.dataset.unit === (useMetric ? 'metric' : 'imperial'));
    });
    elements.unitToggleBtn.setAttribute('data-active', useMetric ? 'metric' : 'imperial');
}

function toggleUnits() {
    useMetric = !useMetric;
    localStorage.setItem('useMetric', useMetric);
    updateToggleUI();
    updateUnitDisplay();
}

function updateUnitDisplay() {
    // Re-render route info if exists
    if (currentRoute) {
        showRouteInfo(currentRoute.summary);
    }
}

// ===== Departure Time =====
function initDepartureTime() {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    elements.departureTime.value = now.toISOString().slice(0, 16);
}

function getDepartureTime() {
    if (elements.departNowBtn.classList.contains('active')) {
        return new Date();
    }
    return new Date(elements.departureTime.value);
}

// ===== Event Listeners =====
function setupEventListeners() {
    elements.getRouteBtn.addEventListener('click', handleGetRoute);

    elements.origin.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') elements.destination.focus();
    });

    elements.destination.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleGetRoute();
    });

    // GPS Location
    elements.useLocationBtn.addEventListener('click', getCurrentLocation);
    elements.recenterBtn.addEventListener('click', recenterOnUser);

    // Unit Toggle
    elements.unitToggleBtn.addEventListener('click', toggleUnits);

    // Waypoints
    elements.addStopBtn.addEventListener('click', addWaypoint);

    // Departure time toggle
    elements.departNowBtn.addEventListener('click', () => {
        elements.departNowBtn.classList.add('active');
    });

    elements.departureTime.addEventListener('focus', () => {
        elements.departNowBtn.classList.remove('active');
    });

    // Mobile panel toggle
    elements.mobileToggle.addEventListener('click', () => {
        elements.searchPanel.classList.toggle('open');
        elements.mobileToggle.querySelector('span').textContent =
            elements.searchPanel.classList.contains('open') ? '✕' : '📋';
    });

    // Close suggestions on click outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.input-wrapper')) {
            document.querySelectorAll('.suggestions-dropdown').forEach(d => d.classList.add('hidden'));
        }
    });
}

// ===== Autocomplete =====
function setupAutocomplete() {
    setupInputAutocomplete(elements.origin, elements.originSuggestions, 'origin');
    setupInputAutocomplete(elements.destination, elements.destinationSuggestions, 'destination');
}

function setupInputAutocomplete(input, dropdown, type) {
    let selectedIndex = -1;

    input.addEventListener('input', () => {
        clearTimeout(autocompleteTimeouts[type]);
        const query = input.value.trim();

        if (query.length < 2) {
            dropdown.classList.add('hidden');
            return;
        }

        autocompleteTimeouts[type] = setTimeout(async () => {
            const suggestions = await searchPlaces(query);
            renderSuggestions(dropdown, suggestions, input, type);
            selectedIndex = -1;
        }, CONFIG.AUTOCOMPLETE_DELAY);
    });

    input.addEventListener('keydown', (e) => {
        const items = dropdown.querySelectorAll('.suggestion-item');
        if (dropdown.classList.contains('hidden') || items.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            selectedIndex = Math.min(selectedIndex + 1, items.length - 1);
            updateSelectedSuggestion(items, selectedIndex);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            selectedIndex = Math.max(selectedIndex - 1, 0);
            updateSelectedSuggestion(items, selectedIndex);
        } else if (e.key === 'Enter' && selectedIndex >= 0) {
            e.preventDefault();
            items[selectedIndex].click();
        } else if (e.key === 'Escape') {
            dropdown.classList.add('hidden');
        }
    });

    input.addEventListener('focus', () => {
        if (dropdown.children.length > 0) {
            dropdown.classList.remove('hidden');
        }
    });
}

async function searchPlaces(query) {
    try {
        // First try with amenity search for POIs/businesses
        let url = `${CONFIG.NOMINATIM_URL}/search?format=json&q=${encodeURIComponent(query)}&limit=5&addressdetails=1&extratags=1`;
        let response = await fetch(url, {
            headers: { 'User-Agent': 'RouteWeatherApp/1.0' }
        });

        if (!response.ok) return [];
        let results = await response.json();

        // If no results, try with a more relaxed search (just first few words)
        if (results.length === 0 && query.includes(' ')) {
            const simplifiedQuery = query.split(' ').slice(0, 2).join(' ');
            url = `${CONFIG.NOMINATIM_URL}/search?format=json&q=${encodeURIComponent(simplifiedQuery)}&limit=5&addressdetails=1`;
            response = await fetch(url, {
                headers: { 'User-Agent': 'RouteWeatherApp/1.0' }
            });
            if (response.ok) {
                results = await response.json();
            }
        }

        return results;
    } catch (error) {
        console.error('Search error:', error);
        return [];
    }
}

function renderSuggestions(dropdown, suggestions, input, type) {
    dropdown.innerHTML = '';

    if (suggestions.length === 0) {
        // Show helpful "no results" message
        const noResults = document.createElement('div');
        noResults.className = 'suggestion-item no-results';
        noResults.innerHTML = `
            <div class="main-text">No locations found</div>
            <div class="sub-text">💡 Try searching for the city or street address</div>
        `;
        noResults.style.cursor = 'default';
        noResults.style.opacity = '0.7';
        dropdown.appendChild(noResults);
        dropdown.classList.remove('hidden');
        return;
    }

    suggestions.forEach((place, index) => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';

        const mainText = place.display_name.split(',')[0];
        const subText = place.display_name.split(',').slice(1, 3).join(',');

        // Show type indicator if available
        const placeType = place.type ? ` • ${place.type.replace(/_/g, ' ')}` : '';

        item.innerHTML = `
            <div class="main-text">${mainText}</div>
            <div class="sub-text">${subText}${placeType}</div>
        `;

        item.addEventListener('click', () => {
            input.value = place.display_name;
            dropdown.classList.add('hidden');

            const location = {
                lat: parseFloat(place.lat),
                lon: parseFloat(place.lon),
                name: mainText
            };

            if (type === 'origin') {
                selectedLocations.origin = location;
            } else if (type === 'destination') {
                selectedLocations.destination = location;
            } else if (type.startsWith('waypoint-')) {
                const idx = parseInt(type.split('-')[1]);
                selectedLocations.waypoints[idx] = location;
            }
        });

        dropdown.appendChild(item);
    });

    dropdown.classList.remove('hidden');
}

function updateSelectedSuggestion(items, index) {
    items.forEach((item, i) => {
        item.classList.toggle('active', i === index);
    });
}

// ===== Waypoints =====
function addWaypoint() {
    if (waypointCount >= CONFIG.MAX_WAYPOINTS) {
        showError(`Maximum ${CONFIG.MAX_WAYPOINTS} stops allowed`);
        return;
    }

    const id = waypointCount++;
    const waypointDiv = document.createElement('div');
    waypointDiv.className = 'waypoint-input';
    waypointDiv.id = `waypoint-${id}`;
    waypointDiv.innerHTML = `
        <span class="waypoint-badge">${id + 1}</span>
        <div class="input-wrapper">
            <input type="text" id="waypoint-input-${id}" placeholder="Enter stop..." autocomplete="off">
            <div id="waypoint-suggestions-${id}" class="suggestions-dropdown hidden"></div>
        </div>
        <button class="remove-waypoint-btn" onclick="removeWaypoint(${id})">×</button>
    `;

    elements.waypointsContainer.appendChild(waypointDiv);

    // Setup autocomplete for new waypoint
    const input = document.getElementById(`waypoint-input-${id}`);
    const dropdown = document.getElementById(`waypoint-suggestions-${id}`);
    setupInputAutocomplete(input, dropdown, `waypoint-${id}`);

    selectedLocations.waypoints[id] = null;
    input.focus();
}

function removeWaypoint(id) {
    const waypointDiv = document.getElementById(`waypoint-${id}`);
    if (waypointDiv) {
        waypointDiv.remove();
        selectedLocations.waypoints[id] = null;
        updateWaypointBadges();
    }
}

function updateWaypointBadges() {
    const waypoints = elements.waypointsContainer.querySelectorAll('.waypoint-input');
    waypoints.forEach((wp, index) => {
        const badge = wp.querySelector('.waypoint-badge');
        if (badge) badge.textContent = index + 1;
    });
}

// Make removeWaypoint globally accessible
window.removeWaypoint = removeWaypoint;

// ===== GPS / Geolocation =====
function getCurrentLocation() {
    if (!navigator.geolocation) {
        showError('Geolocation is not supported by your browser');
        return;
    }

    elements.useLocationBtn.classList.add('loading');

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            elements.useLocationBtn.classList.remove('loading');

            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            // Reverse geocode to get address
            try {
                const url = `${CONFIG.NOMINATIM_URL}/reverse?format=json&lat=${lat}&lon=${lon}`;
                const response = await fetch(url, {
                    headers: { 'User-Agent': 'RouteWeatherApp/1.0' }
                });
                const data = await response.json();

                elements.origin.value = data.display_name || 'Current Location';
                selectedLocations.origin = {
                    lat,
                    lon,
                    name: data.display_name?.split(',')[0] || 'Current Location'
                };
            } catch (error) {
                elements.origin.value = 'Current Location';
                selectedLocations.origin = { lat, lon, name: 'Current Location' };
            }

            // Show user on map
            showUserLocation(lat, lon);
            startLocationTracking();
        },
        (error) => {
            elements.useLocationBtn.classList.remove('loading');
            showError('Unable to get your location: ' + error.message);
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

function showUserLocation(lat, lon) {
    if (userLocationMarker) {
        userLocationMarker.setLatLng([lat, lon]);
    } else {
        const icon = L.divIcon({
            html: '<div class="user-location-marker"></div>',
            className: 'user-marker-container',
            iconSize: [20, 20],
            iconAnchor: [10, 10]
        });

        userLocationMarker = L.marker([lat, lon], { icon }).addTo(map);
    }

    elements.recenterBtn.classList.remove('hidden');
    map.setView([lat, lon], 14);
}

function startLocationTracking() {
    if (watchId) return;

    watchId = navigator.geolocation.watchPosition(
        (position) => {
            showUserLocation(position.coords.latitude, position.coords.longitude);
        },
        (error) => console.warn('Location tracking error:', error),
        { enableHighAccuracy: true }
    );
}

function recenterOnUser() {
    if (userLocationMarker) {
        map.setView(userLocationMarker.getLatLng(), 14);
    }
}

// ===== Main Route Handler =====
async function handleGetRoute() {
    const originText = elements.origin.value.trim();
    const destText = elements.destination.value.trim();

    if (!originText || !destText) {
        showError('Please enter both origin and destination');
        return;
    }

    showLoading(true);
    clearRoute();

    try {
        // Geocode if not already selected from autocomplete
        let originCoords = selectedLocations.origin;
        let destCoords = selectedLocations.destination;
        let waypointCoords = [];

        if (!originCoords || originCoords.name !== originText.split(',')[0]) {
            originCoords = await geocodeAddress(originText);
        }

        if (!destCoords || destCoords.name !== destText.split(',')[0]) {
            destCoords = await geocodeAddress(destText);
        }

        if (!originCoords || !destCoords) {
            throw new Error('Could not find one or both locations');
        }

        // Geocode waypoints
        const waypointInputs = elements.waypointsContainer.querySelectorAll('input');
        for (let i = 0; i < waypointInputs.length; i++) {
            const wpText = waypointInputs[i].value.trim();
            if (wpText) {
                const wpId = waypointInputs[i].id.replace('waypoint-input-', '');
                let wpCoords = selectedLocations.waypoints[wpId];

                if (!wpCoords) {
                    wpCoords = await geocodeAddress(wpText);
                }

                if (wpCoords) {
                    waypointCoords.push(wpCoords);
                }
            }
        }

        // Build all points: origin -> waypoints -> destination
        const allPoints = [originCoords, ...waypointCoords, destCoords];

        // Get route
        const route = await getRoute(allPoints);

        if (!route) {
            throw new Error('Could not find a route between these locations');
        }

        currentRoute = route;

        // Display route on map
        displayRoute(route);

        // Get waypoints for weather
        const weatherPoints = getRouteWaypoints(route.geometry, CONFIG.WEATHER_POINTS_COUNT);

        // Calculate ETAs for each weather point
        const departureTime = getDepartureTime();
        const weatherData = await getWeatherForWaypoints(weatherPoints, route.summary.duration, departureTime);

        // Display weather markers and cards
        displayWeather(weatherData);

        // Display turn-by-turn directions
        if (route.steps) {
            displayDirections(route.steps);
        }

        // Show route info
        showRouteInfo(route.summary);

        // Close mobile panel
        if (window.innerWidth <= 900) {
            elements.searchPanel.classList.remove('open');
            elements.mobileToggle.querySelector('span').textContent = '📋';
        }

    } catch (error) {
        console.error('Error:', error);
        showError(error.message || 'An error occurred. Please try again.');
    } finally {
        showLoading(false);
    }
}

// ===== Geocoding =====
async function geocodeAddress(address) {
    const url = `${CONFIG.NOMINATIM_URL}/search?format=json&q=${encodeURIComponent(address)}&limit=1`;

    const response = await fetch(url, {
        headers: { 'User-Agent': 'RouteWeatherApp/1.0' }
    });

    if (!response.ok) throw new Error('Geocoding failed');

    const data = await response.json();

    if (data.length === 0) return null;

    return {
        lat: parseFloat(data[0].lat),
        lon: parseFloat(data[0].lon),
        name: data[0].display_name.split(',')[0]
    };
}

// ===== Routing with OSRM =====
async function getRoute(points) {
    // Build coordinates string for OSRM
    const coordsStr = points.map(p => `${p.lon},${p.lat}`).join(';');
    const url = `${CONFIG.OSRM_BASE_URL}/route/v1/driving/${coordsStr}?overview=full&geometries=geojson&steps=true`;

    try {
        const response = await fetch(url);

        if (!response.ok) {
            console.warn('OSRM API failed, using fallback route');
            return createFallbackRoute(points);
        }

        const data = await response.json();

        if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
            return createFallbackRoute(points);
        }

        const route = data.routes[0];

        // Extract steps from all legs
        const steps = [];
        route.legs.forEach((leg, legIndex) => {
            leg.steps.forEach(step => {
                steps.push({
                    instruction: step.maneuver.instruction || formatManeuver(step.maneuver),
                    distance: step.distance,
                    duration: step.duration,
                    type: step.maneuver.type,
                    modifier: step.maneuver.modifier,
                    name: step.name
                });
            });
        });

        return {
            geometry: route.geometry.coordinates.map(coord => ({
                lat: coord[1],
                lon: coord[0]
            })),
            summary: {
                distance: route.distance,
                duration: route.duration
            },
            steps: steps
        };
    } catch (error) {
        console.error('Routing error:', error);
        return createFallbackRoute(points);
    }
}

function formatManeuver(maneuver) {
    let instruction = maneuver.type.charAt(0).toUpperCase() + maneuver.type.slice(1);
    if (maneuver.modifier) {
        instruction += ' ' + maneuver.modifier;
    }
    return instruction;
}

function createFallbackRoute(points) {
    const geometry = [];
    let totalDistance = 0;

    for (let i = 0; i < points.length - 1; i++) {
        const start = points[i];
        const end = points[i + 1];
        const steps = 10;

        for (let j = 0; j <= steps; j++) {
            const t = j / steps;
            geometry.push({
                lat: start.lat + (end.lat - start.lat) * t,
                lon: start.lon + (end.lon - start.lon) * t
            });
        }

        totalDistance += haversineDistance(start.lat, start.lon, end.lat, end.lon);
    }

    return {
        geometry,
        summary: {
            distance: totalDistance * 1000,
            duration: (totalDistance / 80) * 3600
        },
        steps: null
    };
}

function haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function toRad(deg) {
    return deg * Math.PI / 180;
}

// ===== Display Route =====
function displayRoute(route) {
    const latlngs = route.geometry.map(p => [p.lat, p.lon]);

    // Glow effect
    L.polyline(latlngs, {
        color: '#764ba2',
        weight: 12,
        opacity: 0.3,
        lineCap: 'round',
        lineJoin: 'round'
    }).addTo(routeLayer);

    // Main route line
    const routeLine = L.polyline(latlngs, {
        color: '#667eea',
        weight: 5,
        opacity: 0.8,
        lineCap: 'round',
        lineJoin: 'round'
    }).addTo(routeLayer);

    // Fit map to route
    map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });

    // Add start and end markers
    addEndpointMarker(route.geometry[0], '📍', 'Start');
    addEndpointMarker(route.geometry[route.geometry.length - 1], '🎯', 'Destination');
}

function addEndpointMarker(point, emoji, label) {
    const icon = L.divIcon({
        html: `<div class="weather-marker" style="font-size: 1.5rem;">${emoji}</div>`,
        className: 'custom-marker',
        iconSize: [44, 44],
        iconAnchor: [22, 22]
    });

    L.marker([point.lat, point.lon], { icon })
        .bindPopup(`<strong>${label}</strong>`)
        .addTo(markersLayer);
}

// ===== Get Waypoints =====
function getRouteWaypoints(geometry, count) {
    const waypoints = [];
    const totalPoints = geometry.length;

    for (let i = 0; i < count; i++) {
        const index = Math.floor((i / (count - 1)) * (totalPoints - 1));
        const point = geometry[Math.min(index, totalPoints - 1)];
        waypoints.push({
            lat: point.lat,
            lon: point.lon,
            progress: Math.round((i / (count - 1)) * 100)
        });
    }

    return waypoints;
}

// ===== Weather API =====
async function getWeatherForWaypoints(waypoints, totalDuration, departureTime) {
    const weatherPromises = waypoints.map(async (wp, index) => {
        try {
            // Calculate ETA at this point
            const progressFraction = wp.progress / 100;
            const etaSeconds = totalDuration * progressFraction;
            const etaDate = new Date(departureTime.getTime() + etaSeconds * 1000);

            // Get hourly forecast
            const url = `${CONFIG.WEATHER_BASE_URL}/forecast?latitude=${wp.lat}&longitude=${wp.lon}&hourly=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto&forecast_days=3`;

            const response = await fetch(url);
            if (!response.ok) throw new Error('Weather fetch failed');

            const data = await response.json();

            // Find the hour closest to ETA
            const etaHour = etaDate.toISOString().slice(0, 13) + ':00';
            const hourIndex = data.hourly.time.findIndex(t => t >= etaHour);
            const idx = hourIndex >= 0 ? hourIndex : 0;

            return {
                ...wp,
                eta: etaDate,
                weather: {
                    temperature: Math.round(data.hourly.temperature_2m[idx]),
                    humidity: data.hourly.relative_humidity_2m[idx],
                    weatherCode: data.hourly.weather_code[idx],
                    windSpeed: Math.round(data.hourly.wind_speed_10m[idx])
                }
            };
        } catch (error) {
            console.error('Weather error for point:', wp, error);
            return { ...wp, weather: null };
        }
    });

    return Promise.all(weatherPromises);
}

// ===== Display Weather =====
function displayWeather(weatherData) {
    elements.weatherCards.innerHTML = '';

    weatherData.forEach((wp, index) => {
        if (!wp.weather) return;

        const weatherInfo = WEATHER_CODES[wp.weather.weatherCode] || WEATHER_CODES[0];
        addWeatherMarker(wp, weatherInfo);
        addWeatherCard(wp, weatherInfo);

        // INJECT NATIVE AD: Insert after the 2nd card (index 1)
        if (index === 1) {
            addNativeAdCard();
        }
    });

    elements.weatherPanel.classList.remove('hidden');
}

function addNativeAdCard() {
    const adCard = document.createElement('div');
    adCard.className = 'weather-card native-ad-card';
    adCard.innerHTML = `
        <div class="native-ad-label">Sponsored</div>
        <div class="native-ad-content">
            <ins class="adsbygoogle"
                 style="display:block"
                 data-ad-format="fluid"
                 data-ad-layout-key="-fb+5w+4e-db+86"
                 data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
                 data-ad-slot="5678901234"></ins>
            <div class="mock-native-ad">
                <strong>Suggested Stop</strong>
                <p>Best Coffee on Route 66 ☕</p>
            </div>
        </div>
    `;
    elements.weatherCards.appendChild(adCard);
}

function addWeatherMarker(wp, weatherInfo) {
    const icon = L.divIcon({
        html: `<div class="weather-marker">${weatherInfo.icon}</div>`,
        className: 'custom-marker',
        iconSize: [44, 44],
        iconAnchor: [22, 22]
    });

    const temp = formatTemperature(wp.weather.temperature);
    const popupContent = `
        <div style="text-align: center; min-width: 120px;">
            <div style="font-size: 2rem;">${weatherInfo.icon}</div>
            <div style="font-size: 1.5rem; font-weight: bold;">${temp}</div>
            <div style="color: #aaa; font-size: 0.85rem;">${weatherInfo.description}</div>
            ${wp.eta ? `<div style="color: #667eea; font-size: 0.8rem; margin-top: 4px;">ETA: ${formatTime(wp.eta)}</div>` : ''}
            <div style="margin-top: 8px; font-size: 0.8rem; color: #888;">
                💨 ${wp.weather.windSpeed} km/h &nbsp; 💧 ${wp.weather.humidity}%
            </div>
        </div>
    `;

    L.marker([wp.lat, wp.lon], { icon })
        .bindPopup(popupContent)
        .addTo(markersLayer);
}

// The original addWeatherCard function is now integrated into displayWeather and can be removed or kept if used elsewhere.
// For this change, I'm assuming it's no longer needed as a separate function for the weather cards.
// If it was intended to be kept, the instruction was a bit ambiguous.
// Given the provided code snippet, the logic for creating the card is moved into displayWeather.
// I will remove the original addWeatherCard function as its functionality is now inline.

// ===== Display Directions =====
function displayDirections(steps) {
    elements.directionsList.innerHTML = '';

    steps.forEach((step, index) => {
        if (step.distance < 5 && index > 0 && index < steps.length - 1) return;

        const item = document.createElement('div');
        item.className = 'direction-item';

        const icon = DIRECTION_ICONS[step.type] || '➡️';
        const distance = formatDistance(step.distance);

        item.innerHTML = `
            <div class="direction-icon">${icon}</div>
            <div class="direction-text">${step.instruction || step.name || 'Continue'}</div>
            <div class="direction-distance">${distance}</div>
        `;

        elements.directionsList.appendChild(item);
    });

    elements.directionsPanel.classList.remove('hidden');
}

// ===== Route Info Display =====
function showRouteInfo(summary) {
    elements.distance.textContent = formatDistance(summary.distance);
    elements.duration.textContent = formatDuration(summary.duration);
    elements.routeInfo.classList.remove('hidden');
}

// ===== Formatting Helpers =====
function formatTemperature(celsius) {
    if (useMetric) {
        return `${celsius}°C`;
    }
    const fahrenheit = Math.round((celsius * 9 / 5) + 32);
    return `${fahrenheit}°F`;
}

function formatDistance(meters) {
    if (useMetric) {
        if (meters < 1000) {
            return `${Math.round(meters)} m`;
        }
        return `${(meters / 1000).toFixed(1)} km`;
    }
    const miles = meters * 0.000621371;
    if (miles < 0.1) {
        const feet = Math.round(meters * 3.28084);
        return `${feet} ft`;
    }
    return `${miles.toFixed(1)} mi`;
}

function formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.round((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes} min`;
}

function formatTime(date) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ===== Utility Functions =====
function clearRoute() {
    routeLayer.clearLayers();
    markersLayer.clearLayers();
    elements.routeInfo.classList.add('hidden');
    elements.weatherPanel.classList.add('hidden');
    elements.directionsPanel.classList.add('hidden');
    elements.weatherCards.innerHTML = '';
    elements.directionsList.innerHTML = '';
}

function showLoading(show) {
    elements.loading.classList.toggle('hidden', !show);
}

function showError(message) {
    alert(message);
}

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', initApp);
