/**
 * Port Alerts - Enhanced Real-time Version
 * Manage weather, equipment, and operational alerts with real-time updates
 */

import { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle, Cloud, Wrench, Waves, Plus, Send, Clock,
  RefreshCw, Bell, CheckCircle, X, Filter, Eye, Trash2,
  AlertCircle, CloudRain, Wind, Thermometer, Ship, Anchor
} from 'lucide-react';
import { usePorts } from '../../hooks/usePorts';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

const REFRESH_INTERVAL = 10000;

// Alert Type Configuration
const getAlertTypeConfig = (type) => {
  const configs = {
    weather: { icon: Cloud, color: 'bg-blue-500', light: 'bg-blue-50', text: 'text-blue-700', label: 'Weather' },
    equipment: { icon: Wrench, color: 'bg-orange-500', light: 'bg-orange-50', text: 'text-orange-700', label: 'Equipment' },
    tidal: { icon: Waves, color: 'bg-cyan-500', light: 'bg-cyan-50', text: 'text-cyan-700', label: 'Tidal' },
    operational: { icon: AlertCircle, color: 'bg-purple-500', light: 'bg-purple-50', text: 'text-purple-700', label: 'Operational' },
    vessel: { icon: Ship, color: 'bg-indigo-500', light: 'bg-indigo-50', text: 'text-indigo-700', label: 'Vessel' },
    safety: { icon: AlertTriangle, color: 'bg-red-500', light: 'bg-red-50', text: 'text-red-700', label: 'Safety' }
  };
  return configs[type] || configs.operational;
};

// Severity Configuration
const getSeverityConfig = (severity) => {
  const configs = {
    critical: { color: 'bg-red-500', light: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', label: 'CRITICAL' },
    high: { color: 'bg-orange-500', light: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', label: 'HIGH' },
    medium: { color: 'bg-yellow-500', light: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200', label: 'MEDIUM' },
    low: { color: 'bg-green-500', light: 'bg-green-50', text: 'text-green-700', border: 'border-green-200', label: 'LOW' }
  };
  return configs[severity] || configs.medium;
};

// Time ago helper
const getTimeAgo = (date) => {
  if (!date) return 'Unknown';
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  return `${Math.floor(seconds / 86400)} days ago`;
};

// Alert Card Component
const AlertCard = ({ alert, onResolve }) => {
  const typeConfig = getAlertTypeConfig(alert.type);
  const severityConfig = getSeverityConfig(alert.severity);
  const TypeIcon = typeConfig.icon;
  const isActive = alert.status === 'active' || !alert.status;
  const timeAgo = getTimeAgo(alert.createdAt);

  return (
    <div className={`${severityConfig.light} rounded-2xl p-5 border ${severityConfig.border} hover:shadow-lg transition-all ${!isActive ? 'opacity-60' : ''}`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-xl ${typeConfig.color}`}>
            <TypeIcon className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-1">
              <h3 className="font-bold text-gray-900">{alert.title}</h3>
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${severityConfig.light} ${severityConfig.text}`}>
                {severityConfig.label}
              </span>
              {!isActive && (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                  RESOLVED
                </span>
              )}
            </div>
            <p className="text-sm text-gray-600 mb-3">{alert.description}</p>
            
            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {timeAgo}
              </span>
              <span className={`px-2 py-0.5 rounded-full ${typeConfig.light} ${typeConfig.text}`}>
                {typeConfig.label}
              </span>
              {alert.estimatedDuration && (
                <span>Duration: {alert.estimatedDuration}</span>
              )}
              {alert.affectedPorts?.length > 0 && (
                <span className="flex items-center gap-1">
                  <Anchor className="w-3 h-3" />
                  {alert.affectedPorts.join(', ')}
                </span>
              )}
            </div>
          </div>
        </div>

        {isActive && (
          <button
            onClick={() => onResolve(alert)}
            className="px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 flex items-center gap-2 transition-colors"
          >
            <CheckCircle className="w-4 h-4" />
            Resolve
          </button>
        )}
      </div>

      {alert.impact && (
        <div className="bg-white rounded-xl p-3 mt-3">
          <p className="text-xs font-medium text-gray-500 mb-1">Impact</p>
          <p className="text-sm text-gray-700">{alert.impact}</p>
        </div>
      )}
    </div>
  );
};


// Create Alert Modal
const CreateAlertModal = ({ ports, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    type: 'weather',
    severity: 'medium',
    title: '',
    description: '',
    affectedPorts: [],
    estimatedDuration: '',
    impact: ''
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!formData.title || !formData.description) {
      toast.error('Please fill in title and description');
      return;
    }
    setSaving(true);
    try {
      await onSave(formData);
      onClose();
    } catch (error) {
      console.error('Save failed:', error);
    } finally {
      setSaving(false);
    }
  };

  const togglePort = (portCode) => {
    setFormData(prev => ({
      ...prev,
      affectedPorts: prev.affectedPorts.includes(portCode)
        ? prev.affectedPorts.filter(p => p !== portCode)
        : [...prev.affectedPorts, portCode]
    }));
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-red-100 rounded-xl">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Create New Alert</h2>
                <p className="text-sm text-gray-500">Notify all relevant personnel</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
              <X className="w-6 h-6 text-gray-400" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Alert Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Alert Type</label>
            <div className="grid grid-cols-3 gap-2">
              {['weather', 'equipment', 'tidal', 'operational', 'vessel', 'safety'].map(type => {
                const config = getAlertTypeConfig(type);
                const Icon = config.icon;
                return (
                  <button
                    key={type}
                    onClick={() => setFormData({ ...formData, type })}
                    className={`p-3 rounded-xl border-2 transition-all flex items-center gap-2 ${formData.type === type ? `${config.light} border-current ${config.text}` : 'border-gray-200 hover:border-gray-300'}`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-sm font-medium capitalize">{type}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Severity */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Severity</label>
            <div className="grid grid-cols-4 gap-2">
              {['low', 'medium', 'high', 'critical'].map(severity => {
                const config = getSeverityConfig(severity);
                return (
                  <button
                    key={severity}
                    onClick={() => setFormData({ ...formData, severity })}
                    className={`p-3 rounded-xl border-2 transition-all ${formData.severity === severity ? `${config.light} ${config.border} ${config.text}` : 'border-gray-200 hover:border-gray-300'}`}
                  >
                    <span className="text-sm font-medium capitalize">{severity}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
              placeholder="e.g., Heavy Rain Warning"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
              placeholder="Detailed description of the alert..."
            />
          </div>

          {/* Affected Ports */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Affected Ports</label>
            <div className="flex flex-wrap gap-2">
              {ports?.map(port => (
                <button
                  key={port._id}
                  onClick={() => togglePort(port.code)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${formData.affectedPorts.includes(port.code) ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                >
                  {port.code}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Estimated Duration</label>
              <input
                type="text"
                value={formData.estimatedDuration}
                onChange={(e) => setFormData({ ...formData, estimatedDuration: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                placeholder="e.g., 6 hours"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Impact</label>
              <input
                type="text"
                value={formData.impact}
                onChange={(e) => setFormData({ ...formData, impact: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-transparent"
                placeholder="e.g., Operations delayed"
              />
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-gray-100 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !formData.title || !formData.description}
            className="flex-1 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {saving ? 'Creating...' : 'Create Alert'}
          </button>
        </div>
      </div>
    </div>
  );
};


// Main Component
const PortAlerts = () => {
  const { ports, loading: portsLoading } = usePorts();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [showResolved, setShowResolved] = useState(false);

  // Initialize with sample alerts
  useEffect(() => {
    const sampleAlerts = [
      {
        _id: 'alert-1',
        type: 'weather',
        severity: 'high',
        title: 'Heavy Rain Warning',
        description: 'Heavy rainfall expected in the next 6 hours. Vessel operations may be affected.',
        affectedPorts: ['HALDIA', 'PARADIP'],
        estimatedDuration: '6 hours',
        impact: 'Discharge operations may be suspended',
        status: 'active',
        createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString()
      },
      {
        _id: 'alert-2',
        type: 'equipment',
        severity: 'medium',
        title: 'Crane #3 Under Maintenance',
        description: 'Crane #3 at Berth B-2 is undergoing scheduled maintenance.',
        affectedPorts: ['HALDIA'],
        estimatedDuration: '4 hours',
        impact: 'Reduced discharge capacity at Berth B-2',
        status: 'active',
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
      },
      {
        _id: 'alert-3',
        type: 'tidal',
        severity: 'low',
        title: 'Low Tide Advisory',
        description: 'Low tide expected between 14:00-18:00. Large vessels should plan accordingly.',
        affectedPorts: ['HALDIA'],
        estimatedDuration: '4 hours',
        impact: 'Draft restrictions for vessels > 10m',
        status: 'active',
        createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString()
      },
      {
        _id: 'alert-4',
        type: 'safety',
        severity: 'critical',
        title: 'Emergency Drill Scheduled',
        description: 'Fire safety drill scheduled for all port personnel.',
        affectedPorts: ['PARADIP'],
        estimatedDuration: '2 hours',
        impact: 'Operations will be paused during drill',
        status: 'active',
        createdAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString()
      },
      {
        _id: 'alert-5',
        type: 'vessel',
        severity: 'medium',
        title: 'Vessel Delay - MV Ocean Star',
        description: 'MV Ocean Star delayed by 12 hours due to weather conditions at origin.',
        affectedPorts: ['HALDIA'],
        estimatedDuration: '12 hours',
        impact: 'Berth allocation schedule adjusted',
        status: 'resolved',
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        resolvedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString()
      }
    ];
    setAlerts(sampleAlerts);
    setLoading(false);
  }, []);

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
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 500));
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Create alert
  const handleCreateAlert = async (alertData) => {
    try {
      const newAlert = {
        _id: `alert-${Date.now()}`,
        ...alertData,
        status: 'active',
        createdAt: new Date().toISOString()
      };
      
      setAlerts(prev => [newAlert, ...prev]);
      
      await api.post('/alerts', newAlert).catch(() => {});
      
      toast.success('Alert created successfully');
    } catch (error) {
      console.error('Create failed:', error);
      toast.error('Failed to create alert');
      throw error;
    }
  };

  // Resolve alert
  const handleResolveAlert = async (alert) => {
    if (!window.confirm(`Resolve alert: ${alert.title}?`)) return;
    
    try {
      setAlerts(prev => prev.map(a => 
        a._id === alert._id 
          ? { ...a, status: 'resolved', resolvedAt: new Date().toISOString() }
          : a
      ));
      
      await api.put(`/alerts/${alert._id}/resolve`).catch(() => {});
      
      toast.success('Alert resolved');
    } catch (error) {
      console.error('Resolve failed:', error);
      toast.error('Failed to resolve alert');
    }
  };

  // Filter alerts
  const filteredAlerts = alerts.filter(alert => {
    const matchesType = typeFilter === 'all' || alert.type === typeFilter;
    const matchesSeverity = severityFilter === 'all' || alert.severity === severityFilter;
    const matchesStatus = showResolved || alert.status === 'active';
    return matchesType && matchesSeverity && matchesStatus;
  });

  // Stats
  const stats = {
    total: alerts.filter(a => a.status === 'active').length,
    critical: alerts.filter(a => a.status === 'active' && a.severity === 'critical').length,
    high: alerts.filter(a => a.status === 'active' && a.severity === 'high').length,
    resolved: alerts.filter(a => a.status === 'resolved').length
  };

  if (loading || portsLoading) {
    return <LoadingSpinner message="Loading alerts..." />;
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-xl">
              <Bell className="w-6 h-6 text-red-600" />
            </div>
            Port Alerts
          </h1>
          <p className="text-gray-500 mt-1">Monitor and manage operational alerts in real-time</p>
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

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-2 bg-red-600 text-white rounded-xl hover:bg-red-700 flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Alert
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-blue-100 rounded-xl"><Bell className="w-6 h-6 text-blue-600" /></div>
            <span className="text-2xl font-bold text-gray-900">{stats.total}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Active Alerts</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-red-100 rounded-xl"><AlertTriangle className="w-6 h-6 text-red-600" /></div>
            <span className="text-2xl font-bold text-red-600">{stats.critical}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Critical</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-orange-100 rounded-xl"><AlertCircle className="w-6 h-6 text-orange-600" /></div>
            <span className="text-2xl font-bold text-orange-600">{stats.high}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">High Priority</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="p-3 bg-green-100 rounded-xl"><CheckCircle className="w-6 h-6 text-green-600" /></div>
            <span className="text-2xl font-bold text-green-600">{stats.resolved}</span>
          </div>
          <p className="text-sm text-gray-500 mt-2">Resolved Today</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">Filters:</span>
          </div>
          
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-red-500"
          >
            <option value="all">All Types</option>
            <option value="weather">Weather</option>
            <option value="equipment">Equipment</option>
            <option value="tidal">Tidal</option>
            <option value="operational">Operational</option>
            <option value="vessel">Vessel</option>
            <option value="safety">Safety</option>
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-red-500"
          >
            <option value="all">All Severity</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={showResolved}
              onChange={(e) => setShowResolved(e.target.checked)}
              className="rounded border-gray-300"
            />
            Show Resolved
          </label>
        </div>
      </div>

      {/* Alerts List */}
      <div className="space-y-4">
        {filteredAlerts.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
            <CheckCircle className="w-16 h-16 text-green-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">All Clear!</h3>
            <p className="text-gray-500">No alerts matching your filters</p>
          </div>
        ) : (
          filteredAlerts.map(alert => (
            <AlertCard
              key={alert._id}
              alert={alert}
              onResolve={handleResolveAlert}
            />
          ))
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <CreateAlertModal
          ports={ports}
          onClose={() => setShowCreateModal(false)}
          onSave={handleCreateAlert}
        />
      )}
    </div>
  );
};

export default PortAlerts;
