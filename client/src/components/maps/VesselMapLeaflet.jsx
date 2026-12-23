import LeafletMap from './LeafletMap';
import { Ship } from 'lucide-react';

const VesselMapLeaflet = ({ vessels = [] }) => {
  const markers = vessels
    .filter(v => v.currentLocation?.latitude && v.currentLocation?.longitude)
    .map(vessel => ({
      id: vessel._id,
      lat: vessel.currentLocation.latitude,
      lng: vessel.currentLocation.longitude,
      title: vessel.vesselName || vessel.vesselCode,
      description: `${vessel.cargo?.type || 'Unknown'} - ${vessel.cargo?.quantity?.toLocaleString() || 0} MT`,
      status: vessel.status,
      type: 'vessel',
      additionalInfo: vessel.eta ? `ETA: ${new Date(vessel.eta).toLocaleDateString()}` : null
    }));

  // Calculate center based on markers
  const center = markers.length > 0
    ? [
        markers.reduce((sum, m) => sum + m.lat, 0) / markers.length,
        markers.reduce((sum, m) => sum + m.lng, 0) / markers.length
      ]
    : [20.5937, 78.9629];

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center gap-2 mb-4">
        <Ship className="w-6 h-6 text-blue-600" />
        <h2 className="text-xl font-bold text-gray-900">Vessel Tracking</h2>
        <span className="ml-auto text-sm text-gray-500">
          {markers.length} vessel{markers.length !== 1 ? 's' : ''} on map
        </span>
      </div>
      
      {markers.length === 0 ? (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
          <Ship className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600">No vessels with location data available</p>
          <p className="text-sm text-gray-500 mt-1">Vessels need latitude and longitude coordinates to appear on the map</p>
        </div>
      ) : (
        <LeafletMap 
          markers={markers} 
          center={center}
          zoom={markers.length === 1 ? 8 : 5}
        />
      )}
    </div>
  );
};

export default VesselMapLeaflet;
