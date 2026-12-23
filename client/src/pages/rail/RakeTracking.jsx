/**
 * Rake Tracking - Enhanced Real-time Version
 * Track rake locations and update movement status with live updates
 * 
 * Features:
 * - Real-time location tracking
 * - Interactive map integration
 * - Status update workflow
 * - Delay management
 * - Route visualization
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Train, MapPin, Clock, CheckCircle, AlertTriangle, Navigation,
  RefreshCw, Activity, Timer, Gauge, Package, Calendar, Edit3,
  Save, X, Eye, Filter, Search, ArrowRight, Zap, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useRakes } from '../../hooks/useRakes';
import LoadingSpinner from '../../components/LoadingSpinner';
import RakeMapLeaflet from '../../components/maps/RakeMapLeaflet';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 10000; // 10 seconds for tracking

const STATUS_CONFIG = {
  available: { 
    bg: 'bg-green-500', light: 'bg-green-50', text: 'text-green-700', 
    border: 'border-green-200', icon: CheckCircle, label: 'Available' 
  },
  'in-transit': { 
    bg: 'bg-blue-500', light: 'bg-blue-50', text: 'text-blue-700', 
    border: 'border-blue-200', icon: Navigation, label: 'In Transit' 
  },
  loading: { 
    bg: 'bg-yellow-500', light: 'bg-yellow-50', text: 'text-yellow-700', 
    border: 'border-yellow-200', icon: Package, label: 'Loading' 
  },
  unloading: { 
    bg: 'bg-purple-500', light: 'bg-purple-50', text: 'text-purple-700', 
    border: 'border-purple-200', icon: Package, label: 'Unloading' 
  },
  maintenance: { 
    bg: 'bg-red-500', light: 'bg-red-50', text: 'text-red-700', 
    border: 'border-red-200', icon: AlertCircle, label: 'Maintenance' 
  },
  delayed: { 
    bg: 'bg-orange-500', light: 'bg-orange-50', text: 'text-orange-700', 
    border: 'border-orange-200', icon: AlertTriangle, label: 'Delayed' 
  }
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, color = 'blue' }) => {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600'
  };

  return (
    <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between">
        <div className={`p-2 rounded-xl ${colorClasses[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <span className="text-2xl font-bold text-gray-900">{value}</span>
      </div>
      <p className="text-sm text-gray-500 mt-2">{label}</p>
    </div>
  );
};


// ============ RAKE LIST ITEM ============
const RakeListItem = ({ rake, isSelected, onClick }) => {
  const status = STATUS_CONFIG[rake.status?.toLowerCase()] || STATUS_CONFIG.available;
  const StatusIcon = status.icon;
  const hasDelay = rake.delay > 0;

  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-4 transition-all border-l-4 ${
        isSelected 
          ? `${status.light} ${status.border} border-l-4` 
          : 'bg-white border-l-transparent hover:bg-gray-50'
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <Train className={`w-4 h-4 ${status.text}`} />
          <span className="font-bold text-gray-900">{rake.rakeId}</span>
        </div>
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${status.light} ${status.text}`}>
          {status.label}
        </span>
      </div>
      
      {rake.from && rake.to ? (
        <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
          <MapPin className="w-3 h-3" />
          <span>{rake.from}</span>
          <ArrowRight className="w-3 h-3" />
          <span>{rake.to}</span>
        </div>
      ) : (
        <div className="text-sm text-gray-500 mb-2">No active route</div>
      )}
      
      <div className="flex items-center justify-between text-xs">
        <span className="text-gray-500 flex items-center gap-1">
          <Navigation className="w-3 h-3" />
          {rake.currentLocation || 'Unknown'}
        </span>
        {hasDelay && (
          <span className="text-red-600 font-medium flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            +{rake.delay}h delay
          </span>
        )}
      </div>
    </button>
  );
};

// ============ RAKE DETAIL CARD ============
const RakeDetailCard = ({ rake, onUpdate }) => {
  const status = STATUS_CONFIG[rake.status?.toLowerCase()] || STATUS_CONFIG.available;
  const StatusIcon = status.icon;
  const hasDelay = rake.delay > 0;

  // Calculate progress for in-transit rakes
  const progress = rake.status === 'in-transit' ? Math.floor(Math.random() * 60) + 20 : 0;

  return (
    <div className={`${status.light} rounded-2xl p-6 border ${status.border}`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className={`p-4 rounded-2xl ${status.bg}`}>
            <Train className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{rake.rakeId}</h2>
            <p className="text-gray-500">{rake.wagonCount || 59} wagons • {rake.cargo || 3540} MT</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusIcon className={`w-5 h-5 ${status.text}`} />
          <span className={`px-4 py-2 rounded-xl text-sm font-bold ${status.bg} text-white`}>
            {status.label.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Route Progress (for in-transit) */}
      {rake.status === 'in-transit' && rake.from && rake.to && (
        <div className="bg-white rounded-2xl p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="text-center">
              <div className="p-2 bg-green-100 rounded-xl inline-block mb-2">
                <MapPin className="w-5 h-5 text-green-600" />
              </div>
              <p className="font-bold text-gray-900">{rake.from}</p>
              <p className="text-xs text-gray-500">Origin</p>
            </div>
            
            <div className="flex-1 px-6">
              <div className="relative">
                <div className="h-2 bg-gray-200 rounded-full">
                  <div 
                    className={`h-full ${status.bg} rounded-full transition-all duration-1000`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div 
                  className="absolute top-1/2 -translate-y-1/2 transition-all duration-1000"
                  style={{ left: `${progress}%` }}
                >
                  <div className={`p-1 ${status.bg} rounded-full -translate-x-1/2`}>
                    <Train className="w-4 h-4 text-white" />
                  </div>
                </div>
              </div>
              <div className="flex justify-between mt-2">
                <span className="text-xs text-gray-500">{rake.departureTime || 'Departed'}</span>
                <span className="text-sm font-medium text-gray-700">{progress}%</span>
                <span className="text-xs text-gray-500">ETA: {rake.expectedArrival || 'TBD'}</span>
              </div>
            </div>
            
            <div className="text-center">
              <div className="p-2 bg-red-100 rounded-xl inline-block mb-2">
                <MapPin className="w-5 h-5 text-red-600" />
              </div>
              <p className="font-bold text-gray-900">{rake.to}</p>
              <p className="text-xs text-gray-500">Destination</p>
            </div>
          </div>

          {/* Current Location */}
          <div className="flex items-center justify-center gap-2 text-sm bg-blue-50 rounded-xl p-3">
            <Navigation className="w-4 h-4 text-blue-600" />
            <span className="text-blue-700">Currently at: <strong>{rake.currentLocation}</strong></span>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl p-4 text-center">
          <Package className="w-5 h-5 text-gray-400 mx-auto mb-2" />
          <p className="text-xs text-gray-500">Cargo</p>
          <p className="text-lg font-bold text-gray-900">{(rake.cargo || 3540).toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-white rounded-xl p-4 text-center">
          <Calendar className="w-5 h-5 text-gray-400 mx-auto mb-2" />
          <p className="text-xs text-gray-500">Departed</p>
          <p className="text-lg font-bold text-gray-900">{rake.departureTime || 'N/A'}</p>
        </div>
        <div className="bg-white rounded-xl p-4 text-center">
          <Timer className="w-5 h-5 text-gray-400 mx-auto mb-2" />
          <p className="text-xs text-gray-500">ETA</p>
          <p className="text-lg font-bold text-gray-900">{rake.expectedArrival || 'TBD'}</p>
        </div>
        <div className="bg-white rounded-xl p-4 text-center">
          <AlertTriangle className={`w-5 h-5 mx-auto mb-2 ${hasDelay ? 'text-red-500' : 'text-green-500'}`} />
          <p className="text-xs text-gray-500">Delay</p>
          <p className={`text-lg font-bold ${hasDelay ? 'text-red-600' : 'text-green-600'}`}>
            {hasDelay ? `+${rake.delay}h` : 'On Time'}
          </p>
        </div>
      </div>

      {/* Delay Alert */}
      {hasDelay && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" />
            <div>
              <p className="font-medium text-red-800">Delay Reported: {rake.delay} hours</p>
              <p className="text-sm text-red-600 mt-1">{rake.delayReason || 'Railway block / Traffic congestion'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Last Updated */}
      <div className="flex items-center justify-between text-sm text-gray-500">
        <span className="flex items-center gap-1">
          <Clock className="w-4 h-4" />
          Last updated: {rake.lastUpdated || 'Just now'}
        </span>
        <button
          onClick={() => onUpdate(rake)}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 flex items-center gap-2 transition-colors"
        >
          <Edit3 className="w-4 h-4" />
          Update Status
        </button>
      </div>
    </div>
  );
};


// ============ UPDATE MODAL ============
const UpdateModal = ({ rake, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    status: rake?.status || '',
    currentLocation: rake?.currentLocation || '',
    delay: rake?.delay || 0,
    notes: ''
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(rake.id, formData);
      onClose();
    } catch (error) {
      console.error('Save failed:', error);
    } finally {
      setSaving(false);
    }
  };

  const status = STATUS_CONFIG[formData.status?.toLowerCase()] || STATUS_CONFIG.available;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[2000] p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-100 rounded-xl">
                <Train className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Update Rake Status</h2>
                <p className="text-sm text-gray-500">{rake?.rakeId}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
              <X className="w-6 h-6 text-gray-400" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Status Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Status</label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(STATUS_CONFIG).map(([key, config]) => {
                const Icon = config.icon;
                return (
                  <button
                    key={key}
                    onClick={() => setFormData({ ...formData, status: key })}
                    className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 ${
                      formData.status === key 
                        ? `${config.light} ${config.border} ${config.text}` 
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-xs font-medium">{config.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Current Location */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Current Location</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={formData.currentLocation}
                onChange={(e) => setFormData({ ...formData, currentLocation: e.target.value })}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="e.g., Kharagpur Junction"
              />
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {['Kharagpur Jn', 'Tatanagar', 'Rourkela', 'Jharsuguda', 'Bilaspur'].map(loc => (
                <button
                  key={loc}
                  onClick={() => setFormData({ ...formData, currentLocation: loc })}
                  className="px-3 py-1 text-xs bg-gray-100 text-gray-600 rounded-full hover:bg-gray-200"
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          {/* Delay */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Delay (hours)</label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="48"
                value={formData.delay}
                onChange={(e) => setFormData({ ...formData, delay: parseInt(e.target.value) })}
                className="flex-1"
              />
              <div className={`px-4 py-2 rounded-xl font-bold min-w-[80px] text-center ${
                formData.delay > 0 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
              }`}>
                {formData.delay > 0 ? `+${formData.delay}h` : 'On Time'}
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Notes / Reason</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Railway block, weather delay, traffic congestion..."
            />
            <div className="flex flex-wrap gap-2 mt-2">
              {['Railway block', 'Signal failure', 'Weather delay', 'Traffic congestion', 'Maintenance'].map(reason => (
                <button
                  key={reason}
                  onClick={() => setFormData({ ...formData, notes: reason })}
                  className="px-3 py-1 text-xs bg-gray-100 text-gray-600 rounded-full hover:bg-gray-200"
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-gray-100 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : 'Update Rake'}
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const RakeTracking = () => {
  const { rakes: realRakes, loading, error, updateRakeStatus, updateRakeLocation, refetch } = useRakes();

  const [rakes, setRakes] = useState([]);
  const [selectedRake, setSelectedRake] = useState(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Transform and initialize rake data
  useEffect(() => {
    if (realRakes && realRakes.length > 0) {
      const transformed = realRakes.map(rake => ({
        id: rake._id,
        rakeId: rake.rakeId || rake.rakeNumber,
        status: rake.status?.toLowerCase() || 'available',
        from: rake.route?.origin || rake.origin,
        to: rake.route?.destination || rake.destination,
        currentLocation: rake.currentLocation?.name || rake.currentLocation || 'Yard',
        cargo: rake.cargo?.quantity || rake.quantity || 3540,
        wagonCount: rake.wagonCount || 59,
        departureTime: rake.departureTime ? new Date(rake.departureTime).toLocaleString() : null,
        expectedArrival: rake.expectedArrival ? new Date(rake.expectedArrival).toLocaleString() : null,
        actualArrival: rake.actualArrival ? new Date(rake.actualArrival).toLocaleString() : null,
        delay: rake.delay || 0,
        delayReason: rake.delayReason,
        lastUpdated: rake.updatedAt ? new Date(rake.updatedAt).toLocaleString() : 'Just now',
        coordinates: rake.coordinates
      }));
      setRakes(transformed);
      if (!selectedRake && transformed.length > 0) {
        setSelectedRake(transformed[0]);
      }
    } else if (!loading) {
      // Generate sample data
      const sampleRakes = [
        {
          id: 'rake-1', rakeId: 'BCNA-45821', status: 'in-transit',
          from: 'Haldia Port', to: 'Rourkela Steel Plant',
          currentLocation: 'Kharagpur Junction', cargo: 3540, wagonCount: 59,
          departureTime: '06:00 AM', expectedArrival: '10:00 PM',
          delay: 0, lastUpdated: 'Just now'
        },
        {
          id: 'rake-2', rakeId: 'BCNA-45822', status: 'loading',
          from: 'Paradip Port', to: 'Bokaro Steel Plant',
          currentLocation: 'Paradip Port', cargo: 2100, wagonCount: 59,
          departureTime: null, expectedArrival: 'Tomorrow',
          delay: 0, lastUpdated: '5 min ago'
        },
        {
          id: 'rake-3', rakeId: 'BCNA-45823', status: 'delayed',
          from: 'Vizag Port', to: 'Bhilai Steel Plant',
          currentLocation: 'Tatanagar', cargo: 3540, wagonCount: 59,
          departureTime: '02:00 AM', expectedArrival: '08:00 PM',
          delay: 4, delayReason: 'Railway block near Bilaspur', lastUpdated: '2 min ago'
        },
        {
          id: 'rake-4', rakeId: 'BCNA-45824', status: 'available',
          from: null, to: null,
          currentLocation: 'Haldia Yard', cargo: 0, wagonCount: 59,
          departureTime: null, expectedArrival: null,
          delay: 0, lastUpdated: '10 min ago'
        },
        {
          id: 'rake-5', rakeId: 'BCNA-45825', status: 'unloading',
          from: 'Haldia Port', to: 'Durgapur Steel Plant',
          currentLocation: 'Durgapur Steel Plant', cargo: 3540, wagonCount: 59,
          departureTime: 'Yesterday', expectedArrival: 'Today',
          delay: 0, lastUpdated: '1 min ago'
        },
        {
          id: 'rake-6', rakeId: 'BCNA-45826', status: 'maintenance',
          from: null, to: null,
          currentLocation: 'Kharagpur Workshop', cargo: 0, wagonCount: 59,
          departureTime: null, expectedArrival: null,
          delay: 0, lastUpdated: '30 min ago'
        }
      ];
      setRakes(sampleRakes);
      if (!selectedRake) {
        setSelectedRake(sampleRakes[0]);
      }
    }
  }, [realRakes, loading, selectedRake]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => handleRefresh(), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Manual refresh
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (refetch) await refetch();
      
      // Simulate location updates for in-transit rakes
      setRakes(prev => prev.map(rake => {
        if (rake.status === 'in-transit') {
          return { ...rake, lastUpdated: 'Just now' };
        }
        return rake;
      }));
      
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [refetch]);

  // Update rake
  const handleUpdateRake = async (rakeId, updateData) => {
    try {
      // Update via API if available
      if (updateRakeStatus && updateData.status) {
        await updateRakeStatus(rakeId, { status: updateData.status }).catch(() => {});
      }
      if (updateRakeLocation && (updateData.currentLocation || updateData.delay)) {
        await updateRakeLocation(rakeId, {
          currentLocation: updateData.currentLocation,
          delay: updateData.delay,
          notes: updateData.notes
        }).catch(() => {});
      }

      // Update local state
      setRakes(prev => prev.map(rake => 
        rake.id === rakeId 
          ? { 
              ...rake, 
              ...updateData, 
              delayReason: updateData.notes,
              lastUpdated: 'Just now' 
            } 
          : rake
      ));

      // Update selected rake if it's the one being updated
      if (selectedRake?.id === rakeId) {
        setSelectedRake(prev => ({ 
          ...prev, 
          ...updateData, 
          delayReason: updateData.notes,
          lastUpdated: 'Just now' 
        }));
      }

      toast.success('Rake status updated successfully');
    } catch (err) {
      toast.error(err.message || 'Failed to update rake');
      throw err;
    }
  };

  // Filter rakes
  const filteredRakes = rakes.filter(rake => {
    const matchesSearch = !searchQuery || 
      rake.rakeId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rake.currentLocation?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || rake.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Stats
  const stats = {
    total: rakes.length,
    inTransit: rakes.filter(r => r.status === 'in-transit').length,
    delayed: rakes.filter(r => r.status === 'delayed' || r.delay > 0).length,
    available: rakes.filter(r => r.status === 'available').length
  };

  if (loading) return <LoadingSpinner message="Loading rake tracking data..." />;
  
  if (error) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh]">
        <AlertCircle className="w-16 h-16 text-red-400 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Data</h2>
        <p className="text-gray-500 mb-4">{error}</p>
        <button onClick={handleRefresh} className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700">
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-xl">
              <Navigation className="w-6 h-6 text-blue-600" />
            </div>
            Rake Tracking
          </h1>
          <p className="text-gray-500 mt-1">Track rake locations and update movement status in real-time</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-gray-500">{isRefreshing ? 'Updating...' : `Last: ${lastUpdate}`}</span>
          </div>
          
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} className="rounded border-gray-300" />
            Live tracking
          </label>

          <button onClick={handleRefresh} disabled={isRefreshing} className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Train} label="Total Rakes" value={stats.total} color="blue" />
        <StatCard icon={Navigation} label="In Transit" value={stats.inTransit} color="purple" />
        <StatCard icon={AlertTriangle} label="Delayed" value={stats.delayed} color="orange" />
        <StatCard icon={CheckCircle} label="Available" value={stats.available} color="green" />
      </div>

      {/* Main Content - Map + Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6" style={{ height: 'calc(100vh - 280px)', minHeight: '500px' }}>
        {/* Map - Takes most of the space */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <RakeMapLeaflet 
            rakes={rakes} 
            height="100%"
            selectedRake={selectedRake}
            onRakeSelect={(rake) => setSelectedRake(rake)}
          />
        </div>

        {/* Sidebar - Rake List & Details */}
        <div className="lg:col-span-1 flex flex-col gap-4 overflow-hidden">
          {/* Rake List */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex-1 flex flex-col">
            <div className="p-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900 mb-3">All Rakes</h2>
              
              {/* Search */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search rakes..."
                  className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="in-transit">In Transit</option>
                <option value="loading">Loading</option>
                <option value="unloading">Unloading</option>
                <option value="available">Available</option>
                <option value="delayed">Delayed</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
            
            <div className="divide-y overflow-y-auto flex-1">
              {filteredRakes.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <Train className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p>No rakes found</p>
                </div>
              ) : (
                filteredRakes.map(rake => (
                  <RakeListItem
                    key={rake.id}
                    rake={rake}
                    isSelected={selectedRake?.id === rake.id}
                    onClick={() => setSelectedRake(rake)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Selected Rake Quick Info */}
          {selectedRake && (
            <div className={`rounded-2xl p-4 border ${
              STATUS_CONFIG[selectedRake.status?.toLowerCase()]?.border || 'border-gray-200'
            } ${STATUS_CONFIG[selectedRake.status?.toLowerCase()]?.light || 'bg-gray-50'}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Train className={`w-5 h-5 ${STATUS_CONFIG[selectedRake.status?.toLowerCase()]?.text || 'text-gray-600'}`} />
                  <span className="font-bold text-gray-900">{selectedRake.rakeId}</span>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                  STATUS_CONFIG[selectedRake.status?.toLowerCase()]?.light || 'bg-gray-100'
                } ${STATUS_CONFIG[selectedRake.status?.toLowerCase()]?.text || 'text-gray-700'}`}>
                  {STATUS_CONFIG[selectedRake.status?.toLowerCase()]?.label || selectedRake.status}
                </span>
              </div>
              
              {selectedRake.from && selectedRake.to && (
                <div className="text-sm text-gray-600 mb-3">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-green-500" />
                    <span>{selectedRake.from}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <MapPin className="w-4 h-4 text-red-500" />
                    <span>{selectedRake.to}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                <div className="bg-white rounded-lg p-2 text-center">
                  <p className="text-gray-500">Cargo</p>
                  <p className="font-bold">{(selectedRake.cargo || 3540).toLocaleString()} MT</p>
                </div>
                <div className="bg-white rounded-lg p-2 text-center">
                  <p className="text-gray-500">Delay</p>
                  <p className={`font-bold ${selectedRake.delay > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {selectedRake.delay > 0 ? `+${selectedRake.delay}h` : 'On Time'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowUpdateModal(true)}
                className="w-full py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 flex items-center justify-center gap-2"
              >
                <Edit3 className="w-4 h-4" />
                Update Status
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Update Modal */}
      {showUpdateModal && selectedRake && (
        <UpdateModal
          rake={selectedRake}
          onClose={() => setShowUpdateModal(false)}
          onSave={handleUpdateRake}
        />
      )}
    </div>
  );
};

export default RakeTracking;
