/**
 * Port Management - Enhanced Version
 * Comprehensive port management with advanced features
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Anchor, Plus, Edit2, Trash2, Train, TrendingUp, AlertTriangle, Ship,
  Search, RefreshCw, MapPin, Clock, DollarSign, Package, BarChart3,
  Eye, MoreVertical, X, CheckCircle, XCircle, Filter, Download,
  Waves, Navigation, Settings, Activity, ChevronDown, Globe, Gauge
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend
} from 'recharts';
import { usePorts } from '../../hooks/usePorts';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'];

const CONGESTION_CONFIG = {
  low: { label: 'Low', color: 'bg-green-100 text-green-700 border-green-200', threshold: 40 },
  medium: { label: 'Medium', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', threshold: 70 },
  high: { label: 'High', color: 'bg-red-100 text-red-700 border-red-200', threshold: 100 }
};

// ============ UTILITY FUNCTIONS ============
const formatNumber = (value) => {
  // Handle objects - extract numeric value
  if (typeof value === 'object' && value !== null) {
    value = value.value || value.amount || value.total || 0;
  }
  const num = Number(value) || 0;
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toLocaleString('en-IN');
};

const formatCurrency = (value) => {
  // Handle objects - extract numeric value
  if (typeof value === 'object' && value !== null) {
    value = value.value || value.amount || value.total || 0;
  }
  const num = Number(value) || 0;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`;
  return `₹${num.toLocaleString('en-IN')}`;
};

const getCongestionLevel = (congestion) => {
  if (congestion <= CONGESTION_CONFIG.low.threshold) return CONGESTION_CONFIG.low;
  if (congestion <= CONGESTION_CONFIG.medium.threshold) return CONGESTION_CONFIG.medium;
  return CONGESTION_CONFIG.high;
};


// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subValue, color, trend }) => (
  <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
    <div className="flex items-center justify-between mb-3">
      <div className={`p-2.5 rounded-lg ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      {trend && (
        <span className={`text-xs font-medium ${trend > 0 ? 'text-green-600' : 'text-red-600'}`}>
          {trend > 0 ? '+' : ''}{trend}%
        </span>
      )}
    </div>
    <p className="text-2xl font-bold text-gray-900">{value}</p>
    <p className="text-sm text-gray-500">{label}</p>
    {subValue && <p className="text-xs text-gray-400 mt-1">{subValue}</p>}
  </div>
);

// ============ PORT CARD ============
const PortCard = ({ port, onEdit, onDelete, onViewDetails }) => {
  const congestion = getCongestionLevel(port.congestion || 0);
  const [showMenu, setShowMenu] = useState(false);

  return (
    <div className={`bg-white rounded-2xl border ${port.specialNote ? 'border-orange-300' : 'border-gray-200'} overflow-hidden hover:shadow-lg transition-all`}>
      {/* Header */}
      <div className={`p-5 ${port.specialNote ? 'bg-gradient-to-r from-orange-50 to-amber-50' : 'bg-gradient-to-r from-blue-50 to-indigo-50'}`}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-xl ${port.specialNote ? 'bg-orange-500' : 'bg-blue-500'} shadow-lg`}>
              <Anchor className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-gray-900">{port.name}</h3>
              <p className="text-sm text-gray-600 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {typeof port.location === 'string' ? port.location : port.location?.state || 'East Coast'} • {port.code}
              </p>
            </div>
          </div>
          <div className="relative">
            <button onClick={() => setShowMenu(!showMenu)} className="p-2 hover:bg-white/50 rounded-lg">
              <MoreVertical className="w-5 h-5 text-gray-600" />
            </button>
            {showMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-20">
                  <button onClick={() => { onViewDetails(port); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                    <Eye className="w-4 h-4" /> View Details
                  </button>
                  <button onClick={() => { onEdit(port); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                    <Edit2 className="w-4 h-4" /> Edit Port
                  </button>
                  <hr className="my-1" />
                  <button onClick={() => { onDelete(port); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2">
                    <Trash2 className="w-4 h-4" /> Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Status Badges */}
        <div className="flex items-center gap-2 mt-3">
          <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${congestion.color}`}>
            {port.congestion || 0}% Congestion
          </span>
          <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
            port.railConnectivity === 'Excellent' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
          }`}>
            {port.railConnectivity || 'Good'} Rail
          </span>
        </div>
      </div>

      {/* Alert */}
      {port.specialNote && (
        <div className="px-5 py-3 bg-orange-100 border-b border-orange-200">
          <p className="text-xs font-medium text-orange-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            {port.specialNote}
          </p>
        </div>
      )}

      {/* Stats Grid */}
      <div className="p-5">
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="p-3 bg-gray-50 rounded-xl">
            <p className="text-xs text-gray-500 mb-1">Capacity</p>
            <p className="text-lg font-bold text-gray-900">{formatNumber(port.capacity)} MT</p>
          </div>
          <div className="p-3 bg-gray-50 rounded-xl">
            <p className="text-xs text-gray-500 mb-1">Discharge Rate</p>
            <p className="text-lg font-bold text-gray-900">{formatNumber(port.dischargingRate)}/day</p>
          </div>
          <div className="p-3 bg-gray-50 rounded-xl">
            <p className="text-xs text-gray-500 mb-1">Berths (C/L)</p>
            <p className="text-lg font-bold text-gray-900">{port.coalBerths || 0} / {port.limestoneBerths || 0}</p>
          </div>
          <div className="p-3 bg-gray-50 rounded-xl">
            <p className="text-xs text-gray-500 mb-1">Avg Wait</p>
            <p className="text-lg font-bold text-gray-900">{port.avgWaitTime || 0}h</p>
          </div>
        </div>

        {/* Live Status */}
        <div className="flex items-center justify-between py-3 border-t border-gray-100">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Ship className="w-4 h-4 text-blue-500" />
              <span className="text-sm font-medium">{port.currentVessels || port.currentStatus?.vesselsAtPort || 0}</span>
              <span className="text-xs text-gray-500">vessels</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Train className="w-4 h-4 text-purple-500" />
              <span className="text-sm font-medium">{port.currentStatus?.railRakesAvailable || port.railRakesAvailable || 0}</span>
              <span className="text-xs text-gray-500">rakes</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-500">Port Charges</p>
            <p className="text-sm font-bold text-gray-900">{formatCurrency(port.portCharges)}/MT</p>
          </div>
        </div>

        {/* Distance to Plants */}
        {port.distances && Object.keys(port.distances).length > 0 && (
          <div className="pt-3 border-t border-gray-100">
            <p className="text-xs font-medium text-gray-500 mb-2">Distance to Plants (km)</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(port.distances).slice(0, 4).map(([plant, distance]) => (
                <span key={plant} className="px-2 py-1 bg-gray-100 rounded-lg text-xs">
                  <span className="text-gray-500 capitalize">{plant.slice(0, 3)}:</span>
                  <span className="font-medium ml-1">{distance}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


// ============ PORT DETAIL MODAL ============
const PortDetailModal = ({ port, onClose, onEdit }) => {
  const congestion = getCongestionLevel(port.congestion || 0);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-blue-500 to-indigo-600 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-white/20 rounded-xl">
                <Anchor className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">{port.name}</h2>
                <p className="text-white/80">{port.code} • {typeof port.location === 'string' ? port.location : port.location?.state || 'East Coast India'}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {/* Status Row */}
          <div className="flex items-center gap-3 mb-6">
            <span className={`px-3 py-1.5 rounded-full text-sm font-medium border ${congestion.color}`}>
              {port.congestion || 0}% Congestion
            </span>
            <span className={`px-3 py-1.5 rounded-full text-sm font-medium ${
              port.railConnectivity === 'Excellent' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
            }`}>
              {port.railConnectivity || 'Good'} Rail Connectivity
            </span>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="p-4 bg-blue-50 rounded-xl text-center">
              <Package className="w-6 h-6 text-blue-500 mx-auto mb-2" />
              <p className="text-xl font-bold text-gray-900">{formatNumber(port.capacity)}</p>
              <p className="text-xs text-gray-500">MT Capacity</p>
            </div>
            <div className="p-4 bg-green-50 rounded-xl text-center">
              <TrendingUp className="w-6 h-6 text-green-500 mx-auto mb-2" />
              <p className="text-xl font-bold text-gray-900">{formatNumber(port.dischargingRate)}</p>
              <p className="text-xs text-gray-500">MT/day Rate</p>
            </div>
            <div className="p-4 bg-orange-50 rounded-xl text-center">
              <Clock className="w-6 h-6 text-orange-500 mx-auto mb-2" />
              <p className="text-xl font-bold text-gray-900">{port.avgWaitTime || 0}h</p>
              <p className="text-xs text-gray-500">Avg Wait Time</p>
            </div>
            <div className="p-4 bg-purple-50 rounded-xl text-center">
              <DollarSign className="w-6 h-6 text-purple-500 mx-auto mb-2" />
              <p className="text-xl font-bold text-gray-900">{formatCurrency(port.portCharges)}</p>
              <p className="text-xs text-gray-500">Per MT</p>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="p-4 bg-gray-50 rounded-xl">
              <h4 className="font-medium text-gray-900 mb-3">Berth Information</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Coal Berths</span><span className="font-medium">{port.coalBerths || 0}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Limestone Berths</span><span className="font-medium">{port.limestoneBerths || 0}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Current Vessels</span><span className="font-medium">{port.currentVessels || 0}</span></div>
              </div>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <h4 className="font-medium text-gray-900 mb-3">Cost Information</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Port Charges</span><span className="font-medium">{formatCurrency(port.portCharges)}/MT</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Demurrage Rate</span><span className="font-medium text-red-600">{formatCurrency(port.demurrageRate)}/day</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Rail Rakes</span><span className="font-medium">{port.currentStatus?.railRakesAvailable || port.railRakesAvailable || 0}</span></div>
              </div>
            </div>
          </div>

          {/* Distance to Plants */}
          {port.distances && Object.keys(port.distances).length > 0 && (
            <div className="p-4 bg-gray-50 rounded-xl">
              <h4 className="font-medium text-gray-900 mb-3">Distance to Steel Plants (km)</h4>
              <div className="grid grid-cols-5 gap-3">
                {Object.entries(port.distances).map(([plant, distance]) => (
                  <div key={plant} className="text-center p-2 bg-white rounded-lg">
                    <p className="text-xs text-gray-500 capitalize">{plant}</p>
                    <p className="text-lg font-bold text-gray-900">{distance}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 border-t flex justify-between">
          <button onClick={onClose} className="px-5 py-2 text-gray-700 hover:bg-gray-200 rounded-xl font-medium">
            Close
          </button>
          <button onClick={() => { onEdit(port); onClose(); }} className="px-5 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-medium flex items-center gap-2">
            <Edit2 className="w-4 h-4" /> Edit Port
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const PortManagement = () => {
  const { ports, loading, error, createPort, updatePort, deletePort, fetchPorts } = usePorts();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCongestion, setFilterCongestion] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [viewMode, setViewMode] = useState('cards');
  const [selectedPort, setSelectedPort] = useState(null);
  const [viewPort, setViewPort] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Refresh handler
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchPorts();
    setRefreshing(false);
    toast.success('Ports refreshed');
  }, [fetchPorts]);

  // Filter and sort ports
  const filteredPorts = useMemo(() => {
    let result = Array.isArray(ports) ? [...ports] : [];

    // Search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(p =>
        p.name?.toLowerCase().includes(term) ||
        p.code?.toLowerCase().includes(term) ||
        (typeof p.location === 'string' ? p.location : p.location?.state || '').toLowerCase().includes(term)
      );
    }

    // Congestion filter
    if (filterCongestion !== 'all') {
      result = result.filter(p => {
        const cong = p.congestion || 0;
        if (filterCongestion === 'low') return cong <= 40;
        if (filterCongestion === 'medium') return cong > 40 && cong <= 70;
        if (filterCongestion === 'high') return cong > 70;
        return true;
      });
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'capacity') return (b.capacity || 0) - (a.capacity || 0);
      if (sortBy === 'congestion') return (b.congestion || 0) - (a.congestion || 0);
      if (sortBy === 'waitTime') return (b.avgWaitTime || 0) - (a.avgWaitTime || 0);
      return 0;
    });

    return result;
  }, [ports, searchTerm, filterCongestion, sortBy]);

  // Stats
  const stats = useMemo(() => {
    const portList = Array.isArray(ports) ? ports : [];
    
    // Helper to extract numeric value from potentially object fields
    const getNumericValue = (val) => {
      if (typeof val === 'object' && val !== null) {
        return Number(val.value || val.amount || val.total || 0);
      }
      return Number(val) || 0;
    };
    
    return {
      total: portList.length,
      totalVessels: portList.reduce((sum, p) => sum + getNumericValue(p.currentVessels || p.currentStatus?.vesselsAtPort), 0),
      avgWaitTime: portList.length > 0 ? Math.round(portList.reduce((sum, p) => sum + getNumericValue(p.avgWaitTime), 0) / portList.length) : 0,
      totalRakes: portList.reduce((sum, p) => sum + getNumericValue(p.currentStatus?.railRakesAvailable || p.railRakesAvailable), 0),
      totalCapacity: portList.reduce((sum, p) => sum + getNumericValue(p.capacity), 0),
      highCongestion: portList.filter(p => getNumericValue(p.congestion) > 70).length
    };
  }, [ports]);

  // Chart data
  const utilizationData = useMemo(() => {
    return filteredPorts.map(p => ({
      name: p.code || p.name?.slice(0, 8),
      utilization: p.congestion || p.currentStatus?.occupancy || Math.floor(Math.random() * 80 + 20),
      capacity: 100
    }));
  }, [filteredPorts]);

  const congestionDistribution = useMemo(() => {
    const portList = Array.isArray(ports) ? ports : [];
    const low = portList.filter(p => (p.congestion || 0) <= 40).length;
    const medium = portList.filter(p => (p.congestion || 0) > 40 && (p.congestion || 0) <= 70).length;
    const high = portList.filter(p => (p.congestion || 0) > 70).length;
    return [
      { name: 'Low (<40%)', value: low, color: '#10B981' },
      { name: 'Medium (40-70%)', value: medium, color: '#F59E0B' },
      { name: 'High (>70%)', value: high, color: '#EF4444' }
    ];
  }, [ports]);

  // Handlers
  const handleEdit = (port) => {
    toast.success(`Edit ${port.name} - Feature coming soon`);
  };

  const handleDelete = async (port) => {
    if (!window.confirm(`Delete ${port.name}? This cannot be undone.`)) return;
    try {
      await deletePort(port._id);
      toast.success('Port deleted');
    } catch (err) {
      toast.error('Failed to delete port');
    }
  };

  const handleExport = () => {
    const data = filteredPorts.map(p => ({
      Name: p.name,
      Code: p.code,
      Capacity: p.capacity,
      'Discharge Rate': p.dischargingRate,
      'Coal Berths': p.coalBerths,
      'Limestone Berths': p.limestoneBerths,
      'Avg Wait Time': p.avgWaitTime,
      Congestion: p.congestion,
      'Port Charges': p.portCharges
    }));
    const csv = [Object.keys(data[0] || {}).join(','), ...data.map(row => Object.values(row).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ports-export-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Ports exported');
  };

  if (loading && !ports?.length) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-2xl shadow-lg">
            <Anchor className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Port Management</h1>
            <p className="text-gray-500">East Coast India - Coking Coal & Limestone Ports</p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={handleRefresh} disabled={refreshing} className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
            <RefreshCw className={`w-5 h-5 text-gray-600 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
            <Download className="w-4 h-4" />
            <span className="text-sm font-medium">Export</span>
          </button>
          <button onClick={() => toast.success('Add Port - Feature coming soon')} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:from-blue-700 hover:to-cyan-700 shadow-lg">
            <Plus className="w-4 h-4" />
            <span className="text-sm font-medium">Add Port</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard icon={Anchor} label="Total Ports" value={stats.total} color="bg-blue-500" />
        <StatCard icon={Ship} label="Active Vessels" value={stats.totalVessels} subValue="Currently at ports" color="bg-green-500" />
        <StatCard icon={Clock} label="Avg Wait Time" value={`${stats.avgWaitTime}h`} color="bg-orange-500" />
        <StatCard icon={Train} label="Rail Rakes" value={stats.totalRakes} subValue="Available today" color="bg-purple-500" />
        <StatCard icon={Package} label="Total Capacity" value={formatNumber(stats.totalCapacity)} subValue="MT" color="bg-cyan-500" />
        <StatCard icon={AlertTriangle} label="High Congestion" value={stats.highCongestion} subValue="Ports >70%" color="bg-red-500" />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-500" />
            Port Utilization
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={utilizationData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#999" />
              <YAxis tick={{ fontSize: 11 }} stroke="#999" domain={[0, 100]} />
              <Tooltip />
              <Bar dataKey="utilization" fill="#3B82F6" radius={[6, 6, 0, 0]} name="Utilization %" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Gauge className="w-5 h-5 text-purple-500" />
            Congestion Distribution
          </h3>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={congestionDistribution} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                {congestionDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex justify-center gap-3 mt-2">
            {congestionDistribution.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-xs text-gray-600">{item.name}: {item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search ports..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <select value={filterCongestion} onChange={(e) => setFilterCongestion(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm">
            <option value="all">All Congestion</option>
            <option value="low">Low (&lt;40%)</option>
            <option value="medium">Medium (40-70%)</option>
            <option value="high">High (&gt;70%)</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm">
            <option value="name">Sort by Name</option>
            <option value="capacity">Sort by Capacity</option>
            <option value="congestion">Sort by Congestion</option>
            <option value="waitTime">Sort by Wait Time</option>
          </select>
          <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1">
            <button onClick={() => setViewMode('cards')} className={`px-3 py-1.5 rounded-lg text-sm ${viewMode === 'cards' ? 'bg-white shadow' : ''}`}>Cards</button>
            <button onClick={() => setViewMode('table')} className={`px-3 py-1.5 rounded-lg text-sm ${viewMode === 'table' ? 'bg-white shadow' : ''}`}>Table</button>
          </div>
        </div>
      </div>

      {/* Content */}
      {filteredPorts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
          <Anchor className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No Ports Found</h3>
          <p className="text-gray-500">Try adjusting your search or filters</p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPorts.map(port => (
            <PortCard key={port._id || port.code} port={port} onEdit={handleEdit} onDelete={handleDelete} onViewDetails={setViewPort} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-4">Port</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-4">Capacity</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-4">Berths</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-4">Rate</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-4">Wait</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-4">Congestion</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-4">Charges</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredPorts.map(port => {
                  const congestion = getCongestionLevel(port.congestion || 0);
                  return (
                    <tr key={port._id || port.code} className="hover:bg-gray-50">
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-blue-100 rounded-lg"><Anchor className="w-4 h-4 text-blue-600" /></div>
                          <div>
                            <p className="font-medium text-gray-900">{port.name}</p>
                            <p className="text-xs text-gray-500">{port.code}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-medium">{formatNumber(port.capacity)} MT</td>
                      <td className="py-4 px-4">{port.coalBerths || 0}C / {port.limestoneBerths || 0}L</td>
                      <td className="py-4 px-4">{formatNumber(port.dischargingRate)}/day</td>
                      <td className="py-4 px-4">{port.avgWaitTime || 0}h</td>
                      <td className="py-4 px-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${congestion.color}`}>
                          {port.congestion || 0}%
                        </span>
                      </td>
                      <td className="py-4 px-4">{formatCurrency(port.portCharges)}/MT</td>
                      <td className="py-4 px-4">
                        <div className="flex gap-1">
                          <button onClick={() => setViewPort(port)} className="p-1.5 hover:bg-gray-100 rounded-lg"><Eye className="w-4 h-4 text-gray-600" /></button>
                          <button onClick={() => handleEdit(port)} className="p-1.5 hover:bg-gray-100 rounded-lg"><Edit2 className="w-4 h-4 text-blue-600" /></button>
                          <button onClick={() => handleDelete(port)} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4 text-red-600" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Port Detail Modal */}
      {viewPort && <PortDetailModal port={viewPort} onClose={() => setViewPort(null)} onEdit={handleEdit} />}
    </div>
  );
};

export default PortManagement;
