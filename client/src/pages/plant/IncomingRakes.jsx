/**
 * Incoming Rakes - Enhanced Real-time Version
 * Approve, reject, or raise objections for incoming rake deliveries
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CheckCircle, XCircle, Clock, Truck, AlertCircle, RefreshCw, Train,
  Package, Calendar, MapPin, Factory, Filter, Search, Eye, MessageSquare,
  TrendingUp, ArrowRight, Timer, Zap, AlertTriangle, ChevronDown, X
} from 'lucide-react';
import { useRakes } from '../../hooks/useRakes';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 15000;

const STATUS_CONFIG = {
  'scheduled': { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200', icon: Calendar, label: 'Scheduled' },
  'in-transit': { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200', icon: Truck, label: 'In Transit' },
  'arrived': { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-200', icon: MapPin, label: 'Arrived' },
  'pending-approval': { bg: 'bg-yellow-100', text: 'text-yellow-700', border: 'border-yellow-200', icon: Clock, label: 'Pending Approval' },
  'approved': { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-200', icon: CheckCircle, label: 'Approved' },
  'rejected': { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', icon: XCircle, label: 'Rejected' },
  'unloading': { bg: 'bg-indigo-100', text: 'text-indigo-700', border: 'border-indigo-200', icon: Package, label: 'Unloading' }
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subtext, color = 'blue', onClick }) => {
  const colorMap = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600'
  };

  return (
    <div 
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center gap-3 mb-2">
        <div className={`p-3 rounded-xl ${colorMap[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          <p className="text-sm text-gray-600">{label}</p>
        </div>
      </div>
      {subtext && <p className="text-xs text-gray-400">{subtext}</p>}
    </div>
  );
};

// ============ PLANT TABS ============
const PlantTabs = ({ plants, selectedPlant, onSelect, rakeCounts }) => (
  <div className="flex gap-2 overflow-x-auto pb-2">
    <button
      onClick={() => onSelect('')}
      className={`px-4 py-3 rounded-xl font-medium transition-all whitespace-nowrap flex items-center gap-2 ${
        !selectedPlant
          ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
          : 'bg-white text-gray-700 border border-gray-200 hover:border-indigo-300'
      }`}
    >
      <Factory className="w-4 h-4" />
      All Plants
    </button>
    {plants?.map(plant => {
      const count = rakeCounts?.[plant.code] || 0;
      return (
        <button
          key={plant.code}
          onClick={() => onSelect(plant.code)}
          className={`px-4 py-3 rounded-xl font-medium transition-all whitespace-nowrap flex items-center gap-2 ${
            selectedPlant === plant.code
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
              : 'bg-white text-gray-700 border border-gray-200 hover:border-indigo-300'
          }`}
        >
          <Factory className="w-4 h-4" />
          {plant.code}
          {count > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
              selectedPlant === plant.code ? 'bg-white/20' : 'bg-yellow-100 text-yellow-700'
            }`}>
              {count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);


// ============ OBJECTION MODAL ============
const ObjectionModal = ({ rake, onClose, onSubmit }) => {
  const [objectionType, setObjectionType] = useState('quality');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const objectionTypes = [
    { value: 'quality', label: 'Quality Concerns', desc: 'Material does not meet quality specifications' },
    { value: 'excess', label: 'Excess Supply', desc: 'Stock levels are already high' },
    { value: 'timing', label: 'Timing Issue', desc: 'Arrival timing is not suitable' },
    { value: 'documentation', label: 'Documentation', desc: 'Missing or incorrect documentation' },
    { value: 'other', label: 'Other', desc: 'Other concerns' }
  ];

  const handleSubmit = async () => {
    if (!details.trim()) {
      toast.error('Please provide objection details');
      return;
    }
    setSubmitting(true);
    await onSubmit(rake._id, { type: objectionType, details });
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-xl">
              <AlertCircle className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">Raise Objection</h3>
              <p className="text-sm text-gray-500">Rake: {rake?.rakeId}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Objection Type</label>
            <div className="space-y-2">
              {objectionTypes.map(type => (
                <button
                  key={type.value}
                  onClick={() => setObjectionType(type.value)}
                  className={`w-full p-3 rounded-xl text-left transition-all ${
                    objectionType === type.value
                      ? 'bg-orange-50 border-2 border-orange-500'
                      : 'bg-gray-50 border-2 border-transparent hover:border-gray-200'
                  }`}
                >
                  <p className="font-medium text-gray-900">{type.label}</p>
                  <p className="text-xs text-gray-500">{type.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Details *</label>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide specific details about your objection..."
              rows={3}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 resize-none"
            />
          </div>
        </div>

        <div className="p-5 border-t border-gray-100 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || !details.trim()}
            className="flex-1 py-3 bg-orange-600 text-white rounded-xl font-medium hover:bg-orange-700 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <AlertCircle className="w-4 h-4" />}
            Submit Objection
          </button>
        </div>
      </div>
    </div>
  );
};

// ============ RAKE CARD ============
const RakeCard = ({ rake, onApprove, onReject, onObjection, onStartUnloading, isProcessing }) => {
  const status = STATUS_CONFIG[rake.status] || STATUS_CONFIG['scheduled'];
  const StatusIcon = status.icon;

  const etaDate = rake.expectedArrival ? new Date(rake.expectedArrival) : null;
  const isOverdue = etaDate && etaDate < new Date() && !['arrived', 'unloading', 'completed'].includes(rake.status);

  return (
    <div className={`bg-white rounded-2xl border ${status.border} hover:shadow-lg transition-all duration-300 overflow-hidden`}>
      {/* Header */}
      <div className={`p-5 ${status.bg}`}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-white rounded-xl shadow-sm">
              <Train className="w-6 h-6 text-gray-700" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-lg">{rake.rakeId || rake.rakeNumber}</h3>
              <p className="text-sm text-gray-600">
                {rake.route?.origin || rake.origin} → {rake.route?.destination || rake.destination}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${status.bg} ${status.text} border ${status.border}`}>
              <StatusIcon className="w-3 h-3 inline mr-1" />
              {status.label}
            </span>
            {isOverdue && (
              <span className="px-2 py-1 bg-red-100 text-red-700 text-xs font-semibold rounded-full animate-pulse">
                Overdue
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="p-5">
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="bg-gray-50 rounded-xl p-3 text-center">
            <Package className="w-4 h-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">Quantity</p>
            <p className="font-bold text-gray-900">{(rake.cargo?.quantity || rake.quantity || 0).toLocaleString()}</p>
            <p className="text-xs text-gray-400">MT</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3 text-center">
            <Calendar className="w-4 h-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">ETA</p>
            <p className="font-bold text-gray-900">
              {etaDate ? etaDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'TBD'}
            </p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3 text-center">
            <MapPin className="w-4 h-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">Location</p>
            <p className="font-bold text-gray-900 text-xs truncate">
              {rake.currentLocation?.name || rake.currentLocation || 'En Route'}
            </p>
          </div>
        </div>

        {/* Cargo Info */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 mb-4">
          <p className="text-xs text-blue-600 font-semibold mb-2">Cargo Details</p>
          <div className="grid grid-cols-3 gap-2 text-sm">
            <div>
              <span className="text-gray-500">Type:</span>
              <span className="ml-1 font-medium text-gray-900">{rake.cargo?.type || 'Coal'}</span>
            </div>
            <div>
              <span className="text-gray-500">Grade:</span>
              <span className="ml-1 font-medium text-gray-900">{rake.cargo?.grade || 'Standard'}</span>
            </div>
            <div>
              <span className="text-gray-500">Supplier:</span>
              <span className="ml-1 font-medium text-gray-900">{rake.cargo?.supplier || 'N/A'}</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        {rake.status === 'pending-approval' && (
          <div className="flex gap-2 pt-2">
            <button
              onClick={() => onApprove(rake)}
              disabled={isProcessing}
              className="flex-1 py-2.5 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
            >
              {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              Approve
            </button>
            <button
              onClick={() => onReject(rake)}
              disabled={isProcessing}
              className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
            >
              <XCircle className="w-4 h-4" />
              Reject
            </button>
            <button
              onClick={() => onObjection(rake)}
              disabled={isProcessing}
              className="py-2.5 px-4 bg-orange-600 text-white rounded-xl font-medium hover:bg-orange-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
              title="Raise Objection"
            >
              <AlertCircle className="w-4 h-4" />
            </button>
          </div>
        )}

        {rake.status === 'arrived' && (
          <button
            onClick={() => onStartUnloading(rake)}
            disabled={isProcessing}
            className="w-full py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
          >
            {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Package className="w-4 h-4" />}
            Confirm Arrival & Start Unloading
          </button>
        )}

        {rake.status === 'in-transit' && (
          <div className="flex items-center justify-center gap-2 py-2 text-blue-600 bg-blue-50 rounded-xl">
            <Truck className="w-4 h-4" />
            <span className="text-sm font-medium">In Transit - Tracking Active</span>
          </div>
        )}
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const IncomingRakes = () => {
  const { rakes, loading: rakesLoading, refetch: refetchRakes } = useRakes();
  const { plants, loading: plantsLoading } = usePlants();
  
  const [selectedPlant, setSelectedPlant] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [processingRake, setProcessingRake] = useState(null);
  const [objectionModal, setObjectionModal] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const loading = rakesLoading || plantsLoading;

  // Set first plant as default
  useEffect(() => {
    if (plants?.length > 0 && !selectedPlant) {
      // Don't auto-select, show all plants by default
    }
  }, [plants, selectedPlant]);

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
      await refetchRakes?.();
      setLastUpdate(new Date());
      if (!silent) toast.success('Data refreshed');
    } catch (err) {
      if (!silent) toast.error('Failed to refresh');
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchRakes]);

  // Filter incoming rakes
  const incomingRakes = useMemo(() => {
    if (!rakes) return [];
    
    return rakes.filter(rake => {
      const matchesPlant = !selectedPlant || 
        rake.route?.destination === selectedPlant || 
        rake.destination === selectedPlant;
      const matchesStatus = statusFilter === 'all' || rake.status === statusFilter;
      const matchesSearch = !searchQuery || 
        rake.rakeId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rake.rakeNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rake.route?.origin?.toLowerCase().includes(searchQuery.toLowerCase());
      const isIncoming = ['scheduled', 'in-transit', 'arrived', 'pending-approval', 'approved', 'unloading'].includes(rake.status);
      
      return matchesPlant && matchesStatus && matchesSearch && isIncoming;
    });
  }, [rakes, selectedPlant, statusFilter, searchQuery]);

  // Calculate stats
  const stats = useMemo(() => ({
    total: incomingRakes.length,
    pendingApproval: incomingRakes.filter(r => r.status === 'pending-approval').length,
    inTransit: incomingRakes.filter(r => r.status === 'in-transit').length,
    arrived: incomingRakes.filter(r => r.status === 'arrived').length,
    totalQuantity: incomingRakes.reduce((sum, r) => sum + (r.cargo?.quantity || r.quantity || 0), 0)
  }), [incomingRakes]);

  // Calculate rake counts per plant
  const rakeCounts = useMemo(() => {
    if (!plants || !rakes) return {};
    return plants.reduce((acc, plant) => {
      acc[plant.code] = rakes.filter(r => 
        (r.route?.destination === plant.code || r.destination === plant.code) &&
        r.status === 'pending-approval'
      ).length;
      return acc;
    }, {});
  }, [plants, rakes]);

  // Action handlers
  const handleApprove = async (rake) => {
    setProcessingRake(rake._id);
    try {
      await api.put(`/rakes/${rake._id}/approve`, {
        approvedBy: 'Plant Manager',
        approvedAt: new Date().toISOString()
      });
      toast.success(`Rake ${rake.rakeId || rake.rakeNumber} approved for unloading`);
      handleRefresh(true);
    } catch (error) {
      toast.error('Failed to approve rake');
    } finally {
      setProcessingRake(null);
    }
  };

  const handleReject = async (rake) => {
    const reason = window.prompt('Please provide a reason for rejection:');
    if (!reason) return;

    setProcessingRake(rake._id);
    try {
      await api.put(`/rakes/${rake._id}/reject`, {
        rejectedBy: 'Plant Manager',
        rejectedAt: new Date().toISOString(),
        rejectionReason: reason
      });
      toast.success(`Rake ${rake.rakeId || rake.rakeNumber} rejected`);
      handleRefresh(true);
    } catch (error) {
      toast.error('Failed to reject rake');
    } finally {
      setProcessingRake(null);
    }
  };

  const handleObjection = async (rakeId, objection) => {
    try {
      await api.post(`/rakes/${rakeId}/objection`, {
        ...objection,
        raisedBy: 'Plant Manager',
        raisedAt: new Date().toISOString()
      });
      toast.success('Objection raised successfully');
      setObjectionModal(null);
      handleRefresh(true);
    } catch (error) {
      toast.error('Failed to raise objection');
    }
  };

  const handleStartUnloading = async (rake) => {
    setProcessingRake(rake._id);
    try {
      await api.put(`/rakes/${rake._id}/status`, { status: 'unloading' });
      toast.success(`Unloading started for ${rake.rakeId || rake.rakeNumber}`);
      handleRefresh(true);
    } catch (error) {
      toast.error('Failed to start unloading');
    } finally {
      setProcessingRake(null);
    }
  };

  // Loading state
  if (loading) {
    return <LoadingSpinner message="Loading incoming rakes..." />;
  }

  const statusFilters = [
    { value: 'all', label: 'All', count: stats.total },
    { value: 'pending-approval', label: 'Pending', count: stats.pendingApproval },
    { value: 'in-transit', label: 'In Transit', count: stats.inTransit },
    { value: 'arrived', label: 'Arrived', count: stats.arrived }
  ];

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl">
              <Train className="w-6 h-6 text-white" />
            </div>
            Incoming Rakes
          </h1>
          <p className="text-gray-500 mt-1">Approve, reject, or raise objections for incoming deliveries</p>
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

      {/* Plant Tabs */}
      <div className="mb-6">
        <PlantTabs 
          plants={plants} 
          selectedPlant={selectedPlant} 
          onSelect={setSelectedPlant}
          rakeCounts={rakeCounts}
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <StatCard 
          icon={Train} 
          label="Total Rakes" 
          value={stats.total} 
          color="blue" 
        />
        <StatCard 
          icon={Clock} 
          label="Pending Approval" 
          value={stats.pendingApproval} 
          color="yellow"
          onClick={() => setStatusFilter('pending-approval')}
        />
        <StatCard 
          icon={Truck} 
          label="In Transit" 
          value={stats.inTransit} 
          color="blue"
          onClick={() => setStatusFilter('in-transit')}
        />
        <StatCard 
          icon={MapPin} 
          label="Arrived" 
          value={stats.arrived} 
          color="purple"
          onClick={() => setStatusFilter('arrived')}
        />
        <StatCard 
          icon={Package} 
          label="Total Quantity" 
          value={`${(stats.totalQuantity / 1000).toFixed(0)}K MT`} 
          color="green" 
        />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm mb-6">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by rake ID, origin..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Status Filter */}
          <div className="flex gap-2">
            {statusFilters.map(filter => (
              <button
                key={filter.value}
                onClick={() => setStatusFilter(filter.value)}
                className={`px-4 py-2.5 rounded-xl font-medium transition-all flex items-center gap-2 ${
                  statusFilter === filter.value
                    ? 'bg-indigo-600 text-white shadow-lg'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {filter.label}
                {filter.count > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs ${
                    statusFilter === filter.value ? 'bg-white/20' : 'bg-gray-200'
                  }`}>
                    {filter.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Rakes Grid */}
      {incomingRakes.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
          <Train className="w-16 h-16 text-gray-200 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Incoming Rakes</h3>
          <p className="text-gray-500">No rakes match the current filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {incomingRakes.map(rake => (
            <RakeCard
              key={rake._id}
              rake={rake}
              onApprove={handleApprove}
              onReject={handleReject}
              onObjection={(rake) => setObjectionModal(rake)}
              onStartUnloading={handleStartUnloading}
              isProcessing={processingRake === rake._id}
            />
          ))}
        </div>
      )}

      {/* Objection Modal */}
      {objectionModal && (
        <ObjectionModal
          rake={objectionModal}
          onClose={() => setObjectionModal(null)}
          onSubmit={handleObjection}
        />
      )}
    </div>
  );
};

export default IncomingRakes;
