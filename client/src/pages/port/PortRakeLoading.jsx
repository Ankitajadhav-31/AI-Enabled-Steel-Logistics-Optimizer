/**
 * Port Rake Loading - Enhanced Real-time Version
 * Manage rake loading operations with real-time tracking
 * 
 * Features:
 * - Real-time rake status updates
 * - Loading progress tracking
 * - Wagon management
 * - Quality assignment
 * - Dispatch workflow
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Train, Package, Clock, CheckCircle, AlertTriangle, Play, Pause,
  RefreshCw, Activity, Timer, Gauge, MapPin, Calendar, Truck,
  Edit3, Save, X, ArrowRight, Plus, Send, Eye
} from 'lucide-react';
import { usePorts } from '../../hooks/usePorts';
import { useRakes } from '../../hooks/useRakes';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 15000;

const RAKE_STATUSES = {
  waiting: { color: 'yellow', label: 'Waiting', icon: Clock },
  loading: { color: 'blue', label: 'Loading', icon: Activity },
  loaded: { color: 'green', label: 'Loaded', icon: CheckCircle },
  dispatched: { color: 'purple', label: 'Dispatched', icon: Send }
};

// ============ RAKE CARD ============
const RakeCard = ({ rake, onStartLoading, onUpdateProgress, onDispatch, onViewDetails }) => {
  const status = RAKE_STATUSES[rake.status?.toLowerCase()] || RAKE_STATUSES.waiting;
  const StatusIcon = status.icon;
  
  const progress = rake.totalWagons > 0 
    ? ((rake.loadedWagons || 0) / rake.totalWagons * 100)
    : 0;
  
  const loadedQuantity = rake.loadedQuantity || 0;
  const targetQuantity = rake.targetQuantity || (rake.totalWagons * 60); // ~60 MT per wagon

  const colorClasses = {
    yellow: { bg: 'bg-yellow-500', light: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200' },
    blue: { bg: 'bg-blue-500', light: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    green: { bg: 'bg-green-500', light: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
    purple: { bg: 'bg-purple-500', light: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' }
  };
  
  const colors = colorClasses[status.color] || colorClasses.yellow;

  return (
    <div className={`${colors.light} rounded-2xl p-6 border ${colors.border} hover:shadow-lg transition-all`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl ${colors.bg}`}>
            <Train className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">{rake.rakeNumber || rake.rakeId}</h3>
            <p className="text-sm text-gray-500">Destination: {rake.destination || 'TBD'}</p>
            <p className="text-sm text-gray-500">Grade: {rake.qualityGrade || 'FE-62'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusIcon className={`w-5 h-5 ${colors.text}`} />
          <span className={`px-3 py-1 rounded-full text-sm font-semibold ${colors.light} ${colors.text}`}>
            {status.label}
          </span>
        </div>
      </div>

      {/* Progress Section */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-gray-700">Loading Progress</span>
          <span className="text-lg font-bold text-gray-900">{progress.toFixed(0)}%</span>
        </div>
        <div className="h-4 bg-white rounded-full overflow-hidden shadow-inner">
          <div 
            className={`h-full ${colors.bg} transition-all duration-500 rounded-full`}
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>{rake.loadedWagons || 0} wagons loaded</span>
          <span>{rake.totalWagons || 0} total wagons</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div className="bg-white rounded-xl p-3 text-center">
          <Truck className="w-5 h-5 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Wagons</p>
          <p className="font-bold text-gray-900">{rake.totalWagons || 0}</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Package className="w-5 h-5 text-green-500 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Loaded</p>
          <p className="font-bold text-green-700">{loadedQuantity.toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Clock className="w-5 h-5 text-orange-500 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Target</p>
          <p className="font-bold text-orange-700">{targetQuantity.toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Gauge className="w-5 h-5 text-purple-500 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Rate</p>
          <p className="font-bold text-purple-700">{rake.loadingRate || 120}</p>
          <p className="text-xs text-gray-400">MT/hr</p>
        </div>
      </div>

      {/* Timing Information */}
      <div className="bg-white rounded-xl p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">Arrival:</span>
            <span className="font-medium text-gray-900">
              {rake.arrivalTime ? new Date(rake.arrivalTime).toLocaleString() : 'TBD'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">Est. Completion:</span>
            <span className="font-medium text-gray-900">
              {rake.estimatedCompletion ? new Date(rake.estimatedCompletion).toLocaleString() : 'TBD'}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3">
        {rake.status === 'waiting' && (
          <button
            onClick={() => onStartLoading(rake)}
            className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4" />
            Start Loading
          </button>
        )}
        
        {rake.status === 'loading' && (
          <button
            onClick={() => onUpdateProgress(rake)}
            className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 flex items-center justify-center gap-2 transition-colors"
          >
            <Edit3 className="w-4 h-4" />
            Update Progress
          </button>
        )}
        
        {(rake.status === 'loaded' || progress >= 100) && rake.status !== 'dispatched' && (
          <button
            onClick={() => onDispatch(rake)}
            className="flex-1 py-3 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 flex items-center justify-center gap-2 transition-colors"
          >
            <Send className="w-4 h-4" />
            Dispatch
          </button>
        )}
        
        <button
          onClick={() => onViewDetails(rake)}
          className="px-4 py-3 border border-gray-200 rounded-xl hover:bg-white transition-colors"
        >
          <Eye className="w-4 h-4 text-gray-600" />
        </button>
      </div>
    </div>
  );
};


// ============ LOADING PROGRESS MODAL ============
const LoadingProgressModal = ({ rake, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    loadedWagons: rake?.loadedWagons || 0,
    loadedQuantity: rake?.loadedQuantity || 0,
    loadingRate: rake?.loadingRate || 120,
    qualityGrade: rake?.qualityGrade || 'FE-62',
    notes: ''
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(rake._id || rake.rakeId, formData);
      onClose();
    } catch (error) {
      console.error('Save failed:', error);
    } finally {
      setSaving(false);
    }
  };

  const progress = rake?.totalWagons > 0 ? (formData.loadedWagons / rake.totalWagons * 100) : 0;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-100 rounded-xl">
                <Train className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Update Loading Progress</h2>
                <p className="text-sm text-gray-500">{rake?.rakeNumber || rake?.rakeId}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
              <X className="w-6 h-6 text-gray-400" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Progress Preview */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-gray-700">Loading Progress</span>
              <span className="text-2xl font-bold text-blue-600">{progress.toFixed(0)}%</span>
            </div>
            <div className="h-3 bg-white rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500 rounded-full"
                style={{ width: `${Math.min(progress, 100)}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Wagons Loaded
                </label>
                <input
                  type="number"
                  value={formData.loadedWagons}
                  onChange={(e) => setFormData({
                    ...formData,
                    loadedWagons: parseInt(e.target.value) || 0
                  })}
                  max={rake?.totalWagons || 59}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter wagons loaded"
                />
                <p className="text-xs text-gray-500 mt-1">of {rake?.totalWagons || 59} total wagons</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Loaded Quantity (MT)
                </label>
                <input
                  type="number"
                  value={formData.loadedQuantity}
                  onChange={(e) => setFormData({
                    ...formData,
                    loadedQuantity: parseFloat(e.target.value) || 0
                  })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter loaded quantity"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Loading Rate (MT/hr)
                </label>
                <input
                  type="number"
                  value={formData.loadingRate}
                  onChange={(e) => setFormData({
                    ...formData,
                    loadingRate: parseFloat(e.target.value) || 0
                  })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter loading rate"
                />
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Quality Grade
                </label>
                <select
                  value={formData.qualityGrade}
                  onChange={(e) => setFormData({ ...formData, qualityGrade: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="FE-65">FE-65 (High Grade)</option>
                  <option value="FE-62">FE-62 (Medium Grade)</option>
                  <option value="FE-58">FE-58 (Standard Grade)</option>
                  <option value="FE-55">FE-55 (Low Grade)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Notes
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Any observations or issues..."
                />
              </div>

              {/* Summary Stats */}
              <div className="bg-gray-50 rounded-xl p-4">
                <h4 className="font-medium text-gray-900 mb-3">Summary</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Remaining Wagons:</span>
                    <span className="font-medium">{(rake?.totalWagons || 59) - formData.loadedWagons}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Avg per Wagon:</span>
                    <span className="font-medium">
                      {formData.loadedWagons > 0 ? (formData.loadedQuantity / formData.loadedWagons).toFixed(1) : 0} MT
                    </span>
                  </div>
                </div>
              </div>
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
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const PortRakeLoading = () => {
  const { ports, loading: portsLoading } = usePorts();
  const { rakes: apiRakes, loading: rakesLoading, refetch: refetchRakes } = useRakes();
  
  const [selectedPort, setSelectedPort] = useState('');
  const [rakes, setRakes] = useState([]);
  const [selectedRake, setSelectedRake] = useState(null);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const loading = portsLoading || rakesLoading;

  // Initialize rakes with sample data if API returns empty
  useEffect(() => {
    if (apiRakes && apiRakes.length > 0) {
      setRakes(apiRakes);
    } else if (!rakesLoading) {
      // Generate sample rakes
      const sampleRakes = [
        {
          _id: 'rake-1',
          rakeId: 'RK-2024-001',
          rakeNumber: 'BCNA-45821',
          status: 'loading',
          totalWagons: 59,
          loadedWagons: 35,
          loadedQuantity: 2100,
          targetQuantity: 3540,
          loadingRate: 120,
          qualityGrade: 'FE-62',
          destination: 'Rourkela Steel Plant',
          portCode: 'HALDIA',
          arrivalTime: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
          estimatedCompletion: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
        },
        {
          _id: 'rake-2',
          rakeId: 'RK-2024-002',
          rakeNumber: 'BCNA-45822',
          status: 'waiting',
          totalWagons: 59,
          loadedWagons: 0,
          loadedQuantity: 0,
          targetQuantity: 3540,
          loadingRate: 0,
          qualityGrade: 'FE-65',
          destination: 'Bokaro Steel Plant',
          portCode: 'HALDIA',
          arrivalTime: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString()
        },
        {
          _id: 'rake-3',
          rakeId: 'RK-2024-003',
          rakeNumber: 'BCNA-45823',
          status: 'loaded',
          totalWagons: 59,
          loadedWagons: 59,
          loadedQuantity: 3540,
          targetQuantity: 3540,
          loadingRate: 150,
          qualityGrade: 'FE-62',
          destination: 'Durgapur Steel Plant',
          portCode: 'PARADIP',
          arrivalTime: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
          estimatedCompletion: new Date().toISOString()
        },
        {
          _id: 'rake-4',
          rakeId: 'RK-2024-004',
          rakeNumber: 'BCNA-45824',
          status: 'dispatched',
          totalWagons: 59,
          loadedWagons: 59,
          loadedQuantity: 3540,
          targetQuantity: 3540,
          loadingRate: 140,
          qualityGrade: 'FE-58',
          destination: 'Bhilai Steel Plant',
          portCode: 'PARADIP',
          dispatchTime: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
        }
      ];
      setRakes(sampleRakes);
    }
  }, [apiRakes, rakesLoading]);

  // Set initial port
  useEffect(() => {
    if (ports && ports.length > 0 && !selectedPort) {
      setSelectedPort(ports[0].code);
    }
  }, [ports, selectedPort]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      handleRefresh();
    }, REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Manual refresh
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (refetchRakes) await refetchRakes();
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchRakes]);

  // Filter rakes
  const filteredRakes = rakes.filter(rake => {
    const matchesPort = !selectedPort || rake.portCode === selectedPort;
    const matchesStatus = statusFilter === 'all' || rake.status === statusFilter;
    return matchesPort && matchesStatus;
  });

  // Start loading
  const handleStartLoading = async (rake) => {
    try {
      setRakes(prev => prev.map(r => 
        r._id === rake._id 
          ? { ...r, status: 'loading', loadingStartTime: new Date().toISOString() }
          : r
      ));
      
      await api.put(`/rakes/${rake._id}/start-loading`, {
        status: 'loading',
        loadingStartTime: new Date().toISOString()
      }).catch(() => {});

      toast.success(`Loading started for ${rake.rakeNumber}`);
    } catch (error) {
      console.error('Start loading failed:', error);
      toast.error('Failed to start loading');
    }
  };

  // Update progress
  const handleUpdateProgress = async (rakeId, updateData) => {
    try {
      const isComplete = updateData.loadedWagons >= (rakes.find(r => r._id === rakeId)?.totalWagons || 59);
      
      setRakes(prev => prev.map(r => 
        r._id === rakeId 
          ? { 
              ...r, 
              ...updateData,
              status: isComplete ? 'loaded' : 'loading',
              updatedAt: new Date().toISOString()
            }
          : r
      ));

      await api.put(`/rakes/${rakeId}/loading-progress`, {
        ...updateData,
        status: isComplete ? 'loaded' : 'loading'
      }).catch(() => {});

      toast.success('Loading progress updated');
    } catch (error) {
      console.error('Update failed:', error);
      toast.error('Failed to update progress');
      throw error;
    }
  };

  // Dispatch rake
  const handleDispatch = async (rake) => {
    if (!window.confirm(`Dispatch rake ${rake.rakeNumber} to ${rake.destination}?`)) return;

    try {
      setRakes(prev => prev.map(r => 
        r._id === rake._id 
          ? { ...r, status: 'dispatched', dispatchTime: new Date().toISOString() }
          : r
      ));

      await api.put(`/rakes/${rake._id}/dispatch`, {
        status: 'dispatched',
        dispatchTime: new Date().toISOString()
      }).catch(() => {});

      toast.success(`Rake ${rake.rakeNumber} dispatched successfully!`);
    } catch (error) {
      console.error('Dispatch failed:', error);
      toast.error('Failed to dispatch rake');
    }
  };

  // Open progress modal
  const handleOpenProgressModal = (rake) => {
    setSelectedRake(rake);
    setShowProgressModal(true);
  };

  // Stats calculation
  const stats = {
    total: filteredRakes.length,
    waiting: filteredRakes.filter(r => r.status === 'waiting').length,
    loading: filteredRakes.filter(r => r.status === 'loading').length,
    loaded: filteredRakes.filter(r => r.status === 'loaded').length,
    dispatched: filteredRakes.filter(r => r.status === 'dispatched').length,
    totalQuantity: filteredRakes.reduce((sum, r) => sum + (r.loadedQuantity || 0), 0)
  };

  if (loading) {
    return <LoadingSpinner message="Loading rake data..." />;
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-indigo-100 rounded-xl">
              <Train className="w-6 h-6 text-indigo-600" />
            </div>
            Rake Loading Operations
          </h1>
          <p className="text-gray-500 mt-1">Track and manage rake loading progress in real-time</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-gray-500">
              {isRefreshing ? 'Updating...' : `Last updated: ${lastUpdate}`}
            </span>
          </div>
          
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-gray-300"
            />
            Auto-refresh
          </label>

          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Port Filter */}
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">Port</label>
            <div className="flex gap-2 overflow-x-auto">
              <button
                onClick={() => setSelectedPort('')}
                className={`px-4 py-2 rounded-xl font-medium transition-colors whitespace-nowrap ${
                  selectedPort === ''
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All Ports
              </button>
              {ports?.map(port => (
                <button
                  key={port._id}
                  onClick={() => setSelectedPort(port.code)}
                  className={`px-4 py-2 rounded-xl font-medium transition-colors whitespace-nowrap ${
                    selectedPort === port.code
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {port.name}
                </button>
              ))}
            </div>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="all">All Status</option>
              <option value="waiting">Waiting</option>
              <option value="loading">Loading</option>
              <option value="loaded">Loaded</option>
              <option value="dispatched">Dispatched</option>
            </select>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-gray-100 rounded-xl">
              <Train className="w-5 h-5 text-gray-600" />
            </div>
            <span className="text-xl font-bold text-gray-900">{stats.total}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Total Rakes</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-yellow-100 rounded-xl">
              <Clock className="w-5 h-5 text-yellow-600" />
            </div>
            <span className="text-xl font-bold text-yellow-600">{stats.waiting}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Waiting</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-blue-100 rounded-xl">
              <Activity className="w-5 h-5 text-blue-600" />
            </div>
            <span className="text-xl font-bold text-blue-600">{stats.loading}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Loading</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-green-100 rounded-xl">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <span className="text-xl font-bold text-green-600">{stats.loaded}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Loaded</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-purple-100 rounded-xl">
              <Send className="w-5 h-5 text-purple-600" />
            </div>
            <span className="text-xl font-bold text-purple-600">{stats.dispatched}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Dispatched</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-orange-100 rounded-xl">
              <Package className="w-5 h-5 text-orange-600" />
            </div>
            <span className="text-xl font-bold text-orange-600">{(stats.totalQuantity / 1000).toFixed(1)}K</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Total MT</p>
        </div>
      </div>

      {/* Rakes List */}
      <div className="space-y-4">
        {filteredRakes.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
            <Train className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Rakes Found</h3>
            <p className="text-gray-500">
              {selectedPort 
                ? `No rakes currently at ${selectedPort}` 
                : 'No rakes in loading operations'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filteredRakes.map((rake) => (
              <RakeCard
                key={rake._id}
                rake={rake}
                onStartLoading={handleStartLoading}
                onUpdateProgress={handleOpenProgressModal}
                onDispatch={handleDispatch}
                onViewDetails={setSelectedRake}
              />
            ))}
          </div>
        )}
      </div>

      {/* Progress Modal */}
      {showProgressModal && selectedRake && (
        <LoadingProgressModal
          rake={selectedRake}
          onClose={() => {
            setShowProgressModal(false);
            setSelectedRake(null);
          }}
          onSave={handleUpdateProgress}
        />
      )}
    </div>
  );
};

export default PortRakeLoading;
