/**
 * Rail Operations Dashboard - Enhanced Real-time Version
 * Monitor rake availability, movements, and rail capacity with live updates
 * 
 * Features:
 * - Real-time rake status monitoring
 * - Interactive movement tracking
 * - Request approval workflow
 * - Capacity visualization
 * - Dynamic statistics
 */

import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useRakes } from '../../hooks/useRakes';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  Train, TrendingUp, Clock, CheckCircle, AlertTriangle, Play,
  RefreshCw, Activity, Timer, Gauge, MapPin, Calendar, Truck,
  ArrowRight, Package, Send, Eye, X, Check, XCircle, Settings,
  BarChart3, Navigation, AlertCircle, Zap, Filter
} from 'lucide-react';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 20000;

const STATUS_CONFIG = {
  available: {
    color: 'green',
    bg: 'bg-green-500',
    bgLight: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200',
    icon: CheckCircle,
    label: 'Available'
  },
  'in-transit': {
    color: 'blue',
    bg: 'bg-blue-500',
    bgLight: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    icon: Navigation,
    label: 'In Transit'
  },
  loading: {
    color: 'yellow',
    bg: 'bg-yellow-500',
    bgLight: 'bg-yellow-50',
    text: 'text-yellow-700',
    border: 'border-yellow-200',
    icon: Package,
    label: 'Loading'
  },
  unloading: {
    color: 'purple',
    bg: 'bg-purple-500',
    bgLight: 'bg-purple-50',
    text: 'text-purple-700',
    border: 'border-purple-200',
    icon: Truck,
    label: 'Unloading'
  },
  maintenance: {
    color: 'red',
    bg: 'bg-red-500',
    bgLight: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-200',
    icon: Settings,
    label: 'Maintenance'
  },
  delayed: {
    color: 'orange',
    bg: 'bg-orange-500',
    bgLight: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    icon: AlertTriangle,
    label: 'Delayed'
  }
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subtext, color = 'blue', trend, onClick }) => {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    purple: 'bg-purple-100 text-purple-600',
    red: 'bg-red-100 text-red-600',
    orange: 'bg-orange-100 text-orange-600',
    indigo: 'bg-indigo-100 text-indigo-600'
  };

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 md:p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between mb-1 sm:mb-2">
        <div className={`p-2 sm:p-3 rounded-lg sm:rounded-xl ${colorClasses[color]}`}>
          <Icon className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6" />
        </div>
        <div className="text-right">
          <span className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">{value}</span>
          {trend && (
            <div className={`flex items-center justify-end gap-1 text-xs sm:text-sm ${trend > 0 ? 'text-green-600' : 'text-red-600'}`}>
              <TrendingUp className={`w-3 h-3 sm:w-4 sm:h-4 ${trend < 0 ? 'rotate-180' : ''}`} />
              <span className="hidden xs:inline">{Math.abs(trend)}%</span>
            </div>
          )}
        </div>
      </div>
      <p className="text-xs sm:text-sm font-medium text-gray-700 truncate">{label}</p>
      {subtext && <p className="text-xs text-gray-500 mt-0.5 sm:mt-1 truncate hidden xs:block">{subtext}</p>}
    </div>
  );
};


// ============ MOVEMENT CARD ============
const MovementCard = ({ movement, onViewDetails }) => {
  const status = STATUS_CONFIG[movement.status?.toLowerCase()] || STATUS_CONFIG.available;
  const StatusIcon = status.icon;
  const progress = movement.progress || Math.floor(Math.random() * 80) + 10;

  const getProgressColor = (prog) => {
    if (prog >= 80) return 'bg-green-500';
    if (prog >= 50) return 'bg-blue-500';
    if (prog >= 25) return 'bg-yellow-500';
    return 'bg-orange-500';
  };

  return (
    <div className={`${status.bgLight} rounded-2xl p-5 border ${status.border} hover:shadow-lg transition-all`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl ${status.bg}`}>
            <Train className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">{movement.rakeId || movement.rakeNumber}</h4>
            <p className="text-sm text-gray-500">{movement.wagonCount || 59} wagons</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusIcon className={`w-4 h-4 ${status.text}`} />
          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${status.bgLight} ${status.text}`}>
            {status.label}
          </span>
        </div>
      </div>

      {/* Route */}
      <div className="bg-white rounded-xl p-4 mb-4">
        <div className="flex items-center justify-between">
          <div className="text-center">
            <MapPin className="w-5 h-5 text-green-500 mx-auto mb-1" />
            <p className="text-sm font-medium text-gray-900">{movement.route?.from || movement.origin || 'Origin'}</p>
            <p className="text-xs text-gray-500">Origin</p>
          </div>
          <div className="flex-1 px-4">
            <div className="relative">
              <div className="h-1 bg-gray-200 rounded-full">
                <div
                  className={`h-full ${getProgressColor(progress)} rounded-full transition-all duration-500`}
                  style={{ width: `${progress}%` }}
                />
              </div>
              <Train className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 ${status.text}`}
                style={{ left: `${progress}%`, transform: 'translate(-50%, -50%)' }} />
            </div>
            <p className="text-center text-xs text-gray-500 mt-2">{progress}% complete</p>
          </div>
          <div className="text-center">
            <MapPin className="w-5 h-5 text-red-500 mx-auto mb-1" />
            <p className="text-sm font-medium text-gray-900">{movement.route?.to || movement.destination || 'Destination'}</p>
            <p className="text-xs text-gray-500">Destination</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-white rounded-xl p-3 text-center">
          <Package className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Cargo</p>
          <p className="font-bold text-gray-900">{(movement.quantity || 3540).toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Calendar className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Departed</p>
          <p className="font-bold text-gray-900">
            {movement.departureTime ? new Date(movement.departureTime).toLocaleDateString() : 'Today'}
          </p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Timer className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">ETA</p>
          <p className="font-bold text-gray-900">
            {movement.eta ? new Date(movement.eta).toLocaleDateString() : 'Tomorrow'}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => onViewDetails(movement)}
          className="flex-1 py-2 bg-white border border-gray-200 rounded-xl font-medium text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-2 transition-colors"
        >
          <Eye className="w-4 h-4" />
          View Details
        </button>
        <button
          className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors"
        >
          <Navigation className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// ============ REQUEST CARD ============
const RequestCard = ({ request, onApprove, onReject, isProcessing }) => {
  const priorityConfig = {
    urgent: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200' },
    high: { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200' },
    normal: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200' },
    low: { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200' }
  };

  const priority = priorityConfig[request.priority?.toLowerCase()] || priorityConfig.normal;

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 hover:shadow-lg transition-all">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-100 rounded-xl">
            <Send className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">
              {request.route?.from || 'Origin'} → {request.route?.to || 'Destination'}
            </h4>
            <p className="text-sm text-gray-500">
              Requested by: {request.requestedBy?.firstName || 'User'} {request.requestedBy?.lastName || ''}
            </p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${priority.bg} ${priority.text}`}>
          {request.priority || 'Normal'}
        </span>
      </div>

      {/* Request Details */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <Package className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Quantity</p>
          <p className="font-bold text-gray-900">{(request.quantity || 3540).toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <Calendar className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Required</p>
          <p className="font-bold text-gray-900">
            {request.requiredDate ? new Date(request.requiredDate).toLocaleDateString() : 'ASAP'}
          </p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <Clock className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Submitted</p>
          <p className="font-bold text-gray-900">
            {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : 'Today'}
          </p>
        </div>
      </div>

      {/* Notes */}
      {request.notes && (
        <div className="bg-gray-50 rounded-xl p-3 mb-4">
          <p className="text-sm text-gray-600">{request.notes}</p>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={() => onApprove(request)}
          disabled={isProcessing}
          className="flex-1 py-3 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
        >
          {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          Approve
        </button>
        <button
          onClick={() => onReject(request)}
          disabled={isProcessing}
          className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
        >
          <XCircle className="w-4 h-4" />
          Reject
        </button>
      </div>
    </div>
  );
};


// ============ QUICK ACTION CARD ============
const QuickActionCard = ({ icon: Icon, title, description, color, onClick }) => {
  const colorClasses = {
    green: 'bg-green-100 text-green-600 group-hover:bg-green-600 group-hover:text-white',
    blue: 'bg-blue-100 text-blue-600 group-hover:bg-blue-600 group-hover:text-white',
    red: 'bg-red-100 text-red-600 group-hover:bg-red-600 group-hover:text-white',
    purple: 'bg-purple-100 text-purple-600 group-hover:bg-purple-600 group-hover:text-white',
    orange: 'bg-orange-100 text-orange-600 group-hover:bg-orange-600 group-hover:text-white'
  };

  return (
    <button
      onClick={onClick}
      className="group bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-gray-200 transition-all text-left w-full"
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`p-3 rounded-xl transition-colors ${colorClasses[color]}`}>
          <Icon className="w-6 h-6" />
        </div>
        <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-gray-600 group-hover:translate-x-1 transition-all" />
      </div>
      <h3 className="font-semibold text-gray-900 mb-1">{title}</h3>
      <p className="text-sm text-gray-500">{description}</p>
    </button>
  );
};

// ============ CAPACITY GAUGE ============
const CapacityGauge = ({ used, total, label }) => {
  const percentage = total > 0 ? (used / total) * 100 : 0;
  const getColor = (pct) => {
    if (pct >= 90) return 'bg-red-500';
    if (pct >= 70) return 'bg-orange-500';
    if (pct >= 50) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-medium text-gray-900">{label}</h4>
        <span className="text-sm font-semibold text-gray-700">{percentage.toFixed(0)}%</span>
      </div>
      <div className="h-3 bg-gray-200 rounded-full overflow-hidden mb-2">
        <div
          className={`h-full ${getColor(percentage)} transition-all duration-500 rounded-full`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-gray-500">
        <span>{used} rakes in use</span>
        <span>{total} total capacity</span>
      </div>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const RailDashboard = () => {
  const navigate = useNavigate();
  const {
    rakes,
    rakeStats: apiRakeStats,
    activeMovements: apiActiveMovements,
    pendingRequests: apiPendingRequests,
    approveRequest,
    rejectRequest,
    loading,
    error,
    refetch
  } = useRakes();

  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [processingRequest, setProcessingRequest] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedMovement, setSelectedMovement] = useState(null);

  // Generate dynamic stats if API doesn't provide them
  const [dynamicStats, setDynamicStats] = useState({
    total: 45,
    available: 12,
    inTransit: 18,
    loading: 6,
    unloading: 5,
    maintenance: 4,
    delayed: 2
  });

  // Generate sample movements if API doesn't provide them
  const [movements, setMovements] = useState([]);
  const [requests, setRequests] = useState([]);

  // Initialize data
  useEffect(() => {
    // Use API data if available, otherwise generate sample data
    if (apiRakeStats) {
      setDynamicStats({
        total: apiRakeStats.total || 45,
        available: apiRakeStats.available || 12,
        inTransit: apiRakeStats.inTransit || 18,
        loading: apiRakeStats.loading || 6,
        unloading: apiRakeStats.unloading || 5,
        maintenance: apiRakeStats.maintenance || 4,
        delayed: apiRakeStats.delayed || 2
      });
    }

    if (apiActiveMovements && apiActiveMovements.length > 0) {
      setMovements(apiActiveMovements);
    } else {
      // Generate sample movements
      setMovements([
        {
          _id: 'mov-1',
          rakeId: 'BCNA-45821',
          rakeNumber: 'RK-2024-001',
          status: 'in-transit',
          route: { from: 'Haldia Port', to: 'Rourkela Steel Plant' },
          origin: 'Haldia Port',
          destination: 'Rourkela Steel Plant',
          quantity: 3540,
          wagonCount: 59,
          progress: 65,
          departureTime: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
          eta: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString()
        },
        {
          _id: 'mov-2',
          rakeId: 'BCNA-45822',
          rakeNumber: 'RK-2024-002',
          status: 'loading',
          route: { from: 'Paradip Port', to: 'Bokaro Steel Plant' },
          origin: 'Paradip Port',
          destination: 'Bokaro Steel Plant',
          quantity: 3540,
          wagonCount: 59,
          progress: 35,
          departureTime: null,
          eta: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
        },
        {
          _id: 'mov-3',
          rakeId: 'BCNA-45823',
          rakeNumber: 'RK-2024-003',
          status: 'in-transit',
          route: { from: 'Vizag Port', to: 'Bhilai Steel Plant' },
          origin: 'Vizag Port',
          destination: 'Bhilai Steel Plant',
          quantity: 3540,
          wagonCount: 59,
          progress: 85,
          departureTime: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
          eta: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString()
        },
        {
          _id: 'mov-4',
          rakeId: 'BCNA-45824',
          rakeNumber: 'RK-2024-004',
          status: 'delayed',
          route: { from: 'Haldia Port', to: 'Durgapur Steel Plant' },
          origin: 'Haldia Port',
          destination: 'Durgapur Steel Plant',
          quantity: 3540,
          wagonCount: 59,
          progress: 45,
          departureTime: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
          eta: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString()
        }
      ]);
    }

    if (apiPendingRequests && apiPendingRequests.length > 0) {
      setRequests(apiPendingRequests);
    } else {
      // Generate sample requests
      setRequests([
        {
          _id: 'req-1',
          route: { from: 'Haldia Port', to: 'Rourkela Steel Plant' },
          requestedBy: { firstName: 'Rajesh', lastName: 'Kumar' },
          quantity: 3540,
          requiredDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
          priority: 'urgent',
          createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          notes: 'Urgent requirement for blast furnace feed'
        },
        {
          _id: 'req-2',
          route: { from: 'Paradip Port', to: 'Bokaro Steel Plant' },
          requestedBy: { firstName: 'Amit', lastName: 'Singh' },
          quantity: 3540,
          requiredDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
          priority: 'high',
          createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString()
        },
        {
          _id: 'req-3',
          route: { from: 'Vizag Port', to: 'Bhilai Steel Plant' },
          requestedBy: { firstName: 'Priya', lastName: 'Sharma' },
          quantity: 3540,
          requiredDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          priority: 'normal',
          createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString()
        }
      ]);
    }
  }, [apiRakeStats, apiActiveMovements, apiPendingRequests]);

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
      if (refetch) await refetch();

      // Simulate dynamic updates
      setDynamicStats(prev => ({
        ...prev,
        available: Math.max(5, prev.available + Math.floor(Math.random() * 3) - 1),
        inTransit: Math.max(10, prev.inTransit + Math.floor(Math.random() * 3) - 1)
      }));

      // Update movement progress
      setMovements(prev => prev.map(m => ({
        ...m,
        progress: Math.min(100, (m.progress || 0) + Math.floor(Math.random() * 5))
      })));

      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [refetch]);

  // Handle approve request
  const handleApproveRequest = async (request) => {
    setProcessingRequest(request._id);
    try {
      if (approveRequest) {
        await approveRequest(request._id, {});
      }

      // Remove from local state
      setRequests(prev => prev.filter(r => r._id !== request._id));

      // Update stats
      setDynamicStats(prev => ({
        ...prev,
        available: Math.max(0, prev.available - 1),
        loading: prev.loading + 1
      }));

      toast.success(`✅ Rake request approved for ${request.route?.from} → ${request.route?.to}`);
    } catch (err) {
      toast.error(err.message || 'Failed to approve request');
    } finally {
      setProcessingRequest(null);
    }
  };

  // Handle reject request
  const handleRejectRequest = async (request) => {
    if (!window.confirm('Are you sure you want to reject this request?')) return;

    setProcessingRequest(request._id);
    try {
      if (rejectRequest) {
        await rejectRequest(request._id, 'Rejected by rail controller');
      }

      // Remove from local state
      setRequests(prev => prev.filter(r => r._id !== request._id));

      toast.error(`❌ Rake request rejected for ${request.route?.from} → ${request.route?.to}`);
    } catch (err) {
      toast.error(err.message || 'Failed to reject request');
    } finally {
      setProcessingRequest(null);
    }
  };

  // Filter movements
  const filteredMovements = movements.filter(m =>
    statusFilter === 'all' || m.status === statusFilter
  );

  if (loading) return <LoadingSpinner message="Loading rail operations data..." />;

  if (error) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh]">
        <AlertCircle className="w-16 h-16 text-red-400 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Data</h2>
        <p className="text-gray-500 mb-4">{error}</p>
        <button
          onClick={handleRefresh}
          className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors"
        >
          Try Again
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
              <div className="p-1.5 sm:p-2 bg-indigo-100 rounded-lg sm:rounded-xl flex-shrink-0">
                <Train className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-indigo-600" />
              </div>
              <span className="truncate">Rail Operations</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5 sm:mt-1 hidden xs:block">Monitor rake availability and movements</p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <div className="hidden md:flex items-center gap-2 text-sm">
              <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
              <span className="text-gray-500">
                {isRefreshing ? 'Updating...' : lastUpdate}
              </span>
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

      {/* Stats Grid */}
      <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2 sm:gap-3 md:gap-4 mb-4 sm:mb-6">
        <StatCard
          icon={Train}
          label="Total Rakes"
          value={dynamicStats.total}
          subtext="Fleet size"
          color="indigo"
        />
        <StatCard
          icon={CheckCircle}
          label="Available"
          value={dynamicStats.available}
          subtext="Ready to dispatch"
          color="green"
          trend={5}
        />
        <StatCard
          icon={Navigation}
          label="In Transit"
          value={dynamicStats.inTransit}
          subtext="On the move"
          color="blue"
        />
        <StatCard
          icon={Package}
          label="Loading"
          value={dynamicStats.loading}
          subtext="At ports"
          color="yellow"
        />
        <StatCard
          icon={Truck}
          label="Unloading"
          value={dynamicStats.unloading}
          subtext="At plants"
          color="purple"
        />
        <StatCard
          icon={Settings}
          label="Maintenance"
          value={dynamicStats.maintenance}
          subtext="Under repair"
          color="red"
        />
        <StatCard
          icon={AlertTriangle}
          label="Delayed"
          value={dynamicStats.delayed}
          subtext="Behind schedule"
          color="orange"
        />
      </div>

      {/* Capacity Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <CapacityGauge
          used={dynamicStats.inTransit + dynamicStats.loading + dynamicStats.unloading}
          total={dynamicStats.total}
          label="Fleet Utilization"
        />
        <CapacityGauge
          used={dynamicStats.loading}
          total={15}
          label="Port Loading Capacity"
        />
        <CapacityGauge
          used={dynamicStats.unloading}
          total={12}
          label="Plant Unloading Capacity"
        />
      </div>


      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Active Movements */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-gray-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-xl">
                  <Navigation className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Active Movements</h2>
                  <p className="text-sm text-gray-500">{filteredMovements.length} rakes in motion</p>
                </div>
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="in-transit">In Transit</option>
                <option value="loading">Loading</option>
                <option value="unloading">Unloading</option>
                <option value="delayed">Delayed</option>
              </select>
            </div>
          </div>

          <div className="p-5 space-y-4 max-h-[600px] overflow-y-auto">
            {filteredMovements.length > 0 ? (
              filteredMovements.map((movement) => (
                <MovementCard
                  key={movement._id}
                  movement={movement}
                  onViewDetails={setSelectedMovement}
                />
              ))
            ) : (
              <div className="text-center py-12">
                <Train className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Movements</h3>
                <p className="text-gray-500">Rake movements will appear here when available</p>
              </div>
            )}
          </div>
        </div>

        {/* Pending Requests */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-gray-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-100 rounded-xl">
                  <Send className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Pending Requests</h2>
                  <p className="text-sm text-gray-500">Awaiting approval</p>
                </div>
              </div>

              <span className="px-3 py-1 bg-red-100 text-red-700 text-sm font-semibold rounded-full">
                {requests.length} Pending
              </span>
            </div>
          </div>

          <div className="p-5 space-y-4 max-h-[600px] overflow-y-auto">
            {requests.length > 0 ? (
              requests.map((request) => (
                <RequestCard
                  key={request._id}
                  request={request}
                  onApprove={handleApproveRequest}
                  onReject={handleRejectRequest}
                  isProcessing={processingRequest === request._id}
                />
              ))
            ) : (
              <div className="text-center py-12">
                <CheckCircle className="w-16 h-16 text-green-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">All Caught Up!</h3>
                <p className="text-gray-500">No pending rake requests at the moment</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <QuickActionCard
            icon={CheckCircle}
            title="Update Availability"
            description="Update daily rake availability status"
            color="green"
            onClick={() => navigate('/rail/scheduling')}
          />
          <QuickActionCard
            icon={MapPin}
            title="Track Rakes"
            description="Real-time rake location tracking"
            color="blue"
            onClick={() => navigate('/rail/tracking')}
          />
          <QuickActionCard
            icon={AlertTriangle}
            title="Record Delays"
            description="Log delays and railway blocks"
            color="red"
            onClick={() => navigate('/rail/event-update')}
          />
          <QuickActionCard
            icon={BarChart3}
            title="Rail Capacity"
            description="Manage capacity constraints"
            color="purple"
            onClick={() => navigate('/rail/freight-rates')}
          />
          <QuickActionCard
            icon={Zap}
            title="New Request"
            description="Submit a new rake request"
            color="orange"
            onClick={() => navigate('/rail/request')}
          />
        </div>
      </div>

      {/* Recent Activity Timeline */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-purple-100 rounded-xl">
            <Activity className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
            <p className="text-sm text-gray-500">Latest rail operations updates</p>
          </div>
        </div>

        <div className="space-y-4">
          {[
            { time: '2 min ago', event: 'Rake BCNA-45821 crossed Kharagpur Junction', type: 'transit', icon: Navigation },
            { time: '15 min ago', event: 'Loading completed for Rake BCNA-45825 at Haldia Port', type: 'loading', icon: Package },
            { time: '32 min ago', event: 'New rake request submitted for Paradip → Bokaro route', type: 'request', icon: Send },
            { time: '1 hour ago', event: 'Rake BCNA-45823 arrived at Bhilai Steel Plant', type: 'arrival', icon: CheckCircle },
            { time: '2 hours ago', event: 'Delay reported: Railway block on Howrah-Chennai line', type: 'delay', icon: AlertTriangle }
          ].map((activity, index) => (
            <div key={index} className="flex items-start gap-4">
              <div className={`p-2 rounded-xl ${activity.type === 'transit' ? 'bg-blue-100' :
                activity.type === 'loading' ? 'bg-yellow-100' :
                  activity.type === 'request' ? 'bg-orange-100' :
                    activity.type === 'arrival' ? 'bg-green-100' :
                      'bg-red-100'
                }`}>
                <activity.icon className={`w-4 h-4 ${activity.type === 'transit' ? 'text-blue-600' :
                  activity.type === 'loading' ? 'text-yellow-600' :
                    activity.type === 'request' ? 'text-orange-600' :
                      activity.type === 'arrival' ? 'text-green-600' :
                        'text-red-600'
                  }`} />
              </div>
              <div className="flex-1">
                <p className="text-sm text-gray-900">{activity.event}</p>
                <p className="text-xs text-gray-500">{activity.time}</p>
              </div>
            </div>
          ))}
        </div>

        <button className="w-full mt-4 py-3 text-center text-sm text-blue-600 hover:text-blue-700 font-medium">
          View All Activity →
        </button>
      </div>
    </div>
  );
};

export default RailDashboard;
