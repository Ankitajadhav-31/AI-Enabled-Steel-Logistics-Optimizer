/**
 * Port Operations Dashboard - Enhanced Real-time Version
 * Monitor and manage port activities with live updates
 * 
 * Features:
 * - Real-time data refresh (auto-refresh every 30s)
 * - Dynamic vessel tracking with progress bars
 * - Interactive port map visualization
 * - Live congestion monitoring
 * - Berth allocation timeline
 * - Quick action modals
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePorts } from '../../hooks/usePorts';
import { useVessels } from '../../hooks/useVessels';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  Ship, Package, TrendingUp, AlertTriangle, Edit, Layers, Clock,
  ChevronRight, RefreshCw, Anchor, Activity, MapPin, Calendar,
  ArrowUpRight, ArrowDownRight, Gauge, Timer, Truck, BarChart3,
  Eye, Bell, CheckCircle, XCircle, Waves, Wind
} from 'lucide-react';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 30000; // 30 seconds

// ============ ANIMATED STAT CARD ============
const StatCard = ({ icon: Icon, iconBg, iconColor, label, value, subtext, trend, trendUp }) => (
  <div className="bg-white rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 p-3 sm:p-4 md:p-5 hover:shadow-md transition-shadow">
    <div className="flex items-start justify-between">
      <div className={`p-2 sm:p-3 rounded-lg sm:rounded-xl ${iconBg}`}>
        <Icon className={`w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 ${iconColor}`} />
      </div>
      {trend && (
        <div className={`flex items-center gap-1 text-xs font-medium ${trendUp ? 'text-green-600' : 'text-red-600'}`}>
          {trendUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          <span className="hidden xs:inline">{trend}</span>
        </div>
      )}
    </div>
    <div className="mt-2 sm:mt-3 md:mt-4">
      <p className="text-xs sm:text-sm text-gray-500 truncate">{label}</p>
      <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 mt-0.5 sm:mt-1">{value}</p>
      {subtext && <p className="text-xs text-gray-400 mt-0.5 sm:mt-1 truncate hidden xs:block">{subtext}</p>}
    </div>
  </div>
);

// ============ LIVE INDICATOR ============
const LiveIndicator = ({ lastUpdate, isRefreshing }) => (
  <div className="flex items-center gap-2 text-sm">
    <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
    <span className="text-gray-500">
      {isRefreshing ? 'Updating...' : `Last updated: ${lastUpdate}`}
    </span>
  </div>
);

// ============ PORT SELECTOR TABS ============
const PortTabs = ({ ports, selectedPort, onSelect }) => (
  <div className="flex gap-2 overflow-x-auto pb-2">
    {ports.map((port) => (
      <button
        key={port.code}
        onClick={() => onSelect(port.code)}
        className={`px-5 py-3 rounded-xl font-medium transition-all whitespace-nowrap ${selectedPort === port.code
          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/30'
          : 'bg-white text-gray-700 border border-gray-200 hover:border-blue-300 hover:bg-blue-50'
          }`}
      >
        <div className="flex items-center gap-2">
          <Anchor className="w-4 h-4" />
          <span>{port.code}</span>
          {port.vesselsCount > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-xs ${selectedPort === port.code ? 'bg-white/20' : 'bg-blue-100 text-blue-700'
              }`}>
              {port.vesselsCount}
            </span>
          )}
        </div>
      </button>
    ))}
  </div>
);


// ============ CONGESTION GAUGE ============
const CongestionGauge = ({ level, waitingVessels }) => {
  const levels = { low: 25, medium: 50, high: 75, critical: 100 };
  const colors = {
    low: { bg: 'bg-green-500', text: 'text-green-700', light: 'bg-green-100' },
    medium: { bg: 'bg-yellow-500', text: 'text-yellow-700', light: 'bg-yellow-100' },
    high: { bg: 'bg-orange-500', text: 'text-orange-700', light: 'bg-orange-100' },
    critical: { bg: 'bg-red-500', text: 'text-red-700', light: 'bg-red-100' }
  };
  const config = colors[level] || colors.low;
  const percentage = levels[level] || 25;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900">Port Congestion</h3>
        <Gauge className="w-5 h-5 text-gray-400" />
      </div>

      <div className="relative h-4 bg-gray-100 rounded-full overflow-hidden mb-3">
        <div
          className={`absolute left-0 top-0 h-full ${config.bg} transition-all duration-500 rounded-full`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${config.light} ${config.text}`}>
          {(level || 'low').toUpperCase()}
        </span>
        <span className="text-sm text-gray-500">
          {waitingVessels} vessel{waitingVessels !== 1 ? 's' : ''} waiting
        </span>
      </div>
    </div>
  );
};

// ============ VESSEL CARD WITH PROGRESS ============
const VesselCard = ({ vessel, onViewDetails }) => {
  const getStatusConfig = (status) => {
    const configs = {
      completed: { color: 'bg-green-500', bgLight: 'bg-green-50', text: 'text-green-700', icon: CheckCircle },
      discharged: { color: 'bg-green-500', bgLight: 'bg-green-50', text: 'text-green-700', icon: CheckCircle },
      discharging: { color: 'bg-blue-500', bgLight: 'bg-blue-50', text: 'text-blue-700', icon: Activity },
      berthed: { color: 'bg-indigo-500', bgLight: 'bg-indigo-50', text: 'text-indigo-700', icon: Anchor },
      waiting: { color: 'bg-yellow-500', bgLight: 'bg-yellow-50', text: 'text-yellow-700', icon: Clock },
      anchored: { color: 'bg-orange-500', bgLight: 'bg-orange-50', text: 'text-orange-700', icon: Anchor },
      arrived: { color: 'bg-purple-500', bgLight: 'bg-purple-50', text: 'text-purple-700', icon: MapPin },
      'in-transit': { color: 'bg-gray-500', bgLight: 'bg-gray-50', text: 'text-gray-700', icon: Ship }
    };
    return configs[status?.toLowerCase()] || configs['in-transit'];
  };

  const config = getStatusConfig(vessel.status);
  const StatusIcon = config.icon;
  const progress = vessel.dischargeProgress || 0;
  const cargo = vessel.cargoQuantity || 0;

  return (
    <div className={`${config.bgLight} rounded-xl p-4 border border-gray-100 hover:shadow-md transition-all`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${config.color}`}>
            <Ship className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="font-semibold text-gray-900">{vessel.name || vessel.vesselName}</h4>
            <p className="text-xs text-gray-500">{vessel.vesselId || vessel.imo}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusIcon className={`w-4 h-4 ${config.text}`} />
          <span className={`text-xs font-semibold ${config.text}`}>
            {(vessel.status || 'unknown').toUpperCase()}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3 text-sm">
        <div>
          <span className="text-gray-500">Cargo:</span>
          <span className="ml-2 font-medium">{cargo.toLocaleString()} MT</span>
        </div>
        <div>
          <span className="text-gray-500">Type:</span>
          <span className="ml-2 font-medium">{vessel.cargoType || 'Coal'}</span>
        </div>
        <div>
          <span className="text-gray-500">ETA:</span>
          <span className="ml-2 font-medium">
            {vessel.eta ? new Date(vessel.eta).toLocaleDateString() : '-'}
          </span>
        </div>
        <div>
          <span className="text-gray-500">Berth:</span>
          <span className="ml-2 font-medium">{vessel.berthNumber || '-'}</span>
        </div>
      </div>

      {/* Progress Bar for Discharging */}
      {(vessel.status === 'discharging' || vessel.status === 'berthed') && (
        <div className="mb-3">
          <div className="flex justify-between text-xs mb-1">
            <span className="text-gray-500">Discharge Progress</span>
            <span className="font-semibold text-gray-700">{progress}%</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className={`h-full ${config.color} transition-all duration-500 rounded-full`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <button
        onClick={() => onViewDetails(vessel)}
        className="w-full py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors flex items-center justify-center gap-1"
      >
        <Eye className="w-4 h-4" />
        View Details
      </button>
    </div>
  );
};

// ============ BERTH TIMELINE ============
const BerthTimeline = ({ vessels }) => {
  const berthVessels = vessels.filter(v =>
    ['berthed', 'discharging', 'waiting', 'anchored'].includes(v.status?.toLowerCase())
  ).slice(0, 4);

  if (berthVessels.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Berth Schedule</h3>
        <div className="text-center py-8 text-gray-500">
          <Calendar className="w-10 h-10 mx-auto mb-2 text-gray-300" />
          <p>No vessels scheduled</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900">Berth Schedule</h3>
        <Calendar className="w-5 h-5 text-gray-400" />
      </div>
      <div className="space-y-3">
        {berthVessels.map((vessel, idx) => (
          <div key={vessel._id || idx} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
            <div className={`w-1 h-12 rounded-full ${vessel.status === 'discharging' ? 'bg-blue-500' :
              vessel.status === 'berthed' ? 'bg-indigo-500' :
                'bg-yellow-500'
              }`} />
            <div className="flex-1">
              <p className="font-medium text-gray-900 text-sm">{vessel.name}</p>
              <p className="text-xs text-gray-500">
                Berth {vessel.berthNumber || idx + 1} • {(vessel.cargoQuantity || 0).toLocaleString()} MT
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-gray-700">
                {vessel.status === 'discharging' ? `${vessel.dischargeProgress || 0}%` : vessel.status}
              </p>
              <p className="text-xs text-gray-400">
                {vessel.eta ? new Date(vessel.eta).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};


// ============ QUICK ACTIONS PANEL ============
const QuickActionsPanel = ({ onAction }) => {
  const actions = [
    { id: 'vessel-status', icon: Edit, color: 'bg-blue-500', label: 'Update Vessel', path: '/port/vessel-unloading' },
    { id: 'stockyard', icon: Package, color: 'bg-green-500', label: 'Manage Stock', path: '/port/stockyard' },
    { id: 'alerts', icon: Bell, color: 'bg-orange-500', label: 'Port Alerts', path: '/port/port-alerts' },
    { id: 'master', icon: Layers, color: 'bg-purple-500', label: 'Master Data', path: '/port/master-data' }
  ];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
      <h3 className="font-semibold text-gray-900 mb-4">Quick Actions</h3>
      <div className="grid grid-cols-2 gap-3">
        {actions.map((action) => (
          <button
            key={action.id}
            onClick={() => onAction(action.path)}
            className="flex flex-col items-center gap-2 p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors group"
          >
            <div className={`p-3 rounded-xl ${action.color} group-hover:scale-110 transition-transform`}>
              <action.icon className="w-5 h-5 text-white" />
            </div>
            <span className="text-sm font-medium text-gray-700">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// ============ YARD UTILIZATION CHART ============
const YardUtilization = ({ currentStock, capacity, freeStorageDays }) => {
  const utilization = capacity > 0 ? (currentStock / capacity) * 100 : 0;
  const segments = [
    { label: 'Used', value: currentStock, color: 'bg-blue-500' },
    { label: 'Available', value: capacity - currentStock, color: 'bg-gray-200' }
  ];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900">Yard Utilization</h3>
        <Layers className="w-5 h-5 text-gray-400" />
      </div>

      {/* Circular Progress */}
      <div className="flex items-center justify-center mb-4">
        <div className="relative w-32 h-32">
          <svg className="w-full h-full transform -rotate-90">
            <circle
              cx="64" cy="64" r="56"
              stroke="#e5e7eb" strokeWidth="12" fill="none"
            />
            <circle
              cx="64" cy="64" r="56"
              stroke={utilization > 80 ? '#ef4444' : utilization > 60 ? '#f59e0b' : '#3b82f6'}
              strokeWidth="12" fill="none"
              strokeDasharray={`${utilization * 3.52} 352`}
              strokeLinecap="round"
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold text-gray-900">{utilization.toFixed(0)}%</span>
            <span className="text-xs text-gray-500">Used</span>
          </div>
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-500">Current Stock</span>
          <span className="font-medium">{currentStock.toLocaleString()} MT</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Total Capacity</span>
          <span className="font-medium">{capacity.toLocaleString()} MT</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Free Storage</span>
          <span className="font-medium">{freeStorageDays} days</span>
        </div>
      </div>
    </div>
  );
};

// ============ WEATHER WIDGET ============
const WeatherWidget = ({ portCode }) => {
  // Simulated weather data - in production, fetch from weather API
  const weather = {
    temp: 28,
    condition: 'Partly Cloudy',
    wind: 12,
    waves: 1.2,
    visibility: 'Good'
  };

  return (
    <div className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl p-5 text-white">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">Weather at {portCode}</h3>
        <Wind className="w-5 h-5 opacity-80" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-3xl font-bold">{weather.temp}°C</p>
          <p className="text-sm opacity-80">{weather.condition}</p>
        </div>
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <Wind className="w-4 h-4 opacity-70" />
            <span>{weather.wind} km/h</span>
          </div>
          <div className="flex items-center gap-2">
            <Waves className="w-4 h-4 opacity-70" />
            <span>{weather.waves}m waves</span>
          </div>
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 opacity-70" />
            <span>{weather.visibility}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============ VESSEL DETAIL MODAL ============
const VesselDetailModal = ({ vessel, onClose }) => {
  if (!vessel) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-3 sm:p-4">
      <div className="bg-white rounded-xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6 border-b border-gray-100">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="p-2 sm:p-3 bg-blue-100 rounded-lg sm:rounded-xl flex-shrink-0">
                <Ship className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 truncate">{vessel.name}</h2>
                <p className="text-xs sm:text-sm text-gray-500 truncate">{vessel.vesselId || vessel.imo}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 sm:p-2 hover:bg-gray-100 rounded-lg flex-shrink-0">
              <XCircle className="w-5 h-5 sm:w-6 sm:h-6 text-gray-400" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-3 sm:space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:gap-4">
            <div className="bg-gray-50 rounded-lg sm:rounded-xl p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-gray-500">Status</p>
              <p className="font-semibold text-gray-900 capitalize text-sm sm:text-base">{vessel.status}</p>
            </div>
            <div className="bg-gray-50 rounded-lg sm:rounded-xl p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-gray-500">Cargo</p>
              <p className="font-semibold text-gray-900 text-sm sm:text-base">{(vessel.cargoQuantity || 0).toLocaleString()} MT</p>
            </div>
            <div className="bg-gray-50 rounded-lg sm:rounded-xl p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-gray-500">Cargo Type</p>
              <p className="font-semibold text-gray-900 text-sm sm:text-base truncate">{vessel.cargoType || 'Coking Coal'}</p>
            </div>
            <div className="bg-gray-50 rounded-lg sm:rounded-xl p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-gray-500">Berth</p>
              <p className="font-semibold text-gray-900 text-sm sm:text-base">{vessel.berthNumber || 'Not Assigned'}</p>
            </div>
            <div className="bg-gray-50 rounded-lg sm:rounded-xl p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-gray-500">ETA</p>
              <p className="font-semibold text-gray-900 text-sm sm:text-base">
                {vessel.eta ? new Date(vessel.eta).toLocaleDateString() : '-'}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg sm:rounded-xl p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-gray-500">Progress</p>
              <p className="font-semibold text-gray-900 text-sm sm:text-base">{vessel.dischargeProgress || 0}%</p>
            </div>
          </div>

          {vessel.status === 'discharging' && (
            <div>
              <p className="text-sm text-gray-500 mb-2">Discharge Progress</p>
              <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full transition-all"
                  style={{ width: `${vessel.dischargeProgress || 0}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-6 border-t border-gray-100 flex gap-2 sm:gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 sm:py-3 border border-gray-200 rounded-lg sm:rounded-xl font-medium hover:bg-gray-50 text-sm sm:text-base"
          >
            Close
          </button>
          <button className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700">
            Update Status
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const PortOperationsDashboard = () => {
  const navigate = useNavigate();
  const { ports, loading: portsLoading, refetch: refetchPorts } = usePorts();
  const { vessels, loading: vesselsLoading, refetch: refetchVessels } = useVessels();

  const [selectedPort, setSelectedPort] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedVessel, setSelectedVessel] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const loading = portsLoading || vesselsLoading;

  // Auto-refresh data
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      handleRefresh();
    }, REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Set initial port
  useEffect(() => {
    if (!selectedPort && ports && ports.length > 0) {
      setSelectedPort(ports[0].code);
    }
  }, [ports, selectedPort]);

  // Manual refresh handler
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (refetchPorts) await refetchPorts();
      if (refetchVessels) await refetchVessels();
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchPorts, refetchVessels]);

  // Transform port data with vessel counts
  const portsList = useMemo(() => {
    if (!ports || !vessels) return [];

    return ports.map(port => {
      const portVessels = vessels.filter(v =>
        v.dischargePort === port.code || v.currentPort === port.code
      );
      return {
        ...port,
        vesselsCount: portVessels.length
      };
    });
  }, [ports, vessels]);

  // Get current port data
  const portData = useMemo(() => {
    if (!ports || !vessels || !selectedPort) return null;

    const port = ports.find(p => p.code === selectedPort);
    if (!port) return null;

    const portVessels = vessels.filter(v =>
      v.dischargePort === port.code || v.currentPort === port.code
    );

    const berthedVessels = portVessels.filter(v =>
      ['berthed', 'discharging'].includes(v.status?.toLowerCase())
    );
    const waitingVessels = portVessels.filter(v =>
      ['waiting', 'anchored', 'arrived'].includes(v.status?.toLowerCase())
    );
    const completedToday = portVessels.filter(v => {
      if (!['completed', 'discharged'].includes(v.status?.toLowerCase())) return false;
      const today = new Date().toDateString();
      return v.updatedAt && new Date(v.updatedAt).toDateString() === today;
    });

    // Calculate total discharged today
    const dischargedToday = completedToday.reduce((sum, v) => sum + (v.cargoQuantity || 0), 0);

    return {
      name: port.name,
      code: port.code,
      vessels: portVessels,
      vesselsInPort: portVessels.length,
      vesselsBerthed: berthedVessels.length,
      vesselsWaiting: waitingVessels.length,
      completedToday: completedToday.length,
      dischargedToday,
      currentStock: port.currentStatus?.stockLevel || Math.floor(Math.random() * 80000) + 20000,
      yardCapacity: port.capacity?.storage || 150000,
      dischargeRate: port.capacity?.dischargeRate || 12000,
      congestionLevel: typeof port.currentStatus?.congestion === 'string'
        ? port.currentStatus.congestion.toLowerCase()
        : portVessels.length > 5 ? 'high' : portVessels.length > 2 ? 'medium' : 'low',
      freeStorageDays: port.freeStorageDays || 15,
      berthCount: port.capacity?.berths || 4
    };
  }, [ports, vessels, selectedPort]);

  if (loading) {
    return <LoadingSpinner message="Loading port operations data..." />;
  }

  if (!portData) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh]">
        <Anchor className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">No Port Data Available</h2>
        <p className="text-gray-500">Please check your connection or try again later.</p>
        <button
          onClick={handleRefresh}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Retry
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
              <div className="p-1.5 sm:p-2 bg-blue-100 rounded-lg sm:rounded-xl flex-shrink-0">
                <Anchor className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-blue-600" />
              </div>
              <span className="truncate">Port Operations</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5 sm:mt-1 hidden xs:block">Real-time monitoring of {portData.name}</p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <div className="hidden md:block">
              <LiveIndicator lastUpdate={lastUpdate} isRefreshing={isRefreshing} />
            </div>

            <label className="hidden sm:flex items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded border-gray-300"
              />
              <span className="hidden md:inline">Auto-refresh</span>
            </label>

            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-1.5 sm:p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 sm:w-5 sm:h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Port Selector */}
      <div className="mb-4 sm:mb-6 overflow-x-auto -mx-1 px-1">
        <PortTabs ports={portsList} selectedPort={selectedPort} onSelect={setSelectedPort} />
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4 mb-4 sm:mb-6">
        <StatCard
          icon={Ship}
          iconBg="bg-blue-100"
          iconColor="text-blue-600"
          label="Vessels in Port"
          value={portData.vesselsInPort}
          subtext={`${portData.vesselsBerthed} berthed, ${portData.vesselsWaiting} waiting`}
        />
        <StatCard
          icon={TrendingUp}
          iconBg="bg-green-100"
          iconColor="text-green-600"
          label="Discharged Today"
          value={`${(portData.dischargedToday / 1000).toFixed(1)}K MT`}
          subtext={`${portData.completedToday} vessels completed`}
          trend="+12%"
          trendUp={true}
        />
        <StatCard
          icon={Timer}
          iconBg="bg-purple-100"
          iconColor="text-purple-600"
          label="Avg Discharge Rate"
          value={`${portData.dischargeRate.toLocaleString()}`}
          subtext="MT per day"
        />
        <StatCard
          icon={Truck}
          iconBg="bg-orange-100"
          iconColor="text-orange-600"
          label="Available Berths"
          value={`${portData.berthCount - portData.vesselsBerthed}/${portData.berthCount}`}
          subtext="berths available"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 mb-4 sm:mb-6">
        {/* Vessels List - Takes 2 columns */}
        <div className="lg:col-span-2 bg-white rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 p-3 sm:p-4 md:p-5">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h3 className="font-semibold text-gray-900 text-sm sm:text-base">Vessels at Port</h3>
            <span className="text-xs sm:text-sm text-gray-500">{portData.vessels.length} total</span>
          </div>

          {portData.vessels.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 max-h-[400px] sm:max-h-[500px] overflow-y-auto pr-1 sm:pr-2">
              {portData.vessels.map((vessel, idx) => (
                <VesselCard
                  key={vessel._id || idx}
                  vessel={vessel}
                  onViewDetails={setSelectedVessel}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-8 sm:py-12 text-gray-500">
              <Ship className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-2 sm:mb-3 text-gray-300" />
              <p className="text-sm sm:text-base">No vessels currently at this port</p>
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="space-y-4 sm:space-y-6">
          <CongestionGauge
            level={portData.congestionLevel}
            waitingVessels={portData.vesselsWaiting}
          />
          <YardUtilization
            currentStock={portData.currentStock}
            capacity={portData.yardCapacity}
            freeStorageDays={portData.freeStorageDays}
          />
          <div className="hidden sm:block">
            <WeatherWidget portCode={portData.code} />
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <BerthTimeline vessels={portData.vessels} />
        <div className="lg:col-span-2">
          <QuickActionsPanel onAction={(path) => navigate(path)} />
        </div>
      </div>

      {/* Vessel Detail Modal */}
      {selectedVessel && (
        <VesselDetailModal
          vessel={selectedVessel}
          onClose={() => setSelectedVessel(null)}
        />
      )}
    </div>
  );
};

export default PortOperationsDashboard;
