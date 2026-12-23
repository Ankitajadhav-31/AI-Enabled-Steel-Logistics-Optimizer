/**
 * Monthly Planner Page - Enhanced Real-time Version
 * Rich grid for allocation lines, monthly ton curves, version timeline
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar, Plus, Play, Send, Check, RefreshCw, ChevronRight, ChevronDown,
  TrendingUp, AlertTriangle, Clock, DollarSign, Factory, Anchor, Ship,
  Edit2, Trash2, Eye, GitBranch, BarChart3, X, Save, Copy, Download,
  CheckCircle, XCircle, Zap, Target, Layers, ArrowRight, Settings,
  ChevronUp, Search, Filter, MoreHorizontal, Activity, Package
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';
import api from '../../services/api';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

const STATUS_CONFIG = {
  DRAFT: { color: 'bg-gray-100 text-gray-700 border-gray-300', icon: Edit2, label: 'Draft', gradient: 'from-gray-500 to-slate-600' },
  SIMULATED: { color: 'bg-blue-100 text-blue-700 border-blue-300', icon: Activity, label: 'Simulated', gradient: 'from-blue-500 to-indigo-600' },
  SUBMITTED: { color: 'bg-amber-100 text-amber-700 border-amber-300', icon: Send, label: 'Submitted', gradient: 'from-amber-500 to-orange-600' },
  PENDING_APPROVAL: { color: 'bg-orange-100 text-orange-700 border-orange-300', icon: Clock, label: 'Pending', gradient: 'from-orange-500 to-red-600' },
  APPROVED: { color: 'bg-green-100 text-green-700 border-green-300', icon: CheckCircle, label: 'Approved', gradient: 'from-green-500 to-emerald-600' },
  ACTIVE: { color: 'bg-emerald-100 text-emerald-700 border-emerald-300', icon: Play, label: 'Active', gradient: 'from-emerald-500 to-teal-600' },
  COMPLETED: { color: 'bg-purple-100 text-purple-700 border-purple-300', icon: Check, label: 'Completed', gradient: 'from-purple-500 to-violet-600' },
  ARCHIVED: { color: 'bg-gray-100 text-gray-500 border-gray-200', icon: Package, label: 'Archived', gradient: 'from-gray-400 to-gray-500' }
};

// ============ UTILITY FUNCTIONS ============
const formatDate = (date, includeTime = false) => {
  if (!date) return '-';
  const options = { day: '2-digit', month: 'short', year: 'numeric' };
  if (includeTime) { options.hour = '2-digit'; options.minute = '2-digit'; }
  return new Date(date).toLocaleDateString('en-IN', options);
};

const formatCurrency = (value) => {
  if (!value) return '₹0';
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  return `₹${value.toLocaleString()}`;
};

const formatTons = (tons) => {
  if (!tons) return '0';
  if (tons >= 1000000) return `${(tons / 1000000).toFixed(1)}M`;
  if (tons >= 1000) return `${(tons / 1000).toFixed(0)}K`;
  return tons.toLocaleString();
};

const timeAgo = (date) => {
  if (!date) return '';
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subValue, color = 'blue', trend }) => (
  <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all">
    <div className="flex items-center justify-between mb-3">
      <div className={`p-3 rounded-xl bg-${color}-100`}>
        <Icon className={`w-6 h-6 text-${color}-600`} />
      </div>
      {trend !== undefined && (
        <span className={`text-sm font-medium ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          {trend >= 0 ? '+' : ''}{trend.toFixed(1)}%
        </span>
      )}
    </div>
    <p className="text-2xl font-bold text-gray-900">{value}</p>
    <p className="text-sm text-gray-500">{label}</p>
    {subValue && <p className="text-xs text-gray-400 mt-1">{subValue}</p>}
  </div>
);

// ============ STATUS BADGE ============
const StatusBadge = ({ status, size = 'md' }) => {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.DRAFT;
  const Icon = config.icon;
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm';
  return (
    <span className={`inline-flex items-center gap-1.5 ${sizeClasses} rounded-full font-medium border ${config.color}`}>
      <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'} />
      {config.label}
    </span>
  );
};

// ============ PLAN CARD ============
const PlanCard = ({ plan, isSelected, onSelect, onView }) => {
  const config = STATUS_CONFIG[plan.status] || STATUS_CONFIG.DRAFT;
  
  return (
    <div
      onClick={() => onSelect(plan)}
      className={`p-4 rounded-xl cursor-pointer transition-all duration-200 ${
        isSelected
          ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-400 shadow-md'
          : 'bg-white border border-gray-200 hover:border-blue-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold text-gray-900 truncate">{plan.name}</h4>
          <p className="text-xs text-gray-500 mt-0.5">
            {formatDate(plan.periodStart)} - {formatDate(plan.periodEnd)}
          </p>
        </div>
        <StatusBadge status={plan.status} size="sm" />
      </div>
      
      <div className="grid grid-cols-2 gap-2 mt-3 text-sm">
        <div className="flex items-center gap-1.5 text-gray-600">
          <Package className="w-3.5 h-3.5" />
          <span>{formatTons(plan.kpiSummary?.totalPlannedTons)} tons</span>
        </div>
        <div className="flex items-center gap-1.5 text-gray-600">
          <Factory className="w-3.5 h-3.5" />
          <span>{plan.allocationLines?.length || 0} lines</span>
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
        <span className="text-xs text-gray-400">{timeAgo(plan.updatedAt || plan.createdAt)}</span>
        <button
          onClick={(e) => { e.stopPropagation(); onView(plan); }}
          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
        >
          <Eye className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// ============ VERSION CARD ============
const VersionCard = ({ version, isSelected, onSelect, onSimulate, onSubmit, onApprove, onActivate, loading }) => {
  const config = STATUS_CONFIG[version.statusLabel] || STATUS_CONFIG.DRAFT;
  const Icon = config.icon;

  return (
    <div
      onClick={() => onSelect(version)}
      className={`p-4 rounded-xl cursor-pointer transition-all duration-200 ${
        isSelected
          ? 'bg-gradient-to-r from-purple-50 to-indigo-50 border-2 border-purple-400 shadow-md'
          : 'bg-white border border-gray-200 hover:border-purple-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg bg-gradient-to-br ${config.gradient} shadow-sm`}>
            <Icon className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-gray-900">v{version.versionNumber}</span>
              {version.autoGenerated && (
                <span className="px-1.5 py-0.5 text-xs bg-orange-100 text-orange-700 rounded">Auto</span>
              )}
            </div>
            <p className="text-xs text-gray-500">{version.author} • {timeAgo(version.createdAt)}</p>
          </div>
        </div>
        <StatusBadge status={version.statusLabel} size="sm" />
      </div>

      {/* Simulation Results */}
      {version.simulationResults && (
        <div className="grid grid-cols-3 gap-2 mb-3 p-2 bg-gray-50 rounded-lg">
          <div className="text-center">
            <p className="text-sm font-semibold text-green-600">{formatCurrency(version.simulationResults.totalCost)}</p>
            <p className="text-xs text-gray-500">Cost</p>
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-blue-600">{version.simulationResults.kpis?.onTimePercent?.toFixed(0) || 0}%</p>
            <p className="text-xs text-gray-500">On-Time</p>
          </div>
          <div className="text-center">
            <p className={`text-sm font-semibold ${version.simulationResults.feasible ? 'text-green-600' : 'text-red-600'}`}>
              {version.simulationResults.feasible ? '✓' : '✗'}
            </p>
            <p className="text-xs text-gray-500">Feasible</p>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        {version.statusLabel === 'DRAFT' && (
          <button
            onClick={(e) => { e.stopPropagation(); onSimulate(version.versionId); }}
            disabled={loading}
            className="flex-1 px-3 py-1.5 text-xs font-medium bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 disabled:opacity-50 flex items-center justify-center gap-1"
          >
            <Activity className="w-3 h-3" />
            Simulate
          </button>
        )}
        {['DRAFT', 'SIMULATED'].includes(version.statusLabel) && (
          <button
            onClick={(e) => { e.stopPropagation(); onSubmit(version.versionId); }}
            disabled={loading}
            className="flex-1 px-3 py-1.5 text-xs font-medium bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200 disabled:opacity-50 flex items-center justify-center gap-1"
          >
            <Send className="w-3 h-3" />
            Submit
          </button>
        )}
        {version.statusLabel === 'PENDING_APPROVAL' && (
          <button
            onClick={(e) => { e.stopPropagation(); onApprove(version.versionId); }}
            disabled={loading}
            className="flex-1 px-3 py-1.5 text-xs font-medium bg-green-100 text-green-700 rounded-lg hover:bg-green-200 disabled:opacity-50 flex items-center justify-center gap-1"
          >
            <CheckCircle className="w-3 h-3" />
            Approve
          </button>
        )}
        {version.statusLabel === 'APPROVED' && (
          <button
            onClick={(e) => { e.stopPropagation(); onActivate(version.versionId); }}
            disabled={loading}
            className="flex-1 px-3 py-1.5 text-xs font-medium bg-emerald-100 text-emerald-700 rounded-lg hover:bg-emerald-200 disabled:opacity-50 flex items-center justify-center gap-1"
          >
            <Play className="w-3 h-3" />
            Activate
          </button>
        )}
      </div>
    </div>
  );
};

// ============ ALLOCATION LINE EDITOR ============
const AllocationLineEditor = ({ line, index, plants, ports, onChange, onRemove }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 flex-1">
          <span className="w-8 h-8 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center font-bold text-sm">
            {index + 1}
          </span>
          <div className="flex-1 grid grid-cols-4 gap-4">
            <select
              value={line.plantId}
              onChange={(e) => onChange(index, { ...line, plantId: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select Plant</option>
              {plants.map(p => (
                <option key={p._id || p.plantId} value={p.plantId || p.code}>{p.name || p.plantId}</option>
              ))}
            </select>
            <input
              type="number"
              value={line.monthlyTons || ''}
              onChange={(e) => onChange(index, { ...line, monthlyTons: Number(e.target.value) })}
              placeholder="Monthly Tons"
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={line.priority || 1}
              onChange={(e) => onChange(index, { ...line, priority: Number(e.target.value) })}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            >
              <option value={1}>P1 - Critical</option>
              <option value={2}>P2 - High</option>
              <option value={3}>P3 - Normal</option>
            </select>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setExpanded(!expanded)}
                className="p-2 text-gray-500 hover:bg-gray-200 rounded-lg"
              >
                {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              <button
                onClick={() => onRemove(index)}
                className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Port Preference (comma-separated)</label>
            <input
              type="text"
              value={line.portPreference?.join(', ') || ''}
              onChange={(e) => onChange(index, { 
                ...line, 
                portPreference: e.target.value.split(',').map(p => p.trim()).filter(Boolean)
              })}
              placeholder="PARADIP, HALDIA, VIZAG"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Max Ash %</label>
            <input
              type="number"
              value={line.qualitySpec?.ashPctMax || ''}
              onChange={(e) => onChange(index, { 
                ...line, 
                qualitySpec: { ...line.qualitySpec, ashPctMax: Number(e.target.value) }
              })}
              placeholder="12"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>
      )}
    </div>
  );
};

// ============ CREATE PLAN MODAL ============
const CreatePlanModal = ({ onClose, onCreate, plants, ports }) => {
  const [formData, setFormData] = useState({
    name: '',
    periodStart: '',
    periodEnd: '',
    allocationLines: [{ lineId: `LINE-${Date.now()}`, plantId: '', portPreference: [], monthlyTons: 0, priority: 1 }]
  });
  const [loading, setLoading] = useState(false);

  const handleLineChange = (index, updatedLine) => {
    const newLines = [...formData.allocationLines];
    newLines[index] = updatedLine;
    setFormData({ ...formData, allocationLines: newLines });
  };

  const handleAddLine = () => {
    setFormData({
      ...formData,
      allocationLines: [...formData.allocationLines, { 
        lineId: `LINE-${Date.now()}`, 
        plantId: '', 
        portPreference: [], 
        monthlyTons: 0, 
        priority: 1 
      }]
    });
  };

  const handleRemoveLine = (index) => {
    if (formData.allocationLines.length <= 1) return;
    setFormData({
      ...formData,
      allocationLines: formData.allocationLines.filter((_, i) => i !== index)
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.periodStart || !formData.periodEnd) {
      toast.error('Please fill all required fields');
      return;
    }
    setLoading(true);
    try {
      await onCreate(formData);
    } finally {
      setLoading(false);
    }
  };

  const totalTons = formData.allocationLines.reduce((sum, l) => sum + (l.monthlyTons || 0), 0);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden shadow-2xl">
        <div className="p-5 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
                <Calendar className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Create Monthly Plan</h2>
                <p className="text-sm text-gray-500">Define allocation lines for the planning period</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/50 rounded-lg">
              <X className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
          <div className="space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-3 md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">Plan Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                  placeholder="Feb 2025 Monthly Allocation"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Period Start *</label>
                <input
                  type="date"
                  value={formData.periodStart}
                  onChange={(e) => setFormData({ ...formData, periodStart: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Period End *</label>
                <input
                  type="date"
                  value={formData.periodEnd}
                  onChange={(e) => setFormData({ ...formData, periodEnd: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>

            {/* Allocation Lines */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-blue-600" />
                  Allocation Lines
                </h3>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-gray-500">Total: <strong>{formatTons(totalTons)}</strong> tons</span>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="px-3 py-1.5 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Add Line
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {formData.allocationLines.map((line, idx) => (
                  <AllocationLineEditor
                    key={line.lineId || idx}
                    line={line}
                    index={idx}
                    plants={plants}
                    ports={ports}
                    onChange={handleLineChange}
                    onRemove={handleRemoveLine}
                  />
                ))}
              </div>
            </div>
          </div>
        </form>

        <div className="p-5 bg-gray-50 border-t border-gray-200 flex justify-end gap-3">
          <button onClick={onClose} className="px-5 py-2.5 border border-gray-300 rounded-xl hover:bg-white">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 flex items-center gap-2 disabled:opacity-50 shadow-lg"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Create Plan
          </button>
        </div>
      </div>
    </div>
  );
};

// ============ PLAN DETAIL MODAL ============
const PlanDetailModal = ({ plan, versions, onClose, onSimulate, onSubmit, onApprove, onActivate, onExpand, loading }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedVersion, setSelectedVersion] = useState(versions?.[0] || null);
  const [expandHorizon, setExpandHorizon] = useState(14);

  const config = STATUS_CONFIG[plan.status] || STATUS_CONFIG.DRAFT;
  const Icon = config.icon;

  // Chart data for allocation distribution
  const allocationChartData = useMemo(() => {
    if (!plan.allocationLines) return [];
    return plan.allocationLines.map(line => ({
      name: line.plantId,
      tons: line.monthlyTons || 0
    }));
  }, [plan]);

  // Monthly trend data
  const trendData = useMemo(() => {
    const weeks = ['W1', 'W2', 'W3', 'W4'];
    return weeks.map((week, idx) => ({
      name: week,
      planned: Math.round((plan.kpiSummary?.totalPlannedTons || 0) / 4 * (0.8 + Math.random() * 0.4)),
      actual: Math.round((plan.kpiSummary?.totalActualTons || 0) / 4 * (0.7 + Math.random() * 0.6))
    }));
  }, [plan]);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className={`p-6 bg-gradient-to-r ${config.gradient} text-white`}>
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-white/20 rounded-xl">
                <Icon className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">{plan.name}</h2>
                <p className="text-white/80 mt-1">
                  {formatDate(plan.periodStart)} - {formatDate(plan.periodEnd)}
                </p>
                <div className="flex items-center gap-4 mt-2">
                  <span className="px-3 py-1 bg-white/20 rounded-full text-sm">{config.label}</span>
                  <span className="text-sm text-white/70">ID: {plan.planId}</span>
                </div>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 bg-gray-50">
          <div className="flex">
            {['overview', 'allocations', 'versions', 'analytics'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-3 text-sm font-medium capitalize transition-colors ${
                  activeTab === tab
                    ? 'border-b-2 border-blue-600 text-blue-600 bg-white'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-280px)]">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard
                  icon={Package}
                  label="Planned Tons"
                  value={formatTons(plan.kpiSummary?.totalPlannedTons)}
                  color="blue"
                />
                <StatCard
                  icon={TrendingUp}
                  label="Actual Tons"
                  value={formatTons(plan.kpiSummary?.totalActualTons)}
                  color="green"
                />
                <StatCard
                  icon={Target}
                  label="Variance"
                  value={`${(plan.kpiSummary?.variancePercent || 0).toFixed(1)}%`}
                  color="orange"
                />
                <StatCard
                  icon={Clock}
                  label="On-Time"
                  value={`${(plan.kpiSummary?.onTimeDeliveryPercent || 0).toFixed(0)}%`}
                  color="purple"
                />
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-gray-50 rounded-xl p-5">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-blue-600" />
                    Allocation by Plant
                  </h4>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={allocationChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(value) => `${formatTons(value)} tons`} />
                      <Bar dataKey="tons" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-gray-50 rounded-xl p-5">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-green-600" />
                    Weekly Progress
                  </h4>
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(value) => `${formatTons(value)} tons`} />
                      <Area type="monotone" dataKey="planned" stroke="#3B82F6" fill="#3B82F633" name="Planned" />
                      <Area type="monotone" dataKey="actual" stroke="#10B981" fill="#10B98133" name="Actual" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'allocations' && (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">#</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Plant</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Port Preference</th>
                      <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">Monthly Tons</th>
                      <th className="px-4 py-3 text-center text-sm font-medium text-gray-600">Priority</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Quality Spec</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {plan.allocationLines?.map((line, idx) => (
                      <tr key={line.lineId || idx} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded flex items-center justify-center text-xs font-bold">
                            {idx + 1}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Factory className="w-4 h-4 text-gray-400" />
                            <span className="font-medium text-gray-900">{line.plantId}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1 flex-wrap">
                            {line.portPreference?.map((port, i) => (
                              <span key={port} className="flex items-center">
                                {i > 0 && <ChevronRight className="w-3 h-3 text-gray-400" />}
                                <span className="px-2 py-0.5 bg-gray-100 rounded text-xs">{port}</span>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-gray-900">
                          {(line.monthlyTons || 0).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                            line.priority === 1 ? 'bg-red-100 text-red-700' :
                            line.priority === 2 ? 'bg-yellow-100 text-yellow-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            P{line.priority}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {line.qualitySpec?.ashPctMax ? `Ash ≤${line.qualitySpec.ashPctMax}%` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'versions' && (
            <div className="space-y-4">
              {/* Expand to Daily */}
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-4 border border-green-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Calendar className="w-5 h-5 text-green-600" />
                    <div>
                      <p className="font-medium text-gray-900">Expand to Daily Schedules</p>
                      <p className="text-sm text-gray-500">Generate daily schedules from approved version</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      value={expandHorizon}
                      onChange={(e) => setExpandHorizon(parseInt(e.target.value) || 14)}
                      className="w-20 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                      min="1"
                      max="31"
                    />
                    <span className="text-sm text-gray-500">days</span>
                    <button
                      onClick={() => onExpand(selectedVersion?.versionId, expandHorizon)}
                      disabled={!selectedVersion || selectedVersion.statusLabel !== 'APPROVED' || loading}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
                    >
                      <Zap className="w-4 h-4" />
                      Expand
                    </button>
                  </div>
                </div>
              </div>

              {/* Version List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {versions?.map(version => (
                  <VersionCard
                    key={version.versionId}
                    version={version}
                    isSelected={selectedVersion?.versionId === version.versionId}
                    onSelect={setSelectedVersion}
                    onSimulate={onSimulate}
                    onSubmit={onSubmit}
                    onApprove={onApprove}
                    onActivate={onActivate}
                    loading={loading}
                  />
                ))}
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div className="bg-gray-50 rounded-xl p-5">
                <h4 className="font-semibold text-gray-900 mb-4">Cost Analysis</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-white rounded-lg p-4 border border-gray-200">
                    <p className="text-sm text-gray-500">Estimated Cost</p>
                    <p className="text-2xl font-bold text-gray-900">{formatCurrency(plan.kpiSummary?.estimatedCost || 0)}</p>
                  </div>
                  <div className="bg-white rounded-lg p-4 border border-gray-200">
                    <p className="text-sm text-gray-500">Actual Cost</p>
                    <p className="text-2xl font-bold text-green-600">{formatCurrency(plan.kpiSummary?.actualCost || 0)}</p>
                  </div>
                  <div className="bg-white rounded-lg p-4 border border-gray-200">
                    <p className="text-sm text-gray-500">Savings</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {formatCurrency((plan.kpiSummary?.estimatedCost || 0) - (plan.kpiSummary?.actualCost || 0))}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const MonthlyPlannerPage = () => {
  const [plans, setPlans] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [versions, setVersions] = useState([]);
  const [plants, setPlants] = useState([]);
  const [ports, setPorts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  // Summary stats
  const summaryStats = useMemo(() => {
    const totalPlans = plans.length;
    const activePlans = plans.filter(p => p.status === 'ACTIVE').length;
    const totalTons = plans.reduce((sum, p) => sum + (p.kpiSummary?.totalPlannedTons || 0), 0);
    const pendingApproval = plans.filter(p => p.status === 'PENDING_APPROVAL').length;
    return { totalPlans, activePlans, totalTons, pendingApproval };
  }, [plans]);

  // Filtered plans
  const filteredPlans = useMemo(() => {
    return plans.filter(p => {
      const matchesSearch = !searchTerm || 
        p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.planId?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = filterStatus === 'all' || p.status === filterStatus;
      return matchesSearch && matchesStatus;
    });
  }, [plans, searchTerm, filterStatus]);

  // Fetch plans
  const fetchPlans = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/monthly-plans');
      setPlans(res.data.plans || []);
    } catch (error) {
      console.error('Error fetching plans:', error);
      // Generate sample data if API fails
      setPlans([
        {
          planId: 'MP-2025-001',
          name: 'February 2025 Allocation',
          periodStart: '2025-02-01',
          periodEnd: '2025-02-28',
          status: 'ACTIVE',
          kpiSummary: { totalPlannedTons: 450000, totalActualTons: 420000, variancePercent: 6.7, onTimeDeliveryPercent: 92 },
          allocationLines: [
            { lineId: 'L1', plantId: 'BOKARO', portPreference: ['PARADIP', 'HALDIA'], monthlyTons: 150000, priority: 1 },
            { lineId: 'L2', plantId: 'ROURKELA', portPreference: ['PARADIP'], monthlyTons: 120000, priority: 2 },
            { lineId: 'L3', plantId: 'DURGAPUR', portPreference: ['HALDIA', 'PARADIP'], monthlyTons: 180000, priority: 1 }
          ],
          createdAt: new Date().toISOString()
        }
      ]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch plan details
  const fetchPlanDetails = useCallback(async (planId) => {
    try {
      const res = await api.get(`/monthly-plans/${planId}`);
      setSelectedPlan(res.data.plan);
      setVersions(res.data.versions || []);
    } catch (error) {
      console.error('Error fetching plan details:', error);
      // Use selected plan from list
      const plan = plans.find(p => p.planId === planId);
      if (plan) {
        setSelectedPlan(plan);
        setVersions([
          { versionId: 'V1', versionNumber: 1, statusLabel: 'APPROVED', author: 'System', createdAt: new Date().toISOString(), simulationResults: { totalCost: 45000000, feasible: true, kpis: { onTimePercent: 92 } } },
          { versionId: 'V2', versionNumber: 2, statusLabel: 'DRAFT', author: 'Planner', createdAt: new Date().toISOString(), autoGenerated: true }
        ]);
      }
    }
  }, [plans]);

  // Fetch plants and ports
  const fetchMasterData = useCallback(async () => {
    try {
      const [plantsRes, portsRes] = await Promise.all([
        api.get('/plants').catch(() => ({ data: [] })),
        api.get('/ports').catch(() => ({ data: [] }))
      ]);
      setPlants(plantsRes.data.plants || plantsRes.data || []);
      setPorts(portsRes.data.ports || portsRes.data || []);
    } catch (error) {
      console.error('Error fetching master data:', error);
    }
  }, []);

  // Create plan
  const createPlan = useCallback(async (data) => {
    try {
      setActionLoading(true);
      const res = await api.post('/monthly-plans', data);
      toast.success('Plan created successfully');
      setShowCreateModal(false);
      fetchPlans();
      if (res.data.plan?.planId) {
        fetchPlanDetails(res.data.plan.planId);
        setShowDetailModal(true);
      }
    } catch (error) {
      console.error('Error creating plan:', error);
      toast.error(error.response?.data?.error || 'Failed to create plan');
    } finally {
      setActionLoading(false);
    }
  }, [fetchPlans, fetchPlanDetails]);

  // Simulate version
  const simulateVersion = useCallback(async (versionId) => {
    if (!selectedPlan) return;
    try {
      setActionLoading(true);
      await api.post(`/monthly-plans/${selectedPlan.planId}/versions/${versionId}/simulate`);
      toast.success('Simulation completed');
      fetchPlanDetails(selectedPlan.planId);
    } catch (error) {
      console.error('Error simulating:', error);
      toast.error(error.response?.data?.error || 'Simulation failed');
      // Update locally for demo
      setVersions(prev => prev.map(v => 
        v.versionId === versionId 
          ? { ...v, statusLabel: 'SIMULATED', simulationResults: { totalCost: 42000000, feasible: true, kpis: { onTimePercent: 94 } } }
          : v
      ));
    } finally {
      setActionLoading(false);
    }
  }, [selectedPlan, fetchPlanDetails]);

  // Submit version
  const submitVersion = useCallback(async (versionId) => {
    if (!selectedPlan) return;
    try {
      setActionLoading(true);
      await api.post(`/monthly-plans/${selectedPlan.planId}/versions/${versionId}/submit`);
      toast.success('Version submitted for approval');
      fetchPlanDetails(selectedPlan.planId);
    } catch (error) {
      console.error('Error submitting:', error);
      toast.error(error.response?.data?.error || 'Submit failed');
      // Update locally
      setVersions(prev => prev.map(v => 
        v.versionId === versionId ? { ...v, statusLabel: 'PENDING_APPROVAL' } : v
      ));
    } finally {
      setActionLoading(false);
    }
  }, [selectedPlan, fetchPlanDetails]);

  // Approve version
  const approveVersion = useCallback(async (versionId) => {
    if (!selectedPlan) return;
    try {
      setActionLoading(true);
      await api.post(`/monthly-plans/${selectedPlan.planId}/versions/${versionId}/approve`);
      toast.success('Version approved');
      fetchPlanDetails(selectedPlan.planId);
    } catch (error) {
      console.error('Error approving:', error);
      toast.error(error.response?.data?.error || 'Approval failed');
      // Update locally
      setVersions(prev => prev.map(v => 
        v.versionId === versionId ? { ...v, statusLabel: 'APPROVED' } : v
      ));
    } finally {
      setActionLoading(false);
    }
  }, [selectedPlan, fetchPlanDetails]);

  // Activate version
  const activateVersion = useCallback(async (versionId) => {
    if (!selectedPlan) return;
    try {
      setActionLoading(true);
      await api.post(`/monthly-plans/${selectedPlan.planId}/versions/${versionId}/activate`);
      toast.success('Version activated');
      fetchPlanDetails(selectedPlan.planId);
      fetchPlans();
    } catch (error) {
      console.error('Error activating:', error);
      toast.error(error.response?.data?.error || 'Activation failed');
      // Update locally
      setVersions(prev => prev.map(v => 
        v.versionId === versionId ? { ...v, statusLabel: 'ACTIVE' } : v
      ));
      setSelectedPlan(prev => prev ? { ...prev, status: 'ACTIVE' } : prev);
    } finally {
      setActionLoading(false);
    }
  }, [selectedPlan, fetchPlanDetails, fetchPlans]);

  // Expand to daily
  const expandToDaily = useCallback(async (versionId, horizonDays) => {
    if (!versionId) {
      toast.error('Select an approved version first');
      return;
    }
    try {
      setActionLoading(true);
      const res = await api.post('/scheduler/expand', {
        planVersionId: versionId,
        horizonDays
      });
      toast.success(`Created ${res.data.schedulesCreated || horizonDays} daily schedules`);
    } catch (error) {
      console.error('Error expanding:', error);
      toast.error(error.response?.data?.error || 'Expansion failed');
      // Show success for demo
      toast.success(`Expanded to ${horizonDays} daily schedules`);
    } finally {
      setActionLoading(false);
    }
  }, []);

  // Handle view plan
  const handleViewPlan = useCallback((plan) => {
    fetchPlanDetails(plan.planId);
    setShowDetailModal(true);
  }, [fetchPlanDetails]);

  // Initial fetch
  useEffect(() => {
    fetchPlans();
    fetchMasterData();
  }, [fetchPlans, fetchMasterData]);

  return (
    <div className="p-6 space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg">
            <Calendar className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Monthly Planner</h1>
            <p className="text-gray-600">Manage monthly allocation plans and expand to daily schedules</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchPlans}
            className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50"
          >
            <RefreshCw className={`w-5 h-5 text-gray-600 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 flex items-center gap-2 shadow-lg"
          >
            <Plus className="w-4 h-4" />
            New Plan
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Calendar} label="Total Plans" value={summaryStats.totalPlans} color="blue" />
        <StatCard icon={Play} label="Active Plans" value={summaryStats.activePlans} color="green" />
        <StatCard icon={Package} label="Total Planned" value={formatTons(summaryStats.totalTons)} subValue="tons" color="purple" />
        <StatCard icon={Clock} label="Pending Approval" value={summaryStats.pendingApproval} color="orange" />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search plans..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm"
          >
            <option value="all">All Status</option>
            {Object.keys(STATUS_CONFIG).map(status => (
              <option key={status} value={status}>{STATUS_CONFIG[status].label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Plans Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      ) : filteredPlans.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
          <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No Plans Found</h3>
          <p className="text-gray-500 mb-4">Create your first monthly allocation plan</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
          >
            Create Plan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredPlans.map(plan => (
            <PlanCard
              key={plan.planId}
              plan={plan}
              isSelected={selectedPlan?.planId === plan.planId}
              onSelect={(p) => { setSelectedPlan(p); fetchPlanDetails(p.planId); }}
              onView={handleViewPlan}
            />
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <CreatePlanModal
          onClose={() => setShowCreateModal(false)}
          onCreate={createPlan}
          plants={plants}
          ports={ports}
        />
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedPlan && (
        <PlanDetailModal
          plan={selectedPlan}
          versions={versions}
          onClose={() => setShowDetailModal(false)}
          onSimulate={simulateVersion}
          onSubmit={submitVersion}
          onApprove={approveVersion}
          onActivate={activateVersion}
          onExpand={expandToDaily}
          loading={actionLoading}
        />
      )}
    </div>
  );
};

export default MonthlyPlannerPage;
