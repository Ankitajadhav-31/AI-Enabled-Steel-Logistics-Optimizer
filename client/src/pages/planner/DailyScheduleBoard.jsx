/**
 * Daily Schedule Board - Enhanced Real-time Version
 * Calendar/kanban view for daily assignments with drag/drop and exception handling
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar, Ship, Clock, AlertTriangle, Check, RefreshCw, ChevronLeft,
  ChevronRight, Lock, Edit2, AlertCircle, Anchor, Package, Truck, X,
  Eye, Play, Pause, CheckCircle, XCircle, Filter, Search, Download,
  MoreHorizontal, Zap, Target, Activity, TrendingUp, ArrowRight,
  Factory, MapPin, DollarSign, Settings, ChevronDown, ChevronUp
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell
} from 'recharts';
import api from '../../services/api';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

const STATUS_CONFIG = {
  PENDING: { color: 'bg-gray-100 text-gray-700 border-gray-300', border: 'border-l-gray-400', icon: Clock, gradient: 'from-gray-500 to-slate-600' },
  SCHEDULED: { color: 'bg-blue-100 text-blue-700 border-blue-300', border: 'border-l-blue-500', icon: Calendar, gradient: 'from-blue-500 to-indigo-600' },
  IN_PROGRESS: { color: 'bg-amber-100 text-amber-700 border-amber-300', border: 'border-l-amber-500', icon: Play, gradient: 'from-amber-500 to-orange-600' },
  COMPLETED: { color: 'bg-green-100 text-green-700 border-green-300', border: 'border-l-green-500', icon: CheckCircle, gradient: 'from-green-500 to-emerald-600' },
  DELAYED: { color: 'bg-red-100 text-red-700 border-red-300', border: 'border-l-red-500', icon: AlertTriangle, gradient: 'from-red-500 to-rose-600' },
  DIVERTED: { color: 'bg-orange-100 text-orange-700 border-orange-300', border: 'border-l-orange-500', icon: ArrowRight, gradient: 'from-orange-500 to-red-600' },
  CANCELLED: { color: 'bg-gray-200 text-gray-500 border-gray-300', border: 'border-l-gray-400', icon: XCircle, gradient: 'from-gray-400 to-gray-500' }
};

const SEVERITY_CONFIG = {
  CRITICAL: { color: 'bg-red-100 text-red-700 border-red-300', icon: AlertTriangle },
  HIGH: { color: 'bg-orange-100 text-orange-700 border-orange-300', icon: AlertCircle },
  MEDIUM: { color: 'bg-yellow-100 text-yellow-700 border-yellow-300', icon: AlertCircle },
  LOW: { color: 'bg-blue-100 text-blue-700 border-blue-300', icon: Clock }
};

// ============ UTILITY FUNCTIONS ============
const formatDate = (date, format = 'short') => {
  if (!date) return '-';
  const d = new Date(date);
  if (format === 'full') {
    return d.toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  }
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' });
};

const formatTime = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

const formatTons = (tons) => {
  if (!tons) return '0';
  if (tons >= 1000) return `${(tons / 1000).toFixed(0)}K`;
  return tons.toLocaleString();
};

const formatCurrency = (value) => {
  if (!value) return '₹0';
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  return `₹${value.toLocaleString()}`;
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subValue, color = 'blue', trend }) => (
  <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-all">
    <div className="flex items-center justify-between mb-2">
      <div className={`p-2.5 rounded-xl bg-${color}-100`}>
        <Icon className={`w-5 h-5 text-${color}-600`} />
      </div>
      {trend !== undefined && (
        <span className={`text-xs font-medium ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          {trend >= 0 ? '+' : ''}{trend}%
        </span>
      )}
    </div>
    <p className="text-2xl font-bold text-gray-900">{value}</p>
    <p className="text-sm text-gray-500">{label}</p>
    {subValue && <p className="text-xs text-gray-400 mt-0.5">{subValue}</p>}
  </div>
);

// ============ STATUS BADGE ============
const StatusBadge = ({ status, size = 'md' }) => {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  const Icon = config.icon;
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm';
  return (
    <span className={`inline-flex items-center gap-1.5 ${sizeClasses} rounded-full font-medium border ${config.color}`}>
      <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'} />
      {status?.replace(/_/g, ' ')}
    </span>
  );
};

// ============ EXCEPTION CARD ============
const ExceptionCard = ({ exception, onResolve }) => {
  const config = SEVERITY_CONFIG[exception.severity] || SEVERITY_CONFIG.MEDIUM;
  const Icon = config.icon;

  return (
    <div className={`p-3 rounded-xl border ${config.color} hover:shadow-sm transition-all`}>
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-2">
          <Icon className="w-4 h-4 mt-0.5" />
          <div>
            <p className="font-medium text-sm">{exception.type?.replace(/_/g, ' ')}</p>
            <p className="text-xs opacity-75 mt-0.5">
              {exception.payload?.reason || exception.payload?.suggestedAction || 'No details'}
            </p>
            <p className="text-xs opacity-60 mt-1">{exception.vesselId} • {formatTime(exception.createdAt)}</p>
          </div>
        </div>
        {exception.status !== 'RESOLVED' && (
          <button
            onClick={() => onResolve(exception.exceptionId)}
            className="p-1 hover:bg-white/50 rounded transition-colors"
            title="Resolve"
          >
            <Check className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

// ============ ASSIGNMENT CARD ============
const AssignmentCard = ({ assignment, onView, onAdjust, onException, onContingency, onStatusChange }) => {
  const [expanded, setExpanded] = useState(false);
  const config = STATUS_CONFIG[assignment.status] || STATUS_CONFIG.PENDING;
  const Icon = config.icon;

  const progress = assignment.plannedTons > 0 
    ? Math.round(((assignment.actualTons || 0) / assignment.plannedTons) * 100) 
    : 0;

  return (
    <div className={`border-l-4 ${config.border} bg-white rounded-xl shadow-sm hover:shadow-md transition-all overflow-hidden`}>
      {/* Header */}
      <div className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl bg-gradient-to-br ${config.gradient} shadow-sm`}>
              <Ship className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-gray-900">{assignment.vesselId}</span>
                {assignment.hasException && <AlertCircle className="w-4 h-4 text-red-500" />}
              </div>
              <p className="text-sm text-gray-500">{assignment.voyageNo || 'No voyage'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={assignment.status} size="sm" />
            <button onClick={() => setExpanded(!expanded)} className="p-1 hover:bg-gray-100 rounded-lg">
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="mt-4 grid grid-cols-4 gap-3">
          <div className="text-center p-2 bg-gray-50 rounded-lg">
            <Anchor className="w-4 h-4 text-blue-500 mx-auto mb-1" />
            <p className="text-sm font-semibold text-gray-900">{assignment.portCode}</p>
            <p className="text-xs text-gray-500">Port</p>
          </div>
          <div className="text-center p-2 bg-gray-50 rounded-lg">
            <Clock className="w-4 h-4 text-amber-500 mx-auto mb-1" />
            <p className="text-sm font-semibold text-gray-900">{formatTime(assignment.eta)}</p>
            <p className="text-xs text-gray-500">ETA</p>
          </div>
          <div className="text-center p-2 bg-gray-50 rounded-lg">
            <Package className="w-4 h-4 text-green-500 mx-auto mb-1" />
            <p className="text-sm font-semibold text-gray-900">{formatTons(assignment.plannedTons)}</p>
            <p className="text-xs text-gray-500">Tons</p>
          </div>
          <div className="text-center p-2 bg-gray-50 rounded-lg">
            <Truck className="w-4 h-4 text-purple-500 mx-auto mb-1" />
            <p className="text-sm font-semibold text-gray-900">{assignment.assignedRakes || 0}/{assignment.plannedRakes || 0}</p>
            <p className="text-xs text-gray-500">Rakes</p>
          </div>
        </div>

        {/* Progress Bar */}
        {assignment.status === 'IN_PROGRESS' && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
              <span>Progress</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2">
              <div
                className="bg-gradient-to-r from-blue-500 to-indigo-500 h-2 rounded-full transition-all"
                style={{ width: `${Math.min(100, progress)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Expanded Content */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-3">
          {/* Plant Allocations */}
          {assignment.plantAllocations?.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2">Plant Allocations</p>
              <div className="space-y-1">
                {assignment.plantAllocations.map((alloc, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm p-2 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <Factory className="w-3.5 h-3.5 text-gray-400" />
                      <span>{alloc.plantId}</span>
                    </div>
                    <span className="font-medium">{formatTons(alloc.tons)} MT</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cost Info */}
          <div className="flex items-center justify-between p-2 bg-green-50 rounded-lg">
            <span className="text-sm text-gray-600">Estimated Cost</span>
            <span className="font-semibold text-green-700">{formatCurrency(assignment.estimatedCost)}</span>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="px-4 pb-4 flex flex-wrap gap-2">
        <button
          onClick={() => onView(assignment)}
          className="flex-1 px-3 py-2 text-xs font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center justify-center gap-1 transition-colors"
        >
          <Eye className="w-3.5 h-3.5" />
          View
        </button>
        <button
          onClick={() => onException({ type: 'DELAY', payload: { reason: 'Manual delay report' } })}
          className="flex-1 px-3 py-2 text-xs font-medium bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200 flex items-center justify-center gap-1 transition-colors"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Delay
        </button>
        <button
          onClick={onContingency}
          className="flex-1 px-3 py-2 text-xs font-medium bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 flex items-center justify-center gap-1 transition-colors"
        >
          <Zap className="w-3.5 h-3.5" />
          Options
        </button>
        {assignment.status !== 'COMPLETED' && (
          <button
            onClick={() => onStatusChange('COMPLETED')}
            className="flex-1 px-3 py-2 text-xs font-medium bg-green-100 text-green-700 rounded-lg hover:bg-green-200 flex items-center justify-center gap-1 transition-colors"
          >
            <CheckCircle className="w-3.5 h-3.5" />
            Complete
          </button>
        )}
      </div>
    </div>
  );
};

// ============ ASSIGNMENT DETAIL MODAL ============
const AssignmentDetailModal = ({ assignment, onClose, onAdjust, onException }) => {
  const [activeTab, setActiveTab] = useState('details');
  const config = STATUS_CONFIG[assignment.status] || STATUS_CONFIG.PENDING;
  const Icon = config.icon;

  const progress = assignment.plannedTons > 0 
    ? Math.round(((assignment.actualTons || 0) / assignment.plannedTons) * 100) 
    : 0;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className={`p-6 bg-gradient-to-r ${config.gradient} text-white`}>
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-white/20 rounded-xl">
                <Ship className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">{assignment.vesselId}</h2>
                <p className="text-white/80 mt-1">{assignment.voyageNo || 'No voyage number'}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="px-3 py-1 bg-white/20 rounded-full text-sm">{assignment.status?.replace(/_/g, ' ')}</span>
                  <span className="text-sm text-white/70">{assignment.portCode}</span>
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
            {['details', 'allocations', 'timeline', 'costs'].map(tab => (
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
          {activeTab === 'details' && (
            <div className="space-y-6">
              {/* Progress */}
              <div className="bg-gray-50 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold text-gray-900">Discharge Progress</h4>
                  <span className="text-2xl font-bold text-blue-600">{progress}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-gradient-to-r from-blue-500 to-indigo-500 h-3 rounded-full transition-all"
                    style={{ width: `${Math.min(100, progress)}%` }}
                  />
                </div>
                <div className="flex justify-between mt-2 text-sm text-gray-500">
                  <span>Actual: {formatTons(assignment.actualTons || 0)} MT</span>
                  <span>Planned: {formatTons(assignment.plannedTons)} MT</span>
                </div>
              </div>

              {/* Key Info */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 rounded-xl p-4 text-center">
                  <Anchor className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                  <p className="text-lg font-bold text-gray-900">{assignment.portCode}</p>
                  <p className="text-sm text-gray-500">Port</p>
                </div>
                <div className="bg-amber-50 rounded-xl p-4 text-center">
                  <Clock className="w-6 h-6 text-amber-600 mx-auto mb-2" />
                  <p className="text-lg font-bold text-gray-900">{formatTime(assignment.eta)}</p>
                  <p className="text-sm text-gray-500">ETA</p>
                </div>
                <div className="bg-green-50 rounded-xl p-4 text-center">
                  <Package className="w-6 h-6 text-green-600 mx-auto mb-2" />
                  <p className="text-lg font-bold text-gray-900">{formatTons(assignment.plannedTons)}</p>
                  <p className="text-sm text-gray-500">Planned Tons</p>
                </div>
                <div className="bg-purple-50 rounded-xl p-4 text-center">
                  <Truck className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                  <p className="text-lg font-bold text-gray-900">{assignment.assignedRakes || 0}/{assignment.plannedRakes || 0}</p>
                  <p className="text-sm text-gray-500">Rakes</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => onAdjust({ status: 'IN_PROGRESS' })}
                  className="px-4 py-2 bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200 flex items-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  Start Discharge
                </button>
                <button
                  onClick={() => onException({ type: 'DELAY', payload: { reason: 'Weather delay' } })}
                  className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4" />
                  Report Delay
                </button>
                <button
                  onClick={() => onAdjust({ status: 'COMPLETED' })}
                  className="px-4 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 flex items-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  Mark Complete
                </button>
              </div>
            </div>
          )}

          {activeTab === 'allocations' && (
            <div className="space-y-4">
              {assignment.plantAllocations?.length > 0 ? (
                assignment.plantAllocations.map((alloc, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 rounded-lg">
                        <Factory className="w-5 h-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">{alloc.plantId}</p>
                        <p className="text-sm text-gray-500">{alloc.priority ? `Priority ${alloc.priority}` : 'Standard'}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-gray-900">{formatTons(alloc.tons)} MT</p>
                      <p className="text-sm text-gray-500">{alloc.rakes || 0} rakes</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Factory className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>No plant allocations defined</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'timeline' && (
            <div className="space-y-4">
              {[
                { time: assignment.eta, event: 'Expected Arrival', status: 'pending' },
                { time: assignment.berthingTime, event: 'Berthing', status: assignment.berthingTime ? 'completed' : 'pending' },
                { time: assignment.dischargeStart, event: 'Discharge Start', status: assignment.dischargeStart ? 'completed' : 'pending' },
                { time: assignment.dischargeEnd, event: 'Discharge Complete', status: assignment.dischargeEnd ? 'completed' : 'pending' }
              ].map((item, idx) => (
                <div key={idx} className="flex items-center gap-4">
                  <div className={`w-3 h-3 rounded-full ${item.status === 'completed' ? 'bg-green-500' : 'bg-gray-300'}`} />
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{item.event}</p>
                    <p className="text-sm text-gray-500">{item.time ? formatTime(item.time) : 'Pending'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'costs' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-green-50 rounded-xl p-4">
                  <p className="text-sm text-gray-500">Estimated Cost</p>
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(assignment.estimatedCost)}</p>
                </div>
                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-sm text-gray-500">Actual Cost</p>
                  <p className="text-2xl font-bold text-blue-600">{formatCurrency(assignment.actualCost || 0)}</p>
                </div>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <h4 className="font-semibold text-gray-900 mb-3">Cost Breakdown</h4>
                <div className="space-y-2">
                  {[
                    { label: 'Port Handling', value: (assignment.estimatedCost || 0) * 0.3 },
                    { label: 'Rail Freight', value: (assignment.estimatedCost || 0) * 0.5 },
                    { label: 'Demurrage Risk', value: (assignment.estimatedCost || 0) * 0.2 }
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between">
                      <span className="text-gray-600">{item.label}</span>
                      <span className="font-medium">{formatCurrency(item.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============ CONTINGENCY MODAL ============
const ContingencyModal = ({ assignment, contingencies, onApply, onClose, loading }) => (
  <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
      <div className="p-5 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Contingency Options</h3>
              <p className="text-sm text-gray-500">{assignment?.vesselId} at {assignment?.portCode}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/50 rounded-lg">
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>
      </div>

      <div className="p-5 space-y-3 max-h-[400px] overflow-y-auto">
        {contingencies.length === 0 ? (
          <div className="text-center py-8">
            <Zap className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No contingency options available</p>
            <p className="text-sm text-gray-400 mt-1">Try reporting a specific issue first</p>
          </div>
        ) : (
          contingencies.map((option, idx) => {
            const riskColors = {
              LOW: 'border-green-200 bg-green-50 hover:bg-green-100',
              MEDIUM: 'border-yellow-200 bg-yellow-50 hover:bg-yellow-100',
              HIGH: 'border-red-200 bg-red-50 hover:bg-red-100'
            };
            const riskBadge = {
              LOW: 'bg-green-100 text-green-700',
              MEDIUM: 'bg-yellow-100 text-yellow-700',
              HIGH: 'bg-red-100 text-red-700'
            };

            return (
              <button
                key={idx}
                onClick={() => onApply(option.action)}
                disabled={loading}
                className={`w-full p-4 border-2 rounded-xl text-left transition-all ${riskColors[option.risk] || riskColors.MEDIUM} disabled:opacity-50`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-gray-900">{option.action}</span>
                  <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${riskBadge[option.risk] || riskBadge.MEDIUM}`}>
                    {option.risk} Risk
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-3">{option.description}</p>
                <div className="flex items-center gap-4 text-xs">
                  <span className={option.costDelta > 0 ? 'text-red-600' : 'text-green-600'}>
                    <DollarSign className="w-3 h-3 inline" />
                    {option.costDelta > 0 ? '+' : ''}{formatCurrency(option.costDelta || 0)}
                  </span>
                  <span className={(option.kpiDelta?.onTimeDelivery || 0) < 0 ? 'text-red-600' : 'text-green-600'}>
                    <TrendingUp className="w-3 h-3 inline" />
                    On-Time: {(option.kpiDelta?.onTimeDelivery || 0) > 0 ? '+' : ''}{option.kpiDelta?.onTimeDelivery || 0}%
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
        <button onClick={onClose} className="px-4 py-2 border border-gray-300 rounded-xl hover:bg-white">
          Cancel
        </button>
      </div>
    </div>
  </div>
);

// ============ MAIN COMPONENT ============
const DailyScheduleBoard = () => {
  const [schedules, setSchedules] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [exceptions, setExceptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [viewMode, setViewMode] = useState('day');
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modals
  const [showContingencyModal, setShowContingencyModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [contingencies, setContingencies] = useState([]);

  // Summary stats
  const summaryStats = useMemo(() => {
    if (!selectedSchedule) return { total: 0, completed: 0, inProgress: 0, delayed: 0, tons: 0 };
    const assignments = selectedSchedule.dayAssignments || [];
    return {
      total: assignments.length,
      completed: assignments.filter(a => a.status === 'COMPLETED').length,
      inProgress: assignments.filter(a => a.status === 'IN_PROGRESS').length,
      delayed: assignments.filter(a => a.status === 'DELAYED').length,
      tons: assignments.reduce((sum, a) => sum + (a.plannedTons || 0), 0),
      rakes: assignments.reduce((sum, a) => sum + (a.plannedRakes || 0), 0)
    };
  }, [selectedSchedule]);

  // Filtered assignments
  const filteredAssignments = useMemo(() => {
    if (!selectedSchedule?.dayAssignments) return [];
    return selectedSchedule.dayAssignments.filter(a => {
      const matchesSearch = !searchTerm || 
        a.vesselId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.portCode?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = filterStatus === 'all' || a.status === filterStatus;
      return matchesSearch && matchesStatus;
    });
  }, [selectedSchedule, searchTerm, filterStatus]);

  // Fetch schedules
  const fetchSchedules = useCallback(async () => {
    try {
      setLoading(true);
      const startDate = selectedDate;
      const endDate = viewMode === 'week'
        ? new Date(new Date(selectedDate).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        : selectedDate;

      const res = await api.get('/scheduler/schedules', { params: { from: startDate, to: endDate } });
      const scheduleList = res.data.schedules || [];
      setSchedules(scheduleList);

      if (scheduleList.length > 0) {
        fetchScheduleDetails(scheduleList[0].scheduleId);
      } else {
        // Generate sample data
        const sampleSchedule = {
          scheduleId: `SCH-${selectedDate}`,
          date: selectedDate,
          status: 'ACTIVE',
          isLocked: false,
          summary: { assignmentCount: 3, totalPlannedTons: 150000, totalPlannedRakes: 12, exceptionCount: 1 },
          dayAssignments: [
            { assignmentId: 'A1', vesselId: 'MV-OCEAN-STAR', voyageNo: 'VOY-2025-001', portCode: 'PARADIP', status: 'IN_PROGRESS', eta: new Date().toISOString(), plannedTons: 50000, actualTons: 25000, plannedRakes: 4, assignedRakes: 2, estimatedCost: 4500000, plantAllocations: [{ plantId: 'BOKARO', tons: 30000, rakes: 2 }, { plantId: 'ROURKELA', tons: 20000, rakes: 2 }] },
            { assignmentId: 'A2', vesselId: 'MV-BLUE-HORIZON', voyageNo: 'VOY-2025-002', portCode: 'HALDIA', status: 'SCHEDULED', eta: new Date(Date.now() + 3600000).toISOString(), plannedTons: 60000, plannedRakes: 5, assignedRakes: 0, estimatedCost: 5200000, plantAllocations: [{ plantId: 'DURGAPUR', tons: 60000, rakes: 5 }] },
            { assignmentId: 'A3', vesselId: 'MV-PACIFIC-TRADER', voyageNo: 'VOY-2025-003', portCode: 'VIZAG', status: 'DELAYED', eta: new Date(Date.now() - 7200000).toISOString(), plannedTons: 40000, plannedRakes: 3, assignedRakes: 0, estimatedCost: 3800000, hasException: true }
          ]
        };
        setSelectedSchedule(sampleSchedule);
        setExceptions([{ exceptionId: 'E1', type: 'DELAY', severity: 'HIGH', vesselId: 'MV-PACIFIC-TRADER', status: 'OPEN', payload: { reason: 'Weather delay - high winds' }, createdAt: new Date().toISOString() }]);
      }
    } catch (error) {
      console.error('Error fetching schedules:', error);
      toast.error('Failed to load schedules');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, viewMode]);

  // Fetch schedule details
  const fetchScheduleDetails = useCallback(async (scheduleId) => {
    try {
      const res = await api.get(`/scheduler/schedules/${scheduleId}`);
      setSelectedSchedule(res.data.schedule);
      setExceptions(res.data.exceptions || []);
    } catch (error) {
      console.error('Error fetching schedule details:', error);
    }
  }, []);

  // Adjust assignment
  const adjustAssignment = useCallback(async (assignmentId, adjustments) => {
    if (!selectedSchedule) return;
    try {
      setActionLoading(true);
      await api.post(`/scheduler/schedules/${selectedSchedule.scheduleId}/assignments/${assignmentId}/adjust`, adjustments);
      toast.success('Assignment updated');
      fetchScheduleDetails(selectedSchedule.scheduleId);
    } catch (error) {
      console.error('Adjust error:', error);
      // Update locally
      setSelectedSchedule(prev => ({
        ...prev,
        dayAssignments: prev.dayAssignments.map(a => 
          a.assignmentId === assignmentId ? { ...a, ...adjustments } : a
        )
      }));
      toast.success('Assignment updated locally');
    } finally {
      setActionLoading(false);
      setShowDetailModal(false);
    }
  }, [selectedSchedule, fetchScheduleDetails]);

  // Apply exception
  const applyException = useCallback(async (assignmentId, exceptionData) => {
    if (!selectedSchedule) return;
    try {
      setActionLoading(true);
      await api.post(`/scheduler/schedules/${selectedSchedule.scheduleId}/assignments/${assignmentId}/exception`, exceptionData);
      toast.success('Exception reported');
      fetchScheduleDetails(selectedSchedule.scheduleId);
    } catch (error) {
      console.error('Exception error:', error);
      // Add locally
      const newException = {
        exceptionId: `E-${Date.now()}`,
        ...exceptionData,
        vesselId: selectedSchedule.dayAssignments.find(a => a.assignmentId === assignmentId)?.vesselId,
        status: 'OPEN',
        createdAt: new Date().toISOString()
      };
      setExceptions(prev => [newException, ...prev]);
      toast.success('Exception reported locally');
    } finally {
      setActionLoading(false);
    }
  }, [selectedSchedule, fetchScheduleDetails]);

  // Resolve exception
  const resolveException = useCallback(async (exceptionId) => {
    try {
      await api.post(`/scheduler/exceptions/${exceptionId}/resolve`);
      toast.success('Exception resolved');
    } catch (error) {
      console.error('Resolve error:', error);
    }
    setExceptions(prev => prev.map(e => 
      e.exceptionId === exceptionId ? { ...e, status: 'RESOLVED' } : e
    ));
  }, []);

  // Suggest contingencies
  const suggestContingencies = useCallback(async (assignment) => {
    setSelectedAssignment(assignment);
    try {
      setActionLoading(true);
      const res = await api.post(`/scheduler/schedules/${selectedSchedule.scheduleId}/assignments/${assignment.assignmentId}/suggest-contingencies`);
      setContingencies(res.data.suggestions || []);
    } catch (error) {
      // Generate sample contingencies
      setContingencies([
        { action: 'DIVERT', description: 'Divert to alternate port (Haldia)', risk: 'MEDIUM', costDelta: 150000, kpiDelta: { onTimeDelivery: -5 } },
        { action: 'RESCHEDULE', description: 'Reschedule to next available slot', risk: 'LOW', costDelta: 50000, kpiDelta: { onTimeDelivery: -2 } },
        { action: 'EXPEDITE', description: 'Expedite discharge with additional resources', risk: 'LOW', costDelta: 200000, kpiDelta: { onTimeDelivery: 3 } },
        { action: 'SPLIT_CARGO', description: 'Split cargo between two ports', risk: 'HIGH', costDelta: 300000, kpiDelta: { onTimeDelivery: -8 } }
      ]);
    } finally {
      setActionLoading(false);
      setShowContingencyModal(true);
    }
  }, [selectedSchedule]);

  // Apply contingency
  const applyContingency = useCallback(async (action) => {
    if (!selectedAssignment || !selectedSchedule) return;
    try {
      setActionLoading(true);
      await applyException(selectedAssignment.assignmentId, {
        type: action === 'DIVERT' ? 'DIVERT' : 'CONTINGENCY',
        payload: { action, reason: `Applied contingency: ${action}` }
      });
      setShowContingencyModal(false);
      setSelectedAssignment(null);
      toast.success(`Contingency "${action}" applied`);
    } catch (error) {
      console.error('Contingency error:', error);
    } finally {
      setActionLoading(false);
    }
  }, [selectedAssignment, selectedSchedule, applyException]);

  // Navigate date
  const navigateDate = useCallback((direction) => {
    const current = new Date(selectedDate);
    const days = viewMode === 'week' ? 7 : 1;
    current.setDate(current.getDate() + (direction * days));
    setSelectedDate(current.toISOString().split('T')[0]);
  }, [selectedDate, viewMode]);

  // View assignment details
  const handleViewAssignment = useCallback((assignment) => {
    setSelectedAssignment(assignment);
    setShowDetailModal(true);
  }, []);

  // Initial fetch
  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  return (
    <div className="p-6 space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg">
            <Calendar className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Daily Schedule Board</h1>
            <p className="text-gray-600">Manage daily vessel assignments and handle exceptions</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* View Toggle */}
          <div className="flex bg-white rounded-xl border border-gray-200 p-1">
            {['day', 'week'].map(mode => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                  viewMode === mode ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
          <button onClick={fetchSchedules} className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
            <RefreshCw className={`w-5 h-5 text-gray-600 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Date Navigation */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <button onClick={() => navigateDate(-1)} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <ChevronLeft className="w-5 h-5 text-gray-600" />
          </button>
          <div className="flex items-center gap-4">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-lg font-semibold text-gray-900">
              {formatDate(selectedDate, 'full')}
              {viewMode === 'week' && ` - ${formatDate(new Date(new Date(selectedDate).getTime() + 6 * 24 * 60 * 60 * 1000))}`}
            </span>
          </div>
          <button onClick={() => navigateDate(1)} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
            <ChevronRight className="w-5 h-5 text-gray-600" />
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        <StatCard icon={Ship} label="Total" value={summaryStats.total} color="blue" />
        <StatCard icon={CheckCircle} label="Completed" value={summaryStats.completed} color="green" />
        <StatCard icon={Play} label="In Progress" value={summaryStats.inProgress} color="amber" />
        <StatCard icon={AlertTriangle} label="Delayed" value={summaryStats.delayed} color="red" />
        <StatCard icon={Package} label="Planned Tons" value={formatTons(summaryStats.tons)} color="purple" />
        <StatCard icon={Truck} label="Rakes" value={summaryStats.rakes} color="cyan" />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-6">
          {/* Sidebar */}
          <div className="col-span-12 lg:col-span-4 space-y-4">
            {/* Exceptions */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="p-4 bg-gradient-to-r from-red-50 to-orange-50 border-b border-gray-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                  <h3 className="font-semibold text-gray-900">Open Exceptions</h3>
                  <span className="ml-auto px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-medium">
                    {exceptions.filter(e => e.status !== 'RESOLVED').length}
                  </span>
                </div>
              </div>
              <div className="p-3 space-y-2 max-h-[300px] overflow-y-auto">
                {exceptions.filter(e => e.status !== 'RESOLVED').length === 0 ? (
                  <div className="text-center py-6 text-gray-500">
                    <CheckCircle className="w-10 h-10 mx-auto mb-2 text-green-300" />
                    <p className="text-sm">No open exceptions</p>
                  </div>
                ) : (
                  exceptions.filter(e => e.status !== 'RESOLVED').map(exc => (
                    <ExceptionCard key={exc.exceptionId} exception={exc} onResolve={resolveException} />
                  ))
                )}
              </div>
            </div>

            {/* Schedule List (Week View) */}
            {viewMode === 'week' && schedules.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-200">
                  <h3 className="font-semibold text-gray-900">Week Schedules</h3>
                </div>
                <div className="divide-y divide-gray-100 max-h-[250px] overflow-y-auto">
                  {schedules.map(schedule => (
                    <button
                      key={schedule.scheduleId}
                      onClick={() => fetchScheduleDetails(schedule.scheduleId)}
                      className={`w-full p-3 text-left hover:bg-gray-50 transition-colors ${
                        selectedSchedule?.scheduleId === schedule.scheduleId ? 'bg-blue-50' : ''
                      }`}
                    >
                      <p className="font-medium text-gray-900">{formatDate(schedule.date)}</p>
                      <p className="text-sm text-gray-500">{schedule.dayAssignments?.length || 0} assignments</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Main Content */}
          <div className="col-span-12 lg:col-span-8">
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              {/* Header */}
              <div className="p-4 border-b border-gray-200">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold text-gray-900">
                      Assignments - {selectedSchedule ? formatDate(selectedSchedule.date) : 'Select a date'}
                    </h3>
                    {selectedSchedule?.isLocked && (
                      <span className="flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-700 rounded-lg text-xs">
                        <Lock className="w-3 h-3" />
                        Locked
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm w-40"
                      />
                    </div>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm"
                    >
                      <option value="all">All Status</option>
                      {Object.keys(STATUS_CONFIG).map(status => (
                        <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Assignments */}
              <div className="p-4 space-y-4">
                {filteredAssignments.length === 0 ? (
                  <div className="text-center py-12">
                    <Ship className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No assignments for this day</p>
                    <p className="text-sm text-gray-400 mt-1">Expand a monthly plan to generate schedules</p>
                  </div>
                ) : (
                  filteredAssignments.map(assignment => (
                    <AssignmentCard
                      key={assignment.assignmentId}
                      assignment={assignment}
                      onView={handleViewAssignment}
                      onAdjust={(adj) => adjustAssignment(assignment.assignmentId, adj)}
                      onException={(data) => applyException(assignment.assignmentId, data)}
                      onContingency={() => suggestContingencies(assignment)}
                      onStatusChange={(status) => adjustAssignment(assignment.assignmentId, { status })}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {showDetailModal && selectedAssignment && (
        <AssignmentDetailModal
          assignment={selectedAssignment}
          onClose={() => { setShowDetailModal(false); setSelectedAssignment(null); }}
          onAdjust={(adj) => adjustAssignment(selectedAssignment.assignmentId, adj)}
          onException={(data) => applyException(selectedAssignment.assignmentId, data)}
        />
      )}

      {showContingencyModal && (
        <ContingencyModal
          assignment={selectedAssignment}
          contingencies={contingencies}
          onApply={applyContingency}
          onClose={() => { setShowContingencyModal(false); setSelectedAssignment(null); }}
          loading={actionLoading}
        />
      )}
    </div>
  );
};

export default DailyScheduleBoard;
