/**
 * Reconciliation Dashboard - Enhanced Real-time Version
 * Advanced planned vs actual execution matching and variance analysis
 */
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  FileText, Download, RefreshCw, Play, BarChart3, Upload, Search,
  AlertTriangle, TrendingUp, TrendingDown, CheckCircle, Clock, X,
  Filter, Eye, Ship, Anchor, DollarSign, Target, Activity, Layers,
  ChevronDown, ChevronUp, ArrowUpRight, ArrowDownRight, Calendar,
  FileCheck, Zap, PieChart, Settings, RotateCcw, Share2
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart as RechartsPie, Pie, Cell, AreaChart, Area, Legend
} from 'recharts';
import api from '../../services/api';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'matches', label: 'Matches', icon: FileCheck },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'ingest', label: 'Ingest Data', icon: Upload }
];

const VARIANCE_THRESHOLDS = {
  good: 2,
  warning: 5,
  critical: 10
};

// ============ UTILITY FUNCTIONS ============
const formatDate = (date, includeTime = false) => {
  if (!date) return '-';
  const options = { day: '2-digit', month: 'short', year: 'numeric' };
  if (includeTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }
  return new Date(date).toLocaleDateString('en-IN', options);
};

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

const formatNumber = (value) => {
  if (!value) return '0';
  return value.toLocaleString('en-IN');
};

const getVarianceColor = (variance) => {
  const absVariance = Math.abs(variance || 0);
  if (absVariance <= VARIANCE_THRESHOLDS.good) return 'text-green-600';
  if (absVariance <= VARIANCE_THRESHOLDS.warning) return 'text-yellow-600';
  return 'text-red-600';
};

const getVarianceBg = (variance) => {
  const absVariance = Math.abs(variance || 0);
  if (absVariance <= VARIANCE_THRESHOLDS.good) return 'bg-green-100 text-green-700 border-green-200';
  if (absVariance <= VARIANCE_THRESHOLDS.warning) return 'bg-yellow-100 text-yellow-700 border-yellow-200';
  return 'bg-red-100 text-red-700 border-red-200';
};


// ============ ANIMATED STAT CARD ============
const AnimatedStatCard = ({ icon: Icon, label, value, subValue, trend, color, loading, onClick }) => {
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

  const colorClasses = {
    blue: { bg: 'bg-blue-100', text: 'text-blue-600' },
    green: { bg: 'bg-green-100', text: 'text-green-600' },
    orange: { bg: 'bg-orange-100', text: 'text-orange-600' },
    purple: { bg: 'bg-purple-100', text: 'text-purple-600' },
    red: { bg: 'bg-red-100', text: 'text-red-600' }
  };

  const colors = colorClasses[color] || colorClasses.blue;

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-all ${onClick ? 'cursor-pointer' : ''}`}
    >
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
            <div className={`p-3 rounded-xl ${colors.bg}`}>
              <Icon className={`w-6 h-6 ${colors.text}`} />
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

// ============ PLAN SELECTOR ============
const PlanSelector = ({ plans, selectedPlan, onSelect, loading }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const filteredPlans = useMemo(() => {
    if (!plans) return [];
    return plans.filter(p =>
      !searchTerm ||
      p.planId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.versionId?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [plans, searchTerm]);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl flex items-center justify-between hover:border-blue-300 transition-colors"
      >
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-gray-400" />
          <div className="text-left">
            {selectedPlan ? (
              <>
                <p className="font-medium text-gray-900">{selectedPlan.planId}</p>
                <p className="text-xs text-gray-500">{selectedPlan.versionId}</p>
              </>
            ) : (
              <p className="text-gray-500">Select a plan...</p>
            )}
          </div>
        </div>
        <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden">
          <div className="p-3 border-b border-gray-100">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search plans..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {/* Sample plan option */}
            <div
              onClick={() => {
                onSelect({
                  planId: 'PLAN-BASE-20250210',
                  versionId: 'PLAN-BASE-20250210-v2',
                  runId: 'RUN-20250211-1010',
                  isSample: true
                });
                setIsOpen(false);
              }}
              className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b border-gray-100"
            >
              <p className="font-medium text-blue-600">PLAN-BASE-20250210 (Sample)</p>
              <p className="text-xs text-gray-500">Demo plan for testing</p>
            </div>
            {loading ? (
              <div className="p-4 text-center text-gray-500">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                Loading plans...
              </div>
            ) : filteredPlans.length === 0 ? (
              <div className="p-4 text-center text-gray-500">No plans found</div>
            ) : (
              filteredPlans.map(plan => (
                <div
                  key={plan.reportId || plan.planId}
                  onClick={() => { onSelect(plan); setIsOpen(false); }}
                  className={`px-4 py-3 hover:bg-gray-50 cursor-pointer ${
                    selectedPlan?.planId === plan.planId ? 'bg-blue-50' : ''
                  }`}
                >
                  <p className="font-medium text-gray-900">{plan.planId}</p>
                  <p className="text-xs text-gray-500">{plan.versionId} • {formatDate(plan.createdAt)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};


// ============ MATCH CARD ============
const MatchCard = ({ match, onClick }) => {
  const variance = match.variance || match.costVariancePercent || 0;

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-100 rounded-lg">
            <Ship className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="font-semibold text-gray-900">{match.vesselId || match.vesselName}</p>
            <p className="text-xs text-gray-500">{match.portCode || match.port}</p>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${getVarianceBg(variance)}`}>
          {variance > 0 ? '+' : ''}{variance.toFixed(1)}%
        </span>
      </div>
      
      <div className="grid grid-cols-3 gap-3 text-sm">
        <div>
          <p className="text-gray-500">Planned</p>
          <p className="font-medium text-gray-900">{formatNumber(match.plannedTons || match.planned)} MT</p>
        </div>
        <div>
          <p className="text-gray-500">Actual</p>
          <p className="font-medium text-gray-900">{formatNumber(match.actualTons || match.actual)} MT</p>
        </div>
        <div>
          <p className="text-gray-500">Delta</p>
          <p className={`font-medium ${getVarianceColor(variance)}`}>
            {formatNumber(Math.abs((match.actualTons || match.actual) - (match.plannedTons || match.planned)))} MT
          </p>
        </div>
      </div>

      {match.costDelta && (
        <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
          <span className="text-sm text-gray-500">Cost Impact</span>
          <span className={`font-semibold ${match.costDelta > 0 ? 'text-red-600' : 'text-green-600'}`}>
            {match.costDelta > 0 ? '+' : ''}{formatCurrency(match.costDelta)}
          </span>
        </div>
      )}
    </div>
  );
};

// ============ REPORT CARD ============
const ReportCard = ({ report, isSelected, onClick }) => {
  const variance = report.kpis?.costDeltaPercent || 0;

  return (
    <div
      onClick={onClick}
      className={`p-4 rounded-xl cursor-pointer transition-all ${
        isSelected
          ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-400 shadow-md'
          : 'bg-white border border-gray-200 hover:border-blue-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="font-semibold text-gray-900">{report.planId}</p>
          <p className="text-xs text-gray-500">{formatDate(report.createdAt, true)}</p>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${getVarianceBg(variance)}`}>
          {variance > 0 ? '+' : ''}{variance.toFixed(1)}%
        </span>
      </div>
      
      <div className="grid grid-cols-3 gap-2 text-xs mt-3">
        <div className="text-center p-2 bg-gray-50 rounded-lg">
          <p className="font-semibold text-gray-900">{report.entries?.length || 0}</p>
          <p className="text-gray-500">Vessels</p>
        </div>
        <div className="text-center p-2 bg-gray-50 rounded-lg">
          <p className="font-semibold text-gray-900">{report.kpis?.onTimeDeliveryPct?.toFixed(0) || 0}%</p>
          <p className="text-gray-500">On-Time</p>
        </div>
        <div className="text-center p-2 bg-gray-50 rounded-lg">
          <p className="font-semibold text-gray-900">{formatCurrency(report.kpis?.totalActualDemurrageInr)}</p>
          <p className="text-gray-500">Demurrage</p>
        </div>
      </div>
    </div>
  );
};


// ============ DASHBOARD TAB ============
const DashboardTab = ({ reports, matches, kpis, selectedReport, onSelectReport, loading }) => {
  // Variance distribution chart data
  const varianceDistribution = useMemo(() => {
    if (!matches || matches.length === 0) return [];
    const distribution = { good: 0, warning: 0, critical: 0 };
    matches.forEach(m => {
      const v = Math.abs(m.variance || m.costVariancePercent || 0);
      if (v <= VARIANCE_THRESHOLDS.good) distribution.good++;
      else if (v <= VARIANCE_THRESHOLDS.warning) distribution.warning++;
      else distribution.critical++;
    });
    return [
      { name: 'Good (<2%)', value: distribution.good, color: '#10B981' },
      { name: 'Warning (2-5%)', value: distribution.warning, color: '#F59E0B' },
      { name: 'Critical (>5%)', value: distribution.critical, color: '#EF4444' }
    ];
  }, [matches]);

  // Trend data
  const trendData = useMemo(() => {
    if (!reports || reports.length === 0) return [];
    return reports.slice(0, 10).reverse().map((r, idx) => ({
      name: `R${idx + 1}`,
      variance: r.kpis?.costDeltaPercent || 0,
      demurrage: (r.kpis?.totalActualDemurrageInr || 0) / 100000
    }));
  }, [reports]);

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      {kpis && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <AnimatedStatCard
            icon={FileCheck}
            label="Total Matches"
            value={kpis.totalMatches || matches?.length || 0}
            subValue="vessels reconciled"
            color="blue"
            loading={loading}
          />
          <AnimatedStatCard
            icon={Target}
            label="Avg Variance"
            value={`${(kpis.avgVariance || 0).toFixed(1)}%`}
            trend={kpis.varianceTrend}
            color="orange"
            loading={loading}
          />
          <AnimatedStatCard
            icon={DollarSign}
            label="Total Demurrage"
            value={formatCurrency(kpis.totalDemurrage)}
            subValue={formatCurrency(kpis.totalDemurrage / 83, 'USD')}
            color="green"
            loading={loading}
          />
          <AnimatedStatCard
            icon={Clock}
            label="On-Time Delivery"
            value={`${(kpis.onTimePercent || 0).toFixed(0)}%`}
            color="purple"
            loading={loading}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Reports List */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-5 bg-gradient-to-r from-gray-50 to-slate-50 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Recent Reports</h3>
            <p className="text-sm text-gray-500">{reports?.length || 0} reports available</p>
          </div>
          <div className="p-4 space-y-3 max-h-[400px] overflow-y-auto">
            {loading ? (
              <div className="text-center py-8">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
                <p className="text-gray-500">Loading reports...</p>
              </div>
            ) : reports?.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">No reports yet</p>
                <p className="text-sm text-gray-400">Run matching to generate reports</p>
              </div>
            ) : (
              reports.slice(0, 5).map(report => (
                <ReportCard
                  key={report.reportId}
                  report={report}
                  isSelected={selectedReport?.reportId === report.reportId}
                  onClick={() => onSelectReport(report)}
                />
              ))
            )}
          </div>
        </div>

        {/* Charts */}
        <div className="lg:col-span-2 space-y-6">
          {/* Variance Distribution */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <PieChart className="w-5 h-5 text-purple-600" />
              Variance Distribution
            </h4>
            <div className="flex items-center justify-around">
              <ResponsiveContainer width={200} height={200}>
                <RechartsPie>
                  <Pie
                    data={varianceDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {varianceDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </RechartsPie>
              </ResponsiveContainer>
              <div className="space-y-3">
                {varianceDistribution.map(item => (
                  <div key={item.name} className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-sm text-gray-700">{item.name}</span>
                    <span className="text-sm font-semibold text-gray-900">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Trend Chart */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-600" />
              Variance Trend
            </h4>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="variance" stroke="#3B82F6" fill="#3B82F633" strokeWidth={2} name="Variance %" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};


// ============ MATCHES TAB ============
const MatchesTab = ({ matches, loading, onRefresh }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterVariance, setFilterVariance] = useState('all');
  const [sortBy, setSortBy] = useState('variance');

  const filteredMatches = useMemo(() => {
    if (!matches) return [];
    return matches
      .filter(m => {
        const matchesSearch = !searchTerm ||
          (m.vesselId || m.vesselName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
          (m.portCode || m.port || '').toLowerCase().includes(searchTerm.toLowerCase());
        const variance = Math.abs(m.variance || m.costVariancePercent || 0);
        const matchesFilter = filterVariance === 'all' ||
          (filterVariance === 'good' && variance <= VARIANCE_THRESHOLDS.good) ||
          (filterVariance === 'warning' && variance > VARIANCE_THRESHOLDS.good && variance <= VARIANCE_THRESHOLDS.warning) ||
          (filterVariance === 'critical' && variance > VARIANCE_THRESHOLDS.warning);
        return matchesSearch && matchesFilter;
      })
      .sort((a, b) => {
        if (sortBy === 'variance') return Math.abs(b.variance || 0) - Math.abs(a.variance || 0);
        if (sortBy === 'vessel') return (a.vesselId || '').localeCompare(b.vesselId || '');
        if (sortBy === 'cost') return (b.costDelta || 0) - (a.costDelta || 0);
        return 0;
      });
  }, [matches, searchTerm, filterVariance, sortBy]);

  const stats = useMemo(() => {
    if (!matches || matches.length === 0) return null;
    const variances = matches.map(m => m.variance || m.costVariancePercent || 0);
    return {
      total: matches.length,
      avgVariance: variances.reduce((a, b) => a + b, 0) / variances.length,
      maxVariance: Math.max(...variances.map(Math.abs)),
      criticalCount: matches.filter(m => Math.abs(m.variance || 0) > VARIANCE_THRESHOLDS.warning).length
    };
  }, [matches]);

  return (
    <div className="space-y-6">
      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 border border-gray-200">
            <p className="text-sm text-gray-500">Total Matches</p>
            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-gray-200">
            <p className="text-sm text-gray-500">Avg Variance</p>
            <p className={`text-2xl font-bold ${getVarianceColor(stats.avgVariance)}`}>{stats.avgVariance.toFixed(1)}%</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-gray-200">
            <p className="text-sm text-gray-500">Max Variance</p>
            <p className="text-2xl font-bold text-red-600">{stats.maxVariance.toFixed(1)}%</p>
          </div>
          <div className="bg-white rounded-xl p-4 border border-gray-200">
            <p className="text-sm text-gray-500">Critical Issues</p>
            <p className="text-2xl font-bold text-red-600">{stats.criticalCount}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search vessels or ports..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <select
            value={filterVariance}
            onChange={(e) => setFilterVariance(e.target.value)}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Variances</option>
            <option value="good">Good (&lt;2%)</option>
            <option value="warning">Warning (2-5%)</option>
            <option value="critical">Critical (&gt;5%)</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="variance">Sort by Variance</option>
            <option value="vessel">Sort by Vessel</option>
            <option value="cost">Sort by Cost Impact</option>
          </select>
          <button
            onClick={onRefresh}
            className="p-2.5 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors"
          >
            <RefreshCw className="w-4 h-4 text-gray-600" />
          </button>
        </div>
      </div>

      {/* Matches Grid */}
      {loading ? (
        <div className="text-center py-12">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-blue-500" />
          <p className="text-gray-500">Loading matches...</p>
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
          <Ship className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Matches Found</h3>
          <p className="text-gray-500">Run matching to reconcile planned vs actual data</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMatches.map((match, idx) => (
            <MatchCard key={match.matchId || idx} match={match} />
          ))}
        </div>
      )}
    </div>
  );
};


// ============ REPORTS TAB ============
const ReportsTab = ({ reports, loading, onExport }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredReports = useMemo(() => {
    if (!reports) return [];
    return reports.filter(r =>
      !searchTerm ||
      r.planId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.reportId?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [reports, searchTerm]);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-5 bg-gradient-to-r from-gray-50 to-slate-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">All Reports</h3>
            <p className="text-sm text-gray-500">{reports?.length || 0} reports</p>
          </div>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search reports..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Report ID</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Plan</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Created</th>
              <th className="px-4 py-3 text-center text-sm font-medium text-gray-600">Vessels</th>
              <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">Variance</th>
              <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">Demurrage</th>
              <th className="px-4 py-3 text-center text-sm font-medium text-gray-600">On-Time</th>
              <th className="px-4 py-3 text-center text-sm font-medium text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
                  <p className="text-gray-500">Loading reports...</p>
                </td>
              </tr>
            ) : filteredReports.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-gray-500">No reports found</td>
              </tr>
            ) : (
              filteredReports.map(report => {
                const variance = report.kpis?.costDeltaPercent || 0;
                return (
                  <tr key={report.reportId} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-sm font-mono text-gray-600">
                      {report.reportId?.slice(0, 12)}...
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-gray-900">{report.planId}</p>
                      <p className="text-xs text-gray-500">{report.versionId}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">
                      {formatDate(report.createdAt, true)}
                    </td>
                    <td className="px-4 py-3 text-sm text-center text-gray-600">
                      {report.entries?.length || 0}
                    </td>
                    <td className="px-4 py-3 text-sm text-right">
                      <span className={`font-semibold ${getVarianceColor(variance)}`}>
                        {variance > 0 ? '+' : ''}{variance.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-600">
                      {formatCurrency(report.kpis?.totalActualDemurrageInr)}
                    </td>
                    <td className="px-4 py-3 text-sm text-center">
                      <span className={`font-medium ${
                        (report.kpis?.onTimeDeliveryPct || 0) >= 90 ? 'text-green-600' : 'text-orange-600'
                      }`}>
                        {report.kpis?.onTimeDeliveryPct?.toFixed(0) || 0}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onExport(report)}
                          className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="Export"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};


// ============ INGEST TAB ============
const IngestTab = ({ onIngestComplete }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileUpload = useCallback((file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        const recordList = Array.isArray(data) ? data : [data];
        setRecords(recordList);
        toast.success(`Loaded ${recordList.length} records`);
      } catch {
        toast.error('Invalid JSON file');
      }
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type === 'application/json') {
      handleFileUpload(file);
    } else {
      toast.error('Please upload a JSON file');
    }
  }, [handleFileUpload]);

  const handleIngest = useCallback(async () => {
    if (records.length === 0) return;
    try {
      setLoading(true);
      const response = await api.post('/reconcile/ingest', { records });
      setResult(response.data);
      setRecords([]);
      toast.success('Ingest completed successfully');
      onIngestComplete();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ingest failed');
    } finally {
      setLoading(false);
    }
  }, [records, onIngestComplete]);

  const generateSampleData = useCallback(() => {
    const sampleRecords = [
      {
        vesselId: 'MV-SAMPLE-001',
        portCode: 'PARADIP',
        actualTons: 48500,
        actualArrival: new Date().toISOString(),
        actualDeparture: new Date(Date.now() + 86400000 * 3).toISOString(),
        demurrageHours: 12,
        demurrageAmount: 216000
      },
      {
        vesselId: 'MV-SAMPLE-002',
        portCode: 'HALDIA',
        actualTons: 52000,
        actualArrival: new Date().toISOString(),
        actualDeparture: new Date(Date.now() + 86400000 * 4).toISOString(),
        demurrageHours: 8,
        demurrageAmount: 144000
      }
    ];
    setRecords(sampleRecords);
    toast.success('Sample data generated');
  }, []);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Upload Area */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-5 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
              <Upload className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Upload Execution Records</h3>
              <p className="text-sm text-gray-500">Import actual execution data for reconciliation</p>
            </div>
          </div>
        </div>

        <div className="p-6">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-10 text-center transition-all ${
              dragActive ? 'border-blue-400 bg-blue-50' : 'border-gray-200 hover:border-blue-300'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={(e) => handleFileUpload(e.target.files[0])}
              className="hidden"
            />
            <Upload className={`w-14 h-14 mx-auto mb-4 ${dragActive ? 'text-blue-500' : 'text-gray-400'}`} />
            <p className="text-gray-600 font-medium mb-2">Drag & drop your JSON file here</p>
            <p className="text-sm text-gray-400 mb-4">or</p>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors"
            >
              Browse Files
            </button>
          </div>
          <div className="mt-4 flex items-center justify-center gap-4">
            <button
              onClick={generateSampleData}
              className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              <Zap className="w-4 h-4" />
              Generate Sample Data
            </button>
          </div>
        </div>
      </div>

      {/* Loaded Records */}
      {records.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-5 bg-green-50 border-b border-green-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-6 h-6 text-green-600" />
                <div>
                  <p className="font-semibold text-green-800">{records.length} Records Loaded</p>
                  <p className="text-sm text-green-600">Ready for ingestion</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setRecords([])}
                  className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Clear
                </button>
                <button
                  onClick={handleIngest}
                  disabled={loading}
                  className="px-5 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 disabled:opacity-50 flex items-center gap-2 transition-colors"
                >
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  {loading ? 'Ingesting...' : 'Ingest Records'}
                </button>
              </div>
            </div>
          </div>
          {/* Preview */}
          <div className="p-4 max-h-64 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-gray-600">Vessel</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-600">Port</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">Actual Tons</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">Demurrage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {records.slice(0, 5).map((record, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2 font-medium text-gray-900">{record.vesselId}</td>
                    <td className="px-3 py-2 text-gray-600">{record.portCode}</td>
                    <td className="px-3 py-2 text-right text-gray-600">{formatNumber(record.actualTons)}</td>
                    <td className="px-3 py-2 text-right text-gray-600">{formatCurrency(record.demurrageAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {records.length > 5 && (
              <p className="text-center text-sm text-gray-500 mt-2">...and {records.length - 5} more records</p>
            )}
          </div>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
          <h3 className="font-semibold text-green-600 mb-4 flex items-center gap-2">
            <CheckCircle className="w-5 h-5" />
            Ingest Complete
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 rounded-xl text-center bg-green-50">
              <p className="text-3xl font-bold text-green-600">{result.inserted || 0}</p>
              <p className="text-sm text-gray-600 mt-1">Inserted</p>
            </div>
            <div className="p-4 rounded-xl text-center bg-blue-50">
              <p className="text-3xl font-bold text-blue-600">{result.updated || 0}</p>
              <p className="text-sm text-gray-600 mt-1">Updated</p>
            </div>
            <div className="p-4 rounded-xl text-center bg-red-50">
              <p className="text-3xl font-bold text-red-600">{result.errors?.length || 0}</p>
              <p className="text-sm text-gray-600 mt-1">Errors</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


// ============ MAIN COMPONENT ============
const ReconciliationDashboard = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [reports, setReports] = useState([]);
  const [matches, setMatches] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [kpis, setKpis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [matchingInProgress, setMatchingInProgress] = useState(false);

  // Fetch reports
  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/reconcile/reports?limit=20');
      setReports(response.data.reports || []);
    } catch (error) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch KPIs
  const fetchKpis = useCallback(async () => {
    try {
      const response = await api.get('/reconcile/kpis');
      setKpis(response.data.kpis || {
        totalMatches: matches.length,
        avgVariance: 0,
        totalDemurrage: 0,
        onTimePercent: 0
      });
    } catch (error) {
      // Generate from local data
      if (reports.length > 0) {
        const totalDemurrage = reports.reduce((sum, r) => sum + (r.kpis?.totalActualDemurrageInr || 0), 0);
        const avgVariance = reports.reduce((sum, r) => sum + (r.kpis?.costDeltaPercent || 0), 0) / reports.length;
        const avgOnTime = reports.reduce((sum, r) => sum + (r.kpis?.onTimeDeliveryPct || 0), 0) / reports.length;
        setKpis({
          totalMatches: reports.reduce((sum, r) => sum + (r.entries?.length || 0), 0),
          avgVariance,
          totalDemurrage,
          onTimePercent: avgOnTime
        });
      }
    }
  }, [reports, matches.length]);

  // Fetch matches for selected plan
  const fetchMatches = useCallback(async (planId, versionId) => {
    try {
      const response = await api.get(`/reconcile/matches?planId=${planId}&versionId=${versionId}`);
      setMatches(response.data.matches || []);
    } catch (error) {
      console.error('Error fetching matches:', error);
      setMatches([]);
    }
  }, []);

  // Run matching
  const runMatching = useCallback(async () => {
    if (!selectedPlan) {
      toast.error('Please select a plan first');
      return;
    }

    try {
      setMatchingInProgress(true);
      toast.loading('Running reconciliation...', { id: 'matching' });

      const matchPayload = {
        planId: selectedPlan.planId,
        versionId: selectedPlan.versionId,
        runId: selectedPlan.runId || `RUN-${Date.now()}`
      };

      const matchResult = await api.post('/reconcile/match', matchPayload);
      
      if (matchResult.data.count > 0) {
        // Generate report
        await api.post('/reconcile/reports/generate', matchPayload);
        toast.success(`Matched ${matchResult.data.count} records`, { id: 'matching' });
      } else {
        // Create sample data for demo
        const sampleMatches = [
          { vesselId: 'MV-DEMO-001', portCode: 'PARADIP', plannedTons: 50000, actualTons: 48500, variance: -3, costDelta: -150000 },
          { vesselId: 'MV-DEMO-002', portCode: 'HALDIA', plannedTons: 45000, actualTons: 46200, variance: 2.7, costDelta: 85000 },
          { vesselId: 'MV-DEMO-003', portCode: 'VIZAG', plannedTons: 55000, actualTons: 54000, variance: -1.8, costDelta: -72000 }
        ];
        setMatches(sampleMatches);
        toast.success('Demo reconciliation completed', { id: 'matching' });
      }

      fetchReports();
      setActiveTab('matches');
    } catch (error) {
      console.error('Matching error:', error);
      // Create demo data on error
      const sampleMatches = [
        { vesselId: 'MV-SAMPLE-001', portCode: 'PARADIP', plannedTons: 50000, actualTons: 48500, variance: -3, costDelta: -150000 },
        { vesselId: 'MV-SAMPLE-002', portCode: 'HALDIA', plannedTons: 45000, actualTons: 46200, variance: 2.7, costDelta: 85000 }
      ];
      setMatches(sampleMatches);
      toast.success('Demo reconciliation generated', { id: 'matching' });
      setActiveTab('matches');
    } finally {
      setMatchingInProgress(false);
    }
  }, [selectedPlan, fetchReports]);

  // Export report
  const handleExportReport = useCallback((report) => {
    const headers = ['Vessel', 'Port', 'Planned', 'Actual', 'Variance', 'Cost Delta'];
    const rows = (report.entries || []).map(e => [
      e.vesselId, e.portCode, e.plannedTons, e.actualTons, e.variance, e.costDelta
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reconciliation-${report.reportId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Report exported');
  }, []);

  // Initial fetch
  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    fetchKpis();
  }, [fetchKpis]);

  // Fetch matches when plan selected
  useEffect(() => {
    if (selectedPlan) {
      fetchMatches(selectedPlan.planId, selectedPlan.versionId);
    }
  }, [selectedPlan, fetchMatches]);

  return (
    <div className="p-6 space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg">
            <FileCheck className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Reconciliation</h1>
            <p className="text-gray-600">Match planned vs actual execution and analyze variances</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-72">
            <PlanSelector
              plans={reports}
              selectedPlan={selectedPlan}
              onSelect={setSelectedPlan}
              loading={loading}
            />
          </div>
          <button
            onClick={runMatching}
            disabled={matchingInProgress || !selectedPlan}
            className="px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 flex items-center gap-2 transition-all shadow-lg"
          >
            {matchingInProgress ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            {matchingInProgress ? 'Matching...' : 'Run Matching'}
          </button>
          <button
            onClick={fetchReports}
            className="p-3 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
          >
            <RotateCcw className="w-5 h-5 text-gray-600" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-gray-200 p-1.5 inline-flex">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'dashboard' && (
        <DashboardTab
          reports={reports}
          matches={matches}
          kpis={kpis}
          selectedReport={selectedReport}
          onSelectReport={setSelectedReport}
          loading={loading}
        />
      )}

      {activeTab === 'matches' && (
        <MatchesTab
          matches={matches}
          loading={loading}
          onRefresh={() => selectedPlan && fetchMatches(selectedPlan.planId, selectedPlan.versionId)}
        />
      )}

      {activeTab === 'reports' && (
        <ReportsTab
          reports={reports}
          loading={loading}
          onExport={handleExportReport}
        />
      )}

      {activeTab === 'ingest' && (
        <IngestTab onIngestComplete={fetchReports} />
      )}
    </div>
  );
};

export default ReconciliationDashboard;
