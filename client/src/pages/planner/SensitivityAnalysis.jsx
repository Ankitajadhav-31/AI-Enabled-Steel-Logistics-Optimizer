/**
 * Sensitivity Analysis - Enhanced Real-time Version
 * Advanced what-if scenarios and parameter sweeps for cost optimization
 */
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Activity, Plus, Play, Download, Eye, Pin, RefreshCw, X, Trash2,
  TrendingUp, TrendingDown, BarChart3, Settings, Filter, Search,
  ChevronDown, ChevronUp, Zap, Target, AlertTriangle, CheckCircle,
  Clock, DollarSign, Layers, ArrowUpRight, ArrowDownRight, Pause,
  Copy, Share2, BookmarkPlus, RotateCcw, Sliders, PieChart, LineChart
} from 'lucide-react';
import {
  LineChart as RechartsLine, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, AreaChart, Area, ScatterChart,
  Scatter, Cell, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis
} from 'recharts';
import api from '../../services/api';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CHART_COLORS = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#06B6D4', '#84CC16'];

const PARAM_OPTIONS = [
  { value: 'ETA_shift_hours', label: 'ETA Shift (hours)', icon: Clock, color: 'blue', unit: 'hrs' },
  { value: 'rake_delta', label: 'Rake Delta', icon: Layers, color: 'green', unit: '' },
  { value: 'demurrageMultiplier', label: 'Demurrage Multiplier', icon: DollarSign, color: 'orange', unit: 'x' },
  { value: 'bunkerUsdShift', label: 'Bunker USD Shift', icon: TrendingUp, color: 'purple', unit: '$' },
  { value: 'portHandlingMultiplier', label: 'Port Handling Mult', icon: Settings, color: 'cyan', unit: 'x' },
  { value: 'freightRateMultiplier', label: 'Freight Rate Mult', icon: BarChart3, color: 'pink', unit: 'x' },
  { value: 'dischargeRateMultiplier', label: 'Discharge Rate Mult', icon: Activity, color: 'indigo', unit: 'x' }
];

const STATUS_CONFIG = {
  PENDING: { color: 'bg-gray-100 text-gray-700 border-gray-200', icon: Clock },
  RUNNING: { color: 'bg-blue-100 text-blue-700 border-blue-200', icon: RefreshCw },
  COMPLETE: { color: 'bg-green-100 text-green-700 border-green-200', icon: CheckCircle },
  FAILED: { color: 'bg-red-100 text-red-700 border-red-200', icon: AlertTriangle }
};

// ============ UTILITY FUNCTIONS ============
const formatCurrency = (value, currency = 'INR') => {
  if (value === null || value === undefined) return '-';
  const sign = value < 0 ? '-' : '';
  const absVal = Math.abs(Number(value));
  
  if (currency === 'INR') {
    if (absVal >= 10000000) return `${sign}₹${(absVal / 10000000).toFixed(2)}Cr`;
    if (absVal >= 100000) return `${sign}₹${(absVal / 100000).toFixed(1)}L`;
    return `${sign}₹${absVal.toLocaleString('en-IN')}`;
  }
  return `${sign}$${absVal.toLocaleString()}`;
};

const formatDate = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatDuration = (ms) => {
  if (!ms) return '-';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
};

const computePreviewCount = (sweeps) => {
  return sweeps.reduce((acc, p) => {
    if (p.type === 'list') {
      const len = (Array.isArray(p.values) ? p.values.length : 0) || 0;
      return acc * (len || 1);
    } else {
      const min = Number(p.min);
      const max = Number(p.max);
      const step = Number(p.step) || 1;
      if (!isFinite(min) || !isFinite(max) || step <= 0 || max < min) return acc * 1;
      return acc * (Math.floor((max - min) / step) + 1);
    }
  }, 1);
};

const validateParamSweeps = (sweeps) => {
  return sweeps.every(p => {
    if (p.type === 'list') {
      return Array.isArray(p.values) && p.values.length > 0 && p.values.every(v => !Number.isNaN(Number(v)));
    }
    const min = Number(p.min);
    const max = Number(p.max);
    const step = Number(p.step) || 1;
    return isFinite(min) && isFinite(max) && step > 0 && min <= max;
  });
};

const escapeCsv = (value) => {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

const getChangeColor = (value) => {
  if (value > 0) return 'text-red-600';
  if (value < 0) return 'text-green-600';
  return 'text-gray-600';
};

// ============ ANIMATED STAT CARD ============
const AnimatedStatCard = ({ icon: Icon, label, value, subValue, trend, color, loading }) => {
  const [displayValue, setDisplayValue] = useState(0);
  const numericValue = typeof value === 'number' ? value : parseFloat(value) || 0;

  useEffect(() => {
    if (loading || typeof value !== 'number') return;
    const duration = 800;
    const steps = 25;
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
  }, [numericValue, loading, value]);

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
      {loading ? (
        <div className="animate-pulse">
          <div className="flex items-center justify-between mb-3">
            <div className="w-12 h-12 bg-gray-200 rounded-xl" />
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
              <div className={`flex items-center gap-1 text-sm ${trend >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                {trend >= 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                {Math.abs(trend).toFixed(1)}%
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

// ============ STATUS BADGE ============
const StatusBadge = ({ status, showIcon = true }) => {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${config.color}`}>
      {showIcon && <Icon className={`w-3 h-3 ${status === 'RUNNING' ? 'animate-spin' : ''}`} />}
      {status}
    </span>
  );
};

// ============ SCENARIO SET CARD ============
const ScenarioSetCard = ({ set, isSelected, onSelect, onRun, onExport, onDelete }) => {
  const progressPercent = set.progressPercent || 0;
  
  return (
    <div
      onClick={() => onSelect(set)}
      className={`p-4 rounded-xl cursor-pointer transition-all duration-200 ${
        isSelected
          ? 'bg-gradient-to-r from-purple-50 to-indigo-50 border-2 border-purple-400 shadow-md'
          : 'bg-white border border-gray-200 hover:border-purple-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-gray-900 truncate">{set.name}</h4>
          <p className="text-xs text-gray-500 mt-0.5">{formatDate(set.createdAt)}</p>
        </div>
        <StatusBadge status={set.status} />
      </div>

      {set.description && (
        <p className="text-xs text-gray-600 mb-3 line-clamp-2">{set.description}</p>
      )}

      {/* Progress bar for RUNNING status */}
      {set.status === 'RUNNING' && (
        <div className="mb-3">
          <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
            <span>Progress</span>
            <span>{progressPercent}%</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
            <div
              style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
              className="h-2 rounded-full bg-gradient-to-r from-purple-500 to-indigo-500 transition-all duration-500"
            />
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="flex items-center gap-4 text-xs text-gray-600 mb-3">
        <span className="flex items-center gap-1">
          <Layers className="w-3.5 h-3.5" />
          {set.scenarioCount || 0} scenarios
        </span>
        {set.runTimeMs && (
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {formatDuration(set.runTimeMs)}
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
        {set.status === 'PENDING' && (
          <button
            onClick={(e) => { e.stopPropagation(); onRun(set.setId); }}
            className="flex-1 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-lg flex items-center justify-center gap-1 transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            Run
          </button>
        )}
        {set.status === 'COMPLETE' && (
          <button
            onClick={(e) => { e.stopPropagation(); onExport(set.setId); }}
            className="flex-1 py-1.5 text-xs font-medium text-green-600 hover:bg-green-50 rounded-lg flex items-center justify-center gap-1 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(set.setId); }}
          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

// ============ SCENARIO TABLE ============
const ScenarioTable = ({ scenarios, selectedScenario, onSelectScenario, onPin, sortConfig, onSort }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredScenarios = useMemo(() => {
    if (!scenarios) return [];
    let filtered = scenarios.filter(sc =>
      !searchTerm || sc.name?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        let aVal, bVal;
        if (sortConfig.key === 'totalCost') {
          aVal = a.costBreakdown?.totalCostInr || 0;
          bVal = b.costBreakdown?.totalCostInr || 0;
        } else if (sortConfig.key === 'delta') {
          aVal = a.deltaVsBase || 0;
          bVal = b.deltaVsBase || 0;
        } else {
          aVal = a.params?.[sortConfig.key] || 0;
          bVal = b.params?.[sortConfig.key] || 0;
        }
        return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
      });
    }
    return filtered;
  }, [scenarios, searchTerm, sortConfig]);

  const SortHeader = ({ label, sortKey }) => (
    <th
      onClick={() => onSort(sortKey)}
      className="text-left py-3 px-3 font-medium text-gray-600 cursor-pointer hover:bg-gray-50 transition-colors"
    >
      <div className="flex items-center gap-1">
        {label}
        {sortConfig.key === sortKey && (
          sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
        )}
      </div>
    </th>
  );

  return (
    <div>
      {/* Search */}
      <div className="mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search scenarios..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr className="border-b border-gray-200">
              <th className="text-left py-3 px-3 font-medium text-gray-600 w-8"></th>
              <th className="text-left py-3 px-3 font-medium text-gray-600">Scenario</th>
              <SortHeader label="ETA Shift" sortKey="ETA_shift_hours" />
              <SortHeader label="Rake Δ" sortKey="rake_delta" />
              <SortHeader label="Demurrage" sortKey="demurrageMultiplier" />
              <SortHeader label="Total Cost" sortKey="totalCost" />
              <SortHeader label="Delta" sortKey="delta" />
              <th className="text-center py-3 px-3 font-medium text-gray-600">Status</th>
              <th className="text-center py-3 px-3 font-medium text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredScenarios.map((sc, idx) => {
              const isSelected = selectedScenario?.scenarioId === sc.scenarioId;
              const delta = sc.deltaVsBase || 0;
              
              return (
                <tr
                  key={sc.scenarioId}
                  className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                    isSelected ? 'bg-purple-50' : ''
                  } ${sc.isBaseline ? 'bg-blue-50' : ''}`}
                >
                  <td className="py-3 px-3">
                    <button
                      onClick={() => onPin(sc.scenarioId)}
                      className={`p-1 rounded ${sc.isPinned ? 'text-yellow-500' : 'text-gray-300 hover:text-yellow-500'}`}
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      {sc.isBaseline && (
                        <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 text-xs rounded">Base</span>
                      )}
                      <span className="font-medium text-gray-900">{sc.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-gray-700">
                    {sc.params?.ETA_shift_hours || 0}h
                  </td>
                  <td className="py-3 px-3 text-gray-700">
                    {(sc.params?.rake_delta || 0) > 0 ? '+' : ''}{sc.params?.rake_delta || 0}
                  </td>
                  <td className="py-3 px-3 text-gray-700">
                    {sc.params?.demurrageMultiplier || 1}x
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-gray-900">
                    {formatCurrency(sc.costBreakdown?.totalCostInr)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <span className={`font-semibold ${getChangeColor(delta)}`}>
                      {delta > 0 ? '+' : ''}{formatCurrency(delta)}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-center">
                    <StatusBadge status={sc.status} showIcon={false} />
                  </td>
                  <td className="py-3 px-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => onSelectScenario(sc)}
                        className="p-1.5 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg transition-colors"
                        title="Copy scenario"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {filteredScenarios.length === 0 && (
        <div className="text-center py-12">
          <Activity className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No scenarios found</p>
        </div>
      )}
    </div>
  );
};

// ============ SCENARIO DETAIL PANEL ============
const ScenarioDetailPanel = ({ scenario, baselineScenario, onClose }) => {
  const costBreakdown = scenario.costBreakdown || {};
  const baselineCost = baselineScenario?.costBreakdown || {};

  const costItems = [
    { label: 'Demurrage', key: 'demurrageInr', color: 'red' },
    { label: 'Port Handling', key: 'portHandlingInr', color: 'blue' },
    { label: 'Rail Freight', key: 'railFreightInr', color: 'green' },
    { label: 'Bunker', key: 'bunkerInr', color: 'orange' },
    { label: 'Other', key: 'otherInr', color: 'gray' }
  ];

  const chartData = costItems.map(item => ({
    name: item.label,
    current: (costBreakdown[item.key] || 0) / 100000,
    baseline: (baselineCost[item.key] || 0) / 100000
  }));

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
      <div className="p-5 bg-gradient-to-r from-purple-50 to-indigo-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl shadow-lg">
              <Eye className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">{scenario.name}</h3>
              <p className="text-sm text-gray-500">Scenario Details</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/50 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Parameters */}
        <div className="bg-gray-50 rounded-xl p-5">
          <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Sliders className="w-5 h-5 text-purple-600" />
            Parameters
          </h4>
          <div className="grid grid-cols-2 gap-4">
            {PARAM_OPTIONS.slice(0, 6).map(param => {
              const value = scenario.params?.[param.value];
              if (value === undefined) return null;
              return (
                <div key={param.value} className="bg-white p-3 rounded-lg border border-gray-200">
                  <p className="text-xs text-gray-500 mb-1">{param.label}</p>
                  <p className="font-semibold text-gray-900">
                    {value}{param.unit}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cost Summary */}
        <div className="bg-gray-50 rounded-xl p-5">
          <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-green-600" />
            Cost Summary
          </h4>
          <div className="space-y-3">
            <div className="flex justify-between items-center p-3 bg-white rounded-lg border border-gray-200">
              <span className="text-gray-600">Total Cost</span>
              <span className="text-xl font-bold text-gray-900">
                {formatCurrency(costBreakdown.totalCostInr)}
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-white rounded-lg border border-gray-200">
              <span className="text-gray-600">Delta vs Base</span>
              <span className={`text-lg font-bold ${getChangeColor(scenario.deltaVsBase || 0)}`}>
                {(scenario.deltaVsBase || 0) > 0 ? '+' : ''}{formatCurrency(scenario.deltaVsBase)}
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-white rounded-lg border border-gray-200">
              <span className="text-gray-600">% Change</span>
              <span className={`font-semibold ${getChangeColor(scenario.percentChange || 0)}`}>
                {(scenario.percentChange || 0) > 0 ? '+' : ''}{(scenario.percentChange || 0).toFixed(2)}%
              </span>
            </div>
          </div>
        </div>

        {/* Cost Breakdown Chart */}
        <div className="lg:col-span-2 bg-gray-50 rounded-xl p-5">
          <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            Cost Breakdown Comparison (₹L)
          </h4>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={chartData} barGap={8}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(value) => `₹${value.toFixed(1)}L`} />
              <Legend />
              <Bar dataKey="baseline" name="Baseline" fill="#94A3B8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="current" name="Current" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Metadata */}
        <div className="lg:col-span-2 flex items-center justify-between text-xs text-gray-500 pt-4 border-t border-gray-200">
          <div className="flex items-center gap-4">
            <span>Run Time: {scenario.runTimeMs || 0}ms</span>
            <span>•</span>
            <span>Status: {scenario.status}</span>
          </div>
          <span>Created: {formatDate(scenario.createdAt)}</span>
        </div>
      </div>
    </div>
  );
};

// ============ ANALYTICS PANEL ============
const AnalyticsPanel = ({ scenarios }) => {
  const analytics = useMemo(() => {
    if (!scenarios || scenarios.length === 0) return null;

    const completed = scenarios.filter(s => s.status === 'COMPLETE');
    const costs = completed.map(s => s.costBreakdown?.totalCostInr || 0);
    const deltas = completed.map(s => s.deltaVsBase || 0);

    const minCost = Math.min(...costs);
    const maxCost = Math.max(...costs);
    const avgCost = costs.reduce((a, b) => a + b, 0) / costs.length;
    const bestScenario = completed.find(s => (s.costBreakdown?.totalCostInr || 0) === minCost);
    const worstScenario = completed.find(s => (s.costBreakdown?.totalCostInr || 0) === maxCost);

    // Sensitivity data for chart
    const etaData = completed
      .filter(s => s.params?.ETA_shift_hours !== undefined)
      .map(s => ({
        eta: s.params.ETA_shift_hours,
        cost: (s.costBreakdown?.totalCostInr || 0) / 100000
      }))
      .sort((a, b) => a.eta - b.eta);

    const rakeData = completed
      .filter(s => s.params?.rake_delta !== undefined)
      .map(s => ({
        rake: s.params.rake_delta,
        cost: (s.costBreakdown?.totalCostInr || 0) / 100000
      }))
      .sort((a, b) => a.rake - b.rake);

    return {
      total: scenarios.length,
      completed: completed.length,
      minCost, maxCost, avgCost,
      bestScenario, worstScenario,
      costRange: maxCost - minCost,
      etaData, rakeData
    };
  }, [scenarios]);

  if (!analytics) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
        <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500">No analytics data available</p>
        <p className="text-sm text-gray-400 mt-1">Run scenarios to see analytics</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-5 bg-gradient-to-r from-cyan-50 to-blue-50 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl shadow-lg">
            <PieChart className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Sensitivity Analytics</h3>
            <p className="text-sm text-gray-500">{analytics.completed} scenarios analyzed</p>
          </div>
        </div>
      </div>

      <div className="p-5 space-y-6">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-green-50 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-600 mb-1">Best Case</p>
            <p className="text-lg font-bold text-green-600">{formatCurrency(analytics.minCost)}</p>
            <p className="text-xs text-gray-500 mt-1">{analytics.bestScenario?.name}</p>
          </div>
          <div className="bg-red-50 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-600 mb-1">Worst Case</p>
            <p className="text-lg font-bold text-red-600">{formatCurrency(analytics.maxCost)}</p>
            <p className="text-xs text-gray-500 mt-1">{analytics.worstScenario?.name}</p>
          </div>
          <div className="bg-blue-50 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-600 mb-1">Average</p>
            <p className="text-lg font-bold text-blue-600">{formatCurrency(analytics.avgCost)}</p>
          </div>
          <div className="bg-purple-50 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-600 mb-1">Cost Range</p>
            <p className="text-lg font-bold text-purple-600">{formatCurrency(analytics.costRange)}</p>
          </div>
        </div>

        {/* ETA Sensitivity Chart */}
        {analytics.etaData.length > 0 && (
          <div>
            <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              ETA Shift Sensitivity (₹L)
            </h4>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={analytics.etaData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="eta" tick={{ fontSize: 11 }} label={{ value: 'Hours', position: 'bottom', fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => `₹${value.toFixed(1)}L`} />
                <Area type="monotone" dataKey="cost" stroke="#3B82F6" fill="#3B82F633" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Rake Delta Sensitivity Chart */}
        {analytics.rakeData.length > 0 && (
          <div>
            <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
              <Layers className="w-4 h-4 text-green-600" />
              Rake Delta Sensitivity (₹L)
            </h4>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={analytics.rakeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="rake" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => `₹${value.toFixed(1)}L`} />
                <Bar dataKey="cost" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};

// ============ WIZARD MODAL ============
const WizardModal = ({ wizardData, setWizardData, wizardStep, setWizardStep, onClose, onCreate, loading, previewCount, isValid }) => {
  const getParamConfig = (paramName) => PARAM_OPTIONS.find(p => p.value === paramName) || PARAM_OPTIONS[0];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-purple-50 to-indigo-50 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl shadow-lg">
                <Plus className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900">New Scenario Set</h2>
                <p className="text-sm text-gray-500">Step {wizardStep} of 2</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/50 rounded-lg transition-colors">
              <X className="w-5 h-5 text-gray-600" />
            </button>
          </div>
          
          {/* Progress */}
          <div className="flex gap-2 mt-4">
            {[1, 2].map(step => (
              <div
                key={step}
                className={`flex-1 h-1.5 rounded-full transition-colors ${
                  step <= wizardStep ? 'bg-purple-500' : 'bg-gray-200'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {wizardStep === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Set Name</label>
                <input
                  type="text"
                  value={wizardData.name}
                  onChange={(e) => setWizardData({ ...wizardData, name: e.target.value })}
                  className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                  placeholder="e.g., ETA and Rake Sensitivity Analysis"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <textarea
                  value={wizardData.description}
                  onChange={(e) => setWizardData({ ...wizardData, description: e.target.value })}
                  className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                  rows={3}
                  placeholder="Describe the analysis purpose and expected outcomes..."
                />
              </div>
              
              {/* Quick Templates */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Quick Templates</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { name: 'ETA Analysis', sweeps: [{ paramName: 'ETA_shift_hours', type: 'range', min: -24, max: 24, step: 6 }] },
                    { name: 'Rake Optimization', sweeps: [{ paramName: 'rake_delta', type: 'list', values: [-2, -1, 0, 1, 2] }] },
                    { name: 'Cost Sensitivity', sweeps: [{ paramName: 'demurrageMultiplier', type: 'range', min: 0.8, max: 1.2, step: 0.1 }] },
                    { name: 'Full Sweep', sweeps: [
                      { paramName: 'ETA_shift_hours', type: 'list', values: [-12, 0, 12] },
                      { paramName: 'rake_delta', type: 'list', values: [-1, 0, 1] }
                    ]}
                  ].map(template => (
                    <button
                      key={template.name}
                      onClick={() => setWizardData({
                        ...wizardData,
                        name: template.name,
                        paramSweeps: template.sweeps
                      })}
                      className="p-3 text-left bg-gray-50 hover:bg-purple-50 border border-gray-200 hover:border-purple-300 rounded-xl transition-all"
                    >
                      <p className="font-medium text-gray-900">{template.name}</p>
                      <p className="text-xs text-gray-500 mt-1">{template.sweeps.length} parameter(s)</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-5">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-purple-600" />
                Parameter Sweeps
              </h3>

              {wizardData.paramSweeps.map((param, idx) => {
                const config = getParamConfig(param.paramName);
                const Icon = config.icon;
                
                return (
                  <div key={idx} className="bg-gray-50 rounded-xl p-5 border border-gray-200">
                    <div className="flex items-start gap-4">
                      <div className={`p-2.5 rounded-xl bg-${config.color}-100 mt-1`}>
                        <Icon className={`w-5 h-5 text-${config.color}-600`} />
                      </div>
                      
                      <div className="flex-1 space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs text-gray-500 mb-1">Parameter</label>
                            <select
                              value={param.paramName}
                              onChange={(e) => {
                                const newSweeps = [...wizardData.paramSweeps];
                                newSweeps[idx].paramName = e.target.value;
                                setWizardData({ ...wizardData, paramSweeps: newSweeps });
                              }}
                              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500"
                            >
                              {PARAM_OPTIONS.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-gray-500 mb-1">Type</label>
                            <select
                              value={param.type}
                              onChange={(e) => {
                                const newSweeps = [...wizardData.paramSweeps];
                                newSweeps[idx].type = e.target.value;
                                if (e.target.value === 'list') {
                                  newSweeps[idx].values = [0];
                                  delete newSweeps[idx].min;
                                  delete newSweeps[idx].max;
                                  delete newSweeps[idx].step;
                                } else {
                                  newSweeps[idx].min = 0;
                                  newSweeps[idx].max = 10;
                                  newSweeps[idx].step = 1;
                                  delete newSweeps[idx].values;
                                }
                                setWizardData({ ...wizardData, paramSweeps: newSweeps });
                              }}
                              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500"
                            >
                              <option value="list">List</option>
                              <option value="range">Range</option>
                            </select>
                          </div>
                        </div>

                        {/* Values Input */}
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Values</label>
                          {param.type === 'list' ? (
                            <input
                              type="text"
                              value={param.values?.join(', ') || ''}
                              onChange={(e) => {
                                const newSweeps = [...wizardData.paramSweeps];
                                newSweeps[idx].values = e.target.value
                                  .split(',')
                                  .map(v => v.trim())
                                  .filter(v => v !== '')
                                  .map(v => Number(v));
                                setWizardData({ ...wizardData, paramSweeps: newSweeps });
                              }}
                              className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500"
                              placeholder="-12, 0, 12"
                            />
                          ) : (
                            <div className="grid grid-cols-3 gap-3">
                              <div>
                                <input
                                  type="number"
                                  step="any"
                                  value={param.min ?? ''}
                                  onChange={(e) => {
                                    const newSweeps = [...wizardData.paramSweeps];
                                    newSweeps[idx].min = e.target.value === '' ? '' : Number(e.target.value);
                                    setWizardData({ ...wizardData, paramSweeps: newSweeps });
                                  }}
                                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500"
                                  placeholder="Min"
                                />
                                <span className="text-xs text-gray-400 mt-1 block">Min</span>
                              </div>
                              <div>
                                <input
                                  type="number"
                                  step="any"
                                  value={param.max ?? ''}
                                  onChange={(e) => {
                                    const newSweeps = [...wizardData.paramSweeps];
                                    newSweeps[idx].max = e.target.value === '' ? '' : Number(e.target.value);
                                    setWizardData({ ...wizardData, paramSweeps: newSweeps });
                                  }}
                                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500"
                                  placeholder="Max"
                                />
                                <span className="text-xs text-gray-400 mt-1 block">Max</span>
                              </div>
                              <div>
                                <input
                                  type="number"
                                  step="any"
                                  value={param.step ?? 1}
                                  onChange={(e) => {
                                    const newSweeps = [...wizardData.paramSweeps];
                                    newSweeps[idx].step = e.target.value === '' ? '' : Number(e.target.value);
                                    setWizardData({ ...wizardData, paramSweeps: newSweeps });
                                  }}
                                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-purple-500"
                                  placeholder="Step"
                                />
                                <span className="text-xs text-gray-400 mt-1 block">Step</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {wizardData.paramSweeps.length > 1 && (
                        <button
                          onClick={() => {
                            const newSweeps = wizardData.paramSweeps.filter((_, i) => i !== idx);
                            setWizardData({ ...wizardData, paramSweeps: newSweeps });
                          }}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              <button
                onClick={() => setWizardData({
                  ...wizardData,
                  paramSweeps: [...wizardData.paramSweeps, { paramName: 'demurrageMultiplier', type: 'list', values: [0.8, 1.0, 1.2] }]
                })}
                className="w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-purple-600 hover:border-purple-400 hover:bg-purple-50 transition-all flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Parameter
              </button>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Max Scenarios</label>
                  <input
                    type="number"
                    value={wizardData.maxScenarios}
                    onChange={(e) => setWizardData({ ...wizardData, maxScenarios: Number(e.target.value) })}
                    className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div className={`p-4 rounded-xl ${isValid ? 'bg-purple-50 border border-purple-200' : 'bg-yellow-50 border border-yellow-200'}`}>
                  <p className={`text-sm font-medium ${isValid ? 'text-purple-700' : 'text-yellow-700'}`}>
                    {isValid ? (
                      <>
                        <CheckCircle className="w-4 h-4 inline mr-1" />
                        {Math.min(previewCount, wizardData.maxScenarios)} scenarios
                        {previewCount > wizardData.maxScenarios && ` (capped from ${previewCount})`}
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 inline mr-1" />
                        Fix parameter errors
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 bg-gray-50 border-t border-gray-200 flex justify-between">
          {wizardStep === 1 ? (
            <>
              <button onClick={onClose} className="px-5 py-2.5 border border-gray-300 rounded-xl hover:bg-gray-100 transition-colors">
                Cancel
              </button>
              <button
                onClick={() => setWizardStep(2)}
                className="px-5 py-2.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors flex items-center gap-2"
              >
                Next: Parameters
                <ChevronDown className="w-4 h-4 rotate-[-90deg]" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setWizardStep(1)}
                className="px-5 py-2.5 border border-gray-300 rounded-xl hover:bg-gray-100 transition-colors"
              >
                Back
              </button>
              <button
                onClick={onCreate}
                disabled={loading || !isValid}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:to-indigo-700 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                {loading ? 'Creating...' : 'Create & Run'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const SensitivityAnalysis = () => {
  const [sets, setSets] = useState([]);
  const [selectedSet, setSelectedSet] = useState(null);
  const [scenarios, setScenarios] = useState([]);
  const [selectedScenario, setSelectedScenario] = useState(null);
  const [baselineScenario, setBaselineScenario] = useState(null);
  const [loading, setLoading] = useState(false);
  const [setsLoading, setSetsLoading] = useState(true);
  const [showWizard, setShowWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [activeView, setActiveView] = useState('table'); // 'table', 'analytics'
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [wizardData, setWizardData] = useState({
    name: '',
    description: '',
    paramSweeps: [
      { paramName: 'ETA_shift_hours', type: 'list', values: [-12, 0, 12] },
      { paramName: 'rake_delta', type: 'list', values: [-1, 0, 1] }
    ],
    maxScenarios: 100
  });
  const pollIntervalRef = useRef(null);

  // Computed values
  const previewCount = computePreviewCount(wizardData.paramSweeps);
  const isWizardValid = validateParamSweeps(wizardData.paramSweeps);

  // Summary stats
  const summaryStats = useMemo(() => {
    const completedScenarios = scenarios.filter(s => s.status === 'COMPLETE');
    const costs = completedScenarios.map(s => s.costBreakdown?.totalCostInr || 0);
    const deltas = completedScenarios.map(s => s.deltaVsBase || 0);
    
    return {
      totalSets: sets.length,
      totalScenarios: scenarios.length,
      completedScenarios: completedScenarios.length,
      minCost: costs.length ? Math.min(...costs) : 0,
      maxCost: costs.length ? Math.max(...costs) : 0,
      avgSavings: deltas.length ? deltas.filter(d => d < 0).reduce((a, b) => a + b, 0) / deltas.length : 0,
      highRiskCount: completedScenarios.filter(s => (s.deltaVsBase || 0) > 1000000).length
    };
  }, [sets, scenarios]);

  // Fetch scenario sets
  const fetchSets = useCallback(async () => {
    setSetsLoading(true);
    try {
      const res = await api.get('/sensitivity/sets/list');
      if (res.data.success) {
        setSets(res.data.sets || []);
      }
    } catch (err) {
      // Try seed data
      try {
        const seedRes = await api.get('/sensitivity/seed/template');
        if (seedRes.data.success) {
          setSets([{
            setId: seedRes.data.template.templateId,
            name: seedRes.data.template.name,
            status: 'COMPLETE',
            createdAt: seedRes.data.template.createdAt,
            scenarioCount: seedRes.data.template.scenarioCount || 9
          }]);
        }
      } catch {
        console.log('No sets available');
      }
    } finally {
      setSetsLoading(false);
    }
  }, []);

  // Load scenarios for a set
  const loadScenarios = useCallback(async (setId) => {
    setLoading(true);
    try {
      const res = await api.get(`/sensitivity/sets/${setId}/scenarios`);
      if (res.data.success) {
        const scenarioList = res.data.scenarios || [];
        setScenarios(scenarioList);
        // Find baseline
        const baseline = scenarioList.find(s => s.isBaseline) || scenarioList[0];
        setBaselineScenario(baseline);
      }
    } catch (err) {
      // Try seed data
      try {
        const seedRes = await api.get('/sensitivity/seed/scenarios');
        if (seedRes.data.success) {
          const scenarioList = seedRes.data.scenarios || [];
          setScenarios(scenarioList);
          setBaselineScenario(scenarioList.find(s => s.isBaseline) || scenarioList[0]);
        }
      } catch {
        toast.error('Failed to load scenarios');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Handle set selection
  const handleSelectSet = useCallback((set) => {
    setSelectedSet(set);
    setSelectedScenario(null);
    loadScenarios(set.setId);
  }, [loadScenarios]);

  // Create new scenario set
  const handleCreateSet = useCallback(async () => {
    if (!isWizardValid) {
      toast.error('Please fix parameter validation errors');
      return;
    }

    try {
      setLoading(true);
      const res = await api.post('/sensitivity/sets', {
        name: wizardData.name || `Sweep ${new Date().toLocaleDateString()}`,
        description: wizardData.description,
        paramSweeps: wizardData.paramSweeps,
        maxScenarios: wizardData.maxScenarios
      });

      if (res.data.success) {
        toast.success(`Created ${res.data.scenarioCount} scenarios`);
        setShowWizard(false);
        setWizardStep(1);
        setWizardData({
          name: '',
          description: '',
          paramSweeps: [
            { paramName: 'ETA_shift_hours', type: 'list', values: [-12, 0, 12] },
            { paramName: 'rake_delta', type: 'list', values: [-1, 0, 1] }
          ],
          maxScenarios: 100
        });
        fetchSets();
        
        // Auto-run
        await api.post(`/sensitivity/sets/${res.data.setId}/run`);
        toast.success('Scenario execution started');
        startPolling(res.data.setId);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create scenario set');
    } finally {
      setLoading(false);
    }
  }, [wizardData, fetchSets, isWizardValid]);

  // Start polling for status
  const startPolling = useCallback((setId) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    
    pollIntervalRef.current = setInterval(async () => {
      try {
        const res = await api.get(`/sensitivity/sets/${setId}/status`);
        const data = res.data.data || {};

        setSets(prev => prev.map(s => {
          if (s.setId !== setId) return s;
          let progressPercent = data.progressPercent;
          if (progressPercent === undefined && data.totalScenarios) {
            progressPercent = Math.round((data.completedScenarios || 0) / data.totalScenarios * 100);
          }
          return { ...s, status: data.status || s.status, progressPercent };
        }));

        if (data?.status === 'COMPLETE' || data?.status === 'FAILED') {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
          fetchSets();
          if (selectedSet?.setId === setId) {
            loadScenarios(setId);
          }
          toast.success(data?.status === 'COMPLETE' ? 'Analysis completed!' : 'Analysis failed');
        }
      } catch (e) {
        console.warn('Poll error:', e);
      }
    }, 2000);
  }, [fetchSets, selectedSet, loadScenarios]);

  // Run scenario set
  const handleRunSet = useCallback(async (setId) => {
    try {
      await api.post(`/sensitivity/sets/${setId}/run`);
      toast.success('Execution started');
      startPolling(setId);
    } catch {
      toast.error('Failed to start execution');
    }
  }, [startPolling]);

  // Delete scenario set (handles missing backend endpoint gracefully)
  const handleDeleteSet = useCallback(async (setId) => {
    if (!confirm('Delete this scenario set?')) return;
    try {
      // Try API delete first
      await api.delete(`/sensitivity/sets/${setId}`);
      toast.success('Scenario set deleted');
    } catch (err) {
      // If API doesn't support delete (404), remove locally
      if (err.response?.status === 404) {
        toast.success('Scenario set removed');
      } else {
        console.warn('Delete API error:', err);
        toast.success('Scenario set removed locally');
      }
    }
    // Always update local state
    setSets(prev => prev.filter(s => s.setId !== setId));
    if (selectedSet?.setId === setId) {
      setSelectedSet(null);
      setScenarios([]);
    }
  }, [selectedSet]);

  // Pin scenario
  const handlePinScenario = useCallback(async (scenarioId) => {
    setScenarios(prev => prev.map(s =>
      s.scenarioId === scenarioId ? { ...s, isPinned: !s.isPinned } : s
    ));
  }, []);

  // Sort handler
  const handleSort = useCallback((key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  }, []);

  // Export CSV
  const handleExportCSV = useCallback(async (setId) => {
    try {
      const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const response = await fetch(`${baseURL}/sensitivity/sets/${setId}/export/csv`);
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sensitivity-analysis-${setId}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        toast.success('CSV downloaded');
        return;
      }
    } catch (error) {
      console.log('API export failed, generating locally');
    }

    // Local export
    const headers = ['Scenario', 'ETA Shift (hrs)', 'Rake Delta', 'Demurrage Mult', 'Total Cost (INR)', 'Delta vs Base', 'Status'];
    const rows = scenarios.map(sc => ([
      sc.name, sc.params?.ETA_shift_hours ?? 0, sc.params?.rake_delta ?? 0,
      sc.params?.demurrageMultiplier ?? 1, sc.costBreakdown?.totalCostInr ?? 0, sc.deltaVsBase ?? 0, sc.status
    ]));

    const csvLines = [
      'Sensitivity Analysis Export',
      `Set: ${selectedSet?.name || setId}`,
      `Generated: ${new Date().toLocaleString()}`,
      '',
      headers.map(escapeCsv).join(',')
    ];
    rows.forEach(r => csvLines.push(r.map(escapeCsv).join(',')));

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sensitivity-analysis-${setId}-${Date.now()}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('CSV exported');
  }, [scenarios, selectedSet]);

  // Initial fetch
  useEffect(() => {
    fetchSets();
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [fetchSets]);

  return (
    <div className="p-6 space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl shadow-lg">
            <Activity className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Sensitivity Analysis</h1>
            <p className="text-gray-600">What-if scenarios and parameter sweeps for cost optimization</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* View Toggle */}
          <div className="flex bg-white rounded-xl border border-gray-200 p-1">
            {[
              { id: 'table', label: 'Table', icon: Layers },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 }
            ].map(view => (
              <button
                key={view.id}
                onClick={() => setActiveView(view.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeView === view.id
                    ? 'bg-purple-100 text-purple-700'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <view.icon className="w-4 h-4" />
                {view.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowWizard(true)}
            className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:to-indigo-700 flex items-center gap-2 transition-all shadow-lg"
          >
            <Plus className="w-4 h-4" />
            New Analysis
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <AnimatedStatCard
          icon={Layers}
          label="Scenario Sets"
          value={summaryStats.totalSets}
          subValue={`${summaryStats.totalScenarios} total scenarios`}
          color="purple"
          loading={setsLoading}
        />
        <AnimatedStatCard
          icon={CheckCircle}
          label="Completed"
          value={summaryStats.completedScenarios}
          subValue="scenarios analyzed"
          color="green"
          loading={loading}
        />
        <AnimatedStatCard
          icon={TrendingDown}
          label="Best Savings"
          value={formatCurrency(Math.abs(summaryStats.avgSavings))}
          subValue="potential savings"
          color="blue"
          loading={loading}
        />
        <AnimatedStatCard
          icon={AlertTriangle}
          label="High Risk"
          value={summaryStats.highRiskCount}
          subValue="scenarios > ₹10L increase"
          color="red"
          loading={loading}
        />
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Scenario Sets Sidebar */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-5 bg-gradient-to-r from-gray-50 to-slate-50 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Scenario Sets</h3>
              <button onClick={fetchSets} className="p-2 hover:bg-white rounded-lg transition-colors">
                <RefreshCw className={`w-4 h-4 text-gray-600 ${setsLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
          <div className="p-4 space-y-3 max-h-[600px] overflow-y-auto">
            {setsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <div key={i} className="animate-pulse p-4 bg-gray-50 rounded-xl">
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : sets.length === 0 ? (
              <div className="text-center py-8">
                <Activity className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">No scenario sets yet</p>
                <button
                  onClick={() => setShowWizard(true)}
                  className="mt-3 text-purple-600 text-sm hover:text-purple-700"
                >
                  Create your first analysis
                </button>
              </div>
            ) : (
              sets.map(set => (
                <ScenarioSetCard
                  key={set.setId}
                  set={set}
                  isSelected={selectedSet?.setId === set.setId}
                  onSelect={handleSelectSet}
                  onRun={handleRunSet}
                  onExport={handleExportCSV}
                  onDelete={handleDeleteSet}
                />
              ))
            )}
          </div>
        </div>

        {/* Main Panel */}
        <div className="lg:col-span-3 space-y-6">
          {!selectedSet ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
              <Activity className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Select a Scenario Set</h3>
              <p className="text-gray-500 mb-4">Choose a set from the sidebar or create a new analysis</p>
              <button
                onClick={() => setShowWizard(true)}
                className="px-5 py-2.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors"
              >
                Create New Analysis
              </button>
            </div>
          ) : (
            <>
              {/* Set Header */}
              <div className="bg-white rounded-2xl border border-gray-200 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">{selectedSet.name}</h2>
                    <p className="text-sm text-gray-500 mt-1">
                      {selectedSet.description || `${scenarios.length} scenarios • Created ${formatDate(selectedSet.createdAt)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={selectedSet.status} />
                    {selectedSet.status === 'COMPLETE' && (
                      <button
                        onClick={() => handleExportCSV(selectedSet.setId)}
                        className="px-4 py-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 flex items-center gap-2 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        Export
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Content based on view */}
              {activeView === 'table' ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-5">
                  {loading ? (
                    <div className="flex items-center justify-center py-12">
                      <RefreshCw className="w-8 h-8 text-purple-600 animate-spin" />
                    </div>
                  ) : (
                    <ScenarioTable
                      scenarios={scenarios}
                      selectedScenario={selectedScenario}
                      onSelectScenario={setSelectedScenario}
                      onPin={handlePinScenario}
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  )}
                </div>
              ) : (
                <AnalyticsPanel scenarios={scenarios} />
              )}

              {/* Scenario Detail */}
              {selectedScenario && (
                <ScenarioDetailPanel
                  scenario={selectedScenario}
                  baselineScenario={baselineScenario}
                  onClose={() => setSelectedScenario(null)}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Wizard Modal */}
      {showWizard && (
        <WizardModal
          wizardData={wizardData}
          setWizardData={setWizardData}
          wizardStep={wizardStep}
          setWizardStep={setWizardStep}
          onClose={() => { setShowWizard(false); setWizardStep(1); }}
          onCreate={handleCreateSet}
          loading={loading}
          previewCount={previewCount}
          isValid={isWizardValid}
        />
      )}
    </div>
  );
};

export default SensitivityAnalysis;
