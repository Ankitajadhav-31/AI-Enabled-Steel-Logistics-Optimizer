/**
 * Operations Dashboard - Enhanced Real-time Version
 * Real-time updates for rakes, vessels, and field operations
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Train, Ship, AlertTriangle, Clock, RefreshCw, MapPin, Activity,
  CheckCircle, XCircle, FileText, Camera, Bell, TrendingUp, Zap,
  ArrowRight, Eye, Edit3, Package, Timer, Truck, Navigation
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useOperations } from '../../hooks/useOperations';
import { useRakes } from '../../hooks/useRakes';
import LoadingSpinner from '../../components/LoadingSpinner';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 15000;

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subtext, color = 'blue', trend, onClick }) => {
  const colorMap = {
    blue: { bg: 'bg-blue-100', text: 'text-blue-600', gradient: 'from-blue-500 to-blue-600' },
    green: { bg: 'bg-green-100', text: 'text-green-600', gradient: 'from-green-500 to-green-600' },
    yellow: { bg: 'bg-yellow-100', text: 'text-yellow-600', gradient: 'from-yellow-500 to-yellow-600' },
    orange: { bg: 'bg-orange-100', text: 'text-orange-600', gradient: 'from-orange-500 to-orange-600' },
    red: { bg: 'bg-red-100', text: 'text-red-600', gradient: 'from-red-500 to-red-600' },
    purple: { bg: 'bg-purple-100', text: 'text-purple-600', gradient: 'from-purple-500 to-purple-600' },
    indigo: { bg: 'bg-indigo-100', text: 'text-indigo-600', gradient: 'from-indigo-500 to-indigo-600' }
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
            <TrendingUp className={`w-3 h-3 sm:w-4 sm:h-4 ${trend < 0 ? 'rotate-180' : ''}`} />
            <span className="hidden xs:inline">{Math.abs(trend)}%</span>
          </div>
        )}
      </div>
      <div className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 mb-0.5 sm:mb-1">{value}</div>
      <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">{label}</p>
      {subtext && <p className="text-xs text-gray-400 mt-0.5 sm:mt-1 truncate hidden xs:block">{subtext}</p>}
    </div>
  );
};

// ============ ACTIVITY CARD ============
const ActivityCard = ({ activity, onAction }) => {
  const statusConfig = {
    success: { bg: 'bg-green-50', border: 'border-green-200', icon: CheckCircle, iconColor: 'text-green-600' },
    warning: { bg: 'bg-yellow-50', border: 'border-yellow-200', icon: AlertTriangle, iconColor: 'text-yellow-600' },
    error: { bg: 'bg-red-50', border: 'border-red-200', icon: XCircle, iconColor: 'text-red-600' },
    info: { bg: 'bg-blue-50', border: 'border-blue-200', icon: Activity, iconColor: 'text-blue-600' }
  };

  const config = statusConfig[activity.status] || statusConfig.info;
  const StatusIcon = config.icon;

  return (
    <div className={`${config.bg} rounded-xl p-4 border ${config.border} hover:shadow-md transition-all`}>
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg bg-white ${config.border}`}>
          <StatusIcon className={`w-5 h-5 ${config.iconColor}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <h4 className="font-semibold text-gray-900 truncate">{activity.item}</h4>
            <span className="text-xs text-gray-500 whitespace-nowrap ml-2">{activity.time}</span>
          </div>
          <p className="text-sm text-gray-600">{activity.action}</p>
          {activity.location && (
            <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {activity.location}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};


// ============ PENDING UPDATE CARD ============
const PendingUpdateCard = ({ item, onUpdate, isProcessing }) => {
  const typeConfig = {
    rake: { icon: Train, color: 'blue', bg: 'bg-blue-50' },
    vessel: { icon: Ship, color: 'green', bg: 'bg-green-50' },
    exception: { icon: AlertTriangle, color: 'red', bg: 'bg-red-50' }
  };

  const config = typeConfig[item.type] || typeConfig.rake;
  const TypeIcon = config.icon;

  return (
    <div className={`${config.bg} rounded-2xl p-5 border border-gray-200 hover:shadow-lg transition-all`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl bg-white shadow-sm`}>
            <TypeIcon className={`w-5 h-5 text-${config.color}-600`} />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">{item.item}</h4>
            <p className="text-sm text-gray-500">{item.type?.charAt(0).toUpperCase() + item.type?.slice(1)}</p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-700`}>
          Pending
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-white rounded-xl p-3">
          <p className="text-xs text-gray-500 mb-1">Current Status</p>
          <p className="font-semibold text-gray-900">{item.status}</p>
        </div>
        <div className="bg-white rounded-xl p-3">
          <p className="text-xs text-gray-500 mb-1">Last Update</p>
          <p className="font-semibold text-gray-900">{item.lastUpdate}</p>
        </div>
      </div>

      <button
        onClick={() => onUpdate(item)}
        disabled={isProcessing}
        className="w-full py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
      >
        {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Edit3 className="w-4 h-4" />}
        {item.action}
      </button>
    </div>
  );
};

// ============ LIVE TRACKING CARD ============
const LiveTrackingCard = ({ rake }) => {
  const statusColors = {
    'in-transit': 'bg-blue-500',
    'loading': 'bg-yellow-500',
    'unloading': 'bg-purple-500',
    'arrived': 'bg-green-500'
  };

  return (
    <div className="bg-white rounded-xl p-4 border border-gray-200 hover:shadow-md transition-all">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${statusColors[rake.status] || 'bg-gray-400'} animate-pulse`} />
          <span className="font-bold text-gray-900">{rake.rakeId || rake.rakeNumber}</span>
        </div>
        <span className="text-xs text-gray-500">{rake.status?.replace('-', ' ')}</span>
      </div>
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <MapPin className="w-4 h-4 text-gray-400" />
        <span className="truncate">{rake.currentLocation?.name || rake.currentLocation || 'En Route'}</span>
      </div>
      <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
        <span>{rake.route?.origin || rake.origin} → {rake.route?.destination || rake.destination}</span>
        <span>{(rake.cargo?.quantity || rake.quantity || 0).toLocaleString()} MT</span>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const OperationsDashboard = () => {
  const navigate = useNavigate();
  const { stats, recentActivities, pendingUpdates, submitStatusUpdate, loading, error, refetch } = useOperations();
  const { rakes, refetch: refetchRakes } = useRakes();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [processingItem, setProcessingItem] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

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
      await Promise.all([refetch?.(), refetchRakes?.()]);
      setLastUpdate(new Date());
      if (!silent) toast.success('Data refreshed');
    } catch (err) {
      if (!silent) toast.error('Failed to refresh');
    } finally {
      setIsRefreshing(false);
    }
  }, [refetch, refetchRakes]);

  // Calculate dynamic stats
  const dynamicStats = useMemo(() => {
    const inTransit = rakes?.filter(r => r.status === 'in-transit').length || stats?.rakesInTransit || 0;
    const loading = rakes?.filter(r => r.status === 'loading').length || 0;
    const unloading = rakes?.filter(r => r.status === 'unloading').length || 0;
    const arrived = rakes?.filter(r => r.status === 'arrived').length || 0;

    return {
      rakesInTransit: inTransit,
      rakesLoading: loading,
      rakesUnloading: unloading,
      rakesArrived: arrived,
      vesselsDischarging: stats?.vesselsDischarging || 0,
      pendingUpdates: pendingUpdates?.length || stats?.pendingUpdates || 0,
      exceptionsToday: stats?.exceptionsToday || 0,
      totalRakes: rakes?.length || 0
    };
  }, [rakes, stats, pendingUpdates]);

  // Get active rakes for live tracking
  const activeRakes = useMemo(() => {
    if (!rakes) return [];
    return rakes
      .filter(r => ['in-transit', 'loading', 'unloading', 'arrived'].includes(r.status))
      .slice(0, 6);
  }, [rakes]);

  // Generate sample activities if none exist
  const activities = useMemo(() => {
    if (recentActivities?.length > 0) return recentActivities;

    // Sample activities
    return [
      { id: 1, item: 'BCNA-45821', action: 'Departed from Haldia Port', status: 'success', time: '10 min ago', location: 'Haldia' },
      { id: 2, item: 'MV Ocean Star', action: 'Discharge completed - 45,000 MT', status: 'success', time: '25 min ago', location: 'Paradip' },
      { id: 3, item: 'BCNA-45819', action: 'Delayed due to track maintenance', status: 'warning', time: '1 hour ago', location: 'Kharagpur' },
      { id: 4, item: 'BCNA-45820', action: 'Arrived at RSP plant', status: 'info', time: '2 hours ago', location: 'Rourkela' }
    ];
  }, [recentActivities]);

  // Generate sample pending updates if none exist
  const updates = useMemo(() => {
    if (pendingUpdates?.length > 0) return pendingUpdates;

    return [
      { id: 1, item: 'BCNA-45822', type: 'rake', status: 'In Transit', lastUpdate: '2 hours ago', action: 'Update Location' },
      { id: 2, item: 'MV Pacific', type: 'vessel', status: 'Discharging', lastUpdate: '30 min ago', action: 'Update Progress' },
      { id: 3, item: 'Track Block #127', type: 'exception', status: 'Active', lastUpdate: '1 hour ago', action: 'Update Status' }
    ];
  }, [pendingUpdates]);

  // Handle pending update
  const handlePendingUpdate = async (item) => {
    setProcessingItem(item.id);
    try {
      if (submitStatusUpdate) {
        await submitStatusUpdate({
          type: item.type,
          itemId: item.id,
          updateType: 'status',
          newValue: 'updated',
          notes: item.action
        });
      }
      toast.success(`${item.action} completed for ${item.item}`);
      handleRefresh(true);
    } catch (err) {
      toast.error(err.message || 'Failed to submit update');
    } finally {
      setProcessingItem(null);
    }
  };

  // Loading state
  if (loading) {
    return <LoadingSpinner message="Loading operations data..." />;
  }

  // Error state
  if (error) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh]">
        <AlertTriangle className="w-16 h-16 text-red-400 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Data</h2>
        <p className="text-gray-500 mb-4">{error}</p>
        <button onClick={() => handleRefresh()} className="px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700">
          Try Again
        </button>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'tracking', label: 'Live Tracking', icon: Navigation },
    { id: 'pending', label: 'Pending Updates', icon: Clock, count: dynamicStats.pendingUpdates }
  ];

  return (
    <div className="p-3 sm:p-4 md:p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:gap-4 mb-4 sm:mb-6">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-gradient-to-br from-orange-500 to-red-600 rounded-lg sm:rounded-xl flex-shrink-0">
                <Zap className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white" />
              </div>
              <span className="truncate">Field Operations</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5 sm:mt-1 hidden xs:block">Real-time updates for rakes and vessels</p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <div className="hidden md:flex items-center gap-2 text-sm bg-white px-3 py-2 rounded-lg border border-gray-200">
              <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
              <span className="text-gray-600">{lastUpdate.toLocaleTimeString()}</span>
            </div>

            <label className="hidden sm:flex items-center gap-2 text-sm text-gray-600 bg-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-gray-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded border-gray-300 text-indigo-600"
              />
              <span className="hidden md:inline">Auto</span>
            </label>

            <button
              onClick={() => handleRefresh()}
              disabled={isRefreshing}
              className="p-1.5 sm:p-2 md:p-2.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 sm:w-5 sm:h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4 mb-4 sm:mb-6">
        <StatCard
          icon={Train}
          label="Rakes In Transit"
          value={dynamicStats.rakesInTransit}
          subtext={`${dynamicStats.totalRakes} total active`}
          color="blue"
        />
        <StatCard
          icon={Ship}
          label="Vessels Discharging"
          value={dynamicStats.vesselsDischarging}
          color="green"
        />
        <StatCard
          icon={Clock}
          label="Pending Updates"
          value={dynamicStats.pendingUpdates}
          color="orange"
          onClick={() => setActiveTab('pending')}
        />
        <StatCard
          icon={AlertTriangle}
          label="Exceptions Today"
          value={dynamicStats.exceptionsToday}
          color="red"
        />
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 mb-6">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${activeTab === tab.id
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
              : 'bg-white text-gray-700 border border-gray-200 hover:border-indigo-300'
              }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
            {tab.count > 0 && (
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${activeTab === tab.id ? 'bg-white/20' : 'bg-orange-100 text-orange-700'
                }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Recent Activities */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-xl">
                    <Activity className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">Recent Activities</h2>
                    <p className="text-sm text-gray-500">{activities.length} activities</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="p-5 space-y-3 max-h-[400px] overflow-y-auto">
              {activities.length === 0 ? (
                <div className="text-center py-8">
                  <Activity className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                  <p className="text-gray-500">No recent activities</p>
                </div>
              ) : (
                activities.map(activity => (
                  <ActivityCard key={activity.id} activity={activity} />
                ))
              )}
            </div>
          </div>

          {/* Quick Stats */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-xl">
                  <TrendingUp className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Operations Summary</h2>
                  <p className="text-sm text-gray-500">Current status breakdown</p>
                </div>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Train className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-blue-700">Rakes Loading</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{dynamicStats.rakesLoading}</p>
                </div>
                <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl p-4 border border-purple-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Package className="w-4 h-4 text-purple-600" />
                    <span className="text-sm font-medium text-purple-700">Rakes Unloading</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{dynamicStats.rakesUnloading}</p>
                </div>
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-4 border border-green-100">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span className="text-sm font-medium text-green-700">Rakes Arrived</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{dynamicStats.rakesArrived}</p>
                </div>
                <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Timer className="w-4 h-4 text-orange-600" />
                    <span className="text-sm font-medium text-orange-700">Pending Actions</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-900">{dynamicStats.pendingUpdates}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'tracking' && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mb-6">
          <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-xl">
                  <Navigation className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Live Rake Tracking</h2>
                  <p className="text-sm text-gray-500">{activeRakes.length} active rakes</p>
                </div>
              </div>
              <button
                onClick={() => navigate('/operations/rake-tracking')}
                className="px-4 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 rounded-lg flex items-center gap-1"
              >
                View All <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="p-5">
            {activeRakes.length === 0 ? (
              <div className="text-center py-12">
                <Train className="w-16 h-16 text-gray-200 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Rakes</h3>
                <p className="text-gray-500">No rakes are currently in transit</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeRakes.map(rake => (
                  <LiveTrackingCard key={rake._id} rake={rake} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'pending' && (
        <div className="mb-6">
          {updates.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
              <CheckCircle className="w-16 h-16 text-green-200 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">All Caught Up!</h3>
              <p className="text-gray-500">No pending updates at this time</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {updates.map(item => (
                <PendingUpdateCard
                  key={item.id}
                  item={item}
                  onUpdate={handlePendingUpdate}
                  isProcessing={processingItem === item.id}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button
          onClick={() => navigate('/operations/rake-status')}
          className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-blue-200 transition-all text-left group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-blue-100 rounded-xl group-hover:bg-blue-600 transition-colors">
              <Edit3 className="w-6 h-6 text-blue-600 group-hover:text-white transition-colors" />
            </div>
            <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-blue-500 transition-colors" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Update Rake Status</h3>
          <p className="text-sm text-gray-500">Mark loaded, departed, arrived</p>
        </button>

        <button
          onClick={() => navigate('/operations/documentation-upload')}
          className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-green-200 transition-all text-left group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-green-100 rounded-xl group-hover:bg-green-600 transition-colors">
              <Camera className="w-6 h-6 text-green-600 group-hover:text-white transition-colors" />
            </div>
            <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-green-500 transition-colors" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Upload Documents</h3>
          <p className="text-sm text-gray-500">Photos, weighment slips</p>
        </button>

        <button
          onClick={() => navigate('/operations/incident-reporting')}
          className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-red-200 transition-all text-left group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-red-100 rounded-xl group-hover:bg-red-600 transition-colors">
              <AlertTriangle className="w-6 h-6 text-red-600 group-hover:text-white transition-colors" />
            </div>
            <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-red-500 transition-colors" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Report Exception</h3>
          <p className="text-sm text-gray-500">Weather, blockage, issues</p>
        </button>

        <button
          onClick={() => navigate('/operations/rake-tracking')}
          className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-purple-200 transition-all text-left group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-purple-100 rounded-xl group-hover:bg-purple-600 transition-colors">
              <MapPin className="w-6 h-6 text-purple-600 group-hover:text-white transition-colors" />
            </div>
            <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-purple-500 transition-colors" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-1">Track Location</h3>
          <p className="text-sm text-gray-500">Real-time GPS tracking</p>
        </button>
      </div>
    </div>
  );
};

export default OperationsDashboard;
