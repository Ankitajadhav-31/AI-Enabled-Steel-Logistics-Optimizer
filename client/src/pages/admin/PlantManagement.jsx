/**
 * Plant Management - Enhanced Version
 * Comprehensive steel plant management with advanced features
 */
import { useState, useCallback, useMemo } from 'react';
import {
  Factory, Plus, Edit2, Trash2, TrendingUp, AlertTriangle, Package, Gauge,
  Search, RefreshCw, MapPin, Clock, Eye, MoreVertical, X, CheckCircle,
  XCircle, Download, Activity, Settings, Flame, Droplets, Train, BarChart3
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { usePlants } from '../../hooks/usePlants';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CHART_COLORS = ['#10B981', '#F59E0B', '#EF4444', '#3B82F6', '#8B5CF6'];

const STATUS_CONFIG = {
  good: { label: 'Good', color: 'bg-green-100 text-green-700 border-green-200', bgColor: 'bg-green-500' },
  warning: { label: 'Warning', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', bgColor: 'bg-yellow-500' },
  critical: { label: 'Critical', color: 'bg-red-100 text-red-700 border-red-200', bgColor: 'bg-red-500' }
};

// ============ UTILITY FUNCTIONS ============
const getNumericValue = (val) => {
  if (typeof val === 'object' && val !== null) return Number(val.value || val.amount || val.total || 0);
  return Number(val) || 0;
};

const formatNumber = (value) => {
  const num = getNumericValue(value);
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toLocaleString('en-IN');
};

const getPlantStatus = (stockPct) => {
  if (stockPct < 50) return 'critical';
  if (stockPct < 70) return 'warning';
  return 'good';
};


// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subValue, color, alert }) => (
  <div className={`bg-white rounded-xl p-5 border ${alert ? 'border-red-300 bg-red-50' : 'border-gray-100'} shadow-sm hover:shadow-md transition-all`}>
    <div className="flex items-center justify-between mb-3">
      <div className={`p-2.5 rounded-lg ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      {alert && <AlertTriangle className="w-5 h-5 text-red-500" />}
    </div>
    <p className="text-2xl font-bold text-gray-900">{value}</p>
    <p className="text-sm text-gray-500">{label}</p>
    {subValue && <p className={`text-xs mt-1 ${alert ? 'text-red-600' : 'text-gray-400'}`}>{subValue}</p>}
  </div>
);

// ============ PLANT CARD ============
const PlantCard = ({ plant, onEdit, onDelete, onViewDetails }) => {
  const [showMenu, setShowMenu] = useState(false);
  const stockPct = plant.maxCoal > 0 ? Math.round((plant.coalStock / plant.maxCoal) * 100) : 0;
  const minPct = plant.maxCoal > 0 ? Math.round((plant.minCoal / plant.maxCoal) * 100) : 0;
  const status = getPlantStatus(stockPct);
  const statusConfig = STATUS_CONFIG[status];

  return (
    <div className={`bg-white rounded-2xl border ${status === 'critical' ? 'border-red-300' : 'border-gray-200'} overflow-hidden hover:shadow-lg transition-all`}>
      {/* Header */}
      <div className={`p-5 ${status === 'critical' ? 'bg-gradient-to-r from-red-50 to-orange-50' : 'bg-gradient-to-r from-purple-50 to-indigo-50'}`}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-xl shadow-lg ${status === 'critical' ? 'bg-red-500' : 'bg-purple-500'}`}>
              <Factory className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-gray-900">{plant.name}</h3>
              <p className="text-sm text-gray-600 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {plant.location} • {plant.code}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${statusConfig.color}`}>
              {statusConfig.label}
            </span>
            <div className="relative">
              <button onClick={() => setShowMenu(!showMenu)} className="p-2 hover:bg-white/50 rounded-lg">
                <MoreVertical className="w-5 h-5 text-gray-600" />
              </button>
              {showMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                  <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl shadow-lg border py-2 z-20">
                    <button onClick={() => { onViewDetails(plant); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                      <Eye className="w-4 h-4" /> View Details
                    </button>
                    <button onClick={() => { onEdit(plant); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                      <Edit2 className="w-4 h-4" /> Edit Plant
                    </button>
                    <hr className="my-1" />
                    <button onClick={() => { onDelete(plant); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2">
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Alert */}
      {status === 'critical' && (
        <div className="px-5 py-3 bg-red-100 border-b border-red-200">
          <p className="text-xs font-medium text-red-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Coal stock below minimum - Immediate replenishment required
          </p>
        </div>
      )}

      {/* Content */}
      <div className="p-5">
        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="p-3 bg-gray-50 rounded-xl text-center">
            <p className="text-xs text-gray-500">Capacity</p>
            <p className="text-lg font-bold text-gray-900">{plant.capacity}</p>
            <p className="text-xs text-gray-400">MTPA</p>
          </div>
          <div className="p-3 bg-gray-50 rounded-xl text-center">
            <p className="text-xs text-gray-500">Production</p>
            <p className="text-lg font-bold text-gray-900">{plant.currentProduction}</p>
            <p className="text-xs text-gray-400">MTPA</p>
          </div>
          <div className="p-3 bg-gray-50 rounded-xl text-center">
            <p className="text-xs text-gray-500">Days Left</p>
            <p className={`text-lg font-bold ${plant.daysOfStock < 60 ? 'text-red-600' : plant.daysOfStock < 90 ? 'text-orange-600' : 'text-green-600'}`}>
              {plant.daysOfStock}
            </p>
            <p className="text-xs text-gray-400">days</p>
          </div>
        </div>

        {/* Stock Progress */}
        <div className="mb-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700 flex items-center gap-1">
              <Flame className="w-4 h-4 text-orange-500" /> Coal Stock
            </span>
            <span className="text-sm font-bold">{formatNumber(plant.coalStock)} MT ({stockPct}%)</span>
          </div>
          <div className="relative w-full bg-gray-200 rounded-full h-3">
            <div className={`h-3 rounded-full ${statusConfig.bgColor}`} style={{ width: `${Math.min(stockPct, 100)}%` }} />
            <div className="absolute top-0 h-3 w-0.5 bg-gray-700" style={{ left: `${minPct}%` }} title="Min threshold" />
          </div>
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>Min: {formatNumber(plant.minCoal)} MT</span>
            <span>Max: {formatNumber(plant.maxCoal)} MT</span>
          </div>
        </div>

        {/* Consumption */}
        <div className="flex items-center justify-between py-3 border-t border-gray-100">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-blue-500" />
              <span className="text-sm font-medium">{formatNumber(plant.coalConsumption)}</span>
              <span className="text-xs text-gray-500">MT/day</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-500">Quality Req</p>
            <p className="text-sm font-medium">GCV ≥{plant.qualityReq?.minGCV || 6500}</p>
          </div>
        </div>

        {/* Rail Connections */}
        {plant.railConnections && plant.railConnections.length > 0 && (
          <div className="pt-3 border-t border-gray-100">
            <p className="text-xs font-medium text-gray-500 mb-2 flex items-center gap-1">
              <Train className="w-3 h-3" /> Rail Connections
            </p>
            <div className="flex flex-wrap gap-1">
              {plant.railConnections.slice(0, 3).map((conn, idx) => {
                const portName = typeof conn === 'string' ? conn : conn?.port?.name || conn?.name || 'Port';
                return (
                  <span key={idx} className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs">{portName}</span>
                );
              })}
              {plant.railConnections.length > 3 && (
                <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs">+{plant.railConnections.length - 3}</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


// ============ PLANT FORM MODAL ============
const PlantFormModal = ({ plant, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    name: plant?.name || '',
    code: plant?.code || '',
    location: plant?.location || '',
    capacity: plant?.capacity || 0,
    currentProduction: plant?.currentProduction || 0,
    coalStock: plant?.coalStock || 0,
    minCoal: plant?.minCoal || 0,
    maxCoal: plant?.maxCoal || 0,
    coalConsumption: plant?.coalConsumption || 0,
    limestoneStock: plant?.limestoneStock || 0,
    limestoneConsumption: plant?.limestoneConsumption || 0,
    qualityReq: {
      minGCV: plant?.qualityReq?.minGCV || 6500,
      maxAsh: plant?.qualityReq?.maxAsh || 18,
      maxSulfur: plant?.qualityReq?.maxSulfur || 0.8
    },
    status: plant?.status || 'active'
  });
  const [saving, setSaving] = useState(false);

  const handleChange = (field, value) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setFormData(prev => ({ ...prev, [parent]: { ...prev[parent], [child]: value } }));
    } else {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.code || !formData.location) {
      toast.error('Please fill in all required fields');
      return;
    }
    setSaving(true);
    try {
      await onSave(formData);
      toast.success(plant ? 'Plant updated successfully' : 'Plant created successfully');
      onClose();
    } catch (error) {
      toast.error('Failed to save plant');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-purple-600 to-indigo-600 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-xl">
                <Factory className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold">{plant ? 'Edit Plant' : 'Add New Plant'}</h2>
                <p className="text-white/80 text-sm">Configure plant details and parameters</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[60vh]">
          {/* Basic Info */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <Factory className="w-4 h-4" /> Basic Information
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Plant Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="e.g., Jamshedpur Works"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Plant Code *</label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => handleChange('code', e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="e.g., JSR"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location *</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => handleChange('location', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="e.g., Jharkhand"
                  required
                />
              </div>
            </div>
          </div>

          {/* Capacity & Production */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <Gauge className="w-4 h-4" /> Capacity & Production
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Capacity (MTPA)</label>
                <input
                  type="number"
                  value={formData.capacity}
                  onChange={(e) => handleChange('capacity', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  step="0.1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Current Production (MTPA)</label>
                <input
                  type="number"
                  value={formData.currentProduction}
                  onChange={(e) => handleChange('currentProduction', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  step="0.1"
                />
              </div>
            </div>
          </div>

          {/* Stock Levels */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <Package className="w-4 h-4" /> Stock Levels
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Current Coal Stock (MT)</label>
                <input
                  type="number"
                  value={formData.coalStock}
                  onChange={(e) => handleChange('coalStock', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Min Coal Stock (MT)</label>
                <input
                  type="number"
                  value={formData.minCoal}
                  onChange={(e) => handleChange('minCoal', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Max Coal Stock (MT)</label>
                <input
                  type="number"
                  value={formData.maxCoal}
                  onChange={(e) => handleChange('maxCoal', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 mt-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Coal Consumption (MT/day)</label>
                <input
                  type="number"
                  value={formData.coalConsumption}
                  onChange={(e) => handleChange('coalConsumption', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Limestone Stock (MT)</label>
                <input
                  type="number"
                  value={formData.limestoneStock}
                  onChange={(e) => handleChange('limestoneStock', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Limestone Consumption (MT/day)</label>
                <input
                  type="number"
                  value={formData.limestoneConsumption}
                  onChange={(e) => handleChange('limestoneConsumption', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          {/* Quality Requirements */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <Settings className="w-4 h-4" /> Quality Requirements
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Min GCV (kcal/kg)</label>
                <input
                  type="number"
                  value={formData.qualityReq.minGCV}
                  onChange={(e) => handleChange('qualityReq.minGCV', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Max Ash (%)</label>
                <input
                  type="number"
                  value={formData.qualityReq.maxAsh}
                  onChange={(e) => handleChange('qualityReq.maxAsh', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  step="0.1"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Max Sulfur (%)</label>
                <input
                  type="number"
                  value={formData.qualityReq.maxSulfur}
                  onChange={(e) => handleChange('qualityReq.maxSulfur', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  step="0.1"
                />
              </div>
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={formData.status}
              onChange={(e) => handleChange('status', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="active">Active</option>
              <option value="maintenance">Under Maintenance</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </form>

        {/* Footer */}
        <div className="p-4 bg-gray-50 border-t flex justify-end gap-3">
          <button onClick={onClose} className="px-5 py-2 text-gray-700 hover:bg-gray-200 rounded-xl font-medium">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="px-5 py-2 bg-purple-600 text-white rounded-xl hover:bg-purple-700 font-medium flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
            {plant ? 'Update Plant' : 'Create Plant'}
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ DELETE CONFIRMATION MODAL ============
const DeleteConfirmModal = ({ plant, onClose, onConfirm }) => (
  <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
      <div className="p-6 text-center">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Trash2 className="w-8 h-8 text-red-500" />
        </div>
        <h3 className="text-xl font-bold text-gray-900 mb-2">Delete Plant?</h3>
        <p className="text-gray-600 mb-6">
          Are you sure you want to delete <span className="font-semibold">{plant?.name}</span>? 
          This action cannot be undone.
        </p>
        <div className="flex gap-3 justify-center">
          <button onClick={onClose} className="px-5 py-2 text-gray-700 hover:bg-gray-100 rounded-xl font-medium">
            Cancel
          </button>
          <button onClick={() => { onConfirm(plant); onClose(); }} className="px-5 py-2 bg-red-600 text-white rounded-xl hover:bg-red-700 font-medium flex items-center gap-2">
            <Trash2 className="w-4 h-4" /> Delete Plant
          </button>
        </div>
      </div>
    </div>
  </div>
);

// ============ MAIN COMPONENT ============
const PlantManagement = () => {
  const navigate = useNavigate();
  const { plants, loading, error, createPlant, updatePlant, deletePlant, refetch } = usePlants();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('grid');
  const [showFormModal, setShowFormModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedPlant, setSelectedPlant] = useState(null);

  // Filter plants
  const filteredPlants = useMemo(() => {
    if (!plants) return [];
    return plants.filter(plant => {
      const matchesSearch = plant.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           plant.code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           plant.location?.toLowerCase().includes(searchTerm.toLowerCase());
      
      if (statusFilter === 'all') return matchesSearch;
      
      const stockPct = plant.maxCoal > 0 ? (plant.coalStock / plant.maxCoal) * 100 : 0;
      const status = getPlantStatus(stockPct);
      return matchesSearch && status === statusFilter;
    });
  }, [plants, searchTerm, statusFilter]);

  // Calculate stats
  const stats = useMemo(() => {
    if (!plants || plants.length === 0) return { total: 0, critical: 0, warning: 0, totalStock: 0, avgDays: 0 };
    
    let critical = 0, warning = 0, totalStock = 0, totalDays = 0;
    plants.forEach(plant => {
      const stockPct = plant.maxCoal > 0 ? (plant.coalStock / plant.maxCoal) * 100 : 0;
      const status = getPlantStatus(stockPct);
      if (status === 'critical') critical++;
      else if (status === 'warning') warning++;
      totalStock += getNumericValue(plant.coalStock);
      totalDays += plant.daysOfStock || 0;
    });
    
    return {
      total: plants.length,
      critical,
      warning,
      totalStock,
      avgDays: Math.round(totalDays / plants.length)
    };
  }, [plants]);

  // Handlers
  const handleEdit = useCallback((plant) => {
    setSelectedPlant(plant);
    setShowFormModal(true);
  }, []);

  const handleViewDetails = useCallback((plant) => {
    setSelectedPlant(plant);
    setShowDetailModal(true);
  }, []);

  const handleDelete = useCallback((plant) => {
    setSelectedPlant(plant);
    setShowDeleteModal(true);
  }, []);

  const handleSave = useCallback(async (formData) => {
    if (selectedPlant?._id) {
      await updatePlant(selectedPlant._id, formData);
    } else {
      await createPlant(formData);
    }
    setSelectedPlant(null);
  }, [selectedPlant, updatePlant, createPlant]);

  const handleConfirmDelete = useCallback(async (plant) => {
    try {
      await deletePlant(plant._id);
      toast.success('Plant deleted successfully');
    } catch (err) {
      toast.error('Failed to delete plant');
    }
  }, [deletePlant]);

  // Chart data
  const stockChartData = useMemo(() => {
    if (!plants) return [];
    return plants.slice(0, 6).map(plant => ({
      name: plant.code || plant.name?.substring(0, 8),
      stock: getNumericValue(plant.coalStock) / 1000,
      min: getNumericValue(plant.minCoal) / 1000,
      max: getNumericValue(plant.maxCoal) / 1000
    }));
  }, [plants]);

  const statusChartData = useMemo(() => {
    return [
      { name: 'Good', value: stats.total - stats.critical - stats.warning, color: '#10B981' },
      { name: 'Warning', value: stats.warning, color: '#F59E0B' },
      { name: 'Critical', value: stats.critical, color: '#EF4444' }
    ].filter(d => d.value > 0);
  }, [stats]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 text-purple-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading plants...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <p className="text-gray-600 mb-4">Failed to load plants</p>
          <button onClick={refetch} className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-purple-100 rounded-xl">
                <Factory className="w-8 h-8 text-purple-600" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Plant Management</h1>
                <p className="text-gray-500">Manage steel plants and monitor stock levels</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={refetch} className="p-2 hover:bg-gray-100 rounded-lg" title="Refresh">
                <RefreshCw className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={() => { setSelectedPlant(null); setShowFormModal(true); }}
                className="px-4 py-2 bg-purple-600 text-white rounded-xl hover:bg-purple-700 font-medium flex items-center gap-2"
              >
                <Plus className="w-5 h-5" /> Add Plant
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-5 gap-4 mb-6">
          <StatCard icon={Factory} label="Total Plants" value={stats.total} color="bg-purple-500" />
          <StatCard icon={AlertTriangle} label="Critical" value={stats.critical} color="bg-red-500" alert={stats.critical > 0} subValue={stats.critical > 0 ? 'Needs attention' : null} />
          <StatCard icon={AlertTriangle} label="Warning" value={stats.warning} color="bg-yellow-500" />
          <StatCard icon={Package} label="Total Stock" value={formatNumber(stats.totalStock)} subValue="MT" color="bg-blue-500" />
          <StatCard icon={Clock} label="Avg Days" value={stats.avgDays} subValue="of stock" color="bg-green-500" />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-3 gap-6 mb-6">
          {/* Stock Levels Chart */}
          <div className="col-span-2 bg-white rounded-2xl p-6 border">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-purple-500" /> Stock Levels by Plant (K MT)
            </h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stockChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="stock" name="Current Stock" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="min" name="Min Level" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Status Distribution */}
          <div className="bg-white rounded-2xl p-6 border">
            <h3 className="font-semibold text-gray-900 mb-4">Status Distribution</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={statusChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {statusChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex justify-center gap-4 mt-2">
              {statusChartData.map((entry, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="text-xs text-gray-600">{entry.name}: {entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl p-4 border mb-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search plants..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500"
              >
                <option value="all">All Status</option>
                <option value="good">Good</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div className="flex items-center gap-2 bg-gray-100 rounded-xl p-1">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${viewMode === 'grid' ? 'bg-white shadow' : 'text-gray-600'}`}
              >
                Grid
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${viewMode === 'list' ? 'bg-white shadow' : 'text-gray-600'}`}
              >
                List
              </button>
            </div>
          </div>
        </div>

        {/* Plants Grid/List */}
        {filteredPlants.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 border text-center">
            <Factory className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No plants found</h3>
            <p className="text-gray-500 mb-4">
              {searchTerm || statusFilter !== 'all' ? 'Try adjusting your filters' : 'Get started by adding your first plant'}
            </p>
            <button
              onClick={() => { setSelectedPlant(null); setShowFormModal(true); }}
              className="px-4 py-2 bg-purple-600 text-white rounded-xl hover:bg-purple-700 font-medium inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" /> Add Plant
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlants.map(plant => (
              <PlantCard
                key={plant._id}
                plant={plant}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onViewDetails={handleViewDetails}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Plant</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Location</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Capacity</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Stock</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Days Left</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredPlants.map(plant => {
                  const stockPct = plant.maxCoal > 0 ? Math.round((plant.coalStock / plant.maxCoal) * 100) : 0;
                  const status = getPlantStatus(stockPct);
                  const statusConfig = STATUS_CONFIG[status];
                  return (
                    <tr key={plant._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${status === 'critical' ? 'bg-red-100' : 'bg-purple-100'}`}>
                            <Factory className={`w-5 h-5 ${status === 'critical' ? 'text-red-600' : 'text-purple-600'}`} />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{plant.name}</p>
                            <p className="text-sm text-gray-500">{plant.code}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600">{plant.location}</td>
                      <td className="px-6 py-4 text-gray-900 font-medium">{plant.capacity} MTPA</td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-gray-900">{formatNumber(plant.coalStock)} MT</p>
                          <p className="text-xs text-gray-500">{stockPct}% of max</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`font-medium ${plant.daysOfStock < 60 ? 'text-red-600' : 'text-gray-900'}`}>
                          {plant.daysOfStock} days
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${statusConfig.color}`}>
                          {statusConfig.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => handleViewDetails(plant)} className="p-2 hover:bg-gray-100 rounded-lg" title="View">
                            <Eye className="w-4 h-4 text-gray-600" />
                          </button>
                          <button onClick={() => handleEdit(plant)} className="p-2 hover:bg-gray-100 rounded-lg" title="Edit">
                            <Edit2 className="w-4 h-4 text-gray-600" />
                          </button>
                          <button onClick={() => handleDelete(plant)} className="p-2 hover:bg-red-50 rounded-lg" title="Delete">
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
      </div>

      {/* Modals */}
      {showFormModal && (
        <PlantFormModal
          plant={selectedPlant}
          onClose={() => { setShowFormModal(false); setSelectedPlant(null); }}
          onSave={handleSave}
        />
      )}
      {showDetailModal && selectedPlant && (
        <PlantDetailModal
          plant={selectedPlant}
          onClose={() => { setShowDetailModal(false); setSelectedPlant(null); }}
          onEdit={handleEdit}
        />
      )}
      {showDeleteModal && selectedPlant && (
        <DeleteConfirmModal
          plant={selectedPlant}
          onClose={() => { setShowDeleteModal(false); setSelectedPlant(null); }}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
};

export default PlantManagement;
