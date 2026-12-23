import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet default marker icon issue
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom vessel icon based on status
const createVesselIcon = (status) => {
  const color = status === 'in-transit' || status === 'sailing' ? '#3B82F6' : 
                status === 'berthed' || status === 'arrived' ? '#10B981' : 
                status === 'delayed' ? '#EF4444' : '#6B7280';
  
  return L.divIcon({
    className: 'custom-vessel-marker',
    html: `
      <div style="
        background: ${color};
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        cursor: pointer;
      ">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="white" stroke="white" stroke-width="2">
          <path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 21V7M2 7l11-4 9 4"/>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
};

// Custom port icon
const createPortIcon = () => {
  return L.divIcon({
    className: 'custom-port-marker',
    html: `
      <div style="
        background: #8B5CF6;
        width: 28px;
        height: 28px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 2px solid white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        cursor: pointer;
      ">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
          <path d="M12 2L2 7v10l10 5 10-5V7L12 2z"/>
        </svg>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14]
  });
};

const VesselMap = ({ vessels = [], ports = [], selectedVessel, onVesselSelect }) => {
  // Default center (India - Arabian Sea / Bay of Bengal)
  const defaultCenter = [15.0, 80.0];
  const defaultZoom = 5;

  // Indian ports coordinates (major east coast ports)
  const portLocations = {
    'Paradip': [20.2644, 86.6947],
    'Haldia': [22.0333, 88.0833],
    'Vizag': [17.6868, 83.2185],
    'Visakhapatnam': [17.6868, 83.2185],
    'Chennai': [13.0827, 80.2707],
    'Tuticorin': [8.7642, 78.1348],
    'Kandla': [23.0333, 70.2167],
    'Mumbai': [18.9388, 72.8354],
    'Kolkata': [22.5726, 88.3639]
  };

  return (
    <MapContainer
      center={defaultCenter}
      zoom={defaultZoom}
      style={{ height: '100%', width: '100%', borderRadius: '0.5rem' }}
      scrollWheelZoom={true}
    >
      {/* Base Map Layer - OpenStreetMap */}
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Vessel Markers */}
      {vessels && vessels.length > 0 && vessels.map((vessel) => {
        // Check if vessel has location data
        if (!vessel.currentLocation?.latitude || !vessel.currentLocation?.longitude) {
          return null;
        }

        const position = [vessel.currentLocation.latitude, vessel.currentLocation.longitude];

        return (
          <Marker
            key={vessel._id || vessel.vesselCode}
            position={position}
            icon={createVesselIcon(vessel.status)}
            eventHandlers={{
              click: () => onVesselSelect && onVesselSelect(vessel)
            }}
          >
            <Popup>
              <div className="p-2 min-w-[200px]">
                <h3 className="font-bold text-gray-900 mb-2 text-base">{vessel.vesselName || vessel.name}</h3>
                <div className="space-y-1 text-sm">
                  <p><strong>Code:</strong> {vessel.vesselCode}</p>
                  {vessel.imo && <p><strong>IMO:</strong> {vessel.imo}</p>}
                  <p>
                    <strong>Status:</strong>{' '}
                    <span className={`ml-1 px-2 py-0.5 rounded text-xs font-medium ${
                      vessel.status === 'in-transit' || vessel.status === 'sailing' ? 'bg-blue-100 text-blue-700' :
                      vessel.status === 'berthed' || vessel.status === 'arrived' ? 'bg-green-100 text-green-700' :
                      vessel.status === 'delayed' ? 'bg-red-100 text-red-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {vessel.status}
                    </span>
                  </p>
                  {vessel.cargo && (
                    <>
                      <p><strong>Cargo:</strong> {vessel.cargo.type?.replace('-', ' ').toUpperCase()}</p>
                      <p><strong>Quantity:</strong> {vessel.cargo.quantity?.toLocaleString()} MT</p>
                    </>
                  )}
                  {vessel.eta && (
                    <p><strong>ETA:</strong> {new Date(vessel.eta).toLocaleDateString()}</p>
                  )}
                  {vessel.currentLocation?.lastUpdated && (
                    <p className="text-xs text-gray-500 mt-2 pt-2 border-t border-gray-200">
                      Last updated: {new Date(vessel.currentLocation.lastUpdated).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            </Popup>

            {/* Vessel range circle (50km radius) */}
            <Circle
              center={position}
              radius={50000}
              pathOptions={{
                color: vessel.status === 'in-transit' || vessel.status === 'sailing' ? '#3B82F6' : '#10B981',
                fillColor: vessel.status === 'in-transit' || vessel.status === 'sailing' ? '#3B82F6' : '#10B981',
                fillOpacity: 0.05,
                weight: 1,
                opacity: 0.3
              }}
            />
          </Marker>
        );
      })}

      {/* Port Markers */}
      {ports && ports.length > 0 && ports.map((port) => {
        // Try to get coordinates from port data or use predefined locations
        let portCoords = null;
        
        if (port.location?.latitude && port.location?.longitude) {
          portCoords = [port.location.latitude, port.location.longitude];
        } else {
          portCoords = portLocations[port.name] || portLocations[port.code];
        }

        if (!portCoords) return null;

        return (
          <Marker
            key={port._id || port.code}
            position={portCoords}
            icon={createPortIcon()}
          >
            <Popup>
              <div className="p-2 min-w-[200px]">
                <h3 className="font-bold text-gray-900 mb-2 text-base">{port.name}</h3>
                <div className="space-y-1 text-sm">
                  <p><strong>Code:</strong> {port.code}</p>
                  {port.berths && <p><strong>Berths:</strong> {port.berths}</p>}
                  {port.capacity?.coal && (
                    <p><strong>Coal Capacity:</strong> {port.capacity.coal.toLocaleString()} MT</p>
                  )}
                  {port.capacity?.limestone && (
                    <p><strong>Limestone Capacity:</strong> {port.capacity.limestone.toLocaleString()} MT</p>
                  )}
                  {port.currentStatus && (
                    <>
                      <p className="pt-2 border-t border-gray-200 mt-2">
                        <strong>Occupancy:</strong> {port.currentStatus.occupancy}%
                      </p>
                      <p><strong>Vessels at Port:</strong> {port.currentStatus.vesselsAtPort || 0}</p>
                      {port.currentStatus.avgWaitTime && (
                        <p><strong>Avg Wait Time:</strong> {port.currentStatus.avgWaitTime}h</p>
                      )}
                    </>
                  )}
                </div>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
};

export default VesselMap;
