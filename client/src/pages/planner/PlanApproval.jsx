/**
 * Plan Approval - Enhanced Approval Workflow Management
 * Modern UI with dynamic data handling and comprehensive workflow features
 */
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileCheck, Clock, CheckCircle, XCircle, Play, Eye, Filter,
  ChevronDown, ChevronUp, Train, Factory, Ship, DollarSign, Anchor,
  AlertTriangle, RefreshCw, Send, Trash2, MessageSquare, User,
  Calendar, TrendingUp, BarChart3, Target, Zap, Download, X,
  ChevronLeft, ChevronRight, Search, MoreHorizontal, History,
  ArrowRight, Package, Edit, Shield, UserCheck, Users
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import {
  getPlans,
  getPlansByStatus,
  approvePlan,
  rejectPlan,
  implementPlan,
  submitForApproval,
  deletePlan,
  PLAN_STATUS
} from '../../services/optimizationPlans';

// ============ CONSTANTS ============
const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

const STATUS_CONFIG = {
  [PLAN_STATUS.DRAFT]: {
    color: 'bg-gray-100 text-gray-700 border-gray-300',
    bgLight: 'bg-gray-50',
    bgGradient: 'from-gray-500 to-slate-600',
    icon: Edit,
    label: 'Draft',
    iconColor: 'text-gray-500',
    dotColor: 'bg-gray-500'
  },
  [PLAN_STATUS.PENDING_APPROVAL]: {
    color: 'bg-amber-100 text-amber-700 border-amber-300',
    bgLight: 'bg-amber-50',
    bgGradient: 'from-amber-500 to-orange-600',
    icon: Clock,
    label: 'Pending Review',
    iconColor: 'text-amber-500',
    dotColor: 'bg-amber-500'
  },
  [PLAN_STATUS.APPROVED]: {
    color: 'bg-blue-100 text-blue-700 border-blue-300',
    bgLight: 'bg-blue-50',
    bgGradient: 'from-blue-500 to-indigo-600',
    icon: CheckCircle,
    label: 'Approved',
    iconColor: 'text-blue-500',
    dotColor: 'bg-blue-500'
  },
  [PLAN_STATUS.REJECTED]: {
    color: 'bg-red-100 text-red-700 border-red-300',
    bgLight: 'bg-red-50',
    bgGradient: 'from-red-500 to-rose-600',
    icon: XCircle,
    label: 'Rejected',
    iconColor: 'text-red-500',
    dotColor: 'bg-red-500'
  },
  [PLAN_STATUS.IMPLEMENTED]: {
    color: 'bg-green-100 text-green-700 border-green-300',
    bgLight: 'bg-green-50',
    bgGradient: 'from-green-500 to-emerald-600',
    icon: Play,
    label: 'Implemented',
    iconColor: 'text-green-500',
    dotColor: 'bg-green-500'
  },
  [PLAN_STATUS.CANCELLED]: {
    color: 'bg-purple-100 text-purple-700 border-purple-300',
    bgLight: 'bg-purple-50',
    bgGradient: 'from-purple-500 to-violet-600',
    icon: XCircle,
    label: 'Cancelled',
    iconColor: 'text-purple-500',
    dotColor: 'bg-purple-500'
  }
};

const ROLE_CONFIG = {
  planner: { label: 'Planner', icon: User, color: 'blue', description: 'Create and submit plans' },
  admin: { label: 'Admin', icon: UserCheck, color: 'purple', description: 'Review and approve plans' }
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

// ============ STAT CARD COMPONENT ============
const StatCard = ({ icon: Icon, label, value, color = 'blue', onClick, active, subValue }) => {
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
      className={`bg-white rounded-2xl p-4 border ${colors.border} shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer ${active ? `ring-2 ${colors.ring}` : ''
        }`}
    >
      <div className="flex items-center gap-3">
        <div className={`p-2.5 rounded-xl ${colors.icon}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          <p className="text-sm text-gray-500">{label}</p>
          {subValue && <p className="text-xs text-gray-400">{subValue}</p>}
        </div>
      </div>
    </div>
  );
};

// ============ STATUS BADGE ============
const StatusBadge = ({ status }) => {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG[PLAN_STATUS.DRAFT];
  return (
    <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${config.color}`}>
      {config.label}
    </span>
  );
};

// ============ ROLE SELECTOR ============
const RoleSelector = ({ role, onRoleChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentRole = ROLE_CONFIG[role];
  const RoleIcon = currentRole.icon;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-4 py-2.5 bg-${currentRole.color}-50 border border-${currentRole.color}-200 rounded-xl hover:bg-${currentRole.color}-100 transition-colors`}
      >
        <RoleIcon className={`w-4 h-4 text-${currentRole.color}-600`} />
        <span className={`text-sm font-medium text-${currentRole.color}-700`}>{currentRole.label}</span>
        <ChevronDown className={`w-4 h-4 text-${currentRole.color}-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-gray-200 shadow-xl z-20 py-2">
          <p className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Select Role</p>
          {Object.entries(ROLE_CONFIG).map(([key, config]) => {
            const Icon = config.icon;
            return (
              <button
                key={key}
                onClick={() => { onRoleChange(key); setIsOpen(false); }}
                className={`w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center gap-3 ${role === key ? 'bg-gray-50' : ''}`}
              >
                <div className={`p-2 rounded-lg bg-${config.color}-100`}>
                  <Icon className={`w-4 h-4 text-${config.color}-600`} />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">{config.label}</p>
                  <p className="text-xs text-gray-500">{config.description}</p>
                </div>
                {role === key && <CheckCircle className="w-4 h-4 text-green-500 ml-auto" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};


// ============ PLAN CARD COMPONENT ============
const PlanCard = ({ plan, onView, onApprove, onReject, onImplement, onSubmit, onDelete, userRole, isLoading }) => {
  const [expanded, setExpanded] = useState(false);
  const statusConfig = STATUS_CONFIG[plan.status] || STATUS_CONFIG[PLAN_STATUS.DRAFT];
  const StatusIcon = statusConfig.icon;

  const canApprove = userRole === 'admin'; // Only admin can approve/reject
  const canExecute = userRole === 'planner'; // Only planner can execute
  const canSubmit = userRole === 'planner'; // Only planner can submit
  const canDelete = userRole === 'planner' &&
    [PLAN_STATUS.DRAFT, PLAN_STATUS.REJECTED].includes(plan.status); // Only planner can delete drafts/rejected

  return (
    <div className={`bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden ${expanded ? 'ring-2 ring-blue-200' : ''
      }`}>
      {/* Header */}
      <div className={`p-5 ${statusConfig.bgLight} border-b border-gray-100`}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-xl bg-gradient-to-br ${statusConfig.bgGradient} shadow-lg`}>
              <StatusIcon className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">{plan.name || `Plan ${plan.id?.slice(-6)}`}</h3>
              <div className="flex items-center gap-3 mt-1">
                <StatusBadge status={plan.status} />
                <span className="text-xs text-gray-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {timeAgo(plan.createdAt)}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-2 hover:bg-white/50 rounded-lg transition-colors"
          >
            {expanded ? <ChevronUp className="w-5 h-5 text-gray-500" /> : <ChevronDown className="w-5 h-5 text-gray-500" />}
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="p-4 grid grid-cols-4 gap-3 bg-gray-50/50">
        <div className="text-center p-3 bg-white rounded-xl border border-gray-100">
          <DollarSign className="w-5 h-5 text-green-500 mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{formatCurrency(plan.totalCost)}</p>
          <p className="text-xs text-gray-500">Total Cost</p>
        </div>
        <div className="text-center p-3 bg-white rounded-xl border border-gray-100">
          <Package className="w-5 h-5 text-blue-500 mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{(plan.totalCargo || 0).toLocaleString()}</p>
          <p className="text-xs text-gray-500">MT Cargo</p>
        </div>
        <div className="text-center p-3 bg-white rounded-xl border border-gray-100">
          <Target className="w-5 h-5 text-purple-500 mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{plan.routeCount || 0}</p>
          <p className="text-xs text-gray-500">Routes</p>
        </div>
        <div className="text-center p-3 bg-white rounded-xl border border-gray-100">
          <Factory className="w-5 h-5 text-orange-500 mx-auto mb-1" />
          <p className="text-lg font-bold text-gray-900">{plan.plantsServed || 0}</p>
          <p className="text-xs text-gray-500">Plants</p>
        </div>
      </div>

      {/* Expanded Content */}
      {expanded && (
        <div className="p-5 border-t border-gray-100 space-y-4">
          {/* Flows Preview */}
          {plan.flows && plan.flows.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <ArrowRight className="w-4 h-4" />
                Allocation Routes ({plan.flows.length})
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {plan.flows.slice(0, 5).map((flow, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl text-sm">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center text-xs font-bold">
                        {idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <Anchor className="w-4 h-4 text-blue-500" />
                        <span className="font-medium">{flow.portName || flow.port}</span>
                      </div>
                      <ArrowRight className="w-4 h-4 text-gray-400" />
                      <div className="flex items-center gap-2">
                        <Factory className="w-4 h-4 text-green-500" />
                        <span>{flow.plantName || flow.plant}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-gray-900">{(flow.tonnes || 0).toLocaleString()} MT</p>
                      <p className="text-xs text-gray-500">{formatCurrency(flow.costs?.total)}</p>
                    </div>
                  </div>
                ))}
                {plan.flows.length > 5 && (
                  <p className="text-xs text-gray-500 text-center py-2">+{plan.flows.length - 5} more routes</p>
                )}
              </div>
            </div>
          )}

          {/* History Timeline */}
          {plan.history && plan.history.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <History className="w-4 h-4" />
                Activity History
              </h4>
              <div className="relative pl-6">
                <div className="absolute left-2 top-0 bottom-0 w-0.5 bg-gray-200" />
                {plan.history.slice(-5).map((entry, idx) => (
                  <div key={idx} className="relative mb-3 last:mb-0">
                    <div className="absolute -left-4 w-3 h-3 bg-blue-500 rounded-full border-2 border-white" />
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-900 capitalize">
                          {entry.action?.replace(/_/g, ' ')}
                        </span>
                        <span className="text-xs text-gray-500">{timeAgo(entry.timestamp)}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">by {entry.user}</p>
                      {entry.comment && <p className="text-xs text-gray-600 mt-1 italic">"{entry.comment}"</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rejection Reason */}
          {plan.status === PLAN_STATUS.REJECTED && plan.rejectionReason && (
            <div className="p-4 bg-red-50 rounded-xl border border-red-200">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-800">Rejection Reason</p>
                  <p className="text-sm text-red-700 mt-1">{plan.rejectionReason}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="p-4 border-t border-gray-100 bg-gray-50/50 flex flex-wrap gap-2">
        <button
          onClick={() => onView(plan)}
          className="px-4 py-2 text-sm border border-gray-200 rounded-xl hover:bg-white flex items-center gap-2 transition-colors"
        >
          <Eye className="w-4 h-4" />
          View Details
        </button>

        {/* Draft actions */}
        {plan.status === PLAN_STATUS.DRAFT && canSubmit && (
          <button
            onClick={() => onSubmit(plan.id)}
            disabled={isLoading}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-xl hover:bg-blue-700 flex items-center gap-2 disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" />
            Submit for Approval
          </button>
        )}

        {/* Approver actions */}
        {plan.status === PLAN_STATUS.PENDING_APPROVAL && canApprove && (
          <>
            <button
              onClick={() => onApprove(plan.id)}
              disabled={isLoading}
              className="px-4 py-2 text-sm bg-green-600 text-white rounded-xl hover:bg-green-700 flex items-center gap-2 disabled:opacity-50 transition-colors"
            >
              <CheckCircle className="w-4 h-4" />
              Approve
            </button>
            <button
              onClick={() => onReject(plan)}
              disabled={isLoading}
              className="px-4 py-2 text-sm bg-red-600 text-white rounded-xl hover:bg-red-700 flex items-center gap-2 disabled:opacity-50 transition-colors"
            >
              <XCircle className="w-4 h-4" />
              Reject
            </button>
          </>
        )}

        {/* Execute action */}
        {plan.status === PLAN_STATUS.APPROVED && canExecute && (
          <button
            onClick={() => onImplement(plan.id)}
            disabled={isLoading}
            className="px-4 py-2 text-sm bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 flex items-center gap-2 disabled:opacity-50 shadow-lg shadow-green-500/25 transition-all"
          >
            <Play className="w-4 h-4" />
            Execute Plan
          </button>
        )}

        {/* Delete action */}
        {canDelete && (
          <button
            onClick={() => onDelete(plan.id)}
            disabled={isLoading}
            className="px-4 py-2 text-sm text-red-600 border border-red-200 rounded-xl hover:bg-red-50 flex items-center gap-2 disabled:opacity-50 transition-colors ml-auto"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        )}
      </div>
    </div>
  );
};


// ============ REJECT MODAL ============
const RejectModal = ({ plan, onClose, onReject }) => {
  const [reason, setReason] = useState('');
  const [selectedReason, setSelectedReason] = useState('');

  const commonReasons = [
    'Budget constraints require revision',
    'Resource allocation needs adjustment',
    'Timeline conflicts with other operations',
    'Missing required documentation',
    'Cost optimization needed',
    'Other (specify below)'
  ];

  const handleSubmit = () => {
    const finalReason = selectedReason === 'Other (specify below)' ? reason : selectedReason || reason;
    if (!finalReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }
    onReject(plan.id, finalReason);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-xl">
                <XCircle className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Reject Plan</h3>
                <p className="text-sm text-gray-500">{plan.name || plan.id}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Select Reason</label>
            <div className="space-y-2">
              {commonReasons.map((r, idx) => (
                <label key={idx} className="flex items-center gap-3 p-3 border border-gray-200 rounded-xl hover:bg-gray-50 cursor-pointer">
                  <input
                    type="radio"
                    name="reason"
                    value={r}
                    checked={selectedReason === r}
                    onChange={(e) => setSelectedReason(e.target.value)}
                    className="w-4 h-4 text-red-600"
                  />
                  <span className="text-sm text-gray-700">{r}</span>
                </label>
              ))}
            </div>
          </div>

          {(selectedReason === 'Other (specify below)' || !selectedReason) && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {selectedReason === 'Other (specify below)' ? 'Specify Reason' : 'Or enter custom reason'}
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Enter detailed rejection reason..."
                className="w-full p-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-500 focus:border-red-500 resize-none"
                rows={3}
              />
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button onClick={onClose} className="px-4 py-2 border border-gray-200 rounded-xl hover:bg-white transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="px-6 py-2 bg-red-600 text-white rounded-xl hover:bg-red-700 flex items-center gap-2 transition-colors"
          >
            <XCircle className="w-4 h-4" />
            Reject Plan
          </button>
        </div>
      </div>
    </div>
  );
};

// ============ PLAN DETAIL MODAL ============
const PlanDetailModal = ({ plan, onClose, onAction, userRole }) => {
  const [activeTab, setActiveTab] = useState('overview');
  if (!plan) return null;

  const statusConfig = STATUS_CONFIG[plan.status] || STATUS_CONFIG[PLAN_STATUS.DRAFT];
  const StatusIcon = statusConfig.icon;

  const costBreakdown = plan.costBreakdown || {
    oceanFreight: (plan.totalCost || 0) * 0.4,
    portHandling: (plan.totalCost || 0) * 0.15,
    railFreight: (plan.totalCost || 0) * 0.35,
    demurrage: (plan.totalCost || 0) * 0.1
  };

  const costData = [
    { name: 'Ocean Freight', value: costBreakdown.oceanFreight, color: '#3B82F6' },
    { name: 'Port Handling', value: costBreakdown.portHandling, color: '#10B981' },
    { name: 'Rail Freight', value: costBreakdown.railFreight, color: '#F59E0B' },
    { name: 'Demurrage', value: costBreakdown.demurrage, color: '#EF4444' }
  ].filter(d => d.value > 0);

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
                <h2 className="text-2xl font-bold">{plan.name || `Plan ${plan.id?.slice(-6)}`}</h2>
                <p className="text-white/80 mt-1">{statusConfig.label}</p>
                <div className="flex items-center gap-4 mt-2 text-sm text-white/70">
                  <span>Created {timeAgo(plan.createdAt)}</span>
                  <span>•</span>
                  <span>ID: {plan.id?.slice(-8)}</span>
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
            {['overview', 'routes', 'costs', 'history'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-3 text-sm font-medium capitalize transition-colors ${activeTab === tab ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-500 hover:text-gray-700'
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
              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-green-50 rounded-xl text-center">
                  <DollarSign className="w-8 h-8 text-green-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-green-900">{formatCurrency(plan.totalCost)}</p>
                  <p className="text-sm text-green-600">Total Cost</p>
                </div>
                <div className="p-4 bg-blue-50 rounded-xl text-center">
                  <Package className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-blue-900">{(plan.totalCargo || 0).toLocaleString()}</p>
                  <p className="text-sm text-blue-600">MT Cargo</p>
                </div>
                <div className="p-4 bg-purple-50 rounded-xl text-center">
                  <Target className="w-8 h-8 text-purple-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-purple-900">{plan.routeCount || 0}</p>
                  <p className="text-sm text-purple-600">Routes</p>
                </div>
                <div className="p-4 bg-orange-50 rounded-xl text-center">
                  <Factory className="w-8 h-8 text-orange-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-orange-900">{plan.plantsServed || 0}</p>
                  <p className="text-sm text-orange-600">Plants</p>
                </div>
              </div>

              {/* Cost Breakdown Chart */}
              <div className="p-4 bg-gray-50 rounded-xl">
                <h4 className="font-semibold text-gray-900 mb-4">Cost Breakdown</h4>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={costData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value">
                      {costData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap justify-center gap-3 mt-2">
                  {costData.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1 text-xs">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                      <span>{item.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'routes' && (
            <div className="space-y-3">
              {plan.flows && plan.flows.length > 0 ? (
                plan.flows.map((flow, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-4">
                      <span className="w-8 h-8 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center font-bold">
                        {idx + 1}
                      </span>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <Anchor className="w-4 h-4 text-blue-500" />
                          <span className="font-medium">{flow.portName || flow.port}</span>
                        </div>
                        <ArrowRight className="w-4 h-4 text-gray-400" />
                        <div className="flex items-center gap-2">
                          <Factory className="w-4 h-4 text-green-500" />
                          <span>{flow.plantName || flow.plant}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-900">{(flow.tonnes || 0).toLocaleString()} MT</p>
                      <p className="text-sm text-gray-500">{formatCurrency(flow.costs?.total)}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <Target className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>No routes defined</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'costs' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {costData.map((item, idx) => (
                  <div key={idx} className="p-4 rounded-xl" style={{ backgroundColor: `${item.color}15` }}>
                    <p className="text-sm" style={{ color: item.color }}>{item.name}</p>
                    <p className="text-xl font-bold text-gray-900 mt-1">{formatCurrency(item.value)}</p>
                    <p className="text-xs text-gray-500">{((item.value / (plan.totalCost || 1)) * 100).toFixed(1)}%</p>
                  </div>
                ))}
              </div>
              <div className="p-4 bg-gray-50 rounded-xl">
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={costData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis type="number" tickFormatter={(v) => formatCurrency(v)} />
                    <YAxis dataKey="name" type="category" width={100} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                      {costData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="relative pl-6">
              <div className="absolute left-2 top-0 bottom-0 w-0.5 bg-gray-200" />
              {plan.history && plan.history.length > 0 ? (
                plan.history.map((entry, idx) => (
                  <div key={idx} className="relative mb-4 last:mb-0">
                    <div className="absolute -left-4 w-3 h-3 bg-blue-500 rounded-full border-2 border-white" />
                    <div className="bg-gray-50 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-900 capitalize">{entry.action?.replace(/_/g, ' ')}</span>
                        <span className="text-sm text-gray-500">{new Date(entry.timestamp).toLocaleString()}</span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">by {entry.user}</p>
                      {entry.comment && <p className="text-sm text-gray-600 mt-2 italic bg-white p-2 rounded-lg">"{entry.comment}"</p>}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <History className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>No history available</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
          <button onClick={onClose} className="px-6 py-2 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ WORKFLOW VISUALIZATION ============
const WorkflowVisualization = () => (
  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-5">
    <h4 className="font-semibold text-blue-900 mb-4 flex items-center gap-2">
      <Zap className="w-5 h-5" />
      Approval Workflow
    </h4>
    <div className="flex items-center justify-between">
      {[
        { step: 1, label: 'Draft', icon: Edit, color: 'gray' },
        { step: 2, label: 'Pending', icon: Clock, color: 'amber' },
        { step: 3, label: 'Approved', icon: CheckCircle, color: 'blue' },
        { step: 4, label: 'Executed', icon: Play, color: 'green' }
      ].map((item, idx) => (
        <div key={idx} className="flex items-center">
          <div className="flex flex-col items-center">
            <div className={`w-12 h-12 bg-${item.color}-100 rounded-xl flex items-center justify-center mb-2`}>
              <item.icon className={`w-6 h-6 text-${item.color}-600`} />
            </div>
            <span className="text-xs font-medium text-gray-700">{item.label}</span>
          </div>
          {idx < 3 && (
            <div className="w-16 h-0.5 bg-gray-300 mx-2" />
          )}
        </div>
      ))}
    </div>
  </div>
);

// ============ MAIN COMPONENT ============
const PlanApproval = () => {
  const navigate = useNavigate();

  // Get current user from auth store
  const { user } = useAuthStore();
  const userRole = user?.role === 'super-admin' || user?.role === 'admin' ? 'admin' : 'planner';

  // State
  const [plans, setPlans] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [rejectingPlan, setRejectingPlan] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  // Load plans
  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const allPlans = filter === 'all' ? getPlans() : getPlansByStatus(filter);

      // If no plans, generate sample data for demo
      if (!allPlans || allPlans.length === 0) {
        const samplePlans = generateSamplePlans();
        setPlans(samplePlans);
      } else {
        setPlans(allPlans);
      }
    } catch (error) {
      console.error('Failed to load plans:', error);
      setPlans(generateSamplePlans());
    } finally {
      setLoading(false);
      setLastUpdate(new Date());
    }
  }, [filter]);

  // Generate sample plans for demo
  const generateSamplePlans = () => {
    const statuses = [PLAN_STATUS.DRAFT, PLAN_STATUS.PENDING_APPROVAL, PLAN_STATUS.APPROVED, PLAN_STATUS.IMPLEMENTED, PLAN_STATUS.REJECTED];

    return Array.from({ length: 8 }, (_, i) => {
      const status = statuses[i % statuses.length];
      const baseDate = new Date();
      baseDate.setDate(baseDate.getDate() - i * 2);

      return {
        id: `plan-${Date.now()}-${i}`,
        name: `Optimization Plan ${i + 1}`,
        status,
        createdAt: baseDate.toISOString(),
        totalCost: Math.floor(Math.random() * 50000000) + 10000000,
        totalCargo: Math.floor(Math.random() * 200000) + 50000,
        routeCount: Math.floor(Math.random() * 10) + 3,
        plantsServed: Math.floor(Math.random() * 5) + 2,
        flows: Array.from({ length: Math.floor(Math.random() * 5) + 2 }, (_, j) => ({
          portName: ['Paradip', 'Haldia', 'Vizag', 'Gangavaram'][j % 4],
          plantName: ['Rourkela', 'Bokaro', 'Durgapur', 'Burnpur'][j % 4],
          tonnes: Math.floor(Math.random() * 30000) + 10000,
          costs: { total: Math.floor(Math.random() * 5000000) + 1000000 }
        })),
        history: [
          { action: 'created', user: 'System', timestamp: baseDate.toISOString() },
          status !== PLAN_STATUS.DRAFT && { action: 'submitted', user: 'Planner', timestamp: new Date(baseDate.getTime() + 3600000).toISOString() },
          [PLAN_STATUS.APPROVED, PLAN_STATUS.IMPLEMENTED].includes(status) && { action: 'approved', user: 'Approver', timestamp: new Date(baseDate.getTime() + 7200000).toISOString(), comment: 'Looks good' },
          status === PLAN_STATUS.IMPLEMENTED && { action: 'implemented', user: 'Planner', timestamp: new Date(baseDate.getTime() + 10800000).toISOString() },
          status === PLAN_STATUS.REJECTED && { action: 'rejected', user: 'Approver', timestamp: new Date(baseDate.getTime() + 7200000).toISOString(), comment: 'Needs revision' }
        ].filter(Boolean),
        rejectionReason: status === PLAN_STATUS.REJECTED ? 'Budget constraints require revision' : null,
        costBreakdown: {
          oceanFreight: Math.floor(Math.random() * 20000000) + 5000000,
          portHandling: Math.floor(Math.random() * 5000000) + 1000000,
          railFreight: Math.floor(Math.random() * 15000000) + 3000000,
          demurrage: Math.floor(Math.random() * 3000000) + 500000
        }
      };
    });
  };

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  // Stats calculation
  const stats = useMemo(() => ({
    total: plans.length,
    [PLAN_STATUS.DRAFT]: plans.filter(p => p.status === PLAN_STATUS.DRAFT).length,
    [PLAN_STATUS.PENDING_APPROVAL]: plans.filter(p => p.status === PLAN_STATUS.PENDING_APPROVAL).length,
    [PLAN_STATUS.APPROVED]: plans.filter(p => p.status === PLAN_STATUS.APPROVED).length,
    [PLAN_STATUS.IMPLEMENTED]: plans.filter(p => p.status === PLAN_STATUS.IMPLEMENTED).length,
    [PLAN_STATUS.REJECTED]: plans.filter(p => p.status === PLAN_STATUS.REJECTED).length
  }), [plans]);

  // Filtered plans
  const filteredPlans = useMemo(() => {
    let result = filter === 'all' ? plans : plans.filter(p => p.status === filter);

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(p =>
        p.name?.toLowerCase().includes(query) ||
        p.id?.toLowerCase().includes(query)
      );
    }

    return result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [plans, filter, searchQuery]);

  // Action handlers
  const handleApprove = async (planId) => {
    setActionLoading(planId);
    try {
      approvePlan(planId, userRole, 'Approved for implementation');
      toast.success('Plan approved successfully!');
      loadPlans();
    } catch (error) {
      toast.error('Failed to approve plan');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (planId, reason) => {
    setActionLoading(planId);
    try {
      rejectPlan(planId, userRole, reason);
      toast.success('Plan rejected');
      loadPlans();
    } catch (error) {
      toast.error('Failed to reject plan');
    } finally {
      setActionLoading(null);
      setRejectingPlan(null);
    }
  };

  const handleImplement = async (planId) => {
    if (!window.confirm('Execute this plan? This will activate all allocations.')) return;

    setActionLoading(planId);
    try {
      implementPlan(planId, userRole);
      toast.success('Plan implemented successfully!');
      loadPlans();
    } catch (error) {
      toast.error(error.message || 'Failed to implement plan');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSubmit = async (planId) => {
    setActionLoading(planId);
    try {
      submitForApproval(planId, userRole);
      toast.success('Plan submitted for approval');
      loadPlans();
    } catch (error) {
      toast.error('Failed to submit plan');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (planId) => {
    if (!window.confirm('Delete this plan? This action cannot be undone.')) return;

    setActionLoading(planId);
    try {
      deletePlan(planId);
      toast.success('Plan deleted');
      loadPlans();
    } catch (error) {
      toast.error(error.message || 'Failed to delete plan');
    } finally {
      setActionLoading(null);
    }
  };

  // Loading state
  if (loading && plans.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading plans...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50/30">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg shadow-blue-500/25">
                <FileCheck className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Plan Approval</h1>
                <p className="text-sm text-gray-500">
                  {userRole === 'admin' ? 'Review and approve optimization plans' : 'Submit and track your optimization plans'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="text-sm text-gray-500 bg-gray-100 px-3 py-1.5 rounded-lg flex items-center gap-2">
                <Clock className="w-4 h-4" />
                {lastUpdate.toLocaleTimeString()}
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-xl">
                <User className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-medium text-blue-700 capitalize">{userRole}</span>
              </div>
              <button onClick={loadPlans} className="p-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                <RefreshCw className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={() => navigate('/planner/optimization')}
                className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 flex items-center gap-2 font-medium shadow-lg shadow-blue-500/25"
              >
                <Zap className="w-4 h-4" />
                New Optimization
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard icon={BarChart3} label="Total" value={stats.total} color="purple" onClick={() => setFilter('all')} active={filter === 'all'} />
          <StatCard icon={Edit} label="Drafts" value={stats[PLAN_STATUS.DRAFT]} color="gray" onClick={() => setFilter(PLAN_STATUS.DRAFT)} active={filter === PLAN_STATUS.DRAFT} />
          <StatCard icon={Clock} label="Pending" value={stats[PLAN_STATUS.PENDING_APPROVAL]} color="amber" onClick={() => setFilter(PLAN_STATUS.PENDING_APPROVAL)} active={filter === PLAN_STATUS.PENDING_APPROVAL} />
          <StatCard icon={CheckCircle} label="Approved" value={stats[PLAN_STATUS.APPROVED]} color="blue" onClick={() => setFilter(PLAN_STATUS.APPROVED)} active={filter === PLAN_STATUS.APPROVED} />
          <StatCard icon={Play} label="Executed" value={stats[PLAN_STATUS.IMPLEMENTED]} color="green" onClick={() => setFilter(PLAN_STATUS.IMPLEMENTED)} active={filter === PLAN_STATUS.IMPLEMENTED} />
          <StatCard icon={XCircle} label="Rejected" value={stats[PLAN_STATUS.REJECTED]} color="red" onClick={() => setFilter(PLAN_STATUS.REJECTED)} active={filter === PLAN_STATUS.REJECTED} />
        </div>

        {/* Workflow Visualization */}
        <WorkflowVisualization />

        {/* Search */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plans by name or ID..."
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        {/* Plans Grid */}
        {filteredPlans.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <FileCheck className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Plans Found</h3>
            <p className="text-gray-500 mb-4">
              {filter === 'all' ? 'Run an optimization to create your first plan' : `No plans with status "${filter.replace('_', ' ')}"`}
            </p>
            <button
              onClick={() => navigate('/planner/optimization')}
              className="px-6 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 inline-flex items-center gap-2"
            >
              <Zap className="w-4 h-4" />
              Run Optimization
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredPlans.map(plan => (
              <PlanCard
                key={plan.id}
                plan={plan}
                userRole={userRole}
                onView={setSelectedPlan}
                onApprove={handleApprove}
                onReject={setRejectingPlan}
                onImplement={handleImplement}
                onSubmit={handleSubmit}
                onDelete={handleDelete}
                isLoading={actionLoading === plan.id}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      {selectedPlan && (
        <PlanDetailModal plan={selectedPlan} onClose={() => setSelectedPlan(null)} userRole={userRole} />
      )}

      {rejectingPlan && (
        <RejectModal plan={rejectingPlan} onClose={() => setRejectingPlan(null)} onReject={handleReject} />
      )}
    </div>
  );
};

export default PlanApproval;
