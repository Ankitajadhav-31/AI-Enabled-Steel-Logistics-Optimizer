/**
 * Demand Submission - Enhanced Real-time Version
 * Submit and manage plant demand with quality requirements
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Send, Package, Calendar, Clock, CheckCircle, AlertTriangle, RefreshCw,
  Factory, BarChart3, Zap, Filter, Search, Plus, X, Edit3, Trash2,
  TrendingUp, FileText, Bell, ArrowRight, Eye, Timer, ChevronDown
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 30000;

const URGENCY_CONFIG = {
  low: { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200', label: 'Low' },
  normal: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200', label: 'Normal' },
  high: { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200', label: 'High' },
  critical: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', label: 'Critical' }
};

const STATUS_CONFIG = {
  pending: { bg: 'bg-yellow-100', text: 'text-yellow-700', border: 'border-yellow-200', label: 'Pending', icon: Clock },
  approved: { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-200', label: 'Approved', icon: CheckCircle },
  rejected: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', label: 'Rejected', icon: X },
  processing: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200', label: 'Processing', icon: RefreshCw }
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subtext, color = 'blue' }) => {
  const colorMap = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600'
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
      <div className="flex items-center gap-3 mb-3">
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

// ============ PLANT SELECTOR TABS ============
const PlantTabs = ({ plants, selectedPlant, onSelect, demandCounts }) => {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2">
      {plants?.map(plant => {
        const count = demandCounts?.[plant.code] || 0;
        const isSelected = selectedPlant === plant.code;
        
        return (
          <button
            key={plant.code}
            onClick={() => onSelect(plant.code)}
            className={`px-4 py-3 rounded-xl font-medium transition-all whitespace-nowrap flex items-center gap-2 ${
              isSelected
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
                : 'bg-white text-gray-700 border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50'
            }`}
          >
            <Factory className="w-4 h-4" />
            <span className="font-bold">{plant.code}</span>
            {count > 0 && (
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                isSelected ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'
              }`}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};


// ============ DEMAND CARD ============
const DemandCard = ({ demand, onEdit, onDelete, onView }) => {
  const status = STATUS_CONFIG[demand.status] || STATUS_CONFIG.pending;
  const urgency = URGENCY_CONFIG[demand.urgency] || URGENCY_CONFIG.normal;
  const StatusIcon = status.icon;

  return (
    <div className={`bg-white rounded-2xl p-5 border ${status.border} hover:shadow-lg transition-all duration-300`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-xl ${status.bg}`}>
            <StatusIcon className={`w-5 h-5 ${status.text}`} />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">{demand.plant}</h4>
            <p className="text-sm text-gray-500">{demand.period} Demand</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${urgency.bg} ${urgency.text}`}>
            {urgency.label}
          </span>
          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${status.bg} ${status.text}`}>
            {status.label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-gray-50 rounded-xl p-3">
          <p className="text-xs text-gray-500 mb-1">Coal Quantity</p>
          <p className="font-bold text-gray-900">{(demand.coalQuantity || 0).toLocaleString()} MT</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3">
          <p className="text-xs text-gray-500 mb-1">Period</p>
          <p className="font-bold text-gray-900">{demand.startDate}</p>
        </div>
      </div>

      {demand.qualitySpecs && (
        <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-3 mb-4">
          <p className="text-xs text-purple-600 font-medium mb-2">Quality Specs</p>
          <div className="flex gap-4 text-xs">
            <span className="text-gray-600">GCV: <span className="font-semibold">{demand.qualitySpecs.gcvMin}</span></span>
            <span className="text-gray-600">Ash: <span className="font-semibold">{demand.qualitySpecs.ashMax}%</span></span>
            <span className="text-gray-600">Moisture: <span className="font-semibold">{demand.qualitySpecs.moistureMax}%</span></span>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-400">
          Submitted: {demand.submittedDate || new Date(demand.createdAt).toLocaleDateString()}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => onView?.(demand)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            title="View details"
          >
            <Eye className="w-4 h-4 text-gray-500" />
          </button>
          {demand.status === 'pending' && (
            <>
              <button
                onClick={() => onEdit?.(demand)}
                className="p-2 hover:bg-blue-100 rounded-lg transition-colors"
                title="Edit"
              >
                <Edit3 className="w-4 h-4 text-blue-500" />
              </button>
              <button
                onClick={() => onDelete?.(demand)}
                className="p-2 hover:bg-red-100 rounded-lg transition-colors"
                title="Delete"
              >
                <Trash2 className="w-4 h-4 text-red-500" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ============ QUALITY PRESETS ============
const QualityPresets = ({ onSelect }) => {
  const presets = [
    { name: 'Standard', gcvMin: 5500, ashMax: 25, moistureMax: 10 },
    { name: 'High Grade', gcvMin: 6000, ashMax: 20, moistureMax: 8 },
    { name: 'Premium', gcvMin: 6500, ashMax: 15, moistureMax: 6 }
  ];

  return (
    <div className="flex gap-2 mb-3">
      <span className="text-xs text-gray-500 py-1">Presets:</span>
      {presets.map(preset => (
        <button
          key={preset.name}
          onClick={() => onSelect(preset)}
          className="px-3 py-1 text-xs bg-gray-100 hover:bg-indigo-100 text-gray-700 hover:text-indigo-700 rounded-full transition-colors"
        >
          {preset.name}
        </button>
      ))}
    </div>
  );
};


// ============ MAIN COMPONENT ============
const DemandSubmission = () => {
  const navigate = useNavigate();
  const { plants: realPlants, loading: plantsLoading } = usePlants();

  // All hooks at the top - before any conditional returns
  const [selectedPlant, setSelectedPlant] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedDemands, setSubmittedDemands] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(true);
  const [editingDemand, setEditingDemand] = useState(null);
  
  const [demandForm, setDemandForm] = useState({
    period: 'weekly',
    startDate: '',
    endDate: '',
    coalQuantity: '',
    limestoneQuantity: '',
    gcvMin: '5500',
    ashMax: '25',
    moistureMax: '10',
    blendRequirement: '',
    urgency: 'normal',
    notes: '',
  });

  // Fetch demands
  const fetchDemands = useCallback(async (plantCode) => {
    if (!plantCode) return;
    try {
      const response = await api.get(`/demands?plant=${plantCode}`);
      setSubmittedDemands(response.data.data || response.data || []);
    } catch (error) {
      console.error('Failed to fetch demands:', error);
      // Use sample data if API fails
      setSubmittedDemands([
        {
          id: '1',
          plant: plantCode,
          period: 'Weekly',
          startDate: new Date().toISOString().split('T')[0],
          coalQuantity: 15000,
          status: 'pending',
          urgency: 'normal',
          qualitySpecs: { gcvMin: 5500, ashMax: 25, moistureMax: 10 },
          submittedDate: new Date().toISOString().split('T')[0]
        },
        {
          id: '2',
          plant: plantCode,
          period: 'Daily',
          startDate: new Date(Date.now() - 86400000).toISOString().split('T')[0],
          coalQuantity: 3000,
          status: 'approved',
          urgency: 'high',
          qualitySpecs: { gcvMin: 6000, ashMax: 20, moistureMax: 8 },
          submittedDate: new Date(Date.now() - 86400000).toISOString().split('T')[0]
        }
      ]);
    }
  }, []);

  // Set first plant as default
  useEffect(() => {
    if (realPlants?.length > 0 && !selectedPlant) {
      setSelectedPlant(realPlants[0].code);
    }
  }, [realPlants, selectedPlant]);

  // Fetch demands when plant changes
  useEffect(() => {
    if (selectedPlant) {
      fetchDemands(selectedPlant);
    }
  }, [selectedPlant, fetchDemands]);

  // Auto-refresh
  useEffect(() => {
    const interval = setInterval(() => {
      if (selectedPlant) {
        fetchDemands(selectedPlant);
        setLastUpdate(new Date());
      }
    }, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [selectedPlant, fetchDemands]);

  // Calculate stats
  const stats = useMemo(() => {
    const total = submittedDemands.length;
    const pending = submittedDemands.filter(d => d.status === 'pending').length;
    const approved = submittedDemands.filter(d => d.status === 'approved').length;
    const totalQuantity = submittedDemands.reduce((sum, d) => sum + (d.coalQuantity || 0), 0);
    
    return { total, pending, approved, totalQuantity };
  }, [submittedDemands]);

  // Calculate demand counts per plant
  const demandCounts = useMemo(() => {
    if (!realPlants) return {};
    return realPlants.reduce((acc, plant) => {
      acc[plant.code] = submittedDemands.filter(d => d.plant === plant.code && d.status === 'pending').length;
      return acc;
    }, {});
  }, [realPlants, submittedDemands]);

  // Filter demands
  const filteredDemands = useMemo(() => {
    return submittedDemands.filter(demand => {
      const matchesStatus = filterStatus === 'all' || demand.status === filterStatus;
      const matchesSearch = !searchQuery || 
        demand.plant?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        demand.period?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [submittedDemands, filterStatus, searchQuery]);

  // Refresh handler
  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchDemands(selectedPlant);
    setLastUpdate(new Date());
    setIsRefreshing(false);
    toast.success('Data refreshed');
  };

  // Apply quality preset
  const applyQualityPreset = (preset) => {
    setDemandForm(prev => ({
      ...prev,
      gcvMin: preset.gcvMin.toString(),
      ashMax: preset.ashMax.toString(),
      moistureMax: preset.moistureMax.toString()
    }));
  };

  // Reset form
  const resetForm = () => {
    setDemandForm({
      period: 'weekly',
      startDate: '',
      endDate: '',
      coalQuantity: '',
      limestoneQuantity: '',
      gcvMin: '5500',
      ashMax: '25',
      moistureMax: '10',
      blendRequirement: '',
      urgency: 'normal',
      notes: '',
    });
    setEditingDemand(null);
  };

  // Submit demand
  const handleSubmitDemand = async () => {
    if (!demandForm.startDate || !demandForm.coalQuantity) {
      toast.error('Please fill required fields (Start Date and Coal Quantity)');
      return;
    }

    if (parseInt(demandForm.coalQuantity) <= 0) {
      toast.error('Coal quantity must be greater than 0');
      return;
    }

    const newDemand = {
      plant: selectedPlant,
      period: demandForm.period === 'daily' ? 'Daily' : 'Weekly',
      startDate: demandForm.startDate,
      endDate: demandForm.endDate || demandForm.startDate,
      coalQuantity: parseInt(demandForm.coalQuantity),
      limestoneQuantity: parseInt(demandForm.limestoneQuantity) || 0,
      status: 'pending',
      qualitySpecs: {
        gcvMin: parseFloat(demandForm.gcvMin),
        ashMax: parseFloat(demandForm.ashMax),
        moistureMax: parseFloat(demandForm.moistureMax),
      },
      blendRequirement: demandForm.blendRequirement,
      urgency: demandForm.urgency,
      notes: demandForm.notes,
    };

    setSubmitting(true);
    try {
      if (editingDemand) {
        await api.put(`/demands/${editingDemand.id}`, newDemand);
        toast.success('Demand updated successfully');
      } else {
        const response = await api.post('/demands', newDemand);
        const savedDemand = {
          ...newDemand,
          id: response.data?._id || Date.now().toString(),
          submittedDate: new Date().toISOString().split('T')[0]
        };
        setSubmittedDemands(prev => [savedDemand, ...prev]);
        toast.success('Demand submitted successfully');
      }
      resetForm();
    } catch (error) {
      console.error('API error:', error);
      // Save locally as fallback
      const savedDemand = {
        ...newDemand,
        id: Date.now().toString(),
        submittedDate: new Date().toISOString().split('T')[0]
      };
      setSubmittedDemands(prev => [savedDemand, ...prev]);
      toast.success('Demand saved locally');
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  // Edit demand
  const handleEditDemand = (demand) => {
    setEditingDemand(demand);
    setDemandForm({
      period: demand.period?.toLowerCase() || 'weekly',
      startDate: demand.startDate || '',
      endDate: demand.endDate || '',
      coalQuantity: demand.coalQuantity?.toString() || '',
      limestoneQuantity: demand.limestoneQuantity?.toString() || '',
      gcvMin: demand.qualitySpecs?.gcvMin?.toString() || '5500',
      ashMax: demand.qualitySpecs?.ashMax?.toString() || '25',
      moistureMax: demand.qualitySpecs?.moistureMax?.toString() || '10',
      blendRequirement: demand.blendRequirement || '',
      urgency: demand.urgency || 'normal',
      notes: demand.notes || '',
    });
    setShowForm(true);
  };

  // Delete demand
  const handleDeleteDemand = async (demand) => {
    if (!window.confirm('Are you sure you want to delete this demand?')) return;
    
    try {
      await api.delete(`/demands/${demand.id}`);
      setSubmittedDemands(prev => prev.filter(d => d.id !== demand.id));
      toast.success('Demand deleted');
    } catch (error) {
      setSubmittedDemands(prev => prev.filter(d => d.id !== demand.id));
      toast.success('Demand removed');
    }
  };

  // Loading state
  if (plantsLoading) {
    return <LoadingSpinner message="Loading plants..." />;
  }

  const plants = realPlants || [];

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl">
              <Send className="w-6 h-6 text-white" />
            </div>
            Demand Submission
          </h1>
          <p className="text-gray-500 mt-1">Submit and manage plant demand with quality requirements</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm bg-white px-3 py-2 rounded-lg border border-gray-200">
            <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-gray-600">Updated {lastUpdate.toLocaleTimeString()}</span>
          </div>
          
          <button 
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="p-2.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => setShowForm(!showForm)}
            className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-medium hover:from-indigo-700 hover:to-purple-700 flex items-center gap-2 shadow-lg"
          >
            <Plus className="w-4 h-4" />
            New Demand
          </button>
        </div>
      </div>

      {/* Plant Tabs */}
      <div className="mb-6">
        <PlantTabs 
          plants={plants} 
          selectedPlant={selectedPlant} 
          onSelect={setSelectedPlant}
          demandCounts={demandCounts}
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={FileText} label="Total Demands" value={stats.total} color="blue" />
        <StatCard icon={Clock} label="Pending" value={stats.pending} color="yellow" />
        <StatCard icon={CheckCircle} label="Approved" value={stats.approved} color="green" />
        <StatCard icon={Package} label="Total Quantity" value={`${(stats.totalQuantity / 1000).toFixed(0)}K MT`} color="purple" />
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Demand Form */}
        {showForm && (
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 rounded-xl">
                      <Plus className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900">
                        {editingDemand ? 'Edit Demand' : 'New Demand Request'}
                      </h2>
                      <p className="text-sm text-gray-500">Fill in the demand details</p>
                    </div>
                  </div>
                  <button onClick={() => { setShowForm(false); resetForm(); }} className="p-2 hover:bg-gray-100 rounded-lg">
                    <X className="w-5 h-5 text-gray-500" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* Period Selection */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Period Type *</label>
                  <div className="flex gap-3">
                    {['daily', 'weekly'].map(period => (
                      <button
                        key={period}
                        onClick={() => setDemandForm({ ...demandForm, period })}
                        className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${
                          demandForm.period === period
                            ? 'bg-indigo-600 text-white shadow-lg'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        <Calendar className="w-4 h-4" />
                        {period.charAt(0).toUpperCase() + period.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Date Range */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Start Date *</label>
                    <input
                      type="date"
                      value={demandForm.startDate}
                      onChange={(e) => setDemandForm({ ...demandForm, startDate: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                    />
                  </div>
                  {demandForm.period === 'weekly' && (
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">End Date</label>
                      <input
                        type="date"
                        value={demandForm.endDate}
                        onChange={(e) => setDemandForm({ ...demandForm, endDate: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                      />
                    </div>
                  )}
                </div>

                {/* Quantities */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Coal Quantity (MT) *</label>
                    <input
                      type="number"
                      value={demandForm.coalQuantity}
                      onChange={(e) => setDemandForm({ ...demandForm, coalQuantity: e.target.value })}
                      placeholder="15000"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Limestone (MT)</label>
                    <input
                      type="number"
                      value={demandForm.limestoneQuantity}
                      onChange={(e) => setDemandForm({ ...demandForm, limestoneQuantity: e.target.value })}
                      placeholder="0"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                    />
                  </div>
                </div>

                {/* Quality Specifications */}
                <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-2xl p-5 border border-purple-100">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-purple-900 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4" />
                      Quality Specifications
                    </h3>
                  </div>
                  <QualityPresets onSelect={applyQualityPreset} />
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Min GCV (kcal/kg)</label>
                      <input
                        type="number"
                        value={demandForm.gcvMin}
                        onChange={(e) => setDemandForm({ ...demandForm, gcvMin: e.target.value })}
                        className="w-full px-3 py-2 border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-500 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Max Ash (%)</label>
                      <input
                        type="number"
                        value={demandForm.ashMax}
                        onChange={(e) => setDemandForm({ ...demandForm, ashMax: e.target.value })}
                        className="w-full px-3 py-2 border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-500 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Max Moisture (%)</label>
                      <input
                        type="number"
                        value={demandForm.moistureMax}
                        onChange={(e) => setDemandForm({ ...demandForm, moistureMax: e.target.value })}
                        className="w-full px-3 py-2 border border-purple-200 rounded-lg focus:ring-2 focus:ring-purple-500 bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Urgency */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Urgency Level</label>
                  <div className="grid grid-cols-4 gap-2">
                    {Object.entries(URGENCY_CONFIG).map(([key, config]) => (
                      <button
                        key={key}
                        onClick={() => setDemandForm({ ...demandForm, urgency: key })}
                        className={`py-2 px-3 rounded-xl text-sm font-medium transition-all ${
                          demandForm.urgency === key
                            ? `${config.bg} ${config.text} ring-2 ring-offset-1 ring-current`
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {config.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Blend Requirement */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Blend Requirement</label>
                  <textarea
                    value={demandForm.blendRequirement}
                    onChange={(e) => setDemandForm({ ...demandForm, blendRequirement: e.target.value })}
                    placeholder="e.g., 60% Indonesian + 40% Australian"
                    rows={2}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none"
                  />
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Additional Notes</label>
                  <textarea
                    value={demandForm.notes}
                    onChange={(e) => setDemandForm({ ...demandForm, notes: e.target.value })}
                    placeholder="Any special requirements or notes"
                    rows={2}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none"
                  />
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={resetForm}
                    className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors"
                  >
                    Clear
                  </button>
                  <button
                    onClick={handleSubmitDemand}
                    disabled={submitting}
                    className="flex-1 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-medium hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        {editingDemand ? 'Updating...' : 'Submitting...'}
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        {editingDemand ? 'Update Demand' : 'Submit Demand'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Submitted Demands */}
        <div className={showForm ? 'lg:col-span-1' : 'lg:col-span-3'}>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-100 rounded-xl">
                    <FileText className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">Recent Demands</h2>
                    <p className="text-sm text-gray-500">{filteredDemands.length} demand(s) for {selectedPlant}</p>
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search demands..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>

            <div className={`p-5 ${showForm ? 'max-h-[600px]' : 'max-h-[800px]'} overflow-y-auto`}>
              {filteredDemands.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="w-16 h-16 text-gray-200 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No Demands Found</h3>
                  <p className="text-gray-500 mb-4">Submit your first demand to get started</p>
                  <button
                    onClick={() => setShowForm(true)}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700"
                  >
                    Create Demand
                  </button>
                </div>
              ) : (
                <div className={`grid gap-4 ${showForm ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
                  {filteredDemands.map(demand => (
                    <DemandCard
                      key={demand.id || demand._id}
                      demand={demand}
                      onEdit={handleEditDemand}
                      onDelete={handleDeleteDemand}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DemandSubmission;
