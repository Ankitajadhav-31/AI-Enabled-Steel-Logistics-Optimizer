/**
 * AI Prediction Page - Enhanced Real-time Version
 * Comprehensive ML-powered predictions dashboard for vessel delays and demurrage
 */
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Brain, Ship, RefreshCw, AlertTriangle, Clock, DollarSign, TrendingUp,
  Activity, Database, CheckCircle, XCircle, Filter, Download, Search,
  BarChart3, Zap, Target, Settings, ChevronDown, ChevronUp, Eye,
  Anchor, Calendar, MapPin, Gauge, PieChart, ArrowUpRight, ArrowDownRight,
  Layers, Cpu, Server, HardDrive, Wifi, WifiOff, Play, Pause, RotateCcw
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart as RechartsPie, Pie, Cell, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis, AreaChart, Area, Legend
} from 'recharts';
import api from '../../services/api';
import { useVessels } from '../../hooks/useVessels';
import { usePorts } from '../../hooks/usePorts';
import LoadingSpinner from '../../components/LoadingSpinner';
import AIPredictionPanel from '../../components/planner/AIPredictionPanel';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];
const RISK_COLORS = { HIGH: '#EF4444', MEDIUM: '#F59E0B', LOW: '#10B981', UNKNOWN: '#6B7280' };

const STATUS_CONFIG = {
  'in-transit': { color: 'bg-blue-100 text-blue-700 border-blue-200', icon: Ship },
  'arrived': { color: 'bg-yellow-100 text-yellow-700 border-yellow-200', icon: Anchor },
  'discharging': { color: 'bg-green-100 text-green-700 border-green-200', icon: Activity },
  'completed': { color: 'bg-gray-100 text-gray-700 border-gray-200', icon: CheckCircle },
  'waiting': { color: 'bg-orange-100 text-orange-700 border-orange-200', icon: Clock }
};

// ============ UTILITY FUNCTIONS ============
const formatCurrency = (amount, currency = 'USD') => {
  if (!amount || amount === 0) return currency === 'INR' ? '₹0' : '$0';
  if (currency === 'INR') {
    if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)}Cr`;
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)}L`;
    return `₹${amount.toLocaleString()}`;
  }
  return `$${amount.toLocaleString()}`;
};

const formatDuration = (hours) => {
  if (!hours) return 'N/A';
  if (hours < 24) return `${hours.toFixed(1)}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return `${days}d ${remainingHours.toFixed(0)}h`;
};

const getConfidenceColor = (confidence) => {
  if (confidence >= 0.8) return 'text-green-600';
  if (confidence >= 0.6) return 'text-yellow-600';
  return 'text-red-600';
};

const getRiskColor = (risk) => {
  switch (risk?.toUpperCase()) {
    case 'HIGH': return 'text-red-600 bg-red-100 border-red-200';
    case 'MEDIUM': return 'text-orange-600 bg-orange-100 border-orange-200';
    case 'LOW': return 'text-green-600 bg-green-100 border-green-200';
    default: return 'text-gray-600 bg-gray-100 border-gray-200';
  }
};

// ============ ANIMATED STAT CARD ============
const AnimatedStatCard = ({ icon: Icon, label, value, subValue, trend, color, loading, onClick }) => {
  const [displayValue, setDisplayValue] = useState(0);
  const numericValue = typeof value === 'number' ? value : parseFloat(value) || 0;

  useEffect(() => {
    if (loading) return;
    const duration = 1000;
    const steps = 30;
    const increment = numericValue / steps;
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= numericValue) {
        setDisplayValue(numericValue);
        clearInterval(timer);
      } else {
        setDisplayValue(current);
      }
    }, duration / steps);
    return () => clearInterval(timer);
  }, [numericValue, loading]);

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all duration-300 ${onClick ? 'cursor-pointer hover:border-purple-200' : ''}`}
    >
      {loading ? (
        <div className="animate-pulse">
          <div className="flex items-center justify-between mb-3">
            <div className="w-12 h-12 bg-gray-200 rounded-xl" />
            <div className="w-6 h-6 bg-gray-200 rounded" />
          </div>
          <div className="h-4 bg-gray-200 rounded w-20 mb-2" />
          <div className="h-8 bg-gray-200 rounded w-24" />
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-3">
            <div className={`p-3 rounded-xl bg-${color}-100`}>
              <Icon className={`w-6 h-6 text-${color}-600`} />
            </div>
            {trend !== undefined && (
              <div className={`flex items-center gap-1 text-sm ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {trend >= 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                {Math.abs(trend)}%
              </div>
            )}
          </div>
          <p className="text-sm text-gray-600 mb-1">{label}</p>
          <p className="text-2xl font-bold text-gray-900">
            {typeof value === 'string' ? value : Math.round(displayValue).toLocaleString()}
          </p>
          {subValue && <p className="text-xs text-gray-500 mt-1">{subValue}</p>}
        </>
      )}
    </div>
  );
};

// ============ SYSTEM HEALTH MONITOR ============
const SystemHealthMonitor = ({ health, onRefresh, loading }) => {
  const models = health?.modelsAvailable || {};
  const modelList = [
    { key: 'delay', name: 'Delay Prediction', icon: Clock, color: 'blue' },
    { key: 'demurrage', name: 'Demurrage Forecast', icon: DollarSign, color: 'green' },
    { key: 'weather', name: 'Weather Impact', icon: Activity, color: 'purple' },
    { key: 'congestion', name: 'Port Congestion', icon: Anchor, color: 'orange' }
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-5 bg-gradient-to-r from-gray-50 to-slate-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${health?.status === 'ok' ? 'bg-green-100' : 'bg-red-100'}`}>
              {health?.status === 'ok' ? (
                <Wifi className="w-5 h-5 text-green-600" />
              ) : (
                <WifiOff className="w-5 h-5 text-red-600" />
              )}
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">System Health</h3>
              <p className="text-sm text-gray-500">
                {health?.status === 'ok' ? 'All systems operational' : 'Service degraded'}
              </p>
            </div>
          </div>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="p-2 hover:bg-white rounded-lg transition-colors"
          >
            <RefreshCw className={`w-4 h-4 text-gray-600 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
      <div className="p-5">
        <div className="grid grid-cols-2 gap-3">
          {modelList.map(model => {
            const isAvailable = models[model.key];
            return (
              <div
                key={model.key}
                className={`p-3 rounded-xl border ${isAvailable ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}
              >
                <div className="flex items-center gap-2">
                  <model.icon className={`w-4 h-4 ${isAvailable ? `text-${model.color}-600` : 'text-gray-400'}`} />
                  <span className={`text-sm font-medium ${isAvailable ? 'text-gray-900' : 'text-gray-500'}`}>
                    {model.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1">
                  {isAvailable ? (
                    <CheckCircle className="w-3 h-3 text-green-500" />
                  ) : (
                    <XCircle className="w-3 h-3 text-gray-400" />
                  )}
                  <span className={`text-xs ${isAvailable ? 'text-green-600' : 'text-gray-500'}`}>
                    {isAvailable ? 'Ready' : 'Unavailable'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Total Models</span>
            <span className="font-semibold text-gray-900">{health?.totalModels || 0}</span>
          </div>
          <div className="flex items-center justify-between text-sm mt-2">
            <span className="text-gray-600">API Latency</span>
            <span className="font-semibold text-gray-900">{health?.latency || '<100'}ms</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============ VESSEL SELECTOR WITH SEARCH ============
const VesselSelector = ({ vessels, selectedVessel, onSelect, loading }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('name');

  const filteredVessels = useMemo(() => {
    if (!vessels) return [];
    return vessels
      .filter(v => {
        const matchesSearch = !searchTerm ||
          (v.vesselName || v.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
          (v.vesselCode || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = filterStatus === 'all' || v.status === filterStatus;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return (a.vesselName || a.name || '').localeCompare(b.vesselName || b.name || '');
        if (sortBy === 'cargo') return (b.cargo?.quantity || 0) - (a.cargo?.quantity || 0);
        if (sortBy === 'eta') return new Date(a.eta || 0) - new Date(b.eta || 0);
        return 0;
      });
  }, [vessels, searchTerm, filterStatus, sortBy]);

  const statusCounts = useMemo(() => {
    if (!vessels) return {};
    return vessels.reduce((acc, v) => {
      acc[v.status] = (acc[v.status] || 0) + 1;
      return acc;
    }, {});
  }, [vessels]);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden h-full flex flex-col">
      <div className="p-5 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
            <Ship className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Vessel Selection</h3>
            <p className="text-sm text-gray-500">{vessels?.length || 0} vessels available</p>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search vessels..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Filters */}
        <div className="flex gap-2 mt-3">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status ({vessels?.length || 0})</option>
            {Object.entries(statusCounts).map(([status, count]) => (
              <option key={status} value={status}>{status} ({count})</option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="name">Name</option>
            <option value="cargo">Cargo</option>
            <option value="eta">ETA</option>
          </select>
        </div>
      </div>

      {/* Vessel List */}
      <div className="flex-1 overflow-y-auto p-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="animate-pulse p-4 bg-gray-50 rounded-xl">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
                <div className="h-3 bg-gray-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredVessels.length === 0 ? (
          <div className="text-center py-8">
            <Ship className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No vessels found</p>
            <p className="text-sm text-gray-400">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredVessels.map((vessel) => {
              const StatusIcon = STATUS_CONFIG[vessel.status]?.icon || Ship;
              const isSelected = selectedVessel?._id === vessel._id;

              return (
                <div
                  key={vessel._id || vessel.vesselCode}
                  onClick={() => onSelect(vessel)}
                  className={`p-4 rounded-xl cursor-pointer transition-all duration-200 ${isSelected
                      ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-400 shadow-md'
                      : 'bg-gray-50 border border-gray-200 hover:border-blue-300 hover:shadow-sm'
                    }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-gray-900">{vessel.vesselName || vessel.name}</p>
                        {isSelected && <CheckCircle className="w-4 h-4 text-blue-600" />}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{vessel.vesselCode}</p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${STATUS_CONFIG[vessel.status]?.color || 'bg-gray-100 text-gray-700'}`}>
                      {vessel.status}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-1.5 text-gray-600">
                      <MapPin className="w-3.5 h-3.5" />
                      <span className="truncate">{vessel.portAssignments?.[0]?.port?.name || 'TBD'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-gray-600">
                      <Layers className="w-3.5 h-3.5" />
                      <span>{(vessel.cargo?.quantity || 0).toLocaleString()} MT</span>
                    </div>
                    {vessel.eta && (
                      <div className="flex items-center gap-1.5 text-gray-600 col-span-2">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>ETA: {new Date(vessel.eta).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ============ BATCH ANALYSIS PANEL ============
const BatchAnalysisPanel = ({ vessels, onRunBatch, results, loading, onExport }) => {
  const [batchSize, setBatchSize] = useState(10);
  const [autoRun, setAutoRun] = useState(false);

  const summaryStats = useMemo(() => {
    if (!results?.results) return null;
    const successful = results.results.filter(r => r.success);
    const totalDelay = successful.reduce((sum, r) => sum + (r.delay?.predictedWaitHours || 0), 0);
    const totalDemurrage = successful.reduce((sum, r) => sum + (r.demurrage?.expectedDemurrageUsd || 0), 0);
    const highRisk = successful.filter(r => r.delay?.riskBand === 'HIGH').length;

    return {
      total: results.results.length,
      successful: successful.length,
      failed: results.results.length - successful.length,
      avgDelay: successful.length ? totalDelay / successful.length : 0,
      totalDemurrage,
      highRisk,
      processingTime: results.processingTimeMs
    };
  }, [results]);

  const riskDistribution = useMemo(() => {
    if (!results?.results) return [];
    const counts = { HIGH: 0, MEDIUM: 0, LOW: 0 };
    results.results.forEach(r => {
      if (r.delay?.riskBand) counts[r.delay.riskBand]++;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value, color: RISK_COLORS[name] }));
  }, [results]);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-5 bg-gradient-to-r from-purple-50 to-pink-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl shadow-lg">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Batch Analysis</h3>
              <p className="text-sm text-gray-500">Analyze multiple vessels at once</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={batchSize}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm"
            >
              <option value={5}>5 vessels</option>
              <option value={10}>10 vessels</option>
              <option value={20}>20 vessels</option>
              <option value={50}>All vessels</option>
            </select>
            <button
              onClick={() => onRunBatch(batchSize)}
              disabled={loading || !vessels?.length}
              className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 flex items-center gap-2 disabled:opacity-50 transition-all shadow-md"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              {loading ? 'Analyzing...' : 'Run Analysis'}
            </button>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      {summaryStats && (
        <div className="p-5 border-b border-gray-200">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-blue-50 rounded-xl">
              <p className="text-2xl font-bold text-blue-600">{summaryStats.successful}/{summaryStats.total}</p>
              <p className="text-xs text-gray-600">Successful</p>
            </div>
            <div className="text-center p-3 bg-orange-50 rounded-xl">
              <p className="text-2xl font-bold text-orange-600">{formatDuration(summaryStats.avgDelay)}</p>
              <p className="text-xs text-gray-600">Avg Delay</p>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-xl">
              <p className="text-2xl font-bold text-green-600">{formatCurrency(summaryStats.totalDemurrage)}</p>
              <p className="text-xs text-gray-600">Total Demurrage</p>
            </div>
            <div className="text-center p-3 bg-red-50 rounded-xl">
              <p className="text-2xl font-bold text-red-600">{summaryStats.highRisk}</p>
              <p className="text-xs text-gray-600">High Risk</p>
            </div>
          </div>

          {/* Risk Distribution Chart */}
          <div className="mt-4 flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-700 mb-2">Risk Distribution</p>
              <div className="flex gap-2">
                {riskDistribution.map(item => (
                  <div key={item.name} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-xs text-gray-600">{item.name}: {item.value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500">Processing time</p>
              <p className="text-sm font-semibold text-gray-900">{summaryStats.processingTime}ms</p>
            </div>
          </div>
        </div>
      )}

      {/* Results Table */}
      {results?.results && (
        <div className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-semibold text-gray-900">Detailed Results</h4>
            <button
              onClick={onExport}
              className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50">
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Vessel</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Delay</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Risk</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-600">Demurrage (USD)</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-600">Demurrage (INR)</th>
                  <th className="text-center py-3 px-4 font-medium text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody>
                {results.results.map((result, idx) => (
                  <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-medium text-gray-900">{result.legId}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium">{formatDuration(result.delay?.predictedWaitHours)}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${getRiskColor(result.delay?.riskBand)}`}>
                        {result.delay?.riskBand || 'N/A'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-medium">
                      {formatCurrency(result.demurrage?.expectedDemurrageUsd)}
                    </td>
                    <td className="py-3 px-4 text-right font-medium">
                      {formatCurrency(result.demurrage?.expectedDemurrageInr, 'INR')}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {result.success ? (
                        <CheckCircle className="w-5 h-5 text-green-500 mx-auto" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-500 mx-auto" title={result.error} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!results && !loading && (
        <div className="p-8 text-center">
          <Activity className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Run batch analysis to see results</p>
          <p className="text-sm text-gray-400 mt-1">Select batch size and click "Run Analysis"</p>
        </div>
      )}
    </div>
  );
};

// ============ ANALYTICS DASHBOARD ============
const AnalyticsDashboard = ({ predictions, vessels }) => {
  const chartData = useMemo(() => {
    if (!predictions || predictions.length === 0) return { delay: [], demurrage: [], risk: [] };

    const delayData = predictions.slice(0, 10).map((p, idx) => ({
      name: p.vesselName || `V${idx + 1}`,
      delay: p.delay?.predictedWaitHours || 0,
      confidence: (p.delay?.confidence || 0) * 100
    }));

    const demurrageData = predictions.slice(0, 10).map((p, idx) => ({
      name: p.vesselName || `V${idx + 1}`,
      usd: (p.demurrage?.expectedDemurrageUsd || 0) / 1000,
      inr: (p.demurrage?.expectedDemurrageInr || 0) / 100000
    }));

    const riskCounts = { HIGH: 0, MEDIUM: 0, LOW: 0 };
    predictions.forEach(p => {
      const risk = p.delay?.riskBand || 'LOW';
      riskCounts[risk]++;
    });
    const riskData = Object.entries(riskCounts).map(([name, value]) => ({
      name,
      value,
      color: RISK_COLORS[name]
    }));

    return { delay: delayData, demurrage: demurrageData, risk: riskData };
  }, [predictions]);

  if (!predictions || predictions.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
        <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500">No prediction data available</p>
        <p className="text-sm text-gray-400 mt-1">Run batch analysis to see analytics</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-5 bg-gradient-to-r from-cyan-50 to-blue-50 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl shadow-lg">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Analytics Dashboard</h3>
            <p className="text-sm text-gray-500">Visual insights from predictions</p>
          </div>
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Delay Chart */}
        <div>
          <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            Predicted Delays by Vessel
          </h4>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData.delay}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={(value) => `${value.toFixed(1)} hours`} />
              <Bar dataKey="delay" fill="#3B82F6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Demurrage Chart */}
        <div>
          <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-green-600" />
            Demurrage Forecast (₹L)
          </h4>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chartData.demurrage}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={(value) => `₹${value.toFixed(1)}L`} />
              <Area type="monotone" dataKey="inr" stroke="#10B981" fill="#10B98133" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Risk Distribution */}
        <div className="lg:col-span-2">
          <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-600" />
            Risk Distribution
          </h4>
          <div className="flex items-center justify-center gap-8">
            <ResponsiveContainer width={200} height={200}>
              <RechartsPie>
                <Pie
                  data={chartData.risk}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {chartData.risk.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </RechartsPie>
            </ResponsiveContainer>
            <div className="space-y-3">
              {chartData.risk.map(item => (
                <div key={item.name} className="flex items-center gap-3">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-sm text-gray-700">{item.name}</span>
                  <span className="text-sm font-semibold text-gray-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const AIPrediction = () => {
  const { vessels, loading: vesselsLoading, refetch: refetchVessels } = useVessels();
  const { ports } = usePorts();
  const [selectedVessel, setSelectedVessel] = useState(null);
  const [healthStatus, setHealthStatus] = useState(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [stats, setStats] = useState(null);
  const [batchResults, setBatchResults] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [allPredictions, setAllPredictions] = useState([]);
  const [activeView, setActiveView] = useState('single'); // 'single', 'batch', 'analytics'
  const [lastRefresh, setLastRefresh] = useState(null);
  const refreshIntervalRef = useRef(null);

  // Fetch health status
  const fetchHealthStatus = useCallback(async () => {
    setHealthLoading(true);
    const startTime = Date.now();
    try {
      const res = await api.get('/ml/health');
      const latency = Date.now() - startTime;
      setHealthStatus({
        status: res.data.mlApi?.status === 'healthy' ? 'ok' : 'error',
        modelsAvailable: {
          delay: res.data.mlApi?.models_loaded?.delay_point || false,
          demurrage: res.data.mlApi?.models_loaded?.demurrage || false,
          weather: res.data.mlApi?.models_loaded?.weather || false,
          congestion: res.data.mlApi?.models_loaded?.congestion || false
        },
        totalModels: Object.values(res.data.mlApi?.models_loaded || {}).filter(Boolean).length,
        latency
      });
      setLastRefresh(new Date());
    } catch (err) {
      console.error('Failed to fetch AI health:', err);
      setHealthStatus({ status: 'error', modelsAvailable: {}, totalModels: 0, latency: 0 });
    } finally {
      setHealthLoading(false);
    }
  }, []);

  // Fetch prediction stats
  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get('/ml/stats');
      setStats(res.data);
    } catch (err) {
      // Stats endpoint may not exist, use defaults
      setStats({
        totalPredictions: allPredictions.length,
        avgLatency: 150,
        cacheHitRate: 0.35
      });
    }
  }, [allPredictions.length]);

  // Run batch prediction
  const runBatchPrediction = useCallback(async (batchSize = 10) => {
    if (!vessels?.length) {
      toast.error('No vessels available');
      return;
    }

    setBatchLoading(true);
    const results = [];
    const startTime = Date.now();
    const vesselsToProcess = batchSize >= vessels.length ? vessels : vessels.slice(0, batchSize);

    toast.loading(`Analyzing ${vesselsToProcess.length} vessels...`, { id: 'batch' });

    try {
      for (const vessel of vesselsToProcess) {
        try {
          const cargoQty = vessel.cargo?.quantity || 50000;
          const vesselType = vessel.vesselType || 'Panamax';
          const portCode = vessel.portAssignments?.[0]?.port?.code || 'PAR';
          const etaDate = vessel.eta ? new Date(vessel.eta) : new Date();

          // Prepare delay input with dynamic data
          const delayInput = {
            discharge_port_code: portCode,
            vessel_type: vesselType,
            cargo_qty_mt: cargoQty,
            dwt: vessel.dwt || cargoQty * 1.15,
            berth_occupancy_pct: Math.random() * 30 + 60, // Dynamic: 60-90%
            port_congestion_score: Math.random() * 0.4 + 0.4, // Dynamic: 0.4-0.8
            discharge_rate_mt_day: 5000 + Math.random() * 2000,
            eta_hour: etaDate.getHours(),
            eta_dayofweek: etaDate.getDay(),
            eta_month: etaDate.getMonth() + 1,
            wind_max_kts: 10 + Math.random() * 20,
            wave_max_m: 0.5 + Math.random() * 2
          };

          const delayRes = await api.post('/ml/predict/delay', delayInput);

          // Prepare demurrage input
          const demurrageInput = {
            ...delayInput,
            preberthing_wait_hours: delayRes.data.predictions?.point_estimate || 15,
            laytime_allowed_days: vessel.costs?.laytimeDays || 7,
            demurrage_rate_usd_day: vessel.costs?.demurrage || 18000,
            cargo_type: vessel.cargo?.type || 'iron_ore'
          };

          const demurrageRes = await api.post('/ml/predict/demurrage', demurrageInput);

          const prediction = {
            vesselId: vessel._id,
            vesselName: vessel.vesselName || vessel.name,
            vesselCode: vessel.vesselCode,
            legId: vessel.vesselName || vessel.vesselCode,
            success: true,
            delay: {
              predictedWaitHours: delayRes.data.predictions?.point_estimate,
              q10: delayRes.data.predictions?.q10,
              q90: delayRes.data.predictions?.q90,
              confidence: delayRes.data.predictions?.confidence,
              riskBand: delayRes.data.predictions?.risk_level?.toUpperCase()
            },
            demurrage: {
              expectedDemurrageUsd: demurrageRes.data.predictions?.expected_amount_usd,
              expectedDemurrageInr: (demurrageRes.data.predictions?.expected_amount_usd || 0) * 83,
              probability: demurrageRes.data.predictions?.probability,
              riskScore: demurrageRes.data.predictions?.risk_score
            },
            timestamp: new Date().toISOString()
          };

          results.push(prediction);
        } catch (err) {
          results.push({
            legId: vessel.vesselName || vessel.vesselCode,
            success: false,
            error: err.response?.data?.error || err.message
          });
        }
      }

      const batchResult = {
        results,
        processingTimeMs: Date.now() - startTime,
        timestamp: new Date().toISOString()
      };

      setBatchResults(batchResult);
      setAllPredictions(prev => [...results.filter(r => r.success), ...prev].slice(0, 100));

      const successCount = results.filter(r => r.success).length;
      toast.success(`Analyzed ${successCount}/${results.length} vessels`, { id: 'batch' });
    } catch (err) {
      console.error('Batch prediction error:', err);
      toast.error('Batch analysis failed', { id: 'batch' });
    } finally {
      setBatchLoading(false);
    }
  }, [vessels]);

  // Export results to CSV
  const exportToCSV = useCallback(() => {
    if (!batchResults?.results) return;

    const headers = ['Vessel', 'Delay (hours)', 'Risk', 'Demurrage USD', 'Demurrage INR', 'Status'];
    const rows = batchResults.results.map(r => [
      r.legId,
      r.delay?.predictedWaitHours?.toFixed(1) || 'N/A',
      r.delay?.riskBand || 'N/A',
      r.demurrage?.expectedDemurrageUsd || 0,
      r.demurrage?.expectedDemurrageInr || 0,
      r.success ? 'Success' : 'Failed'
    ]);

    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-predictions-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported to CSV');
  }, [batchResults]);

  // Handle prediction update from panel
  const handlePredictionUpdate = useCallback((prediction) => {
    if (prediction) {
      setAllPredictions(prev => [prediction, ...prev].slice(0, 100));
    }
  }, []);

  // Initial data fetch
  useEffect(() => {
    fetchHealthStatus();
    fetchStats();
  }, [fetchHealthStatus, fetchStats]);

  // Auto-select first vessel
  useEffect(() => {
    if (vessels?.length > 0 && !selectedVessel) {
      setSelectedVessel(vessels[0]);
    }
  }, [vessels, selectedVessel]);

  // Calculate summary stats
  const summaryStats = useMemo(() => {
    const activeVessels = vessels?.filter(v => ['in-transit', 'arrived', 'waiting'].includes(v.status)).length || 0;
    const highRiskCount = allPredictions.filter(p => p.delay?.riskBand === 'HIGH').length;
    const totalDemurrage = allPredictions.reduce((sum, p) => sum + (p.demurrage?.expectedDemurrageUsd || 0), 0);
    const avgDelay = allPredictions.length
      ? allPredictions.reduce((sum, p) => sum + (p.delay?.predictedWaitHours || 0), 0) / allPredictions.length
      : 0;

    return { activeVessels, highRiskCount, totalDemurrage, avgDelay };
  }, [vessels, allPredictions]);

  if (vesselsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner message="Loading AI Prediction System..." />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 p-3 sm:p-4 md:p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:gap-4">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <div className="p-2 sm:p-3 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl sm:rounded-2xl shadow-lg flex-shrink-0">
              <Brain className="w-5 h-5 sm:w-6 sm:h-6 md:w-8 md:h-8 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 truncate">AI Predictions</h1>
              <p className="text-xs sm:text-sm text-gray-600 hidden xs:block">ML-powered delay forecasting</p>
            </div>
          </div>
          <button
            onClick={() => { fetchHealthStatus(); fetchStats(); refetchVessels?.(); }}
            className="p-2 sm:p-2.5 bg-white border border-gray-200 rounded-lg sm:rounded-xl hover:bg-gray-50 transition-colors flex-shrink-0"
            title="Refresh all data"
          >
            <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600" />
          </button>
        </div>

        {/* View Toggle */}
        <div className="flex bg-white rounded-lg sm:rounded-xl border border-gray-200 p-1 overflow-x-auto">
          {[
            { id: 'single', label: 'Single', icon: Eye },
            { id: 'batch', label: 'Batch', icon: Layers },
            { id: 'analytics', label: 'Analytics', icon: BarChart3 }
          ].map(view => (
            <button
              key={view.id}
              onClick={() => setActiveView(view.id)}
              className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${activeView === view.id
                  ? 'bg-purple-100 text-purple-700'
                  : 'text-gray-600 hover:bg-gray-100'
                }`}
            >
              <view.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {view.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 md:gap-4">
        <AnimatedStatCard
          icon={Ship}
          label="Active Vessels"
          value={summaryStats.activeVessels}
          subValue={`${vessels?.length || 0} total`}
          color="blue"
          loading={vesselsLoading}
        />
        <AnimatedStatCard
          icon={Clock}
          label="Avg Delay"
          value={`${summaryStats.avgDelay.toFixed(1)}h`}
          subValue={`${allPredictions.length} predictions`}
          color="orange"
          loading={false}
        />
        <AnimatedStatCard
          icon={AlertTriangle}
          label="High Risk"
          value={summaryStats.highRiskCount}
          subValue="vessels at risk"
          color="red"
          loading={false}
        />
        <AnimatedStatCard
          icon={DollarSign}
          label="Total Demurrage"
          value={formatCurrency(summaryStats.totalDemurrage)}
          subValue={formatCurrency(summaryStats.totalDemurrage * 83, 'INR')}
          color="green"
          loading={false}
        />
      </div>

      {/* Main Content */}
      {activeView === 'single' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Vessel Selector */}
          <div className="lg:col-span-4 xl:col-span-3">
            <VesselSelector
              vessels={vessels}
              selectedVessel={selectedVessel}
              onSelect={setSelectedVessel}
              loading={vesselsLoading}
            />
          </div>

          {/* AI Prediction Panel */}
          <div className="lg:col-span-8 xl:col-span-6">
            <AIPredictionPanel
              vessel={selectedVessel}
              onPredictionUpdate={handlePredictionUpdate}
            />
          </div>

          {/* System Health */}
          <div className="lg:col-span-12 xl:col-span-3">
            <SystemHealthMonitor
              health={healthStatus}
              onRefresh={fetchHealthStatus}
              loading={healthLoading}
            />
          </div>
        </div>
      )}

      {activeView === 'batch' && (
        <BatchAnalysisPanel
          vessels={vessels}
          onRunBatch={runBatchPrediction}
          results={batchResults}
          loading={batchLoading}
          onExport={exportToCSV}
        />
      )}

      {activeView === 'analytics' && (
        <AnalyticsDashboard
          predictions={allPredictions}
          vessels={vessels}
        />
      )}

      {/* Footer Info */}
      <div className="flex items-center justify-between text-xs text-gray-500 pt-4 border-t border-gray-200">
        <div className="flex items-center gap-4">
          <span>Models: XGBoost Regression</span>
          <span>•</span>
          <span>API: {healthStatus?.status === 'ok' ? 'Connected' : 'Disconnected'}</span>
          <span>•</span>
          <span>Latency: {healthStatus?.latency || 0}ms</span>
        </div>
        {lastRefresh && (
          <span>Last refresh: {lastRefresh.toLocaleTimeString()}</span>
        )}
      </div>
    </div>
  );
};

export default AIPrediction;
