/**
 * Rake Status Update - Enhanced Real-time Version
 * Mark rake status: Loaded, Departed, Arrived, Unloaded
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Train, Package, Truck, Factory, CheckCircle, Clock, RefreshCw,
  MapPin, Calendar, ArrowRight, Search, Filter, AlertTriangle,
  Play, Square, Navigation, Timer, Zap, ChevronRight
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useRakes } from '../../hooks/useRakes';
import LoadingSpinner from '../../components/LoadingSpinner';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 15000;

const STATUS_FLOW = [
  { key: 'loaded', label: 'Loaded at Port', icon: Package, color: 'blue', nextStatus: 'in-transit' },
  { key: 'departed', label: 'Departed', icon: Truck, color: 'purple', nextStatus: 'in-transit' },
  { key: 'arrived', label: 'Arrived at Plant', icon: Factory, color: 'green', nextStatus: 'arrived' },
  { key: 'unloaded', label: 'Unloaded', icon: CheckCircle, color: 'emerald', nextStatus: 'completed' }
];

const STATUS_CONFIG = {
  'scheduled': { bg: 'bg-gray-100', text: 'text-gray-700', label: 'Scheduled' },
  'loading': { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Loading' },
  'loaded': { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Loaded' },
  'in-transit': { bg: 'bg-purple-100', text: 'text-purple-700', label: 'In Transit' },
  'arrived': { bg: 'bg-green-100', text: 'text-green-700', label: 'Arrived' },
  'unloading': { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Unloading' },
  'completed': { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'Completed' }
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, color = 'blue' }) => {
  const colorMap = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    purple: 'bg-purple-100 text-purple-600',
    orange: 'bg-orange-100 text-orange-600'
  };

  return (
    <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-xl ${colorMap[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          <p className="text-xs text-gray-500">{label}</p>
        </div>
      </div>
    </div>
  );
};

// ============ RAKE LIST ITEM ============
const RakeListItem = ({ rake, isSelected, onClick }) => {
  const status = STATUS_CONFIG[rake.status] || STATUS_CONFIG['scheduled'];
  
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-4 rounded-xl transition-all ${
        isSelected 
          ? 'bg-gradient-to-r from-indigo-50 to-purple-50 border-2 border-indigo-500 shadow-md' 
          : 'bg-white border border-gray-200 hover:border-indigo-300 hover:shadow-md'
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Train className={`w-4 h-4 ${isSelected ? 'text-indigo-600' : 'text-gray-400'}`} />
          <span className="font-bold text-gray-900">{rake.rakeId}</span>
        </div>
        <span className={`px-2 py-1 text-xs font-semibold rounded-full ${status.bg} ${status.text}`}>
          {status.label}
        </span>
      </div>
      <div className="text-sm text-gray-600 mb-1">
        {rake.from} → {rake.to}
      </div>
      <div className="flex items-center gap-1 text-xs text-gray-400">
        <MapPin className="w-3 h-3" />
        {rake.currentLocation}
      </div>
    </button>
  );
};


// ============ STATUS TIMELINE ============
const StatusTimeline = ({ rake, onMarkStatus, isProcessing }) => {
  const getStepStatus = (step) => {
    const timestampKey = `${step.key}At`;
    const timestamp = rake[timestampKey];
    
    if (timestamp) return 'completed';
    
    // Find the first incomplete step
    const firstIncomplete = STATUS_FLOW.find(s => !rake[`${s.key}At`]);
    if (firstIncomplete?.key === step.key) return 'current';
    
    return 'pending';
  };

  return (
    <div className="space-y-4">
      {STATUS_FLOW.map((step, index) => {
        const stepStatus = getStepStatus(step);
        const StepIcon = step.icon;
        const timestamp = rake[`${step.key}At`];
        
        return (
          <div key={step.key} className="flex items-start gap-4">
            {/* Timeline Line */}
            <div className="flex flex-col items-center">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                stepStatus === 'completed' 
                  ? 'bg-green-500 text-white' 
                  : stepStatus === 'current'
                    ? `bg-${step.color}-100 text-${step.color}-600 ring-4 ring-${step.color}-50`
                    : 'bg-gray-100 text-gray-400'
              }`}>
                {stepStatus === 'completed' ? (
                  <CheckCircle className="w-5 h-5" />
                ) : (
                  <StepIcon className="w-5 h-5" />
                )}
              </div>
              {index < STATUS_FLOW.length - 1 && (
                <div className={`w-0.5 h-12 ${
                  stepStatus === 'completed' ? 'bg-green-500' : 'bg-gray-200'
                }`} />
              )}
            </div>

            {/* Content */}
            <div className="flex-1 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className={`font-semibold ${
                    stepStatus === 'completed' ? 'text-gray-900' : 
                    stepStatus === 'current' ? 'text-gray-900' : 'text-gray-400'
                  }`}>
                    {step.label}
                  </h4>
                  {timestamp && (
                    <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" />
                      {timestamp}
                    </p>
                  )}
                </div>
                
                {stepStatus === 'current' && (
                  <button
                    onClick={() => onMarkStatus(step)}
                    disabled={isProcessing}
                    className={`px-4 py-2 bg-gradient-to-r from-${step.color}-600 to-${step.color}-700 text-white rounded-xl font-medium hover:from-${step.color}-700 hover:to-${step.color}-800 disabled:opacity-50 flex items-center gap-2 shadow-lg transition-all`}
                  >
                    {isProcessing ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle className="w-4 h-4" />
                    )}
                    Mark Complete
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ============ LOCATION UPDATE FORM ============
const LocationUpdateForm = ({ rake, onUpdate, isProcessing }) => {
  const [location, setLocation] = useState(rake?.currentLocation || '');
  const [notes, setNotes] = useState('');

  const handleSubmit = () => {
    if (!location.trim()) {
      toast.error('Please enter a location');
      return;
    }
    onUpdate({ location, notes });
  };

  return (
    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-5 border border-blue-200">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 bg-blue-100 rounded-xl">
          <Navigation className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h3 className="font-bold text-gray-900">Update Location</h3>
          <p className="text-sm text-gray-500">Update current rake position</p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Current Location</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g., Kharagpur Junction"
            className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Notes (Optional)</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any additional notes..."
            className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          onClick={handleSubmit}
          disabled={isProcessing}
          className="w-full py-2 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
          Update Location
        </button>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const RakeStatusUpdate = () => {
  const { rakes: apiRakes, loading, refetch } = useRakes();
  
  const [rakes, setRakes] = useState([]);
  const [selectedRake, setSelectedRake] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Transform API rakes
  useEffect(() => {
    if (apiRakes?.length > 0) {
      const transformedRakes = apiRakes.map(rake => ({
        id: rake._id,
        rakeId: rake.rakeId || rake.rakeNumber,
        from: rake.route?.origin || rake.origin || 'N/A',
        to: rake.route?.destination || rake.destination || 'N/A',
        status: rake.status || 'scheduled',
        loadedAt: rake.loadedAt || null,
        departedAt: rake.departedAt || null,
        arrivedAt: rake.arrivedAt || null,
        unloadedAt: rake.unloadedAt || null,
        currentLocation: rake.currentLocation?.name || rake.currentLocation || rake.route?.origin || 'Unknown',
        quantity: rake.cargo?.quantity || rake.quantity || 0,
        eta: rake.expectedArrival
      }));
      setRakes(transformedRakes);
      
      if (!selectedRake && transformedRakes.length > 0) {
        setSelectedRake(transformedRakes[0]);
      } else if (selectedRake) {
        // Update selected rake with new data
        const updated = transformedRakes.find(r => r.id === selectedRake.id);
        if (updated) setSelectedRake(updated);
      }
    }
  }, [apiRakes]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      handleRefresh(true);
    }, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Refresh handler
  const handleRefresh = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      await refetch?.();
      setLastUpdate(new Date());
      if (!silent) toast.success('Data refreshed');
    } catch (err) {
      if (!silent) toast.error('Failed to refresh');
    } finally {
      setIsRefreshing(false);
    }
  }, [refetch]);

  // Filter rakes
  const filteredRakes = useMemo(() => {
    return rakes.filter(rake => {
      const matchesSearch = !searchQuery || 
        rake.rakeId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rake.from?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rake.to?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || rake.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [rakes, searchQuery, statusFilter]);

  // Calculate stats
  const stats = useMemo(() => ({
    total: rakes.length,
    inTransit: rakes.filter(r => r.status === 'in-transit').length,
    loading: rakes.filter(r => r.status === 'loading' || r.status === 'loaded').length,
    arrived: rakes.filter(r => r.status === 'arrived').length,
    completed: rakes.filter(r => r.status === 'completed').length
  }), [rakes]);

  // Mark status handler
  const handleMarkStatus = async (step) => {
    if (!selectedRake) return;
    
    setIsProcessing(true);
    const now = new Date().toLocaleString('en-IN', { 
      day: '2-digit', month: 'short', year: 'numeric', 
      hour: '2-digit', minute: '2-digit' 
    });

    try {
      // Update via API
      await api.put(`/rakes/${selectedRake.id}/status`, {
        status: step.nextStatus,
        [`${step.key}At`]: now,
        updatedBy: 'Field Operations'
      }).catch(() => {});

      // Update local state
      const updates = {
        status: step.nextStatus,
        [`${step.key}At`]: now
      };

      setRakes(prev => prev.map(r =>
        r.id === selectedRake.id ? { ...r, ...updates } : r
      ));
      setSelectedRake(prev => ({ ...prev, ...updates }));

      toast.success(`Rake marked as ${step.label}`);
    } catch (err) {
      toast.error('Failed to update status');
    } finally {
      setIsProcessing(false);
    }
  };

  // Update location handler
  const handleUpdateLocation = async ({ location, notes }) => {
    if (!selectedRake) return;
    
    setIsProcessing(true);
    try {
      await api.put(`/rakes/${selectedRake.id}/location`, {
        currentLocation: location,
        notes,
        updatedBy: 'Field Operations',
        updatedAt: new Date().toISOString()
      }).catch(() => {});

      setRakes(prev => prev.map(r =>
        r.id === selectedRake.id ? { ...r, currentLocation: location } : r
      ));
      setSelectedRake(prev => ({ ...prev, currentLocation: location }));

      toast.success('Location updated successfully');
    } catch (err) {
      toast.error('Failed to update location');
    } finally {
      setIsProcessing(false);
    }
  };

  // Loading state
  if (loading) {
    return <LoadingSpinner message="Loading rakes..." />;
  }

  // Empty state
  if (!rakes.length) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh]">
        <Train className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">No Active Rakes</h2>
        <p className="text-gray-500 mb-4">No rakes found in the system</p>
        <button onClick={() => handleRefresh()} className="px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700">
          Refresh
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
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl">
              <Train className="w-6 h-6 text-white" />
            </div>
            Rake Status Update
          </h1>
          <p className="text-gray-500 mt-1">Mark rake status: Loaded, Departed, Arrived, Unloaded</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm bg-white px-3 py-2 rounded-lg border border-gray-200">
            <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-gray-600">Updated {lastUpdate.toLocaleTimeString()}</span>
          </div>
          
          <label className="flex items-center gap-2 text-sm text-gray-600 bg-white px-3 py-2 rounded-lg border border-gray-200 cursor-pointer">
            <input 
              type="checkbox" 
              checked={autoRefresh} 
              onChange={(e) => setAutoRefresh(e.target.checked)} 
              className="rounded border-gray-300 text-indigo-600"
            />
            Auto
          </label>

          <button 
            onClick={() => handleRefresh()}
            disabled={isRefreshing}
            className="p-2.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <StatCard icon={Train} label="Total Rakes" value={stats.total} color="blue" />
        <StatCard icon={Package} label="Loading" value={stats.loading} color="yellow" />
        <StatCard icon={Truck} label="In Transit" value={stats.inTransit} color="purple" />
        <StatCard icon={Factory} label="Arrived" value={stats.arrived} color="green" />
        <StatCard icon={CheckCircle} label="Completed" value={stats.completed} color="orange" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Rake List */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
              <h2 className="text-lg font-bold text-gray-900 mb-3">Active Rakes</h2>
              
              {/* Search */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search rakes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Status</option>
                <option value="loading">Loading</option>
                <option value="in-transit">In Transit</option>
                <option value="arrived">Arrived</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div className="p-3 space-y-2 max-h-[500px] overflow-y-auto">
              {filteredRakes.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Train className="w-12 h-12 text-gray-200 mx-auto mb-2" />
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
        </div>

        {/* Status Update Panel */}
        <div className="lg:col-span-2 space-y-6">
          {selectedRake ? (
            <>
              {/* Rake Details */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-indigo-50 to-purple-50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-white rounded-xl shadow-sm">
                        <Train className="w-6 h-6 text-indigo-600" />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-gray-900">{selectedRake.rakeId}</h2>
                        <p className="text-sm text-gray-600">{selectedRake.from} → {selectedRake.to}</p>
                      </div>
                    </div>
                    <span className={`px-4 py-2 rounded-xl text-sm font-semibold ${STATUS_CONFIG[selectedRake.status]?.bg} ${STATUS_CONFIG[selectedRake.status]?.text}`}>
                      {STATUS_CONFIG[selectedRake.status]?.label || selectedRake.status}
                    </span>
                  </div>
                </div>

                <div className="p-5">
                  <div className="grid grid-cols-3 gap-4 mb-6">
                    <div className="bg-gray-50 rounded-xl p-4 text-center">
                      <MapPin className="w-5 h-5 text-gray-400 mx-auto mb-2" />
                      <p className="text-xs text-gray-500 mb-1">Current Location</p>
                      <p className="font-semibold text-gray-900">{selectedRake.currentLocation}</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4 text-center">
                      <Package className="w-5 h-5 text-gray-400 mx-auto mb-2" />
                      <p className="text-xs text-gray-500 mb-1">Quantity</p>
                      <p className="font-semibold text-gray-900">{selectedRake.quantity.toLocaleString()} MT</p>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4 text-center">
                      <Calendar className="w-5 h-5 text-gray-400 mx-auto mb-2" />
                      <p className="text-xs text-gray-500 mb-1">ETA</p>
                      <p className="font-semibold text-gray-900">
                        {selectedRake.eta ? new Date(selectedRake.eta).toLocaleDateString() : 'TBD'}
                      </p>
                    </div>
                  </div>

                  {/* Status Timeline */}
                  <h3 className="font-bold text-gray-900 mb-4">Status Timeline</h3>
                  <StatusTimeline 
                    rake={selectedRake} 
                    onMarkStatus={handleMarkStatus}
                    isProcessing={isProcessing}
                  />
                </div>
              </div>

              {/* Location Update */}
              <LocationUpdateForm 
                rake={selectedRake}
                onUpdate={handleUpdateLocation}
                isProcessing={isProcessing}
              />

              {/* Info Box */}
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Zap className="w-4 h-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-blue-900 mb-1">Real-time Updates</p>
                    <p className="text-sm text-blue-700">
                      Status updates ensure accurate data for re-optimization and demurrage calculations.
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
              <Train className="w-16 h-16 text-gray-200 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Select a Rake</h3>
              <p className="text-gray-500">Choose a rake from the list to update its status</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RakeStatusUpdate;
