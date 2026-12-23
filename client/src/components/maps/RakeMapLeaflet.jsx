import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Train, MapPin, Factory, Navigation, Anchor, Package } from 'lucide-react';
import { useEffect, useState } from 'react';

// Fix default marker icon issue
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom marker icons with different colors
const createIcon = (color) => new L.Icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
});

const portIcon = createIcon('blue');
const plantIcon = createIcon('orange');
const rakeIcon = createIcon('green');
const delayedRakeIcon = createIcon('red');
const loadingRakeIcon = createIcon('yellow');
const maintenanceRakeIcon = createIcon('grey');

// ============ LOCATION DATA ============
const PORTS = {
  'Haldia Port': { lat: 22.0333, lng: 88.0833, name: 'Haldia Port', code: 'HALDIA' },
  'Haldia': { lat: 22.0333, lng: 88.0833, name: 'Haldia Port', code: 'HALDIA' },
  'HALDIA': { lat: 22.0333, lng: 88.0833, name: 'Haldia Port', code: 'HALDIA' },
  'Paradip Port': { lat: 20.2644, lng: 86.6947, name: 'Paradip Port', code: 'PARADIP' },
  'Paradip': { lat: 20.2644, lng: 86.6947, name: 'Paradip Port', code: 'PARADIP' },
  'PARADIP': { lat: 20.2644, lng: 86.6947, name: 'Paradip Port', code: 'PARADIP' },
  'Vizag Port': { lat: 17.6868, lng: 83.2185, name: 'Vizag Port', code: 'VIZAG' },
  'Vizag': { lat: 17.6868, lng: 83.2185, name: 'Vizag Port', code: 'VIZAG' },
  'VIZAG': { lat: 17.6868, lng: 83.2185, name: 'Vizag Port', code: 'VIZAG' },
  'Chennai Port': { lat: 13.0827, lng: 80.2707, name: 'Chennai Port', code: 'CHENNAI' },
  'Chennai': { lat: 13.0827, lng: 80.2707, name: 'Chennai Port', code: 'CHENNAI' },
  'Gangavaram Port': { lat: 17.6200, lng: 83.2300, name: 'Gangavaram Port', code: 'GANGAVARAM' }
};

const PLANTS = {
  'Rourkela Steel Plant': { lat: 22.2604, lng: 84.8536, name: 'Rourkela Steel Plant', code: 'RSP' },
  'RSP': { lat: 22.2604, lng: 84.8536, name: 'Rourkela Steel Plant', code: 'RSP' },
  'Bokaro Steel Plant': { lat: 23.6693, lng: 86.1511, name: 'Bokaro Steel Plant', code: 'BSP' },
  'BSP': { lat: 23.6693, lng: 86.1511, name: 'Bokaro Steel Plant', code: 'BSP' },
  'Bhilai Steel Plant': { lat: 21.1938, lng: 81.3509, name: 'Bhilai Steel Plant', code: 'BSL' },
  'BSL': { lat: 21.1938, lng: 81.3509, name: 'Bhilai Steel Plant', code: 'BSL' },
  'Durgapur Steel Plant': { lat: 23.5204, lng: 87.3119, name: 'Durgapur Steel Plant', code: 'DSP' },
  'DSP': { lat: 23.5204, lng: 87.3119, name: 'Durgapur Steel Plant', code: 'DSP' },
  'IISCO Steel Plant': { lat: 23.6800, lng: 86.9500, name: 'IISCO Steel Plant', code: 'ISP' },
  'ISP': { lat: 23.6800, lng: 86.9500, name: 'IISCO Steel Plant', code: 'ISP' },
  'Visakhapatnam Steel Plant': { lat: 17.7200, lng: 83.3000, name: 'Visakhapatnam Steel Plant', code: 'VSP' },
  'VSP': { lat: 17.7200, lng: 83.3000, name: 'Visakhapatnam Steel Plant', code: 'VSP' }
};

const JUNCTIONS = {
  'Kharagpur Junction': { lat: 22.3460, lng: 87.3236, name: 'Kharagpur Junction' },
  'Kharagpur Jn': { lat: 22.3460, lng: 87.3236, name: 'Kharagpur Junction' },
  'Kharagpur': { lat: 22.3460, lng: 87.3236, name: 'Kharagpur Junction' },
  'Tatanagar': { lat: 22.7925, lng: 86.1842, name: 'Tatanagar Junction' },
  'Rourkela': { lat: 22.2604, lng: 84.8536, name: 'Rourkela' },
  'Jharsuguda': { lat: 21.8554, lng: 84.0062, name: 'Jharsuguda Junction' },
  'Bilaspur': { lat: 22.0796, lng: 82.1391, name: 'Bilaspur Junction' },
  'Howrah': { lat: 22.5958, lng: 88.2636, name: 'Howrah Junction' },
  'Cuttack': { lat: 20.4625, lng: 85.8830, name: 'Cuttack Junction' },
  'Bhubaneswar': { lat: 20.2961, lng: 85.8245, name: 'Bhubaneswar' },
  'Raipur': { lat: 21.2514, lng: 81.6296, name: 'Raipur Junction' },
  'Nagpur': { lat: 21.1458, lng: 79.0882, name: 'Nagpur Junction' },
  'Haldia Yard': { lat: 22.0500, lng: 88.1000, name: 'Haldia Yard' },
  'Kharagpur Workshop': { lat: 22.3500, lng: 87.3300, name: 'Kharagpur Workshop' }
};

const ALL_LOCATIONS = { ...PORTS, ...PLANTS, ...JUNCTIONS };


// ============ ROUTE WAYPOINTS ============
// Define realistic rail routes between ports and plants
const ROUTES = {
  'Haldia-RSP': [
    { lat: 22.0333, lng: 88.0833 }, // Haldia
    { lat: 22.3460, lng: 87.3236 }, // Kharagpur
    { lat: 22.7925, lng: 86.1842 }, // Tatanagar
    { lat: 22.2604, lng: 84.8536 }  // Rourkela
  ],
  'Haldia-BSP': [
    { lat: 22.0333, lng: 88.0833 }, // Haldia
    { lat: 22.3460, lng: 87.3236 }, // Kharagpur
    { lat: 23.5204, lng: 87.3119 }, // Durgapur
    { lat: 23.6693, lng: 86.1511 }  // Bokaro
  ],
  'Haldia-DSP': [
    { lat: 22.0333, lng: 88.0833 }, // Haldia
    { lat: 22.3460, lng: 87.3236 }, // Kharagpur
    { lat: 23.5204, lng: 87.3119 }  // Durgapur
  ],
  'Paradip-RSP': [
    { lat: 20.2644, lng: 86.6947 }, // Paradip
    { lat: 20.4625, lng: 85.8830 }, // Cuttack
    { lat: 21.8554, lng: 84.0062 }, // Jharsuguda
    { lat: 22.2604, lng: 84.8536 }  // Rourkela
  ],
  'Paradip-BSP': [
    { lat: 20.2644, lng: 86.6947 }, // Paradip
    { lat: 20.4625, lng: 85.8830 }, // Cuttack
    { lat: 22.7925, lng: 86.1842 }, // Tatanagar
    { lat: 23.6693, lng: 86.1511 }  // Bokaro
  ],
  'Vizag-BSL': [
    { lat: 17.6868, lng: 83.2185 }, // Vizag
    { lat: 21.1458, lng: 79.0882 }, // Nagpur
    { lat: 21.1938, lng: 81.3509 }  // Bhilai
  ],
  'Vizag-RSP': [
    { lat: 17.6868, lng: 83.2185 }, // Vizag
    { lat: 20.2961, lng: 85.8245 }, // Bhubaneswar
    { lat: 21.8554, lng: 84.0062 }, // Jharsuguda
    { lat: 22.2604, lng: 84.8536 }  // Rourkela
  ]
};

// Get route key from origin and destination
const getRouteKey = (origin, destination) => {
  const originCode = PORTS[origin]?.code || origin?.split(' ')[0];
  const destCode = PLANTS[destination]?.code || destination?.split(' ')[0];
  return `${originCode}-${destCode}`;
};

// Get coordinates for a location
const getCoordinates = (location) => {
  if (!location) return null;
  return ALL_LOCATIONS[location] || null;
};

// Calculate position along a route based on progress
const getPositionAlongRoute = (route, progress) => {
  if (!route || route.length < 2) return null;
  
  const totalSegments = route.length - 1;
  const progressPerSegment = 100 / totalSegments;
  const currentSegment = Math.min(Math.floor(progress / progressPerSegment), totalSegments - 1);
  const segmentProgress = (progress - (currentSegment * progressPerSegment)) / progressPerSegment;
  
  const start = route[currentSegment];
  const end = route[currentSegment + 1];
  
  return {
    lat: start.lat + (end.lat - start.lat) * segmentProgress,
    lng: start.lng + (end.lng - start.lng) * segmentProgress
  };
};

// Get route path for a rake
const getRoutePath = (origin, destination) => {
  const routeKey = getRouteKey(origin, destination);
  if (ROUTES[routeKey]) {
    return ROUTES[routeKey].map(p => [p.lat, p.lng]);
  }
  
  // Fallback to direct route
  const originCoords = getCoordinates(origin);
  const destCoords = getCoordinates(destination);
  if (originCoords && destCoords) {
    return [[originCoords.lat, originCoords.lng], [destCoords.lat, destCoords.lng]];
  }
  return [];
};

// ============ MAP CONTROLLER ============
const MapController = ({ selectedRake, rakes }) => {
  const map = useMap();
  
  useEffect(() => {
    if (selectedRake?.position) {
      map.flyTo([selectedRake.position.lat, selectedRake.position.lng], 8, {
        duration: 1
      });
    }
  }, [selectedRake, map]);
  
  return null;
};

// ============ ANIMATED RAKE MARKER ============
const AnimatedRakeMarker = ({ rake, isSelected, onSelect }) => {
  const [position, setPosition] = useState(rake.position);
  
  // Animate position updates
  useEffect(() => {
    if (rake.position) {
      setPosition(rake.position);
    }
  }, [rake.position]);
  
  if (!position) return null;
  
  const getIcon = () => {
    if (rake.status === 'delayed' || rake.delay > 0) return delayedRakeIcon;
    if (rake.status === 'loading') return loadingRakeIcon;
    if (rake.status === 'maintenance') return maintenanceRakeIcon;
    return rakeIcon;
  };
  
  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={getIcon()}
      eventHandlers={{ click: () => onSelect && onSelect(rake) }}
    >
      <Popup>
        <div className="p-3 min-w-[220px]">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b">
            <Train className="w-5 h-5 text-green-600" />
            <span className="font-bold text-lg">{rake.rakeId}</span>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Status:</span>
              <span className={`font-semibold px-2 py-0.5 rounded ${
                rake.status === 'delayed' ? 'bg-red-100 text-red-700' :
                rake.status === 'in-transit' ? 'bg-blue-100 text-blue-700' :
                rake.status === 'loading' ? 'bg-yellow-100 text-yellow-700' :
                'bg-green-100 text-green-700'
              }`}>{rake.status}</span>
            </div>
            {rake.origin && rake.destination && (
              <>
                <div className="flex justify-between">
                  <span className="text-gray-500">From:</span>
                  <span className="font-medium">{rake.origin}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">To:</span>
                  <span className="font-medium">{rake.destination}</span>
                </div>
              </>
            )}
            {rake.progress && (
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-gray-500">Progress:</span>
                  <span className="font-medium">{rake.progress}%</span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-blue-500 rounded-full"
                    style={{ width: `${rake.progress}%` }}
                  />
                </div>
              </div>
            )}
            {rake.delay > 0 && (
              <div className="flex justify-between text-red-600">
                <span>Delay:</span>
                <span className="font-bold">+{rake.delay} hours</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-gray-500">Cargo:</span>
              <span className="font-medium">{(rake.cargo || 3540).toLocaleString()} MT</span>
            </div>
          </div>
        </div>
      </Popup>
    </Marker>
  );
};


// ============ MAIN COMPONENT ============
const RakeMapLeaflet = ({ rakes = [], height = '100%', selectedRake = null, onRakeSelect, showAllLocations = true }) => {
  
  // Process rakes for display
  const processedRakes = rakes.map(rake => {
    const origin = rake.route?.origin || rake.from || rake.origin;
    const destination = rake.route?.destination || rake.to || rake.destination;
    const currentLoc = rake.currentLocation?.name || rake.currentLocation;
    const progress = rake.progress || (rake.status === 'in-transit' ? Math.floor(Math.random() * 60) + 20 : 0);
    
    let position = null;
    let routePath = [];
    
    // Get route path
    if (origin && destination) {
      routePath = getRoutePath(origin, destination);
      
      // Calculate position along route for in-transit rakes
      if (rake.status === 'in-transit' && routePath.length > 0) {
        const routeKey = getRouteKey(origin, destination);
        const route = ROUTES[routeKey] || [getCoordinates(origin), getCoordinates(destination)].filter(Boolean);
        position = getPositionAlongRoute(route, progress);
      }
    }
    
    // If no position yet, use current location
    if (!position && currentLoc) {
      const coords = getCoordinates(currentLoc);
      if (coords) {
        position = { lat: coords.lat, lng: coords.lng };
      }
    }
    
    // Fallback to origin
    if (!position && origin) {
      const coords = getCoordinates(origin);
      if (coords) {
        position = { lat: coords.lat, lng: coords.lng };
      }
    }
    
    return {
      ...rake,
      id: rake._id || rake.id,
      rakeId: rake.rakeId || rake.rakeNumber,
      origin,
      destination,
      position,
      progress,
      routePath,
      cargo: rake.cargo || rake.quantity || 3540
    };
  }).filter(r => r.position);

  // Get unique ports for markers (only show main ports)
  const portMarkers = [
    { ...PORTS['Haldia Port'], id: 'haldia' },
    { ...PORTS['Paradip Port'], id: 'paradip' },
    { ...PORTS['Vizag Port'], id: 'vizag' },
    { ...PORTS['Chennai Port'], id: 'chennai' }
  ];

  // Get unique plants for markers
  const plantMarkers = [
    { ...PLANTS['Rourkela Steel Plant'], id: 'rsp' },
    { ...PLANTS['Bokaro Steel Plant'], id: 'bsp' },
    { ...PLANTS['Bhilai Steel Plant'], id: 'bsl' },
    { ...PLANTS['Durgapur Steel Plant'], id: 'dsp' },
    { ...PLANTS['IISCO Steel Plant'], id: 'isp' },
    { ...PLANTS['Visakhapatnam Steel Plant'], id: 'vsp' }
  ];

  // Center map on Eastern India (where most operations are)
  const center = [21.5, 84.5];

  return (
    <div style={{ height, width: '100%' }} className="relative">
      <MapContainer
        center={center}
        zoom={6}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        <MapController selectedRake={selectedRake ? processedRakes.find(r => r.id === selectedRake.id) : null} rakes={processedRakes} />

        {/* Port Markers */}
        {showAllLocations && portMarkers.map(port => (
          <Marker key={port.id} position={[port.lat, port.lng]} icon={portIcon}>
            <Popup>
              <div className="p-3 min-w-[180px]">
                <div className="flex items-center gap-2 mb-2">
                  <Anchor className="w-5 h-5 text-blue-600" />
                  <span className="font-bold text-blue-800">{port.name}</span>
                </div>
                <div className="text-sm text-gray-600 space-y-1">
                  <p>Code: <span className="font-medium">{port.code}</span></p>
                  <p>Type: <span className="font-medium">Origin Port</span></p>
                  <p className="text-xs text-gray-400">Click rakes to track shipments from this port</p>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Plant Markers */}
        {showAllLocations && plantMarkers.map(plant => (
          <Marker key={plant.id} position={[plant.lat, plant.lng]} icon={plantIcon}>
            <Popup>
              <div className="p-3 min-w-[180px]">
                <div className="flex items-center gap-2 mb-2">
                  <Factory className="w-5 h-5 text-orange-600" />
                  <span className="font-bold text-orange-800">{plant.name}</span>
                </div>
                <div className="text-sm text-gray-600 space-y-1">
                  <p>Code: <span className="font-medium">{plant.code}</span></p>
                  <p>Type: <span className="font-medium">Destination Plant</span></p>
                  <p className="text-xs text-gray-400">Steel manufacturing facility</p>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Route Lines - Draw all active routes */}
        {processedRakes.filter(r => r.routePath.length > 0).map(rake => {
          const isSelected = selectedRake?.id === rake.id;
          const isDelayed = rake.status === 'delayed' || rake.delay > 0;
          
          return (
            <Polyline
              key={`route-${rake.id}`}
              positions={rake.routePath}
              pathOptions={{
                color: isDelayed ? '#ef4444' : isSelected ? '#3b82f6' : '#94a3b8',
                weight: isSelected ? 4 : 2,
                opacity: isSelected ? 1 : 0.6,
                dashArray: rake.status === 'in-transit' ? '10, 10' : undefined
              }}
            />
          );
        })}

        {/* Progress indicator on route */}
        {processedRakes.filter(r => r.status === 'in-transit' && r.routePath.length > 0).map(rake => {
          const isSelected = selectedRake?.id === rake.id;
          if (!isSelected) return null;
          
          // Draw completed portion of route
          const completedPath = rake.routePath.slice(0, Math.ceil(rake.routePath.length * rake.progress / 100) + 1);
          if (rake.position) {
            completedPath.push([rake.position.lat, rake.position.lng]);
          }
          
          return (
            <Polyline
              key={`progress-${rake.id}`}
              positions={completedPath}
              pathOptions={{
                color: '#22c55e',
                weight: 4,
                opacity: 1
              }}
            />
          );
        })}

        {/* Rake Markers */}
        {processedRakes.map(rake => (
          <AnimatedRakeMarker
            key={rake.id}
            rake={rake}
            isSelected={selectedRake?.id === rake.id}
            onSelect={onRakeSelect}
          />
        ))}

        {/* Origin/Destination highlights for selected rake */}
        {selectedRake && processedRakes.find(r => r.id === selectedRake.id) && (() => {
          const rake = processedRakes.find(r => r.id === selectedRake.id);
          const originCoords = getCoordinates(rake.origin);
          const destCoords = getCoordinates(rake.destination);
          
          return (
            <>
              {originCoords && (
                <CircleMarker
                  center={[originCoords.lat, originCoords.lng]}
                  radius={12}
                  pathOptions={{ color: '#22c55e', fillColor: '#22c55e', fillOpacity: 0.3, weight: 3 }}
                />
              )}
              {destCoords && (
                <CircleMarker
                  center={[destCoords.lat, destCoords.lng]}
                  radius={12}
                  pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.3, weight: 3 }}
                />
              )}
            </>
          );
        })()}
      </MapContainer>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur rounded-xl shadow-lg p-4 z-[1000]">
        <p className="text-xs font-bold text-gray-700 mb-3 uppercase tracking-wide">Legend</p>
        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full bg-blue-500 shadow"></div>
            <span className="text-gray-700">Ports (Origin)</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full bg-orange-500 shadow"></div>
            <span className="text-gray-700">Steel Plants (Destination)</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full bg-green-500 shadow"></div>
            <span className="text-gray-700">Rakes (On Time)</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full bg-red-500 shadow"></div>
            <span className="text-gray-700">Rakes (Delayed)</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full bg-yellow-500 shadow"></div>
            <span className="text-gray-700">Rakes (Loading)</span>
          </div>
          <div className="flex items-center gap-3 pt-2 border-t border-gray-200">
            <div className="w-8 h-0.5 bg-blue-500 border-dashed border-b-2 border-blue-500"></div>
            <span className="text-gray-700">Active Route</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-0.5 bg-green-500"></div>
            <span className="text-gray-700">Completed</span>
          </div>
        </div>
      </div>

      {/* Stats Overlay */}
      <div className="absolute top-4 right-4 bg-white/95 backdrop-blur rounded-xl shadow-lg p-4 z-[1000]">
        <p className="text-xs font-bold text-gray-700 mb-2 uppercase tracking-wide">Live Tracking</p>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold text-gray-900">{processedRakes.length}</span>
          <span className="text-sm text-gray-500">rakes</span>
        </div>
        <div className="mt-2 pt-2 border-t border-gray-200 space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-gray-500">In Transit:</span>
            <span className="font-semibold text-blue-600">{processedRakes.filter(r => r.status === 'in-transit').length}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Delayed:</span>
            <span className="font-semibold text-red-600">{processedRakes.filter(r => r.status === 'delayed' || r.delay > 0).length}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Loading:</span>
            <span className="font-semibold text-yellow-600">{processedRakes.filter(r => r.status === 'loading').length}</span>
          </div>
        </div>
      </div>

      {/* Selected Rake Info */}
      {selectedRake && processedRakes.find(r => r.id === selectedRake.id) && (
        <div className="absolute top-4 left-4 bg-white/95 backdrop-blur rounded-xl shadow-lg p-4 z-[1000] max-w-xs">
          <div className="flex items-center gap-2 mb-2">
            <Train className="w-5 h-5 text-green-600" />
            <span className="font-bold text-gray-900">{selectedRake.rakeId}</span>
          </div>
          {selectedRake.from && selectedRake.to && (
            <div className="text-sm space-y-1">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <span className="text-gray-600">{selectedRake.from}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500"></div>
                <span className="text-gray-600">{selectedRake.to}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RakeMapLeaflet;
