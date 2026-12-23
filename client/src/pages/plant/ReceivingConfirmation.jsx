/**
 * Receiving Confirmation - Enhanced Real-time Version
 * Confirm rake arrivals and update plant yard stock
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CheckCircle, Truck, Package, Clock, RefreshCw, Train, Calendar,
  MapPin, Factory, Timer, Zap, AlertTriangle, X, ArrowRight,
  Scale, FileText, BarChart3, TrendingUp, Play, Square
} from 'lucide-react';
import { useRakes } from '../../hooks/useRakes';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 15000;

const QUALITY_GRADES = [
  { value: 'A', label: 'Grade A', desc: 'Premium quality' },
  { value: 'B', label: 'Grade B', desc: 'Standard quality' },
  { value: 'C', label: 'Grade C', desc: 'Below standard' }
];

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subtext, color = 'blue', onClick, highlight }) => {
  const colorMap = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600',
    indigo: 'bg-indigo-100 text-indigo-600'
  };

  return (
    <div 
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border shadow-sm hover:shadow-lg transition-all ${
        highlight ? 'border-2 border-indigo-500 ring-2 ring-indigo-100' : 'border-gray-100'
      } ${onClick ? 'cursor-pointer' : ''}`}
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
const PlantTabs = ({ plants, selectedPlant, onSelect, counts }) => (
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
      const count = counts?.[plant.code] || 0;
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
              selectedPlant === plant.code ? 'bg-white/20' : 'bg-orange-100 text-orange-700'
            }`}>
              {count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);


// ============ ARRIVAL CONFIRMATION CARD ============
const ArrivalCard = ({ rake, onConfirm, isProcessing, isExpanded, onToggle }) => {
  const [formData, setFormData] = useState({
    arrivalTime: new Date().toISOString().slice(0, 16),
    actualQuantity: rake.cargo?.quantity || 0,
    qualityGrade: rake.cargo?.grade || 'A',
    remarks: ''
  });

  const handleConfirm = () => {
    if (!formData.actualQuantity || formData.actualQuantity <= 0) {
      toast.error('Please enter a valid quantity');
      return;
    }
    onConfirm(rake, formData);
  };

  return (
    <div className="bg-white rounded-2xl border border-orange-200 overflow-hidden hover:shadow-lg transition-all">
      {/* Header */}
      <div className="p-5 bg-gradient-to-r from-orange-50 to-amber-50">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-orange-500 rounded-xl">
              <Truck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h4 className="font-bold text-gray-900">{rake.rakeId || rake.rakeNumber}</h4>
              <p className="text-sm text-gray-600">From: {rake.route?.origin || rake.origin}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-semibold">
              ARRIVED
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-4">
          <div className="bg-white rounded-xl p-3 text-center">
            <Package className="w-4 h-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">Expected</p>
            <p className="font-bold text-gray-900">{(rake.cargo?.quantity || 0).toLocaleString()} MT</p>
          </div>
          <div className="bg-white rounded-xl p-3 text-center">
            <Calendar className="w-4 h-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">ETA</p>
            <p className="font-bold text-gray-900">
              {rake.expectedArrival ? new Date(rake.expectedArrival).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'N/A'}
            </p>
          </div>
          <div className="bg-white rounded-xl p-3 text-center">
            <MapPin className="w-4 h-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">Destination</p>
            <p className="font-bold text-gray-900">{rake.route?.destination || rake.destination}</p>
          </div>
        </div>
      </div>

      {/* Expandable Form */}
      {isExpanded ? (
        <div className="p-5 border-t border-orange-200 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Arrival Time *</label>
              <input
                type="datetime-local"
                value={formData.arrivalTime}
                onChange={(e) => setFormData({ ...formData, arrivalTime: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Actual Quantity (MT) *</label>
              <input
                type="number"
                value={formData.actualQuantity}
                onChange={(e) => setFormData({ ...formData, actualQuantity: parseFloat(e.target.value) || 0 })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Quality Grade</label>
            <div className="grid grid-cols-3 gap-2">
              {QUALITY_GRADES.map(grade => (
                <button
                  key={grade.value}
                  onClick={() => setFormData({ ...formData, qualityGrade: grade.value })}
                  className={`p-3 rounded-xl text-left transition-all ${
                    formData.qualityGrade === grade.value
                      ? 'bg-orange-100 border-2 border-orange-500'
                      : 'bg-gray-50 border-2 border-transparent hover:border-gray-200'
                  }`}
                >
                  <p className="font-semibold text-gray-900">{grade.label}</p>
                  <p className="text-xs text-gray-500">{grade.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Remarks</label>
            <textarea
              value={formData.remarks}
              onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
              placeholder="Any observations or notes..."
              rows={2}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500 resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={onToggle}
              className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={isProcessing}
              className="flex-1 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-medium hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
            >
              {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              Confirm & Start Unloading
            </button>
          </div>
        </div>
      ) : (
        <div className="p-5 border-t border-orange-200">
          <button
            onClick={onToggle}
            className="w-full py-3 bg-orange-600 text-white rounded-xl font-medium hover:bg-orange-700 flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4" />
            Confirm Arrival
          </button>
        </div>
      )}
    </div>
  );
};


// ============ UNLOADING CARD ============
const UnloadingCard = ({ rake, onComplete, isProcessing, isExpanded, onToggle }) => {
  const [formData, setFormData] = useState({
    unloadingEndTime: new Date().toISOString().slice(0, 16),
    actualQuantity: rake.cargo?.quantity || rake.actualQuantity || 0,
    remarks: ''
  });

  // Calculate unloading duration
  const startTime = rake.unloadingStart ? new Date(rake.unloadingStart) : null;
  const duration = startTime ? Math.floor((new Date() - startTime) / (1000 * 60)) : 0;
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;

  const handleComplete = () => {
    if (!formData.actualQuantity || formData.actualQuantity <= 0) {
      toast.error('Please enter a valid final quantity');
      return;
    }
    onComplete(rake, formData);
  };

  return (
    <div className="bg-white rounded-2xl border border-blue-200 overflow-hidden hover:shadow-lg transition-all">
      {/* Header */}
      <div className="p-5 bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500 rounded-xl relative">
              <Package className="w-5 h-5 text-white" />
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full animate-pulse" />
            </div>
            <div>
              <h4 className="font-bold text-gray-900">{rake.rakeId || rake.rakeNumber}</h4>
              <p className="text-sm text-gray-600">From: {rake.route?.origin || rake.origin}</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin" />
              UNLOADING
            </span>
            <span className="text-xs text-gray-500">
              {hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`} elapsed
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-4">
          <div className="bg-white rounded-xl p-3 text-center">
            <Package className="w-4 h-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">Quantity</p>
            <p className="font-bold text-gray-900">{(rake.cargo?.quantity || 0).toLocaleString()} MT</p>
          </div>
          <div className="bg-white rounded-xl p-3 text-center">
            <Timer className="w-4 h-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">Started</p>
            <p className="font-bold text-gray-900">
              {startTime ? startTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'N/A'}
            </p>
          </div>
          <div className="bg-white rounded-xl p-3 text-center">
            <Scale className="w-4 h-4 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-500">Grade</p>
            <p className="font-bold text-gray-900">{rake.qualityGrade || rake.cargo?.grade || 'A'}</p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 bg-white rounded-xl p-3">
          <div className="flex justify-between text-xs text-gray-500 mb-2">
            <span>Unloading Progress</span>
            <span>Estimated: 4-6 hours</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-1000"
              style={{ width: `${Math.min((duration / 300) * 100, 95)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Expandable Form */}
      {isExpanded ? (
        <div className="p-5 border-t border-blue-200 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Unloading End Time *</label>
              <input
                type="datetime-local"
                value={formData.unloadingEndTime}
                onChange={(e) => setFormData({ ...formData, unloadingEndTime: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Final Quantity (MT) *</label>
              <input
                type="number"
                value={formData.actualQuantity}
                onChange={(e) => setFormData({ ...formData, actualQuantity: parseFloat(e.target.value) || 0 })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
              />
              {formData.actualQuantity !== (rake.cargo?.quantity || 0) && (
                <p className={`text-xs mt-1 ${formData.actualQuantity < (rake.cargo?.quantity || 0) ? 'text-red-600' : 'text-green-600'}`}>
                  {formData.actualQuantity < (rake.cargo?.quantity || 0) ? '↓' : '↑'} 
                  {Math.abs(formData.actualQuantity - (rake.cargo?.quantity || 0)).toLocaleString()} MT difference
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Remarks</label>
            <textarea
              value={formData.remarks}
              onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
              placeholder="Any observations, discrepancies, or notes..."
              rows={2}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="bg-green-50 rounded-xl p-4 border border-green-200">
            <div className="flex items-center gap-2 text-green-700 mb-2">
              <TrendingUp className="w-4 h-4" />
              <span className="font-semibold text-sm">Stock Update Preview</span>
            </div>
            <p className="text-sm text-green-600">
              Plant stock will increase by <span className="font-bold">{formData.actualQuantity.toLocaleString()} MT</span> upon confirmation
            </p>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              onClick={onToggle}
              className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleComplete}
              disabled={isProcessing}
              className="flex-1 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-medium hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
            >
              {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              Complete & Update Stock
            </button>
          </div>
        </div>
      ) : (
        <div className="p-5 border-t border-blue-200">
          <button
            onClick={onToggle}
            className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 flex items-center justify-center gap-2 transition-colors"
          >
            <Square className="w-4 h-4" />
            Complete Unloading
          </button>
        </div>
      )}
    </div>
  );
};


// ============ COMPLETED CARD ============
const CompletedCard = ({ rake }) => (
  <div className="bg-white rounded-2xl border border-green-200 overflow-hidden">
    <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-green-500 rounded-xl">
            <CheckCircle className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">{rake.rakeId || rake.rakeNumber}</h4>
            <p className="text-xs text-gray-500">
              Completed: {rake.completedAt ? new Date(rake.completedAt).toLocaleString() : 'Today'}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-bold text-green-600">{(rake.actualQuantity || rake.cargo?.quantity || 0).toLocaleString()} MT</p>
          <p className="text-xs text-gray-500">Added to stock</p>
        </div>
      </div>
    </div>
  </div>
);

// ============ MAIN COMPONENT ============
const ReceivingConfirmation = () => {
  const { rakes, loading: rakesLoading, refetch: refetchRakes } = useRakes();
  const { plants, loading: plantsLoading } = usePlants();
  
  const [selectedPlant, setSelectedPlant] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [processingRake, setProcessingRake] = useState(null);
  const [expandedArrival, setExpandedArrival] = useState(null);
  const [expandedUnloading, setExpandedUnloading] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [activeTab, setActiveTab] = useState('arrived');

  const loading = rakesLoading || plantsLoading;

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

  // Filter rakes by plant and status
  const arrivedRakes = useMemo(() => {
    return rakes?.filter(r =>
      r.status === 'arrived' &&
      (!selectedPlant || r.route?.destination === selectedPlant || r.destination === selectedPlant)
    ) || [];
  }, [rakes, selectedPlant]);

  const unloadingRakes = useMemo(() => {
    return rakes?.filter(r =>
      r.status === 'unloading' &&
      (!selectedPlant || r.route?.destination === selectedPlant || r.destination === selectedPlant)
    ) || [];
  }, [rakes, selectedPlant]);

  const completedToday = useMemo(() => {
    const today = new Date().toDateString();
    return rakes?.filter(r =>
      r.status === 'completed' &&
      r.completedAt &&
      new Date(r.completedAt).toDateString() === today &&
      (!selectedPlant || r.route?.destination === selectedPlant || r.destination === selectedPlant)
    ) || [];
  }, [rakes, selectedPlant]);

  // Calculate stats
  const stats = useMemo(() => ({
    arrived: arrivedRakes.length,
    unloading: unloadingRakes.length,
    completedToday: completedToday.length,
    totalQuantityToday: completedToday.reduce((sum, r) => sum + (r.actualQuantity || r.cargo?.quantity || 0), 0)
  }), [arrivedRakes, unloadingRakes, completedToday]);

  // Calculate counts per plant
  const plantCounts = useMemo(() => {
    if (!plants || !rakes) return {};
    return plants.reduce((acc, plant) => {
      acc[plant.code] = rakes.filter(r => 
        (r.route?.destination === plant.code || r.destination === plant.code) &&
        (r.status === 'arrived' || r.status === 'unloading')
      ).length;
      return acc;
    }, {});
  }, [plants, rakes]);

  // Confirm arrival handler
  const handleConfirmArrival = async (rake, formData) => {
    setProcessingRake(rake._id);
    try {
      await api.put(`/rakes/${rake._id}/confirm-arrival`, {
        ...formData,
        status: 'unloading',
        confirmedBy: 'Plant Material Planner',
        confirmedAt: new Date().toISOString(),
        unloadingStart: new Date().toISOString()
      });
      toast.success(`Arrival confirmed for ${rake.rakeId || rake.rakeNumber}. Unloading started.`);
      setExpandedArrival(null);
      handleRefresh(true);
    } catch (error) {
      toast.error('Failed to confirm arrival');
    } finally {
      setProcessingRake(null);
    }
  };

  // Complete unloading handler
  const handleCompleteUnloading = async (rake, formData) => {
    setProcessingRake(rake._id);
    try {
      await api.put(`/rakes/${rake._id}/confirm-unloading`, {
        ...formData,
        status: 'completed',
        completedBy: 'Plant Material Planner',
        completedAt: new Date().toISOString()
      });
      toast.success(`Unloading completed for ${rake.rakeId || rake.rakeNumber}. Stock updated.`);
      setExpandedUnloading(null);
      handleRefresh(true);
    } catch (error) {
      toast.error('Failed to complete unloading');
    } finally {
      setProcessingRake(null);
    }
  };

  // Loading state
  if (loading) {
    return <LoadingSpinner message="Loading receiving data..." />;
  }

  const tabs = [
    { id: 'arrived', label: 'Pending Arrival', count: stats.arrived, color: 'orange' },
    { id: 'unloading', label: 'Unloading', count: stats.unloading, color: 'blue' },
    { id: 'completed', label: 'Completed Today', count: stats.completedToday, color: 'green' }
  ];

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl">
              <Package className="w-6 h-6 text-white" />
            </div>
            Receiving & Unloading
          </h1>
          <p className="text-gray-500 mt-1">Confirm rake arrivals and update plant yard stock</p>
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
          counts={plantCounts}
        />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard 
          icon={Truck} 
          label="Pending Arrival" 
          value={stats.arrived} 
          color="orange"
          highlight={activeTab === 'arrived'}
          onClick={() => setActiveTab('arrived')}
        />
        <StatCard 
          icon={Package} 
          label="Currently Unloading" 
          value={stats.unloading} 
          color="blue"
          highlight={activeTab === 'unloading'}
          onClick={() => setActiveTab('unloading')}
        />
        <StatCard 
          icon={CheckCircle} 
          label="Completed Today" 
          value={stats.completedToday} 
          color="green"
          highlight={activeTab === 'completed'}
          onClick={() => setActiveTab('completed')}
        />
        <StatCard 
          icon={TrendingUp} 
          label="Stock Added Today" 
          value={`${(stats.totalQuantityToday / 1000).toFixed(1)}K MT`} 
          color="purple"
        />
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 mb-6">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white shadow-lg'
                : 'bg-white text-gray-700 border border-gray-200 hover:border-indigo-300'
            }`}
          >
            {tab.label}
            {tab.count > 0 && (
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                activeTab === tab.id ? 'bg-white/20' : `bg-${tab.color}-100 text-${tab.color}-700`
              }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'arrived' && (
        <div className="space-y-4">
          {arrivedRakes.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
              <Truck className="w-16 h-16 text-gray-200 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Pending Arrivals</h3>
              <p className="text-gray-500">All arrived rakes have been confirmed</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {arrivedRakes.map(rake => (
                <ArrivalCard
                  key={rake._id}
                  rake={rake}
                  onConfirm={handleConfirmArrival}
                  isProcessing={processingRake === rake._id}
                  isExpanded={expandedArrival === rake._id}
                  onToggle={() => setExpandedArrival(expandedArrival === rake._id ? null : rake._id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'unloading' && (
        <div className="space-y-4">
          {unloadingRakes.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
              <Package className="w-16 h-16 text-gray-200 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Unloading</h3>
              <p className="text-gray-500">No rakes are currently being unloaded</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {unloadingRakes.map(rake => (
                <UnloadingCard
                  key={rake._id}
                  rake={rake}
                  onComplete={handleCompleteUnloading}
                  isProcessing={processingRake === rake._id}
                  isExpanded={expandedUnloading === rake._id}
                  onToggle={() => setExpandedUnloading(expandedUnloading === rake._id ? null : rake._id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'completed' && (
        <div className="space-y-4">
          {completedToday.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
              <CheckCircle className="w-16 h-16 text-gray-200 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Completions Today</h3>
              <p className="text-gray-500">No rakes have been unloaded today</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {completedToday.map(rake => (
                <CompletedCard key={rake._id} rake={rake} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ReceivingConfirmation;
