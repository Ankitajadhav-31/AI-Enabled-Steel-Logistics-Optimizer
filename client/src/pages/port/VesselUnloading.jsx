/**
 * Vessel Unloading - Enhanced Real-time Version
 * Track and update vessel discharge progress with live updates
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Ship, TrendingUp, Clock, CheckCircle, AlertTriangle, Play, Pause,
  RefreshCw, Anchor, Activity, Timer, Gauge, MapPin, Calendar,
  Edit3, Save, X, Package, Eye, Filter
} from 'lucide-react';
import { useVessels } from '../../hooks/useVessels';
import { usePorts } from '../../hooks/usePorts';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

const REFRESH_INTERVAL = 15000;

// Status Configuration
const getStatusConfig = (status) => {
  const configs = {
    discharging: { color: 'bg-blue-500', bgLight: 'bg-blue-50', text: 'text-blue-700', icon: Activity, label: 'DISCHARGING' },
    berthed: { color: 'bg-indigo-500', bgLight: 'bg-indigo-50', text: 'text-indigo-700', icon: Anchor, label: 'BERTHED' },
    waiting: { color: 'bg-yellow-500', bgLight: 'bg-yellow-50', text: 'text-yellow-700', icon: Clock, label: 'WAITING' },
    completed: { color: 'bg-green-500', bgLight: 'bg-green-50', text: 'text-green-700', icon: CheckCircle, label: 'COMPLETED' },
    'at-berth': { color: 'bg-blue-500', bgLight: 'bg-blue-50', text: 'text-blue-700', icon: Anchor, label: 'AT BERTH' }
  };
  return configs[status?.toLowerCase()] || configs.waiting;
};

// Vessel Card Component
const VesselCard = ({ vessel, onUpdate, onComplete }) => {
  const config = getStatusConfig(vessel.status);
  const StatusIcon = config.icon;
  const progress = vessel.cargoQuantity > 0 
    ? ((vessel.dischargedQuantity || 0) / vessel.cargoQuantity * 100) : 0;
  const remaining = (vessel.cargoQuantity || 0) - (vessel.dischargedQuantity || 0);
  const estimatedHours = vessel.dischargeRate > 0 ? remaining / vessel.dischargeRate : 0;

  return (
    <div className={`${config.bgLight} rounded-2xl p-6 border border-gray-100 hover:shadow-lg transition-all`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl ${config.color}`}>
            <Ship className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">{vessel.name}</h3>
            <p className="text-sm text-gray-500">IMO: {vessel.imoNumber || vessel.vesselId || 'N/A'}</p>
            <p className="text-sm text-gray-500">Berth: {vessel.berthNumber || vessel.berth || 'Not Assigned'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusIcon className={`w-5 h-5 ${config.text}`} />
          <span className={`px-3 py-1 rounded-full text-sm font-semibold ${config.bgLight} ${config.text}`}>
            {config.label}
          </span>
        </div>
      </div>

      {/* Progress */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-gray-700">Discharge Progress</span>
          <span className="text-lg font-bold text-gray-900">{progress.toFixed(1)}%</span>
        </div>
        <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
          <div 
            className={`h-full ${config.color} transition-all duration-500 rounded-full`}
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>0 MT</span>
          <span>{(vessel.cargoQuantity || 0).toLocaleString()} MT</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div className="bg-white rounded-xl p-3 text-center">
          <Package className="w-5 h-5 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Total Cargo</p>
          <p className="font-bold text-gray-900">{(vessel.cargoQuantity || 0).toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <TrendingUp className="w-5 h-5 text-green-500 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Discharged</p>
          <p className="font-bold text-green-700">{(vessel.dischargedQuantity || 0).toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Clock className="w-5 h-5 text-orange-500 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Remaining</p>
          <p className="font-bold text-orange-700">{remaining.toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Gauge className="w-5 h-5 text-purple-500 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Rate</p>
          <p className="font-bold text-purple-700">{vessel.dischargeRate || 0}</p>
          <p className="text-xs text-gray-400">MT/hr</p>
        </div>
      </div>

      {/* Timing */}
      <div className="bg-white rounded-xl p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <Play className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">Started:</span>
            <span className="font-medium text-gray-900">
              {vessel.dischargeStart ? new Date(vessel.dischargeStart).toLocaleString() : 'Not Started'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">ETC:</span>
            <span className="font-medium text-gray-900">
              {estimatedHours > 0 ? `${estimatedHours.toFixed(1)} hours` : 'TBD'}
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={() => onUpdate(vessel)}
          className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 flex items-center justify-center gap-2 transition-colors"
        >
          <Edit3 className="w-4 h-4" />
          Update Progress
        </button>
        {progress >= 95 && vessel.status !== 'completed' && (
          <button
            onClick={() => onComplete(vessel)}
            className="flex-1 py-3 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 flex items-center justify-center gap-2 transition-colors"
          >
            <CheckCircle className="w-4 h-4" />
            Complete
          </button>
        )}
      </div>
    </div>
  );
};


// Update Modal Component
const UpdateModal = ({ vessel, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    dischargedQuantity: vessel?.dischargedQuantity || 0,
    dischargeRate: vessel?.dischargeRate || 0,
    berthNumber: vessel?.berthNumber || vessel?.berth || '',
    status: vessel?.status || 'discharging',
    notes: ''
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(vessel._id, formData);
      onClose();
    } catch (error) {
      console.error('Save failed:', error);
    } finally {
      setSaving(false);
    }
  };

  const remaining = (vessel?.cargoQuantity || 0) - formData.dischargedQuantity;
  const progress = vessel?.cargoQuantity > 0 ? (formData.dischargedQuantity / vessel.cargoQuantity * 100) : 0;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-100 rounded-xl">
                <Ship className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Update Discharge Progress</h2>
                <p className="text-sm text-gray-500">{vessel?.name}</p>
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
              <span className="text-sm font-medium text-gray-700">Updated Progress</span>
              <span className="text-2xl font-bold text-blue-600">{progress.toFixed(1)}%</span>
            </div>
            <div className="h-3 bg-white rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500 rounded-full"
                style={{ width: `${Math.min(progress, 100)}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Discharged Quantity (MT)</label>
                <input
                  type="number"
                  value={formData.dischargedQuantity}
                  onChange={(e) => setFormData({ ...formData, dischargedQuantity: parseFloat(e.target.value) || 0 })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Discharge Rate (MT/hr)</label>
                <input
                  type="number"
                  value={formData.dischargeRate}
                  onChange={(e) => setFormData({ ...formData, dischargeRate: parseFloat(e.target.value) || 0 })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Berth Number</label>
                <input
                  type="text"
                  value={formData.berthNumber}
                  onChange={(e) => setFormData({ ...formData, berthNumber: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., B-1, B-2"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="berthed">Berthed</option>
                  <option value="discharging">Discharging</option>
                  <option value="waiting">Waiting</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Any observations or issues..."
                />
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <h4 className="font-medium text-gray-900 mb-3">Summary</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Remaining:</span>
                    <span className="font-medium">{remaining.toLocaleString()} MT</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">ETC:</span>
                    <span className="font-medium">
                      {formData.dischargeRate > 0 ? `${(remaining / formData.dischargeRate).toFixed(1)} hrs` : 'TBD'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-gray-100 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition-colors">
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


// Main Component
const VesselUnloading = () => {
  const { vessels, loading: vesselsLoading, refetch: refetchVessels } = useVessels();
  const { ports, loading: portsLoading } = usePorts();
  
  const [selectedPort, setSelectedPort] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedVessel, setSelectedVessel] = useState(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const loading = vesselsLoading || portsLoading;

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => handleRefresh(), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Set initial port
  useEffect(() => {
    if (ports?.length > 0 && !selectedPort) {
      setSelectedPort(ports[0].code);
    }
  }, [ports, selectedPort]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (refetchVessels) await refetchVessels();
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchVessels]);

  // Filter vessels
  const activeVessels = vessels?.filter(v => {
    const isAtPort = !selectedPort || v.dischargePort === selectedPort || v.currentPort === selectedPort;
    const validStatuses = ['discharging', 'berthed', 'waiting', 'completed', 'at-berth'];
    const isValidStatus = validStatuses.includes(v.status?.toLowerCase());
    const matchesStatusFilter = statusFilter === 'all' || v.status?.toLowerCase() === statusFilter;
    return isAtPort && isValidStatus && matchesStatusFilter;
  }) || [];

  // Update progress
  const handleUpdateProgress = async (vesselId, updateData) => {
    try {
      await api.put(`/vessels/${vesselId}/discharge-progress`, {
        ...updateData,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Port Operations Manager'
      });
      toast.success('Discharge progress updated successfully');
      if (refetchVessels) await refetchVessels();
    } catch (error) {
      console.error('Update failed:', error);
      toast.error('Failed to update progress');
      throw error;
    }
  };

  // Complete discharge
  const handleCompleteDischarge = async (vessel) => {
    if (!window.confirm(`Complete discharge for ${vessel.name}?`)) return;
    try {
      await api.put(`/vessels/${vessel._id}/complete-discharge`, {
        status: 'completed',
        completedAt: new Date().toISOString(),
        dischargedQuantity: vessel.cargoQuantity
      });
      toast.success('Vessel discharge completed!');
      if (refetchVessels) await refetchVessels();
    } catch (error) {
      console.error('Complete failed:', error);
      toast.error('Failed to complete discharge');
    }
  };

  // Stats
  const stats = {
    totalVessels: activeVessels.length,
    discharging: activeVessels.filter(v => v.status?.toLowerCase() === 'discharging').length,
    waiting: activeVessels.filter(v => v.status?.toLowerCase() === 'waiting').length,
    completed: activeVessels.filter(v => v.status?.toLowerCase() === 'completed').length,
    totalCargo: activeVessels.reduce((sum, v) => sum + (v.cargoQuantity || 0), 0),
    discharged: activeVessels.reduce((sum, v) => sum + (v.dischargedQuantity || 0), 0)
  };

  if (loading) return <LoadingSpinner message="Loading vessel unloading data..." />;

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-xl">
              <Ship className="w-6 h-6 text-blue-600" />
            </div>
            Vessel Unloading Operations
          </h1>
          <p className="text-gray-500 mt-1">Track and manage vessel discharge progress in real-time</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-gray-500">{isRefreshing ? 'Updating...' : `Last: ${lastUpdate}`}</span>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} className="rounded border-gray-300" />
            Auto-refresh
          </label>
          <button onClick={handleRefresh} disabled={isRefreshing} className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm mb-6">
        <div className="flex flex-wrap gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Port</label>
            <div className="flex gap-2 overflow-x-auto">
              <button onClick={() => setSelectedPort('')} className={`px-4 py-2 rounded-xl font-medium transition-colors whitespace-nowrap ${selectedPort === '' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                All Ports
              </button>
              {ports?.map(port => (
                <button key={port._id} onClick={() => setSelectedPort(port.code)} className={`px-4 py-2 rounded-xl font-medium transition-colors whitespace-nowrap ${selectedPort === port.code ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                  {port.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500">
              <option value="all">All Status</option>
              <option value="discharging">Discharging</option>
              <option value="berthed">Berthed</option>
              <option value="waiting">Waiting</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-blue-100 rounded-xl"><Ship className="w-6 h-6 text-blue-600" /></div>
            <span className="text-2xl font-bold text-gray-900">{stats.totalVessels}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Total Vessels</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-green-100 rounded-xl"><Activity className="w-6 h-6 text-green-600" /></div>
            <span className="text-2xl font-bold text-gray-900">{stats.discharging}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Active Discharge</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-orange-100 rounded-xl"><Clock className="w-6 h-6 text-orange-600" /></div>
            <span className="text-2xl font-bold text-gray-900">{stats.waiting}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Waiting</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-purple-100 rounded-xl"><Package className="w-6 h-6 text-purple-600" /></div>
            <span className="text-2xl font-bold text-gray-900">{((stats.discharged / 1000) || 0).toFixed(0)}K</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Discharged (MT)</p>
        </div>
      </div>

      {/* Vessels List */}
      {activeVessels.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
          <Ship className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Vessels Found</h3>
          <p className="text-gray-500">{selectedPort ? `No vessels at ${selectedPort}` : 'No vessels in unloading operations'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {activeVessels.map((vessel) => (
            <VesselCard
              key={vessel._id}
              vessel={vessel}
              onUpdate={(v) => { setSelectedVessel(v); setShowUpdateModal(true); }}
              onComplete={handleCompleteDischarge}
            />
          ))}
        </div>
      )}

      {/* Update Modal */}
      {showUpdateModal && selectedVessel && (
        <UpdateModal
          vessel={selectedVessel}
          onClose={() => { setShowUpdateModal(false); setSelectedVessel(null); }}
          onSave={handleUpdateProgress}
        />
      )}
    </div>
  );
};

export default VesselUnloading;
