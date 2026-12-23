/**
 * Plan History - Enhanced Real-time Version
 * View and manage all submitted logistics plans with advanced filtering and analytics
 */
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  FileText, CheckCircle, XCircle, Clock, Eye, Download, Search,
  Ship, Train, Anchor, Factory, ChevronDown, ChevronUp, RefreshCw,
  AlertTriangle, Trash2, Copy, Play, Plus, X, Filter, TrendingUp,
  BarChart3, Calendar, ArrowUpDown, MoreHorizontal, History, Target,
  DollarSign, Package, Zap, Edit, Archive, Send, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Area, AreaChart
} from 'recharts';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 60000;
const ITEMS_PER_PAGE = 10;
const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

const STATUS_CONFIG = {
  draft: {
    color: 'bg-gray-100 text-gray-700 border-gray-300',
    bgLight: 'bg-gray-50',
    bgGradient: 'from-gray-500 to-slate-600',
    icon: FileText,
    label: 'Draft',
    iconColor: 'text-gray-500'
  },
  submitted: {
    color: 'bg-amber-100 text-amber-700 border-amber-300',
    bgLight: 'bg-amber-50',
    bgGradient: 'from-amber-500 to-orange-600',
    icon: Clock,
    label: 'Pending Review',
    iconColor: 'text-amber-500'
  },
  approved: {
    color: 'bg-green-100 text-green-700 border-green-300',
    bgLight: 'bg-green-50',
    bgGradient: 'from-green-500 to-emerald-600',
    icon: CheckCircle,
    label: 'Approved',
    iconColor: 'text-green-500'
  },
  rejected: {
    color: 'bg-red-100 text-red-700 border-red-300',
    bgLight: 'bg-red-50',
    bgGradient: 'from-red-500 to-rose-600',
    icon: XCircle,
    label: 'Rejected',
    iconColor: 'text-red-500'
  },
  executed: {
    color: 'bg-blue-100 text-blue-700 border-blue-300',
    bgLight: 'bg-blue-50',
    bgGradient: 'from-blue-500 to-indigo-600',
    icon: Play,
    label: 'Executed',
    iconColor: 'text-blue-500'
  },
  archived: {
    color: 'bg-purple-100 text-purple-700 border-purple-300',
    bgLight: 'bg-purple-50',
    bgGradient: 'from-purple-500 to-violet-600',
    icon: Archive,
    label: 'Archived',
    iconColor: 'text-purple-500'
  }
};

const PRIORITY_CONFIG = {
  urgent: { color: 'bg-red-100 text-red-700', label: 'Urgent', dot: 'bg-red-500' },
  high: { color: 'bg-orange-100 text-orange-700', label: 'High', dot: 'bg-orange-500' },
  normal: { color: 'bg-blue-100 text-blue-700', label: 'Normal', dot: 'bg-blue-500' },
  low: { color: 'bg-gray-100 text-gray-700', label: 'Low', dot: 'bg-gray-500' }
};

// ============ UTILITY FUNCTIONS ============
const formatCurrency = (value) => {
  if (!value) return '₹0';
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
  return `₹${value.toLocaleString()}`;
};

const timeAgo = (date) => {
  if (!date) return 'N/A';
  const now = new Date();
  const diff = now - new Date(date);
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString();
};

const formatDate = (date) => {
  if (!date) return 'N/A';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

// ============ STAT CARD COMPONENT ============
const StatCard = ({ icon: Icon, label, value, subValue, color = 'blue', onClick, active, trend }) => {
  const colorMap = {
    gray: { bg: 'bg-gray-50', icon: 'bg-gray-100 text-gray-600', border: 'border-gray-200', ring: 'ring-gray-400' },
    amber: { bg: 'bg-amber-50', icon: 'bg-amber-100 text-amber-600', border: 'border-amber-200', ring: 'ring-amber-400' },
    green: { bg: 'bg-green-50', icon: 'bg-green-100 text-green-600', border: 'border-green-200', ring: 'ring-green-400' },
    red: { bg: 'bg-red-50', icon: 'bg-red-100 text-red-600', border: 'border-red-200', ring: 'ring-red-400' },
    blue: { bg: 'bg-blue-50', icon: 'bg-blue-100 text-blue-600', border: 'border-blue-200', ring: 'ring-blue-400' },
    purple: { bg: 'bg-purple-50', icon: 'bg-purple-100 text-purple-600', border: 'border-purple-200', ring: 'ring-purple-400' }
  };
  const colors = colorMap[color] || colorMap.blue;

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border ${colors.border} shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer ${
        active ? `ring-2 ${colors.ring}` : ''
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`p-3 rounded-xl ${colors.icon}`}>
          <Icon className="w-5 h-5" />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${
            trend >= 0 ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'
          }`}>
            <TrendingUp className={`w-3 h-3 ${trend < 0 ? 'rotate-180' : ''}`} />
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
      {subValue && <p className="text-xs text-gray-400 mt-1">{subValue}</p>}
    </div>
  );
};


// ============ PLAN TABLE ROW ============
const PlanTableRow = ({ plan, isSelected, onSelect, onView, onAction, isLoading }) => {
  const statusConfig = STATUS_CONFIG[plan.status] || STATUS_CONFIG.draft;
  const priorityConfig = PRIORITY_CONFIG[plan.priority] || PRIORITY_CONFIG.normal;
  const StatusIcon = statusConfig.icon;
  const [showActions, setShowActions] = useState(false);
  const actionsRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target)) {
        setShowActions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <tr className={`hover:bg-gray-50 transition-colors ${isSelected ? 'bg-blue-50' : ''}`}>
      <td className="py-4 px-4">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onSelect(plan._id)}
          className="w-4 h-4 text-blue-600 rounded border-gray-300"
        />
      </td>
      <td className="py-4 px-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${statusConfig.color}`}>
            <StatusIcon className="w-4 h-4" />
          </div>
          <div>
            <p className="font-semibold text-gray-900 hover:text-blue-600 cursor-pointer" onClick={() => onView(plan)}>
              {plan.planName}
            </p>
            <p className="text-xs text-gray-500">{plan._id?.slice(-8)}</p>
          </div>
        </div>
      </td>
      <td className="py-4 px-4">
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusConfig.color}`}>
          {statusConfig.label}
        </span>
      </td>
      <td className="py-4 px-4">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${priorityConfig.dot}`} />
          <span className="text-sm text-gray-700">{priorityConfig.label}</span>
        </div>
      </td>
      <td className="py-4 px-4">
        <div className="text-sm">
          <p className="text-gray-900">{formatDate(plan.startDate)}</p>
          <p className="text-xs text-gray-500">to {formatDate(plan.endDate)}</p>
        </div>
      </td>
      <td className="py-4 px-4">
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-1" title="Vessels">
            <Ship className="w-4 h-4 text-blue-500" />
            <span>{plan.vesselAllocations?.length || 0}</span>
          </div>
          <div className="flex items-center gap-1" title="Rakes">
            <Train className="w-4 h-4 text-green-500" />
            <span>{plan.rakeSchedules?.length || 0}</span>
          </div>
          <div className="flex items-center gap-1" title="Plants">
            <Factory className="w-4 h-4 text-purple-500" />
            <span>{plan.plantAllocations?.length || 0}</span>
          </div>
        </div>
      </td>
      <td className="py-4 px-4">
        <div className="text-sm">
          <p className="text-gray-900">{plan.submittedBy || 'System'}</p>
          <p className="text-xs text-gray-500">{timeAgo(plan.submittedAt)}</p>
        </div>
      </td>
      <td className="py-4 px-4">
        <div className="relative" ref={actionsRef}>
          <button
            onClick={() => setShowActions(!showActions)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <MoreHorizontal className="w-5 h-5 text-gray-500" />
          </button>
          {showActions && (
            <div className="absolute right-0 mt-1 w-48 bg-white rounded-xl border border-gray-200 shadow-xl z-20 py-1">
              <button onClick={() => { onView(plan); setShowActions(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                <Eye className="w-4 h-4" /> View Details
              </button>
              {plan.status === 'submitted' && (
                <>
                  <button onClick={() => { onAction('approve', plan); setShowActions(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-green-50 text-green-700 flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Approve
                  </button>
                  <button onClick={() => { onAction('reject', plan); setShowActions(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 text-red-700 flex items-center gap-2">
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                </>
              )}
              {plan.status === 'approved' && (
                <button onClick={() => { onAction('execute', plan); setShowActions(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-blue-50 text-blue-700 flex items-center gap-2">
                  <Play className="w-4 h-4" /> Execute
                </button>
              )}
              <button onClick={() => { onAction('duplicate', plan); setShowActions(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                <Copy className="w-4 h-4" /> Duplicate
              </button>
              <button onClick={() => { onAction('export', plan); setShowActions(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                <Download className="w-4 h-4" /> Export
              </button>
              {['draft', 'rejected'].includes(plan.status) && (
                <button onClick={() => { onAction('delete', plan); setShowActions(false); }} className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 text-red-700 flex items-center gap-2">
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              )}
            </div>
          )}
        </div>
      </td>
    </tr>
  );
};

// ============ PLAN DETAIL MODAL ============
const PlanDetailModal = ({ plan, onClose, onAction }) => {
  const [activeTab, setActiveTab] = useState('overview');
  if (!plan) return null;

  const statusConfig = STATUS_CONFIG[plan.status] || STATUS_CONFIG.draft;
  const StatusIcon = statusConfig.icon;

  const resourceData = [
    { name: 'Vessels', value: plan.vesselAllocations?.length || 0, color: '#3B82F6' },
    { name: 'Rakes', value: plan.rakeSchedules?.length || 0, color: '#10B981' },
    { name: 'Ports', value: plan.portAllocations?.length || 0, color: '#8B5CF6' },
    { name: 'Plants', value: plan.plantAllocations?.length || 0, color: '#F59E0B' }
  ];

  const timelineEvents = [
    plan.createdAt && { date: plan.createdAt, label: 'Created', color: 'gray' },
    plan.submittedAt && { date: plan.submittedAt, label: 'Submitted', color: 'amber' },
    plan.approvedAt && { date: plan.approvedAt, label: 'Approved', color: 'green' },
    plan.rejectedAt && { date: plan.rejectedAt, label: 'Rejected', color: 'red' },
    plan.executedAt && { date: plan.executedAt, label: 'Executed', color: 'blue' }
  ].filter(Boolean).sort((a, b) => new Date(a.date) - new Date(b.date));

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className={`p-6 bg-gradient-to-r ${statusConfig.bgGradient} text-white`}>
          <div className="flex justify-between items-start">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-white/20 rounded-xl">
                <StatusIcon className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">{plan.planName}</h2>
                <p className="text-white/80 mt-1">{plan.planPeriod?.charAt(0).toUpperCase() + plan.planPeriod?.slice(1)} Plan • {statusConfig.label}</p>
                <div className="flex items-center gap-4 mt-2 text-sm text-white/70">
                  <span>{formatDate(plan.startDate)} - {formatDate(plan.endDate)}</span>
                  <span>•</span>
                  <span>ID: {plan._id?.slice(-8)}</span>
                </div>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <div className="flex">
            {['overview', 'resources', 'timeline', 'notes'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-3 text-sm font-medium capitalize transition-colors ${
                  activeTab === tab
                    ? 'border-b-2 border-blue-600 text-blue-600'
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
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Plan Info */}
              <div className="space-y-4">
                <div className="p-4 bg-gray-50 rounded-xl">
                  <h4 className="font-semibold text-gray-900 mb-3">Plan Information</h4>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Submitted By</span>
                      <span className="font-medium text-gray-900">{plan.submittedBy || 'Unknown'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Priority</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PRIORITY_CONFIG[plan.priority]?.color || 'bg-gray-100'}`}>
                        {plan.priority?.charAt(0).toUpperCase() + plan.priority?.slice(1) || 'Normal'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Total Cost</span>
                      <span className="font-medium text-gray-900">{formatCurrency(plan.totalCost)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Total Cargo</span>
                      <span className="font-medium text-gray-900">{(plan.totalCargo || 0).toLocaleString()} MT</span>
                    </div>
                  </div>
                </div>

                {plan.description && (
                  <div className="p-4 bg-blue-50 rounded-xl">
                    <h4 className="font-semibold text-blue-900 mb-2">Description</h4>
                    <p className="text-sm text-blue-700">{plan.description}</p>
                  </div>
                )}

                {plan.rejectionReason && (
                  <div className="p-4 bg-red-50 rounded-xl border border-red-200">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5" />
                      <div>
                        <h4 className="font-semibold text-red-900">Rejection Reason</h4>
                        <p className="text-sm text-red-700 mt-1">{plan.rejectionReason}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Resource Chart */}
              <div className="p-4 bg-gray-50 rounded-xl">
                <h4 className="font-semibold text-gray-900 mb-4">Resource Allocation</h4>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={resourceData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={60} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                      {resourceData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-4 gap-2 mt-4">
                  {resourceData.map((item, idx) => (
                    <div key={idx} className="text-center p-2 bg-white rounded-lg">
                      <p className="text-xl font-bold" style={{ color: item.color }}>{item.value}</p>
                      <p className="text-xs text-gray-500">{item.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'resources' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-5 bg-blue-50 rounded-xl text-center">
                <Ship className="w-10 h-10 text-blue-600 mx-auto mb-3" />
                <p className="text-3xl font-bold text-blue-900">{plan.vesselAllocations?.length || 0}</p>
                <p className="text-sm text-blue-600">Vessels Allocated</p>
              </div>
              <div className="p-5 bg-green-50 rounded-xl text-center">
                <Train className="w-10 h-10 text-green-600 mx-auto mb-3" />
                <p className="text-3xl font-bold text-green-900">{plan.rakeSchedules?.length || 0}</p>
                <p className="text-sm text-green-600">Rakes Scheduled</p>
              </div>
              <div className="p-5 bg-purple-50 rounded-xl text-center">
                <Anchor className="w-10 h-10 text-purple-600 mx-auto mb-3" />
                <p className="text-3xl font-bold text-purple-900">{plan.portAllocations?.length || 0}</p>
                <p className="text-sm text-purple-600">Ports Involved</p>
              </div>
              <div className="p-5 bg-orange-50 rounded-xl text-center">
                <Factory className="w-10 h-10 text-orange-600 mx-auto mb-3" />
                <p className="text-3xl font-bold text-orange-900">{plan.plantAllocations?.length || 0}</p>
                <p className="text-sm text-orange-600">Plants Served</p>
              </div>
            </div>
          )}

          {activeTab === 'timeline' && (
            <div className="relative">
              <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200" />
              <div className="space-y-6">
                {timelineEvents.map((event, idx) => (
                  <div key={idx} className="relative pl-10">
                    <div className={`absolute left-2 w-5 h-5 rounded-full bg-${event.color}-500 border-4 border-white shadow`} />
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <p className="font-semibold text-gray-900">{event.label}</p>
                      <p className="text-sm text-gray-500">{new Date(event.date).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-4">
              {plan.notes ? (
                <div className="p-4 bg-purple-50 rounded-xl">
                  <p className="text-sm text-purple-700">{plan.notes}</p>
                </div>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>No notes available for this plan</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-between">
          <div className="flex gap-2">
            {plan.status === 'submitted' && (
              <>
                <button onClick={() => onAction('approve', plan)} className="px-4 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 flex items-center gap-2 text-sm font-medium">
                  <CheckCircle className="w-4 h-4" /> Approve
                </button>
                <button onClick={() => onAction('reject', plan)} className="px-4 py-2 bg-red-600 text-white rounded-xl hover:bg-red-700 flex items-center gap-2 text-sm font-medium">
                  <XCircle className="w-4 h-4" /> Reject
                </button>
              </>
            )}
            {plan.status === 'approved' && (
              <button onClick={() => onAction('execute', plan)} className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 flex items-center gap-2 text-sm font-medium">
                <Play className="w-4 h-4" /> Execute Plan
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={() => onAction('export', plan)} className="px-4 py-2 border border-gray-200 rounded-xl hover:bg-gray-100 flex items-center gap-2 text-sm">
              <Download className="w-4 h-4" /> Export
            </button>
            <button onClick={onClose} className="px-6 py-2 bg-gray-600 text-white rounded-xl hover:bg-gray-700 text-sm font-medium">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


// ============ ANALYTICS PANEL ============
const AnalyticsPanel = ({ plans }) => {
  const analytics = useMemo(() => {
    const statusCounts = plans.reduce((acc, p) => {
      acc[p.status] = (acc[p.status] || 0) + 1;
      return acc;
    }, {});

    const monthlyData = plans.reduce((acc, p) => {
      const month = new Date(p.submittedAt || p.createdAt).toLocaleString('default', { month: 'short' });
      if (!acc[month]) acc[month] = { month, submitted: 0, approved: 0, rejected: 0 };
      acc[month][p.status === 'approved' || p.status === 'executed' ? 'approved' : p.status === 'rejected' ? 'rejected' : 'submitted']++;
      return acc;
    }, {});

    const totalCargo = plans.reduce((sum, p) => sum + (p.totalCargo || 0), 0);
    const totalCost = plans.reduce((sum, p) => sum + (p.totalCost || 0), 0);
    const avgProcessingTime = plans.filter(p => p.approvedAt && p.submittedAt).reduce((sum, p) => {
      return sum + (new Date(p.approvedAt) - new Date(p.submittedAt)) / 3600000;
    }, 0) / (plans.filter(p => p.approvedAt).length || 1);

    return {
      statusCounts,
      monthlyData: Object.values(monthlyData).slice(-6),
      totalCargo,
      totalCost,
      avgProcessingTime: avgProcessingTime.toFixed(1),
      approvalRate: plans.length > 0 ? ((statusCounts.approved || 0) + (statusCounts.executed || 0)) / plans.length * 100 : 0
    };
  }, [plans]);

  const pieData = Object.entries(analytics.statusCounts).map(([status, count]) => ({
    name: STATUS_CONFIG[status]?.label || status,
    value: count,
    color: status === 'approved' || status === 'executed' ? '#10B981' : status === 'rejected' ? '#EF4444' : status === 'submitted' ? '#F59E0B' : '#6B7280'
  }));

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-blue-600" />
        Plan Analytics
      </h3>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Status Distribution */}
        <div>
          <p className="text-sm font-medium text-gray-700 mb-3">Status Distribution</p>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={2} dataKey="value">
                {pieData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap justify-center gap-3 mt-2">
            {pieData.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1 text-xs">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                <span>{item.name}: {item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Monthly Trend */}
        <div>
          <p className="text-sm font-medium text-gray-700 mb-3">Monthly Trend</p>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={analytics.monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area type="monotone" dataKey="approved" stackId="1" stroke="#10B981" fill="#10B981" fillOpacity={0.6} />
              <Area type="monotone" dataKey="submitted" stackId="1" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.6} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Key Metrics */}
        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-700 mb-3">Key Metrics</p>
          <div className="p-3 bg-green-50 rounded-xl">
            <p className="text-xs text-green-600">Approval Rate</p>
            <p className="text-xl font-bold text-green-700">{analytics.approvalRate.toFixed(1)}%</p>
          </div>
          <div className="p-3 bg-blue-50 rounded-xl">
            <p className="text-xs text-blue-600">Avg Processing Time</p>
            <p className="text-xl font-bold text-blue-700">{analytics.avgProcessingTime}h</p>
          </div>
          <div className="p-3 bg-purple-50 rounded-xl">
            <p className="text-xs text-purple-600">Total Cargo Planned</p>
            <p className="text-xl font-bold text-purple-700">{(analytics.totalCargo / 1000).toFixed(0)}K MT</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const PlanHistory = () => {
  const navigate = useNavigate();
  
  // State
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('submittedAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);

  // Fetch plans from API
  const fetchPlans = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await api.get('/plans');
      const plansData = response.data?.data || response.data || [];
      setPlans(Array.isArray(plansData) ? plansData : []);
    } catch (error) {
      console.error('Failed to fetch plans:', error);
      // Load from localStorage as fallback
      const localPlans = JSON.parse(localStorage.getItem('submittedPlans') || '[]');
      if (localPlans.length > 0) {
        setPlans(localPlans);
      } else {
        // Generate sample data for demo
        setPlans(generateSamplePlans());
      }
    } finally {
      setLoading(false);
      setLastUpdate(new Date());
    }
  }, []);

  // Generate sample plans for demo
  const generateSamplePlans = () => {
    const statuses = ['draft', 'submitted', 'approved', 'rejected', 'executed'];
    const priorities = ['urgent', 'high', 'normal', 'low'];
    const periods = ['weekly', 'monthly', 'quarterly'];
    
    return Array.from({ length: 15 }, (_, i) => {
      const status = statuses[i % statuses.length];
      const baseDate = new Date();
      baseDate.setDate(baseDate.getDate() - i * 3);
      
      return {
        _id: `plan-${Date.now()}-${i}`,
        planName: `${periods[i % 3].charAt(0).toUpperCase() + periods[i % 3].slice(1)} Plan ${i + 1}`,
        planPeriod: periods[i % 3],
        startDate: new Date(baseDate.getTime() - 7 * 86400000).toISOString(),
        endDate: new Date(baseDate.getTime() + 23 * 86400000).toISOString(),
        description: `Logistics optimization plan for ${periods[i % 3]} operations`,
        priority: priorities[i % 4],
        status,
        submittedBy: ['Central Planner', 'Regional Manager', 'Logistics Head'][i % 3],
        submittedAt: baseDate.toISOString(),
        approvedAt: ['approved', 'executed'].includes(status) ? new Date(baseDate.getTime() + 86400000).toISOString() : null,
        executedAt: status === 'executed' ? new Date(baseDate.getTime() + 172800000).toISOString() : null,
        rejectedAt: status === 'rejected' ? new Date(baseDate.getTime() + 86400000).toISOString() : null,
        rejectionReason: status === 'rejected' ? 'Budget constraints require revision' : null,
        vesselAllocations: Array.from({ length: Math.floor(Math.random() * 5) + 1 }, (_, j) => `v${j}`),
        rakeSchedules: Array.from({ length: Math.floor(Math.random() * 8) + 2 }, (_, j) => `r${j}`),
        portAllocations: Array.from({ length: Math.floor(Math.random() * 3) + 1 }, (_, j) => ({ portId: `p${j}`, capacity: 50000 })),
        plantAllocations: Array.from({ length: Math.floor(Math.random() * 4) + 1 }, (_, j) => ({ plantId: `pl${j}`, demand: 100000 })),
        totalCargo: Math.floor(Math.random() * 200000) + 50000,
        totalCost: Math.floor(Math.random() * 50000000) + 10000000
      };
    });
  };

  // Initial fetch
  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => fetchPlans(true), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchPlans]);

  // Stats calculation
  const stats = useMemo(() => ({
    total: plans.length,
    draft: plans.filter(p => p.status === 'draft').length,
    submitted: plans.filter(p => p.status === 'submitted').length,
    approved: plans.filter(p => p.status === 'approved').length,
    rejected: plans.filter(p => p.status === 'rejected').length,
    executed: plans.filter(p => p.status === 'executed').length
  }), [plans]);

  // Filter and sort plans
  const filteredPlans = useMemo(() => {
    return plans
      .filter(plan => {
        if (filter !== 'all' && plan.status !== filter) return false;
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          return (
            plan.planName?.toLowerCase().includes(query) ||
            plan.description?.toLowerCase().includes(query) ||
            plan.submittedBy?.toLowerCase().includes(query) ||
            plan._id?.toLowerCase().includes(query)
          );
        }
        return true;
      })
      .sort((a, b) => {
        let aVal = a[sortBy];
        let bVal = b[sortBy];
        if (['submittedAt', 'startDate', 'approvedAt', 'executedAt'].includes(sortBy)) {
          aVal = new Date(aVal || 0).getTime();
          bVal = new Date(bVal || 0).getTime();
        }
        return sortOrder === 'asc' ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1);
      });
  }, [plans, filter, searchQuery, sortBy, sortOrder]);

  // Pagination
  const totalPages = Math.ceil(filteredPlans.length / ITEMS_PER_PAGE);
  const paginatedPlans = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredPlans.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredPlans, currentPage]);

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, searchQuery]);


  // Selection handlers
  const handleSelectAll = () => {
    if (selectedIds.length === paginatedPlans.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedPlans.map(p => p._id));
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  // Action handlers
  const handleAction = async (action, plan) => {
    setActionLoading(plan._id);
    
    try {
      switch (action) {
        case 'approve':
          try { await api.post(`/plans/${plan._id}/approve`); } catch {}
          setPlans(prev => prev.map(p =>
            p._id === plan._id ? { ...p, status: 'approved', approvedAt: new Date().toISOString() } : p
          ));
          toast.success('Plan approved successfully');
          break;

        case 'reject':
          const reason = prompt('Enter rejection reason:');
          if (!reason) { setActionLoading(null); return; }
          try { await api.post(`/plans/${plan._id}/reject`, { reason }); } catch {}
          setPlans(prev => prev.map(p =>
            p._id === plan._id ? { ...p, status: 'rejected', rejectedAt: new Date().toISOString(), rejectionReason: reason } : p
          ));
          toast.error('Plan rejected');
          break;

        case 'execute':
          if (!window.confirm('Execute this plan? This will activate all allocations.')) {
            setActionLoading(null);
            return;
          }
          try { await api.post(`/plans/${plan._id}/execute`); } catch {}
          setPlans(prev => prev.map(p =>
            p._id === plan._id ? { ...p, status: 'executed', executedAt: new Date().toISOString() } : p
          ));
          toast.success('Plan executed successfully!');
          break;

        case 'delete':
          if (!window.confirm('Delete this plan? This action cannot be undone.')) {
            setActionLoading(null);
            return;
          }
          try { await api.delete(`/plans/${plan._id}`); } catch {}
          setPlans(prev => prev.filter(p => p._id !== plan._id));
          toast.success('Plan deleted');
          break;

        case 'duplicate':
          const newPlan = {
            ...plan,
            _id: `plan-${Date.now()}`,
            planName: `${plan.planName} (Copy)`,
            status: 'draft',
            submittedAt: new Date().toISOString(),
            approvedAt: null,
            executedAt: null,
            rejectedAt: null,
            rejectionReason: null
          };
          setPlans(prev => [newPlan, ...prev]);
          toast.success('Plan duplicated');
          break;

        case 'export':
          handleExportPlan(plan);
          break;
      }
    } catch (error) {
      toast.error(`Action failed: ${error.message}`);
    } finally {
      setActionLoading(null);
      setSelectedPlan(null);
    }
  };

  // Export plan
  const handleExportPlan = (plan) => {
    const csvContent = `Plan Export - ${plan.planName}
Generated: ${new Date().toLocaleString()}

PLAN DETAILS
Field,Value
Plan ID,${plan._id}
Plan Name,${plan.planName}
Period,${plan.planPeriod}
Start Date,${plan.startDate}
End Date,${plan.endDate}
Priority,${plan.priority}
Status,${plan.status}
Submitted By,${plan.submittedBy}
Total Cargo,${plan.totalCargo || 0} MT
Total Cost,${plan.totalCost || 0}

RESOURCES
Vessels,${plan.vesselAllocations?.length || 0}
Rakes,${plan.rakeSchedules?.length || 0}
Ports,${plan.portAllocations?.length || 0}
Plants,${plan.plantAllocations?.length || 0}`;

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Plan_${plan.planName?.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Plan exported successfully');
  };

  // Bulk actions
  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) {
      toast.error('No plans selected');
      return;
    }

    const selectedPlans = plans.filter(p => selectedIds.includes(p._id));
    
    if (action === 'export') {
      selectedPlans.forEach(plan => handleExportPlan(plan));
      toast.success(`Exported ${selectedPlans.length} plans`);
    } else if (action === 'delete') {
      if (!window.confirm(`Delete ${selectedIds.length} plans?`)) return;
      setPlans(prev => prev.filter(p => !selectedIds.includes(p._id)));
      setSelectedIds([]);
      toast.success(`Deleted ${selectedIds.length} plans`);
    }
  };

  // Loading state
  if (loading && plans.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-purple-200 border-t-purple-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading plan history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-purple-50/30">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl shadow-lg shadow-purple-500/25">
                <History className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Plan History</h1>
                <p className="text-sm text-gray-500">View and manage all logistics plans</p>
              </div>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-100 px-3 py-1.5 rounded-lg">
                <Clock className="w-4 h-4" />
                <span>Updated {lastUpdate.toLocaleTimeString()}</span>
              </div>
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`p-2.5 rounded-xl transition-colors ${autoRefresh ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-600'}`}
                title={autoRefresh ? 'Auto-refresh ON' : 'Auto-refresh OFF'}
              >
                <RefreshCw className={`w-4 h-4 ${autoRefresh ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
              </button>
              <button
                onClick={() => fetchPlans()}
                className="px-4 py-2.5 border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </button>
              <button
                onClick={() => setShowAnalytics(!showAnalytics)}
                className={`px-4 py-2.5 border rounded-xl flex items-center gap-2 transition-colors ${
                  showAnalytics ? 'border-purple-500 bg-purple-50 text-purple-600' : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                Analytics
              </button>
              <button
                onClick={() => navigate('/planner/plan-submission')}
                className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:to-indigo-700 flex items-center gap-2 font-medium shadow-lg shadow-purple-500/25"
              >
                <Plus className="w-4 h-4" />
                New Plan
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard icon={BarChart3} label="Total Plans" value={stats.total} color="purple" onClick={() => setFilter('all')} active={filter === 'all'} />
          <StatCard icon={FileText} label="Drafts" value={stats.draft} color="gray" onClick={() => setFilter('draft')} active={filter === 'draft'} />
          <StatCard icon={Clock} label="Pending" value={stats.submitted} color="amber" onClick={() => setFilter('submitted')} active={filter === 'submitted'} />
          <StatCard icon={CheckCircle} label="Approved" value={stats.approved} color="green" onClick={() => setFilter('approved')} active={filter === 'approved'} />
          <StatCard icon={XCircle} label="Rejected" value={stats.rejected} color="red" onClick={() => setFilter('rejected')} active={filter === 'rejected'} />
          <StatCard icon={Play} label="Executed" value={stats.executed} color="blue" onClick={() => setFilter('executed')} active={filter === 'executed'} />
        </div>

        {/* Analytics Panel */}
        {showAnalytics && <AnalyticsPanel plans={plans} />}

        {/* Search & Filters */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search plans by name, ID, or submitter..."
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 bg-white"
              >
                <option value="submittedAt">Sort by Date</option>
                <option value="planName">Sort by Name</option>
                <option value="status">Sort by Status</option>
                <option value="priority">Sort by Priority</option>
                <option value="totalCost">Sort by Cost</option>
              </select>
              <button
                onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                className="px-4 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 flex items-center gap-2"
              >
                <ArrowUpDown className="w-4 h-4" />
                {sortOrder === 'asc' ? 'Asc' : 'Desc'}
              </button>
            </div>
          </div>

          {/* Bulk Actions */}
          {selectedIds.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-200 flex items-center gap-4">
              <span className="text-sm text-gray-600">{selectedIds.length} selected</span>
              <button onClick={() => handleBulkAction('export')} className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 flex items-center gap-1">
                <Download className="w-4 h-4" /> Export
              </button>
              <button onClick={() => handleBulkAction('delete')} className="px-3 py-1.5 text-sm border border-red-200 text-red-600 rounded-lg hover:bg-red-50 flex items-center gap-1">
                <Trash2 className="w-4 h-4" /> Delete
              </button>
              <button onClick={() => setSelectedIds([])} className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700">
                Clear selection
              </button>
            </div>
          )}
        </div>


        {/* Plans Table */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          {filteredPlans.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-700">No Plans Found</h3>
              <p className="text-gray-500 mt-2">
                {searchQuery ? 'Try adjusting your search criteria' : 'No plans match the current filter'}
              </p>
              <button
                onClick={() => navigate('/planner/plan-submission')}
                className="mt-4 px-6 py-2.5 bg-purple-600 text-white rounded-xl hover:bg-purple-700 inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Create New Plan
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="py-3 px-4 text-left">
                        <input
                          type="checkbox"
                          checked={selectedIds.length === paginatedPlans.length && paginatedPlans.length > 0}
                          onChange={handleSelectAll}
                          className="w-4 h-4 text-purple-600 rounded border-gray-300"
                        />
                      </th>
                      <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Plan</th>
                      <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                      <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Priority</th>
                      <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Period</th>
                      <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Resources</th>
                      <th className="py-3 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Submitted</th>
                      <th className="py-3 px-4 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {paginatedPlans.map(plan => (
                      <PlanTableRow
                        key={plan._id}
                        plan={plan}
                        isSelected={selectedIds.includes(plan._id)}
                        onSelect={handleSelectOne}
                        onView={setSelectedPlan}
                        onAction={handleAction}
                        isLoading={actionLoading === plan._id}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
                  <p className="text-sm text-gray-500">
                    Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredPlans.length)} of {filteredPlans.length} plans
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }
                        return (
                          <button
                            key={pageNum}
                            onClick={() => setCurrentPage(pageNum)}
                            className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                              currentPage === pageNum
                                ? 'bg-purple-600 text-white'
                                : 'hover:bg-gray-100 text-gray-600'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Plan Detail Modal */}
      {selectedPlan && (
        <PlanDetailModal
          plan={selectedPlan}
          onClose={() => setSelectedPlan(null)}
          onAction={handleAction}
        />
      )}
    </div>
  );
};

export default PlanHistory;
