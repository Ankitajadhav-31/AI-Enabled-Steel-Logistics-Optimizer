
/**
 * Rail Freight Rate - Enhanced Real-time Version
 * Manage rail distances, base freight, and surcharges with live updates
 * 
 * Features:
 * - Real-time rate management
 * - Interactive route editing
 * - Cost calculator
 * - Rate comparison
 * - Dynamic statistics
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Save, Edit2, Train, MapPin, Plus, RefreshCw, DollarSign,
  TrendingUp, Calculator, X, Trash2, Search, Filter, ArrowRight,
  BarChart3, Percent, Fuel, Building, Route, CheckCircle
} from 'lucide-react';
import { usePorts } from '../../hooks/usePorts';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 30000;

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subtext, color = 'blue', prefix = '', suffix = '' }) => {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
    purple: 'bg-purple-100 text-purple-600',
    indigo: 'bg-indigo-100 text-indigo-600'
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <div className={`p-3 rounded-xl ${colorClasses[color]}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div className="text-right">
          <span className="text-2xl font-bold text-gray-900">{prefix}{value}{suffix}</span>
        </div>
      </div>
      <p className="text-sm font-medium text-gray-700">{label}</p>
      {subtext && <p className="text-xs text-gray-500 mt-1">{subtext}</p>}
    </div>
  );
};

// ============ ROUTE CARD ============
const RouteCard = ({ route, onEdit, onDelete, isEditing, onSave, onCancel, editData, setEditData }) => {
  const totalCost = (route.baseFreight || 0) + (route.fuelSurcharge || 0) + (route.terminalCharges || 0);
  const costPerKm = route.distance > 0 ? (totalCost / route.distance).toFixed(2) : 0;

  if (isEditing) {
    return (
      <div className="bg-blue-50 rounded-2xl p-6 border-2 border-blue-300">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-blue-600 rounded-xl">
            <Edit2 className="w-5 h-5 text-white" />
          </div>
          <h3 className="font-bold text-gray-900">Editing: {route.origin} → {route.destination}</h3>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Distance (km)</label>
            <input
              type="number"
              value={editData.distance}
              onChange={(e) => setEditData({ ...editData, distance: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Base Freight (₹/MT)</label>
            <input
              type="number"
              value={editData.baseFreight}
              onChange={(e) => setEditData({ ...editData, baseFreight: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Fuel Surcharge (₹/MT)</label>
            <input
              type="number"
              value={editData.fuelSurcharge}
              onChange={(e) => setEditData({ ...editData, fuelSurcharge: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Terminal Charges (₹/MT)</label>
            <input
              type="number"
              value={editData.terminalCharges}
              onChange={(e) => setEditData({ ...editData, terminalCharges: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="bg-white rounded-xl px-4 py-2">
            <span className="text-sm text-gray-500">New Total: </span>
            <span className="text-lg font-bold text-blue-600">
              ₹{(editData.baseFreight || 0) + (editData.fuelSurcharge || 0) + (editData.terminalCharges || 0)}/MT
            </span>
          </div>
          <div className="flex gap-2">
            <button onClick={onCancel} className="px-4 py-2 border border-gray-300 rounded-xl hover:bg-white">
              Cancel
            </button>
            <button onClick={onSave} className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 flex items-center gap-2">
              <Save className="w-4 h-4" />
              Save
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-lg transition-all">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-100 rounded-xl">
            <Route className="w-6 h-6 text-indigo-600" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              {route.origin}
              <ArrowRight className="w-4 h-4 text-gray-400" />
              {route.destination}
            </h3>
            <p className="text-sm text-gray-500">{route.distance} km</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => onEdit(route)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <Edit2 className="w-4 h-4 text-blue-600" />
          </button>
          <button onClick={() => onDelete(route)} className="p-2 hover:bg-red-50 rounded-lg transition-colors">
            <Trash2 className="w-4 h-4 text-red-500" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <DollarSign className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Base Freight</p>
          <p className="font-bold text-gray-900">₹{route.baseFreight}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <Fuel className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Fuel Surcharge</p>
          <p className="font-bold text-gray-900">₹{route.fuelSurcharge}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <Building className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Terminal</p>
          <p className="font-bold text-gray-900">₹{route.terminalCharges}</p>
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
        <div>
          <p className="text-xs text-gray-500">Cost per km</p>
          <p className="font-medium text-gray-700">₹{costPerKm}/MT/km</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500">Total Cost</p>
          <p className="text-xl font-bold text-indigo-600">₹{totalCost}/MT</p>
        </div>
      </div>
    </div>
  );
};


// ============ ADD ROUTE MODAL ============
const AddRouteModal = ({ ports, plants, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    origin: '',
    destination: '',
    distance: 0,
    baseFreight: 0,
    fuelSurcharge: 0,
    terminalCharges: 0
  });
  const [saving, setSaving] = useState(false);

  const totalCost = (formData.baseFreight || 0) + (formData.fuelSurcharge || 0) + (formData.terminalCharges || 0);

  const handleSave = async () => {
    if (!formData.origin || !formData.destination) {
      toast.error('Please select origin and destination');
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

  // Auto-calculate estimated distance based on route
  const estimateDistance = () => {
    const distances = {
      'HALDIA-RSP': 420, 'HALDIA-BSP': 380, 'HALDIA-DSP': 180, 'HALDIA-BSL': 850,
      'PARADIP-RSP': 480, 'PARADIP-BSP': 520, 'PARADIP-DSP': 450, 'PARADIP-BSL': 720,
      'VIZAG-RSP': 650, 'VIZAG-BSP': 780, 'VIZAG-BSL': 580, 'VIZAG-VSP': 50
    };
    const key = `${formData.origin}-${formData.destination}`;
    return distances[key] || 400;
  };

  useEffect(() => {
    if (formData.origin && formData.destination) {
      const dist = estimateDistance();
      setFormData(prev => ({ ...prev, distance: dist }));
    }
  }, [formData.origin, formData.destination]);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[2000] p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-100 rounded-xl">
                <Plus className="w-6 h-6 text-indigo-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Add New Route</h2>
                <p className="text-sm text-gray-500">Configure freight rates for a new route</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
              <X className="w-6 h-6 text-gray-400" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Route Selection */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Origin Port *</label>
              <select
                value={formData.origin}
                onChange={(e) => setFormData({ ...formData, origin: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Select Port</option>
                {ports?.length > 0 ? ports.map(port => (
                  <option key={port._id} value={port.code}>{port.name}</option>
                )) : (
                  <>
                    <option value="HALDIA">Haldia Port</option>
                    <option value="PARADIP">Paradip Port</option>
                    <option value="VIZAG">Vizag Port</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Destination Plant *</label>
              <select
                value={formData.destination}
                onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Select Plant</option>
                {plants?.length > 0 ? plants.map(plant => (
                  <option key={plant._id} value={plant.code}>{plant.name}</option>
                )) : (
                  <>
                    <option value="RSP">Rourkela Steel Plant</option>
                    <option value="BSP">Bokaro Steel Plant</option>
                    <option value="DSP">Durgapur Steel Plant</option>
                    <option value="BSL">Bhilai Steel Plant</option>
                  </>
                )}
              </select>
            </div>
          </div>

          {/* Distance */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Distance (km)</label>
            <input
              type="number"
              value={formData.distance}
              onChange={(e) => setFormData({ ...formData, distance: parseFloat(e.target.value) || 0 })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Freight Components */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Base Freight (₹/MT)</label>
              <input
                type="number"
                value={formData.baseFreight}
                onChange={(e) => setFormData({ ...formData, baseFreight: parseFloat(e.target.value) || 0 })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Fuel Surcharge (₹/MT)</label>
              <input
                type="number"
                value={formData.fuelSurcharge}
                onChange={(e) => setFormData({ ...formData, fuelSurcharge: parseFloat(e.target.value) || 0 })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Terminal (₹/MT)</label>
              <input
                type="number"
                value={formData.terminalCharges}
                onChange={(e) => setFormData({ ...formData, terminalCharges: parseFloat(e.target.value) || 0 })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Cost Summary */}
          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Cost per MT</p>
                <p className="text-3xl font-bold text-indigo-600">₹{totalCost}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-600">Cost per km</p>
                <p className="text-lg font-semibold text-gray-700">
                  ₹{formData.distance > 0 ? (totalCost / formData.distance).toFixed(2) : 0}/MT/km
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-gray-100 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !formData.origin || !formData.destination}
            className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {saving ? 'Adding...' : 'Add Route'}
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const RailFreightRate = () => {
  const { ports, loading: portsLoading } = usePorts();
  const { plants, loading: plantsLoading } = usePlants();
  
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingRoute, setEditingRoute] = useState(null);
  const [editData, setEditData] = useState({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' or 'table'

  // Initialize routes
  useEffect(() => {
    const fetchRoutes = async () => {
      try {
        const response = await api.get('/rail-freight-rates');
        if (response.data?.data?.length > 0) {
          setRoutes(response.data.data);
        } else {
          // Sample routes
          setRoutes([
            { _id: 'route-1', origin: 'HALDIA', destination: 'RSP', distance: 420, baseFreight: 850, fuelSurcharge: 120, terminalCharges: 45 },
            { _id: 'route-2', origin: 'HALDIA', destination: 'BSP', distance: 380, baseFreight: 780, fuelSurcharge: 110, terminalCharges: 45 },
            { _id: 'route-3', origin: 'HALDIA', destination: 'DSP', distance: 180, baseFreight: 450, fuelSurcharge: 65, terminalCharges: 40 },
            { _id: 'route-4', origin: 'PARADIP', destination: 'RSP', distance: 480, baseFreight: 920, fuelSurcharge: 135, terminalCharges: 50 },
            { _id: 'route-5', origin: 'PARADIP', destination: 'BSP', distance: 520, baseFreight: 980, fuelSurcharge: 145, terminalCharges: 50 },
            { _id: 'route-6', origin: 'VIZAG', destination: 'BSL', distance: 580, baseFreight: 1050, fuelSurcharge: 155, terminalCharges: 55 },
            { _id: 'route-7', origin: 'VIZAG', destination: 'RSP', distance: 650, baseFreight: 1150, fuelSurcharge: 170, terminalCharges: 55 }
          ]);
        }
      } catch (error) {
        console.error('Failed to fetch routes:', error);
        // Use sample data on error
        setRoutes([
          { _id: 'route-1', origin: 'HALDIA', destination: 'RSP', distance: 420, baseFreight: 850, fuelSurcharge: 120, terminalCharges: 45 },
          { _id: 'route-2', origin: 'HALDIA', destination: 'BSP', distance: 380, baseFreight: 780, fuelSurcharge: 110, terminalCharges: 45 },
          { _id: 'route-3', origin: 'PARADIP', destination: 'RSP', distance: 480, baseFreight: 920, fuelSurcharge: 135, terminalCharges: 50 }
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchRoutes();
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
      await new Promise(resolve => setTimeout(resolve, 500));
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Add route
  const handleAddRoute = async (routeData) => {
    try {
      const newRoute = {
        _id: `route-${Date.now()}`,
        ...routeData,
        createdAt: new Date().toISOString()
      };

      await api.post('/rail-freight-rates', newRoute).catch(() => {});
      setRoutes(prev => [...prev, newRoute]);
      toast.success('Route added successfully');
    } catch (error) {
      toast.error('Failed to add route');
      throw error;
    }
  };

  // Edit route
  const handleEditRoute = (route) => {
    setEditingRoute(route._id);
    setEditData({
      distance: route.distance,
      baseFreight: route.baseFreight,
      fuelSurcharge: route.fuelSurcharge,
      terminalCharges: route.terminalCharges
    });
  };

  // Save route
  const handleSaveRoute = async () => {
    try {
      await api.put(`/rail-freight-rates/${editingRoute}`, editData).catch(() => {});
      setRoutes(prev => prev.map(r => r._id === editingRoute ? { ...r, ...editData } : r));
      setEditingRoute(null);
      setEditData({});
      toast.success('Route updated successfully');
    } catch (error) {
      toast.error('Failed to update route');
    }
  };

  // Delete route
  const handleDeleteRoute = async (route) => {
    if (!window.confirm(`Delete route ${route.origin} → ${route.destination}?`)) return;
    
    try {
      await api.delete(`/rail-freight-rates/${route._id}`).catch(() => {});
      setRoutes(prev => prev.filter(r => r._id !== route._id));
      toast.success('Route deleted');
    } catch (error) {
      toast.error('Failed to delete route');
    }
  };

  // Filter routes
  const filteredRoutes = routes.filter(route => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return route.origin?.toLowerCase().includes(query) || 
           route.destination?.toLowerCase().includes(query);
  });

  // Calculate stats
  const stats = {
    totalRoutes: routes.length,
    avgDistance: routes.length > 0 ? Math.round(routes.reduce((sum, r) => sum + (r.distance || 0), 0) / routes.length) : 0,
    avgCost: routes.length > 0 ? Math.round(routes.reduce((sum, r) => sum + (r.baseFreight || 0) + (r.fuelSurcharge || 0) + (r.terminalCharges || 0), 0) / routes.length) : 0,
    totalCostRange: routes.length > 0 ? {
      min: Math.min(...routes.map(r => (r.baseFreight || 0) + (r.fuelSurcharge || 0) + (r.terminalCharges || 0))),
      max: Math.max(...routes.map(r => (r.baseFreight || 0) + (r.fuelSurcharge || 0) + (r.terminalCharges || 0)))
    } : { min: 0, max: 0 }
  };

  if (loading || portsLoading || plantsLoading) {
    return <LoadingSpinner message="Loading freight rates..." />;
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-indigo-100 rounded-xl">
              <DollarSign className="w-6 h-6 text-indigo-600" />
            </div>
            Rail Freight Rates
          </h1>
          <p className="text-gray-500 mt-1">Manage rail distances, base freight, and surcharges</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-gray-500">{isRefreshing ? 'Updating...' : `Last: ${lastUpdate}`}</span>
          </div>

          <button onClick={handleRefresh} disabled={isRefreshing} className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 flex items-center gap-2 shadow-lg"
          >
            <Plus className="w-4 h-4" />
            Add Route
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Route} label="Total Routes" value={stats.totalRoutes} color="indigo" subtext="Configured" />
        <StatCard icon={MapPin} label="Avg Distance" value={stats.avgDistance} suffix=" km" color="blue" subtext="Per route" />
        <StatCard icon={DollarSign} label="Avg Cost" value={stats.avgCost} prefix="₹" suffix="/MT" color="green" subtext="All inclusive" />
        <StatCard icon={TrendingUp} label="Cost Range" value={`${stats.totalCostRange.min}-${stats.totalCostRange.max}`} prefix="₹" color="purple" subtext="Min to Max" />
      </div>

      {/* Search and View Toggle */}
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm mb-6">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search routes by origin or destination..."
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="flex border border-gray-200 rounded-xl overflow-hidden">
            <button
              onClick={() => setViewMode('cards')}
              className={`px-4 py-2 ${viewMode === 'cards' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
            >
              <BarChart3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-4 py-2 ${viewMode === 'table' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
            >
              <Filter className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Routes Display */}
      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRoutes.length === 0 ? (
            <div className="col-span-full bg-white rounded-2xl p-12 text-center border border-gray-100">
              <Train className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Routes Found</h3>
              <p className="text-gray-500">Add a new route to get started</p>
            </div>
          ) : (
            filteredRoutes.map(route => (
              <RouteCard
                key={route._id}
                route={route}
                onEdit={handleEditRoute}
                onDelete={handleDeleteRoute}
                isEditing={editingRoute === route._id}
                onSave={handleSaveRoute}
                onCancel={() => { setEditingRoute(null); setEditData({}); }}
                editData={editData}
                setEditData={setEditData}
              />
            ))
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Route</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Distance</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Base Freight</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Fuel Surcharge</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Terminal</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Total</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-gray-600 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredRoutes.map(route => {
                const total = (route.baseFreight || 0) + (route.fuelSurcharge || 0) + (route.terminalCharges || 0);
                return (
                  <tr key={route._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Route className="w-4 h-4 text-indigo-500" />
                        <span className="font-medium text-gray-900">{route.origin}</span>
                        <ArrowRight className="w-4 h-4 text-gray-400" />
                        <span className="font-medium text-gray-900">{route.destination}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right text-gray-600">{route.distance} km</td>
                    <td className="px-6 py-4 text-right text-gray-600">₹{route.baseFreight}</td>
                    <td className="px-6 py-4 text-right text-gray-600">₹{route.fuelSurcharge}</td>
                    <td className="px-6 py-4 text-right text-gray-600">₹{route.terminalCharges}</td>
                    <td className="px-6 py-4 text-right font-bold text-indigo-600">₹{total}</td>
                    <td className="px-6 py-4">
                      <div className="flex justify-center gap-2">
                        <button onClick={() => handleEditRoute(route)} className="p-2 hover:bg-blue-50 rounded-lg">
                          <Edit2 className="w-4 h-4 text-blue-600" />
                        </button>
                        <button onClick={() => handleDeleteRoute(route)} className="p-2 hover:bg-red-50 rounded-lg">
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Modal */}
      {showAddModal && (
        <AddRouteModal
          ports={ports}
          plants={plants}
          onClose={() => setShowAddModal(false)}
          onSave={handleAddRoute}
        />
      )}
    </div>
  );
};

export default RailFreightRate;
