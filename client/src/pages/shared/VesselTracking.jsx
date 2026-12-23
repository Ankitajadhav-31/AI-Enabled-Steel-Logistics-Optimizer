import { useState } from 'react';
import { Map, Ship, Navigation, Clock, Filter, Search, MapPin, Anchor, AlertTriangle, Radio } from 'lucide-react';
import { useVessels } from '../../hooks/useVessels';
import { usePorts } from '../../hooks/usePorts';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';
import VesselMap from '../../components/VesselMap';
import VesselMapLeaflet from '../../components/maps/VesselMapLeaflet';

const VesselTracking = () => {
  const [selectedVessel, setSelectedVessel] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const { vessels, loading, error, fetchVessels } = useVessels();
  const { ports } = usePorts();

  if (loading) return <LoadingSpinner message="Loading vessel tracking..." />;
  if (error) return <ErrorMessage error={error} onRetry={fetchVessels} />;

  if (!vessels || vessels.length === 0) {
    return (
      <EmptyState 
        icon={Ship}
        title="No Vessels Found" 
        message="No vessels are currently being tracked."
      />
    );
  }

  // Transform vessels for tracking display
  const vesselsData = (vessels || []).map((vessel, idx) => {
    if (!vessel) return null;
    
    // Safely extract cargo type
    let cargoType = 'Coking Coal';
    if (typeof vessel.cargo === 'object' && vessel.cargo !== null) {
      cargoType = vessel.cargo.type?.replace('-', ' ').toUpperCase() || 'Coking Coal';
    } else if (typeof vessel.cargo === 'string') {
      cargoType = vessel.cargo;
    } else if (vessel.cargoType) {
      cargoType = vessel.cargoType;
    }

    // Safely extract cargo quantity
    let cargoQuantity = 0;
    if (typeof vessel.cargo === 'object' && vessel.cargo !== null) {
      cargoQuantity = vessel.cargo.quantity || 0;
    } else if (vessel.cargoQuantity) {
      cargoQuantity = vessel.cargoQuantity;
    }

    return {
      id: vessel.vesselCode || vessel._id || `vessel-${idx}`,
      name: vessel.vesselName || vessel.name || 'Unknown Vessel',
      lat: vessel.currentLocation?.latitude || null,
      lng: vessel.currentLocation?.longitude || null,
      status: vessel.status || 'in-transit',
      speed: vessel.speed || null,
      eta: vessel.eta ? new Date(vessel.eta).toLocaleDateString() : 'TBD',
      destination: vessel.dischargePort || 'TBD',
      cargo: cargoType || 'N/A',
      quantity: `${(cargoQuantity || 0).toLocaleString()} MT`,
      lastUpdate: vessel.currentLocation?.lastUpdated 
        ? new Date(vessel.currentLocation.lastUpdated).toLocaleString() 
        : vessel.updatedAt 
        ? new Date(vessel.updatedAt).toLocaleString()
        : 'N/A',
      route: []
    };
  }).filter(Boolean); // Remove any null entries

  const filteredVessels = vesselsData.filter(v => {
    const matchesStatus = filterStatus === 'all' || v.status === filterStatus || 
                         (filterStatus === 'sailing' && v.status === 'in-transit');
    const matchesSearch = (v.name || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                         (v.id || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const stats = [
    { label: 'Total Vessels', value: vesselsData.length, icon: Ship, color: 'bg-blue-500' },
    { label: 'In Transit', value: vesselsData.filter(v => v.status === 'in-transit' || v.status === 'sailing').length, icon: Navigation, color: 'bg-green-500' },
    { label: 'Arrived', value: vesselsData.filter(v => v.status === 'arrived' || v.status === 'berthed').length, icon: Anchor, color: 'bg-purple-500' },
    { label: 'Delayed', value: vesselsData.filter(v => v.status === 'delayed').length, icon: AlertTriangle, color: 'bg-red-500' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Live Vessel Tracking</h1>
        <p className="text-gray-600 mt-1">Real-time monitoring of vessel positions and status</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div key={idx} className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">{stat.label}</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{stat.value}</p>
                </div>
                <div className={`${stat.color} p-3 rounded-lg`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive Map */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Vessel Map</h3>
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-green-500 animate-pulse" />
              <span className="text-sm text-gray-600">Live Tracking</span>
            </div>
          </div>
          
          {/* Map Container - Leaflet Map */}
          <VesselMapLeaflet vessels={vessels} />
        </div>

        {/* Vessel List */}
        <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">
          <div className="space-y-4 mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Active Vessels</h3>
            
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search vessels..."
                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Filter */}
            <div className="flex gap-2">
              {['all', 'in-transit', 'arrived', 'delayed'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    filterStatus === status
                      ? 'bg-primary text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {status === 'all' ? 'All' : status === 'in-transit' ? 'In Transit' : status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {filteredVessels.map((vessel) => (
              <div 
                key={vessel.id} 
                className={`p-4 rounded-lg cursor-pointer transition-all ${
                  selectedVessel?.id === vessel.id
                    ? 'bg-blue-50 border-2 border-blue-300'
                    : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'
                }`}
                onClick={() => setSelectedVessel(vessel)}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Ship className={`w-5 h-5 ${
                      vessel.status === 'in-transit' || vessel.status === 'sailing' ? 'text-blue-600' :
                      vessel.status === 'arrived' || vessel.status === 'berthed' ? 'text-green-600' :
                      vessel.status === 'delayed' ? 'text-red-600' :
                      'text-gray-600'
                    }`} />
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{vessel.name}</p>
                      <p className="text-xs text-gray-500">{vessel.id}</p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    vessel.status === 'in-transit' || vessel.status === 'sailing' ? 'bg-blue-100 text-blue-700' :
                    vessel.status === 'arrived' || vessel.status === 'berthed' ? 'bg-green-100 text-green-700' :
                    vessel.status === 'delayed' ? 'bg-red-100 text-red-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {vessel.status === 'in-transit' ? 'In Transit' : vessel.status}
                  </span>
                </div>
                
                <div className="space-y-1.5 text-xs text-gray-600">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{vessel.destination}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Speed: {vessel.speed} knots</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>ETA: {vessel.eta}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-gray-200 mt-2">
                    <span className="text-gray-500">{vessel.cargo || 'N/A'} • {vessel.quantity || 'N/A'}</span>
                    <span className="text-gray-400">{vessel.lastUpdate || 'N/A'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Vessel Details */}
      {selectedVessel && (
        <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Vessel Details: {selectedVessel.name || 'Unknown'}</h3>
            <button 
              onClick={() => setSelectedVessel(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div>
              <p className="text-sm text-gray-600 mb-1">Vessel ID</p>
              <p className="font-semibold text-gray-900">{selectedVessel.id || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Current Position</p>
              <p className="font-semibold text-gray-900">
                {selectedVessel.lat ? `${selectedVessel.lat}°N, ${selectedVessel.lng}°E` : 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Cargo Type</p>
              <p className="font-semibold text-gray-900">
                {typeof selectedVessel.cargo === 'string' 
                  ? selectedVessel.cargo 
                  : selectedVessel.cargo?.type?.replace('-', ' ').toUpperCase() || 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Quantity</p>
              <p className="font-semibold text-gray-900">
                {selectedVessel.quantity || 
                 (selectedVessel.cargo?.quantity ? `${selectedVessel.cargo.quantity.toLocaleString()} MT` : 'N/A')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VesselTracking;
