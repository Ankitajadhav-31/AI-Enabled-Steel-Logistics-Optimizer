/**
 * Plant Dashboard - Enhanced Real-time Version
 * Manage plant stock, demand, and incoming material with live updates
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Factory, Package, TrendingUp, TrendingDown, Clock, CheckCircle, AlertTriangle,
  RefreshCw, Activity, Gauge, Calendar, Train, Edit3, X, Send, Plus,
  BarChart3, Bell, Zap, ArrowRight, Eye, Timer, Truck, Settings
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { usePlants } from '../../hooks/usePlants';
import { useRakes } from '../../hooks/useRakes';
import LoadingSpinner from '../../components/LoadingSpinner';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 15000;

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subtext, color = 'blue', trend, progress, onClick }) => {
  const colorMap = {
    blue: { bg: 'bg-blue-100', text: 'text-blue-600', progress: 'bg-blue-500' },
    green: { bg: 'bg-green-100', text: 'text-green-600', progress: 'bg-green-500' },
    yellow: { bg: 'bg-yellow-100', text: 'text-yellow-600', progress: 'bg-yellow-500' },
    orange: { bg: 'bg-orange-100', text: 'text-orange-600', progress: 'bg-orange-500' },
    red: { bg: 'bg-red-100', text: 'text-red-600', progress: 'bg-red-500' },
    purple: { bg: 'bg-purple-100', text: 'text-purple-600', progress: 'bg-purple-500' },
    indigo: { bg: 'bg-indigo-100', text: 'text-indigo-600', progress: 'bg-indigo-500' }
  };

  const colors = colorMap[color] || colorMap.blue;

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 md:p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all duration-300 ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between mb-2 sm:mb-3">
        <div className={`p-2 sm:p-3 rounded-lg sm:rounded-xl ${colors.bg}`}>
          <Icon className={`w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 ${colors.text}`} />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs sm:text-sm font-medium ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {trend >= 0 ? <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" /> : <TrendingDown className="w-3 h-3 sm:w-4 sm:h-4" />}
            <span className="hidden xs:inline">{Math.abs(trend)}%</span>
          </div>
        )}
      </div>
      <div className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 mb-0.5 sm:mb-1">{value}</div>
      <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">{label}</p>
      {subtext && <p className="text-xs text-gray-400 mt-0.5 sm:mt-1 truncate hidden xs:block">{subtext}</p>}

      {progress !== undefined && (
        <div className="mt-2 sm:mt-3">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>Utilization</span>
            <span>{progress.toFixed(1)}%</span>
          </div>
          <div className="h-1.5 sm:h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full ${colors.progress} transition-all duration-500 rounded-full`}
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

// ============ PLANT SELECTOR ============
const PlantSelector = ({ plants, selectedPlant, onSelect, plantStats }) => {
  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900">Select Plant</h3>
        <span className="text-sm text-gray-500">{plants?.length || 0} plants available</span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {plants?.map(plant => {
          const stats = plantStats?.[plant.code] || {};
          const isSelected = selectedPlant === plant.code;

          return (
            <button
              key={plant.code}
              onClick={() => onSelect(plant.code)}
              className={`p-4 rounded-xl font-medium transition-all text-left ${isSelected
                ? 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-lg scale-[1.02]'
                : 'bg-gray-50 text-gray-700 hover:bg-gray-100 hover:shadow-md'
                }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <Factory className={`w-5 h-5 ${isSelected ? 'text-white' : 'text-indigo-500'}`} />
                <span className="font-bold">{plant.code}</span>
              </div>
              <div className={`text-xs ${isSelected ? 'text-indigo-100' : 'text-gray-500'}`}>
                {plant.name?.split(' ')[0] || 'Plant'}
              </div>
              {stats.daysOfStock !== undefined && (
                <div className={`mt-2 text-xs font-medium ${isSelected ? 'text-white' :
                  stats.daysOfStock < 10 ? 'text-red-600' : 'text-green-600'
                  }`}>
                  {stats.daysOfStock} days stock
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};


// ============ RAKE CARD ============
const RakeCard = ({ rake, onApprove, onReject, onConfirmUnloading, isProcessing }) => {
  const statusConfig = {
    'pending-approval': { bg: 'bg-yellow-500', light: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200', label: 'Pending Approval' },
    'approved': { bg: 'bg-green-500', light: 'bg-green-50', text: 'text-green-700', border: 'border-green-200', label: 'Approved' },
    'in-transit': { bg: 'bg-blue-500', light: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', label: 'In Transit' },
    'arrived': { bg: 'bg-purple-500', light: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', label: 'Arrived' },
    'unloading': { bg: 'bg-indigo-500', light: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', label: 'Unloading' },
    'completed': { bg: 'bg-gray-500', light: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200', label: 'Completed' }
  };

  const config = statusConfig[rake.status] || statusConfig['pending-approval'];

  return (
    <div className={`${config.light} rounded-2xl p-5 border ${config.border} hover:shadow-lg transition-all duration-300`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl ${config.bg}`}>
            <Train className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">{rake.rakeId}</h4>
            <p className="text-sm text-gray-500">From: {rake.from}</p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${config.light} ${config.text}`}>
          {config.label}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-white rounded-xl p-3 text-center">
          <Package className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Quantity</p>
          <p className="font-bold text-gray-900">{rake.quantity?.toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Calendar className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">ETA</p>
          <p className="font-bold text-gray-900">{rake.eta}</p>
        </div>
      </div>

      {rake.status === 'pending-approval' && (
        <div className="flex gap-2">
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
            className="flex-1 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
          >
            <X className="w-4 h-4" />
            Reject
          </button>
        </div>
      )}

      {rake.status === 'arrived' && (
        <button
          onClick={() => onConfirmUnloading(rake)}
          disabled={isProcessing}
          className="w-full py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
        >
          {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
          Start Unloading
        </button>
      )}
    </div>
  );
};

// ============ ALERT CARD ============
const AlertCard = ({ type, title, message, icon: Icon }) => {
  const typeConfig = {
    error: { bg: 'bg-red-50', border: 'border-red-200', icon: 'text-red-600', title: 'text-red-800', text: 'text-red-600' },
    warning: { bg: 'bg-yellow-50', border: 'border-yellow-200', icon: 'text-yellow-600', title: 'text-yellow-800', text: 'text-yellow-600' },
    info: { bg: 'bg-blue-50', border: 'border-blue-200', icon: 'text-blue-600', title: 'text-blue-800', text: 'text-blue-600' },
    success: { bg: 'bg-green-50', border: 'border-green-200', icon: 'text-green-600', title: 'text-green-800', text: 'text-green-600' }
  };

  const config = typeConfig[type] || typeConfig.info;

  return (
    <div className={`${config.bg} border ${config.border} rounded-xl p-4`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${config.icon}`} />
        <span className={`text-sm font-semibold ${config.title}`}>{title}</span>
      </div>
      <p className={`text-xs ${config.text}`}>{message}</p>
    </div>
  );
};

// ============ QUALITY SPECS PANEL ============
const QualitySpecsPanel = ({ plant, onEdit }) => {
  const specs = plant?.qualityRequirements?.coal || {
    minGCV: 5500,
    maxAsh: 25,
    maxMoisture: 8,
    maxSulfur: 0.5
  };

  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-purple-100 rounded-xl">
            <BarChart3 className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900">Quality Specifications</h3>
            <p className="text-sm text-gray-500">Coal quality requirements</p>
          </div>
        </div>
        <button
          onClick={onEdit}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          title="Edit specifications"
        >
          <Edit3 className="w-4 h-4 text-gray-600" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-4 border border-green-100">
          <p className="text-xs text-green-600 font-medium mb-1">Min GCV</p>
          <p className="text-xl font-bold text-gray-900">{specs.minGCV}</p>
          <p className="text-xs text-gray-500">kcal/kg</p>
        </div>
        <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-100">
          <p className="text-xs text-orange-600 font-medium mb-1">Max Ash</p>
          <p className="text-xl font-bold text-gray-900">{specs.maxAsh}</p>
          <p className="text-xs text-gray-500">%</p>
        </div>
        <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl p-4 border border-blue-100">
          <p className="text-xs text-blue-600 font-medium mb-1">Max Moisture</p>
          <p className="text-xl font-bold text-gray-900">{specs.maxMoisture}</p>
          <p className="text-xs text-gray-500">%</p>
        </div>
        <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl p-4 border border-purple-100">
          <p className="text-xs text-purple-600 font-medium mb-1">Max Sulfur</p>
          <p className="text-xl font-bold text-gray-900">{specs.maxSulfur}</p>
          <p className="text-xs text-gray-500">%</p>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const PlantDashboard = () => {
  const navigate = useNavigate();
  const { plants, loading: plantsLoading, error, refetch: refetchPlants } = usePlants();
  const { rakes, approveRequest, rejectRequest, refetch: refetchRakes } = useRakes();

  const [selectedPlant, setSelectedPlant] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [processingRake, setProcessingRake] = useState(null);

  // Set initial plant when data loads
  useEffect(() => {
    if (plants?.length > 0 && !selectedPlant) {
      setSelectedPlant(plants[0].code);
    }
  }, [plants, selectedPlant]);

  // Find the selected plant from real data
  const plant = useMemo(() => {
    if (!plants?.length) return null;
    return plants.find(p => p.code === selectedPlant) || plants[0];
  }, [plants, selectedPlant]);

  // Calculate plant stats for all plants (for selector display)
  const plantStats = useMemo(() => {
    if (!plants?.length) return {};

    return plants.reduce((acc, p) => {
      const stock = p?.currentStock?.coal?.quantity || p?.currentStock || 0;
      const consumption = p?.consumption?.coal || p?.dailyConsumption || 2000;
      acc[p.code] = {
        daysOfStock: consumption > 0 ? Math.floor(stock / consumption) : 0
      };
      return acc;
    }, {});
  }, [plants]);

  // Calculate derived values for selected plant
  const metrics = useMemo(() => {
    if (!plant) return {
      currentStock: 0,
      stockLimit: 100000,
      dailyConsumption: 2000,
      daysOfStock: 0,
      stockUtilization: 0,
      availableSpace: 100000,
      pendingDemand: 0
    };

    const currentStock = plant?.currentStock?.coal?.quantity || plant?.currentStock || 0;
    const stockLimit = plant?.capacity?.coalStorage || plant?.maxStock || 100000;
    const dailyConsumption = plant?.consumption?.coal || plant?.dailyConsumption || 2000;
    const daysOfStock = dailyConsumption > 0 ? Math.floor(currentStock / dailyConsumption) : 0;
    const stockUtilization = stockLimit > 0 ? (currentStock / stockLimit) * 100 : 0;
    const availableSpace = stockLimit - currentStock;
    const pendingDemand = plant?.demand || 0;

    return {
      currentStock,
      stockLimit,
      dailyConsumption,
      daysOfStock,
      stockUtilization,
      availableSpace,
      pendingDemand
    };
  }, [plant]);

  // Filter rakes for selected plant
  const incomingRakes = useMemo(() => {
    if (!rakes?.length || !selectedPlant) return [];

    return rakes
      .filter(rake =>
        rake.route?.destination === selectedPlant ||
        rake.destination === selectedPlant
      )
      .map(rake => ({
        id: rake._id,
        rakeId: rake.rakeId || rake.rakeNumber,
        from: rake.route?.origin || rake.origin || 'Port',
        quantity: rake.cargo?.quantity || rake.quantity || 3600,
        eta: rake.expectedArrival
          ? new Date(rake.expectedArrival).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
          : 'TBD',
        status: rake.status || 'in-transit'
      }));
  }, [rakes, selectedPlant]);

  // Calculate rake stats
  const rakeStats = useMemo(() => ({
    total: incomingRakes.length,
    pendingApproval: incomingRakes.filter(r => r.status === 'pending-approval').length,
    inTransit: incomingRakes.filter(r => r.status === 'in-transit').length,
    arrived: incomingRakes.filter(r => r.status === 'arrived').length,
    totalQuantity: incomingRakes.reduce((sum, r) => sum + (r.quantity || 0), 0)
  }), [incomingRakes]);

  // Generate dynamic alerts
  const alerts = useMemo(() => {
    const alertList = [];

    if (metrics.daysOfStock < 7) {
      alertList.push({
        type: 'error',
        title: 'Critical Stock Level',
        message: `Only ${metrics.daysOfStock} days of stock remaining. Immediate action required.`,
        icon: AlertTriangle
      });
    } else if (metrics.daysOfStock < 14) {
      alertList.push({
        type: 'warning',
        title: 'Low Stock Warning',
        message: `${metrics.daysOfStock} days of stock remaining. Plan replenishment.`,
        icon: AlertTriangle
      });
    }

    if (rakeStats.pendingApproval > 0) {
      alertList.push({
        type: 'warning',
        title: 'Pending Approvals',
        message: `${rakeStats.pendingApproval} rake(s) awaiting your approval.`,
        icon: Clock
      });
    }

    if (metrics.stockUtilization > 90) {
      alertList.push({
        type: 'error',
        title: 'Storage Near Capacity',
        message: `Stock at ${metrics.stockUtilization.toFixed(1)}% capacity. Limit incoming material.`,
        icon: Gauge
      });
    } else if (metrics.stockUtilization > 80) {
      alertList.push({
        type: 'warning',
        title: 'High Utilization',
        message: `Stock at ${metrics.stockUtilization.toFixed(1)}% capacity.`,
        icon: Gauge
      });
    }

    if (alertList.length === 0) {
      alertList.push({
        type: 'success',
        title: 'All Systems Normal',
        message: 'No critical alerts at this time.',
        icon: CheckCircle
      });
    }

    return alertList;
  }, [metrics, rakeStats]);

  // Auto-refresh effect
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      handleRefresh(true);
    }, REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Manual refresh handler
  const handleRefresh = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);

    try {
      await Promise.all([
        refetchPlants?.(),
        refetchRakes?.()
      ]);
      setLastUpdate(new Date());
      if (!silent) toast.success('Data refreshed');
    } catch (err) {
      console.error('Refresh failed:', err);
      if (!silent) toast.error('Failed to refresh data');
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchPlants, refetchRakes]);

  // Rake action handlers
  const handleApproveRake = async (rake) => {
    setProcessingRake(rake.id);
    try {
      if (approveRequest) {
        await approveRequest(rake.id, { approvedBy: 'Plant Manager' });
      }
      toast.success(`Rake ${rake.rakeId} approved for unloading`);
      handleRefresh(true);
    } catch (err) {
      toast.error(err.message || 'Failed to approve rake');
    } finally {
      setProcessingRake(null);
    }
  };

  const handleRejectRake = async (rake) => {
    if (!window.confirm(`Reject rake ${rake.rakeId}? This action cannot be undone.`)) return;

    setProcessingRake(rake.id);
    try {
      if (rejectRequest) {
        await rejectRequest(rake.id, 'Rejected by plant manager');
      }
      toast.success(`Rake ${rake.rakeId} rejected`);
      handleRefresh(true);
    } catch (err) {
      toast.error(err.message || 'Failed to reject rake');
    } finally {
      setProcessingRake(null);
    }
  };

  const handleConfirmUnloading = async (rake) => {
    setProcessingRake(rake.id);
    try {
      await api.put(`/api/rakes/${rake.id}/status`, { status: 'unloading' });
      toast.success(`Unloading started for ${rake.rakeId}`);
      handleRefresh(true);
    } catch (err) {
      toast.error(err.message || 'Failed to start unloading');
    } finally {
      setProcessingRake(null);
    }
  };

  // Loading state
  if (plantsLoading) {
    return <LoadingSpinner message="Loading plant data..." />;
  }

  // Error state
  if (error) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh]">
        <AlertTriangle className="w-16 h-16 text-red-400 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Data</h2>
        <p className="text-gray-500 mb-4">{error}</p>
        <button
          onClick={() => handleRefresh()}
          className="px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors"
        >
          Try Again
        </button>
      </div>
    );
  }

  // No data state
  if (!plants?.length) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh]">
        <Factory className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">No Plants Available</h2>
        <p className="text-gray-500 mb-4">No plant data found in the system.</p>
        <button
          onClick={() => navigate('/plant/master-setup')}
          className="px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors"
        >
          Setup Plants
        </button>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-4 md:p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:gap-4 mb-4 sm:mb-6">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg sm:rounded-xl flex-shrink-0">
                <Factory className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white" />
              </div>
              <span className="truncate">Plant Planning</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5 sm:mt-1 hidden xs:block">
              Manage stock and demand for {plant?.name || selectedPlant}
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <div className="hidden md:flex items-center gap-2 text-sm bg-white px-3 py-2 rounded-lg border border-gray-200">
              <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
              <span className="text-gray-600">
                {isRefreshing ? 'Updating...' : lastUpdate.toLocaleTimeString()}
              </span>
            </div>

            <label className="hidden sm:flex items-center gap-2 text-sm text-gray-600 bg-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-gray-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="hidden md:inline">Auto-refresh</span>
            </label>

            <button
              onClick={() => handleRefresh()}
              disabled={isRefreshing}
              className="p-1.5 sm:p-2 md:p-2.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
              title="Refresh data"
            >
              <RefreshCw className={`w-4 h-4 sm:w-5 sm:h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Plant Selector */}
      <PlantSelector
        plants={plants}
        selectedPlant={selectedPlant}
        onSelect={setSelectedPlant}
        plantStats={plantStats}
      />

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4 mb-4 sm:mb-6">
        <StatCard
          icon={Package}
          label="Current Stock"
          value={`${(metrics.currentStock / 1000).toFixed(1)}K MT`}
          subtext={`${metrics.stockUtilization.toFixed(1)}% of ${(metrics.stockLimit / 1000).toFixed(0)}K capacity`}
          color={metrics.stockUtilization > 85 ? 'red' : metrics.stockUtilization > 70 ? 'yellow' : 'green'}
          progress={metrics.stockUtilization}
        />
        <StatCard
          icon={Timer}
          label="Days of Stock"
          value={metrics.daysOfStock}
          subtext="At current consumption rate"
          color={metrics.daysOfStock < 7 ? 'red' : metrics.daysOfStock < 14 ? 'yellow' : 'green'}
        />
        <StatCard
          icon={Activity}
          label="Daily Consumption"
          value={`${(metrics.dailyConsumption / 1000).toFixed(1)}K MT`}
          subtext="Average per day"
          color="blue"
        />
        <StatCard
          icon={Train}
          label="Incoming Rakes"
          value={rakeStats.total}
          subtext={`${rakeStats.totalQuantity.toLocaleString()} MT expected`}
          color="purple"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Stock & Demand Panel */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="p-3 bg-green-100 rounded-xl">
              <BarChart3 className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">Stock & Demand</h3>
              <p className="text-sm text-gray-500">Current inventory status</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-100">
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-blue-700 font-medium">Pending Demand</span>
                <span className="text-xl font-bold text-gray-900">
                  {(metrics.pendingDemand / 1000).toFixed(1)}K MT
                </span>
              </div>
              <p className="text-xs text-blue-600">Submitted for upcoming period</p>
            </div>

            <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-4 border border-green-100">
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-green-700 font-medium">Available Space</span>
                <span className="text-xl font-bold text-green-600">
                  {(metrics.availableSpace / 1000).toFixed(1)}K MT
                </span>
              </div>
              <p className="text-xs text-green-600">Remaining storage capacity</p>
            </div>

            <div className="bg-gray-50 rounded-xl p-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-600">Current Stock</span>
                <span className="font-semibold">{metrics.currentStock.toLocaleString()} MT</span>
              </div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-600">Max Capacity</span>
                <span className="font-semibold">{metrics.stockLimit.toLocaleString()} MT</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Utilization</span>
                <span className={`font-semibold ${metrics.stockUtilization > 85 ? 'text-red-600' :
                  metrics.stockUtilization > 70 ? 'text-yellow-600' : 'text-green-600'
                  }`}>
                  {metrics.stockUtilization.toFixed(1)}%
                </span>
              </div>
            </div>

            <button
              onClick={() => navigate('/plant/demand-submission')}
              className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-medium hover:from-indigo-700 hover:to-purple-700 flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-200"
            >
              <Plus className="w-4 h-4" />
              Submit New Demand
            </button>
          </div>
        </div>

        {/* Quality Specifications */}
        <QualitySpecsPanel
          plant={plant}
          onEdit={() => navigate('/plant/master-setup')}
        />

        {/* Alerts Panel */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="p-3 bg-red-100 rounded-xl">
              <Bell className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">Alerts & Notifications</h3>
              <p className="text-sm text-gray-500">{alerts.length} active alert(s)</p>
            </div>
          </div>

          <div className="space-y-3">
            {alerts.map((alert, index) => (
              <AlertCard key={index} {...alert} />
            ))}
          </div>
        </div>
      </div>

      {/* Incoming Rakes Section */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mb-6">
        <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-xl">
                <Train className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">Incoming Rakes</h2>
                <p className="text-sm text-gray-500">
                  {rakeStats.total} rake(s) • {rakeStats.totalQuantity.toLocaleString()} MT total
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {rakeStats.pendingApproval > 0 && (
                <span className="px-3 py-1.5 bg-yellow-100 text-yellow-800 text-sm font-semibold rounded-full animate-pulse">
                  {rakeStats.pendingApproval} Pending
                </span>
              )}
              {rakeStats.arrived > 0 && (
                <span className="px-3 py-1.5 bg-purple-100 text-purple-800 text-sm font-semibold rounded-full">
                  {rakeStats.arrived} Arrived
                </span>
              )}
              <button
                onClick={() => navigate('/plant/receiving-confirmation')}
                className="px-4 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors flex items-center gap-1"
              >
                View All <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-5">
          {incomingRakes.length === 0 ? (
            <div className="text-center py-12">
              <Train className="w-16 h-16 text-gray-200 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Incoming Rakes</h3>
              <p className="text-gray-500">No rakes scheduled for {plant?.name || selectedPlant}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {incomingRakes.slice(0, 6).map(rake => (
                <RakeCard
                  key={rake.id}
                  rake={rake}
                  onApprove={handleApproveRake}
                  onReject={handleRejectRake}
                  onConfirmUnloading={handleConfirmUnloading}
                  isProcessing={processingRake === rake.id}
                />
              ))}
            </div>
          )}

          {incomingRakes.length > 6 && (
            <div className="mt-4 text-center">
              <button
                onClick={() => navigate('/plant/receiving-confirmation')}
                className="text-indigo-600 hover:text-indigo-700 font-medium text-sm"
              >
                View all {incomingRakes.length} rakes →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button
          onClick={() => navigate('/plant/demand-submission')}
          className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-blue-200 transition-all text-left group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-blue-100 rounded-xl group-hover:bg-blue-600 transition-colors">
              <Send className="w-6 h-6 text-blue-600 group-hover:text-white transition-colors" />
            </div>
            <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-blue-500 transition-colors" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Submit Demand</h3>
          <p className="text-sm text-gray-500">Submit daily/weekly plant demand</p>
        </button>

        <button
          onClick={() => navigate('/plant/master-setup')}
          className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-green-200 transition-all text-left group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-green-100 rounded-xl group-hover:bg-green-600 transition-colors">
              <Package className="w-6 h-6 text-green-600 group-hover:text-white transition-colors" />
            </div>
            <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-green-500 transition-colors" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Update Stock</h3>
          <p className="text-sm text-gray-500">Update current stock levels</p>
        </button>

        <button
          onClick={() => navigate('/plant/master-setup')}
          className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-purple-200 transition-all text-left group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-purple-100 rounded-xl group-hover:bg-purple-600 transition-colors">
              <Settings className="w-6 h-6 text-purple-600 group-hover:text-white transition-colors" />
            </div>
            <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-purple-500 transition-colors" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Quality Specs</h3>
          <p className="text-sm text-gray-500">Update quality requirements</p>
        </button>

        <button
          onClick={() => navigate('/plant/receiving-confirmation')}
          className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-orange-200 transition-all text-left group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-orange-100 rounded-xl group-hover:bg-orange-600 transition-colors">
              <Eye className="w-6 h-6 text-orange-600 group-hover:text-white transition-colors" />
            </div>
            <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-orange-500 transition-colors" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Rake Status</h3>
          <p className="text-sm text-gray-500">Track and confirm arrivals</p>
        </button>
      </div>
    </div>
  );
};

export default PlantDashboard;
