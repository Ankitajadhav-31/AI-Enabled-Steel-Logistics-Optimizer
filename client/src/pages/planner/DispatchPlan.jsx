/**
 * Dispatch Plan - Enhanced Real-time Version
 * Vessel-to-plant allocation and approval workflow
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Ship, Anchor, Factory, Train, Package, Clock, CheckCircle,
  AlertTriangle, Send, FileText, Download, RefreshCw, ChevronDown, ChevronUp,
  Calendar, Play, XCircle, Edit2, Save, Filter, Search, Eye,
  MoreHorizontal, Truck, ArrowRight, Plus, Trash2, X, Check,
  BarChart3, TrendingUp, AlertCircle, Layers
} from 'lucide-react';
import { useVessels } from '../../hooks/useVessels';
import { usePorts } from '../../hooks/usePorts';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 60000;

const STATUS_CONFIG = {
  draft: { 
    color: 'bg-gray-100 text-gray-700 border-gray-300', 
    bgLight: 'bg-gray-50',
    icon: FileText, 
    label: 'Draft',
    iconColor: 'text-gray-500'
  },
  submitted: { 
    color: 'bg-amber-100 text-amber-700 border-amber-300', 
    bgLight: 'bg-amber-50',
    icon: Clock, 
    label: 'Pending',
    iconColor: 'text-amber-500'
  },
  approved: { 
    color: 'bg-green-100 text-green-700 border-green-300', 
    bgLight: 'bg-green-50',
    icon: CheckCircle, 
    label: 'Approved',
    iconColor: 'text-green-500'
  },
  rejected: { 
    color: 'bg-red-100 text-red-700 border-red-300', 
    bgLight: 'bg-red-50',
    icon: XCircle, 
    label: 'Rejected',
    iconColor: 'text-red-500'
  },
  executed: { 
    color: 'bg-blue-100 text-blue-700 border-blue-300', 
    bgLight: 'bg-blue-50',
    icon: Play, 
    label: 'Executed',
    iconColor: 'text-blue-500'
  }
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, color, subValue, onClick, active }) => {
  const colorMap = {
    gray: { bg: 'bg-gray-50', icon: 'bg-gray-100 text-gray-600', border: 'border-gray-200', ring: 'ring-gray-400' },
    amber: { bg: 'bg-amber-50', icon: 'bg-amber-100 text-amber-600', border: 'border-amber-200', ring: 'ring-amber-400' },
    green: { bg: 'bg-green-50', icon: 'bg-green-100 text-green-600', border: 'border-green-200', ring: 'ring-green-400' },
    red: { bg: 'bg-red-50', icon: 'bg-red-100 text-red-600', border: 'border-red-200', ring: 'ring-red-400' },
    blue: { bg: 'bg-blue-50', icon: 'bg-blue-100 text-blue-600', border: 'border-blue-200', ring: 'ring-blue-400' },
    purple: { bg: 'bg-purple-50', icon: 'bg-purple-100 text-purple-600', border: 'border-purple-200', ring: 'ring-purple-400' }
  };

  const colors = colorMap[color] || colorMap.gray;

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl p-4 border ${colors.border} shadow-sm hover:shadow-md transition-all ${
        onClick ? 'cursor-pointer' : ''
      } ${active ? `ring-2 ${colors.ring}` : ''}`}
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

// ============ ALLOCATION EDITOR MODAL ============
const AllocationEditorModal = ({ isOpen, onClose, vessel, plants, onSave }) => {
  const [allocations, setAllocations] = useState([]);
  const [totalAllocated, setTotalAllocated] = useState(0);

  useEffect(() => {
    if (vessel) {
      setAllocations(vessel.allocations.map(a => ({ ...a })));
    }
  }, [vessel]);

  useEffect(() => {
    const total = allocations.reduce((sum, a) => sum + (parseInt(a.quantity) || 0), 0);
    setTotalAllocated(total);
  }, [allocations]);

  const handleAddAllocation = () => {
    setAllocations([...allocations, {
      plantId: '',
      plantName: '',
      quantity: 0,
      rakes: 0,
      priority: 'normal'
    }]);
  };

  const handleUpdateAllocation = (index, field, value) => {
    const updated = [...allocations];
    updated[index][field] = value;
    
    if (field === 'plantId') {
      const plant = plants?.find(p => p._id === value);
      updated[index].plantName = plant?.name || plant?.code || '';
    }
    
    if (field === 'quantity') {
      updated[index].rakes = Math.ceil((parseInt(value) || 0) / 3600);
    }
    
    setAllocations(updated);
  };

  const handleRemoveAllocation = (index) => {
    setAllocations(allocations.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    onSave(allocations.filter(a => a.plantId && a.quantity > 0));
    onClose();
  };

  if (!isOpen || !vessel) return null;

  const remaining = vessel.parcelSize - totalAllocated;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-purple-50 to-indigo-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-xl">
                <Factory className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">Edit Allocations</h3>
                <p className="text-sm text-gray-500">{vessel.vesselName} - {vessel.parcelSize.toLocaleString()} MT</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Summary Bar */}
        <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Total Cargo: <strong>{vessel.parcelSize.toLocaleString()} MT</strong></span>
            <span className="text-gray-600">Allocated: <strong>{totalAllocated.toLocaleString()} MT</strong></span>
            <span className={remaining > 0 ? 'text-amber-600 font-medium' : remaining < 0 ? 'text-red-600 font-medium' : 'text-green-600 font-medium'}>
              {remaining > 0 ? `${remaining.toLocaleString()} MT remaining` : 
               remaining < 0 ? `${Math.abs(remaining).toLocaleString()} MT over-allocated` : 
               'Fully allocated'}
            </span>
          </div>
          <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all ${
                remaining > 0 ? 'bg-amber-500' : remaining < 0 ? 'bg-red-500' : 'bg-green-500'
              }`}
              style={{ width: `${Math.min((totalAllocated / vessel.parcelSize) * 100, 100)}%` }}
            />
          </div>
        </div>

        {/* Allocations List */}
        <div className="p-5 max-h-[50vh] overflow-y-auto space-y-3">
          {allocations.map((allocation, index) => (
            <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-200">
              <select
                value={allocation.plantId || ''}
                onChange={(e) => handleUpdateAllocation(index, 'plantId', e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-purple-500"
              >
                <option value="">Select Plant...</option>
                {plants?.map(p => (
                  <option key={p._id} value={p._id}>{p.name || p.code}</option>
                ))}
              </select>
              <input
                type="number"
                value={allocation.quantity || ''}
                onChange={(e) => handleUpdateAllocation(index, 'quantity', e.target.value)}
                placeholder="Quantity (MT)"
                className="w-32 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-purple-500"
              />
              <div className="flex items-center gap-1 text-sm text-gray-500 w-20">
                <Train className="w-4 h-4" />
                <span>{allocation.rakes || 0} rakes</span>
              </div>
              <button
                onClick={() => handleRemoveAllocation(index)}
                className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          <button
            onClick={handleAddAllocation}
            className="w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-500 hover:border-purple-400 hover:text-purple-600 flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Allocation
          </button>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-gray-100 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={remaining !== 0}
            className="flex-1 py-3 bg-purple-600 text-white rounded-xl font-medium hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" />
            Save Allocations
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ VESSEL CARD ============
const VesselCard = ({ 
  vessel, 
  vesselIdx, 
  isExpanded, 
  onToggle, 
  onSubmit, 
  onApprove, 
  onReject, 
  onExecute, 
  onRevert,
  onEditAllocations,
  isLoading 
}) => {
  const statusConfig = STATUS_CONFIG[vessel.approvalStatus] || STATUS_CONFIG.draft;
  const StatusIcon = statusConfig.icon;
  const canEdit = vessel.approvalStatus === 'draft' || vessel.approvalStatus === 'rejected';

  const allocatedQty = vessel.allocations
    .filter(a => a.plantName !== 'Unallocated')
    .reduce((sum, a) => sum + a.quantity, 0);
  const unallocatedQty = vessel.parcelSize - allocatedQty;

  return (
    <div className={`bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden transition-all ${
      isExpanded ? 'ring-2 ring-blue-200' : ''
    }`}>
      {/* Header */}
      <div
        className={`p-4 cursor-pointer hover:bg-gray-50 transition-colors ${statusConfig.bgLight}`}
        onClick={onToggle}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-xl ${
              vessel.approvalStatus === 'executed' ? 'bg-blue-100' :
              vessel.approvalStatus === 'approved' ? 'bg-green-100' :
              vessel.approvalStatus === 'rejected' ? 'bg-red-100' :
              vessel.approvalStatus === 'submitted' ? 'bg-amber-100' : 'bg-gray-100'
            }`}>
              <Ship className={`w-6 h-6 ${statusConfig.iconColor}`} />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-bold text-gray-900">{vessel.vesselName}</h3>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${statusConfig.color}`}>
                  <StatusIcon className="w-3 h-3 inline mr-1" />
                  {statusConfig.label}
                </span>
                {!vessel.constraints.valid && (
                  <span className="px-2 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-medium flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    Issues
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4 text-sm text-gray-500 mt-1">
                <span className="flex items-center gap-1">
                  <Anchor className="w-4 h-4" />
                  {vessel.port}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  ETA: {vessel.eta ? new Date(vessel.eta).toLocaleDateString() : 'TBD'}
                </span>
                <span className="flex items-center gap-1">
                  <Package className="w-4 h-4" />
                  {vessel.cargoType}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xl font-bold text-gray-900">{vessel.parcelSize.toLocaleString()} MT</p>
              {unallocatedQty > 0 && (
                <p className="text-sm text-amber-600">{unallocatedQty.toLocaleString()} MT unallocated</p>
              )}
            </div>
            {isExpanded ? (
              <ChevronUp className="w-5 h-5 text-gray-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-gray-400" />
            )}
          </div>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="border-t border-gray-200">
          {/* Status Info */}
          {vessel.approvalStatus !== 'draft' && (
            <div className={`px-4 py-3 ${statusConfig.bgLight} border-b border-gray-200`}>
              <div className="flex items-center justify-between text-sm">
                <div>
                  {vessel.approvalStatus === 'submitted' && (
                    <span className="text-amber-700">
                      <Clock className="w-4 h-4 inline mr-1" />
                      Submitted {new Date(vessel.submittedAt).toLocaleString()}
                    </span>
                  )}
                  {vessel.approvalStatus === 'approved' && (
                    <span className="text-green-700">
                      <CheckCircle className="w-4 h-4 inline mr-1" />
                      Approved by {vessel.approvedBy} on {new Date(vessel.approvedAt).toLocaleString()}
                    </span>
                  )}
                  {vessel.approvalStatus === 'rejected' && (
                    <div>
                      <span className="text-red-700">
                        <XCircle className="w-4 h-4 inline mr-1" />
                        Rejected by {vessel.rejectedBy}
                      </span>
                      <p className="text-red-600 mt-1 text-xs">Reason: {vessel.rejectionReason}</p>
                    </div>
                  )}
                  {vessel.approvalStatus === 'executed' && (
                    <span className="text-blue-700">
                      <Play className="w-4 h-4 inline mr-1" />
                      Executed on {new Date(vessel.executedAt).toLocaleString()}
                    </span>
                  )}
                </div>
                {(vessel.approvalStatus === 'submitted' || vessel.approvalStatus === 'rejected') && (
                  <button
                    onClick={(e) => { e.stopPropagation(); onRevert(); }}
                    className="text-xs text-gray-600 hover:text-gray-800 underline"
                  >
                    Revert to Draft
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Constraint Issues */}
          {!vessel.constraints.valid && (
            <div className="px-4 py-3 bg-amber-50 border-b border-amber-200">
              <p className="text-sm font-medium text-amber-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Constraint Issues
              </p>
              <ul className="text-sm text-amber-700 mt-1 ml-6 list-disc">
                {vessel.constraints.issues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Allocations */}
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                <Factory className="w-4 h-4 text-purple-500" />
                Plant Allocations
              </h4>
              {canEdit && (
                <button
                  onClick={(e) => { e.stopPropagation(); onEditAllocations(); }}
                  className="text-sm text-purple-600 hover:text-purple-700 font-medium flex items-center gap-1"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit
                </button>
              )}
            </div>

            {vessel.allocations.length === 0 ? (
              <p className="text-gray-500 text-sm italic p-4 bg-gray-50 rounded-xl text-center">
                No allocations defined
              </p>
            ) : (
              <div className="space-y-2">
                {vessel.allocations.map((allocation, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${
                        allocation.plantName === 'Unallocated' ? 'bg-amber-100' : 'bg-purple-100'
                      }`}>
                        <Factory className={`w-4 h-4 ${
                          allocation.plantName === 'Unallocated' ? 'text-amber-600' : 'text-purple-600'
                        }`} />
                      </div>
                      <span className={`font-medium ${
                        allocation.plantName === 'Unallocated' ? 'text-amber-700' : 'text-gray-900'
                      }`}>
                        {allocation.plantName}
                      </span>
                    </div>
                    <div className="flex items-center gap-6">
                      <span className="font-semibold text-gray-900">{allocation.quantity.toLocaleString()} MT</span>
                      <span className="flex items-center gap-1 text-sm text-gray-500">
                        <Train className="w-4 h-4" />
                        {allocation.rakes} rakes
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex flex-wrap gap-2">
            {vessel.approvalStatus === 'draft' && (
              <button
                onClick={(e) => { e.stopPropagation(); onSubmit(); }}
                disabled={isLoading || unallocatedQty > 0}
                className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-xl hover:bg-amber-600 disabled:opacity-50 text-sm font-medium"
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Submit for Approval
              </button>
            )}

            {vessel.approvalStatus === 'submitted' && (
              <>
                <button
                  onClick={(e) => { e.stopPropagation(); onApprove(); }}
                  disabled={isLoading}
                  className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-xl hover:bg-green-600 disabled:opacity-50 text-sm font-medium"
                >
                  {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  Approve
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); onReject(); }}
                  disabled={isLoading}
                  className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 disabled:opacity-50 text-sm font-medium"
                >
                  <XCircle className="w-4 h-4" />
                  Reject
                </button>
              </>
            )}

            {vessel.approvalStatus === 'approved' && (
              <button
                onClick={(e) => { e.stopPropagation(); onExecute(); }}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 text-sm font-medium"
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                Execute Plan
              </button>
            )}

            {vessel.approvalStatus === 'rejected' && (
              <button
                onClick={(e) => { e.stopPropagation(); onRevert(); }}
                disabled={isLoading}
                className="flex items-center gap-2 px-4 py-2 bg-gray-500 text-white rounded-xl hover:bg-gray-600 disabled:opacity-50 text-sm font-medium"
              >
                <RefreshCw className="w-4 h-4" />
                Revise & Resubmit
              </button>
            )}

            {vessel.approvalStatus === 'executed' && (
              <div className="flex items-center gap-2 text-blue-600 px-4 py-2">
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">Allocations Active</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};


// ============ MAIN COMPONENT ============
const DispatchPlan = () => {
  const { vessels, loading: vesselsLoading, refetch: refetchVessels } = useVessels();
  const { ports } = usePorts();
  const { plants } = usePlants();

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [expandedVessels, setExpandedVessels] = useState({});
  const [vesselActionLoading, setVesselActionLoading] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [editingVessel, setEditingVessel] = useState(null);

  // Load or create plan
  useEffect(() => {
    if (vessels && vessels.length > 0) {
      loadOrCreatePlan();
    } else if (!vesselsLoading) {
      setLoading(false);
    }
  }, [vessels, vesselsLoading]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      refetchVessels?.();
      setLastUpdate(new Date());
    }, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh, refetchVessels]);

  const loadOrCreatePlan = async () => {
    try {
      const response = await api.get('/dispatch-plans/current');
      if (response.data?.data) {
        setPlan(response.data.data);
      } else {
        createNewPlan();
      }
    } catch {
      createNewPlan();
    } finally {
      setLoading(false);
      setLastUpdate(new Date());
    }
  };

  const createNewPlan = () => {
    const activeVessels = vessels.filter(v =>
      ['scheduled', 'in-transit', 'arrived', 'sailing', 'berthed'].includes(v.status)
    );

    const vesselPlans = activeVessels.map(vessel => ({
      vesselId: vessel._id,
      vesselName: vessel.name,
      imo: vessel.imo,
      port: vessel.dischargePort || vessel.port?.name || 'TBD',
      portId: vessel.portId || vessel.port?._id,
      cargoType: vessel.cargo?.type || vessel.cargoType || 'Coking Coal',
      parcelSize: vessel.cargo?.quantity || vessel.cargoQuantity || 0,
      eta: vessel.eta,
      vesselStatus: vessel.status,
      approvalStatus: 'draft',
      submittedAt: null,
      approvedAt: null,
      approvedBy: null,
      rejectedAt: null,
      rejectedBy: null,
      rejectionReason: null,
      executedAt: null,
      allocations: generateDefaultAllocations(vessel),
      constraints: validateVesselConstraints(vessel)
    }));

    const newPlan = {
      planId: `DP-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(Date.now()).slice(-4)}`,
      createdAt: new Date().toISOString(),
      createdBy: 'Central Logistics Planner',
      vessels: vesselPlans,
      summary: calculatePlanSummary(vesselPlans)
    };

    setPlan(newPlan);
  };

  const generateDefaultAllocations = (vessel) => {
    if (vessel.plantAllocations && vessel.plantAllocations.length > 0) {
      return vessel.plantAllocations.map(a => ({
        plantId: a.plantId || a._id,
        plantName: a.plant || a.plantName || a.plantCode,
        quantity: a.quantity || 0,
        rakes: a.rakes || Math.ceil((a.quantity || 0) / 3600),
        priority: a.priority || 'normal'
      }));
    }
    const cargoSize = vessel.cargo?.quantity || vessel.cargoQuantity || 0;
    if (cargoSize === 0) return [];

    return [{
      plantId: null,
      plantName: 'Unallocated',
      quantity: cargoSize,
      rakes: Math.ceil(cargoSize / 3600),
      priority: 'normal'
    }];
  };

  const validateVesselConstraints = (vessel) => {
    const issues = [];
    const cargoSize = vessel.cargo?.quantity || vessel.cargoQuantity || 0;

    if (cargoSize === 0) issues.push('No cargo quantity specified');
    if (!vessel.dischargePort && !vessel.port) issues.push('No discharge port assigned');
    if (!vessel.eta) issues.push('No ETA specified');

    return { valid: issues.length === 0, issues };
  };

  const calculatePlanSummary = (vesselPlans) => {
    const totalCargo = vesselPlans.reduce((sum, v) => sum + v.parcelSize, 0);
    const totalRakes = vesselPlans.reduce((sum, v) =>
      sum + v.allocations.reduce((s, a) => s + (a.rakes || 0), 0), 0
    );
    const totalAllocated = vesselPlans.reduce((sum, v) =>
      sum + v.allocations.filter(a => a.plantName !== 'Unallocated')
        .reduce((s, a) => s + a.quantity, 0), 0
    );

    return {
      totalVessels: vesselPlans.length,
      totalCargo,
      totalAllocated,
      unallocated: totalCargo - totalAllocated,
      totalRakes,
      draft: vesselPlans.filter(v => v.approvalStatus === 'draft').length,
      submitted: vesselPlans.filter(v => v.approvalStatus === 'submitted').length,
      approved: vesselPlans.filter(v => v.approvalStatus === 'approved').length,
      rejected: vesselPlans.filter(v => v.approvalStatus === 'rejected').length,
      executed: vesselPlans.filter(v => v.approvalStatus === 'executed').length
    };
  };

  // Vessel actions
  const handleSubmitVessel = async (vesselIdx) => {
    const vessel = plan.vessels[vesselIdx];
    const unallocated = vessel.allocations.filter(a => a.plantName === 'Unallocated')
      .reduce((s, a) => s + a.quantity, 0);

    if (unallocated > 0) {
      toast.error(`${vessel.vesselName}: ${unallocated.toLocaleString()} MT still unallocated`);
      return;
    }

    setVesselActionLoading(vessel.vesselId);
    try {
      await api.post(`/dispatch-plans/${plan.planId}/vessels/${vessel.vesselId}/submit`);
    } catch (err) {
      if (err.response?.status !== 404) {
        console.error('Submit error:', err);
      }
      // Continue with local update
    }

    const updatedVessels = [...plan.vessels];
    updatedVessels[vesselIdx] = {
      ...updatedVessels[vesselIdx],
      approvalStatus: 'submitted',
      submittedAt: new Date().toISOString()
    };

    setPlan({
      ...plan,
      vessels: updatedVessels,
      summary: calculatePlanSummary(updatedVessels)
    });
    toast.success(`${vessel.vesselName} submitted for approval`);
    setVesselActionLoading(null);
  };

  const handleApproveVessel = async (vesselIdx) => {
    const vessel = plan.vessels[vesselIdx];
    setVesselActionLoading(vessel.vesselId);

    try {
      await api.post(`/dispatch-plans/${plan.planId}/vessels/${vessel.vesselId}/approve`);
      toast.success('Vessel approved');
    } catch (err) {
      // Handle 404 - plan or vessel not found in database
      if (err.response?.status === 404) {
        console.warn('Plan/vessel not found in DB, updating locally');
      } else {
        console.error('Approve error:', err);
      }
      // Continue with local update even if API fails
    }

    const updatedVessels = [...plan.vessels];
    updatedVessels[vesselIdx] = {
      ...updatedVessels[vesselIdx],
      approvalStatus: 'approved',
      approvedAt: new Date().toISOString(),
      approvedBy: 'Manager'
    };

    setPlan({
      ...plan,
      vessels: updatedVessels,
      summary: calculatePlanSummary(updatedVessels)
    });
    toast.success(`${vessel.vesselName} approved!`);
    setVesselActionLoading(null);
  };

  const handleRejectVessel = async (vesselIdx) => {
    const vessel = plan.vessels[vesselIdx];
    const reason = prompt(`Enter rejection reason for ${vessel.vesselName}:`);
    if (!reason) return;

    setVesselActionLoading(vessel.vesselId);
    try {
      await api.post(`/dispatch-plans/${plan.planId}/vessels/${vessel.vesselId}/reject`, { reason });
    } catch (err) {
      if (err.response?.status !== 404) {
        console.error('Reject error:', err);
      }
    }

    const updatedVessels = [...plan.vessels];
    updatedVessels[vesselIdx] = {
      ...updatedVessels[vesselIdx],
      approvalStatus: 'rejected',
      rejectedAt: new Date().toISOString(),
      rejectedBy: 'Manager',
      rejectionReason: reason
    };

    setPlan({
      ...plan,
      vessels: updatedVessels,
      summary: calculatePlanSummary(updatedVessels)
    });
    toast.error(`${vessel.vesselName} rejected`);
    setVesselActionLoading(null);
  };

  const handleExecuteVessel = async (vesselIdx) => {
    const vessel = plan.vessels[vesselIdx];
    setVesselActionLoading(vessel.vesselId);

    try {
      await api.post(`/dispatch-plans/${plan.planId}/vessels/${vessel.vesselId}/execute`);
      toast.success(`${vessel.vesselName} execution started`);
    } catch (err) {
      if (err.response?.status !== 404) {
        console.error('Execute error:', err);
      }
    }

    const updatedVessels = [...plan.vessels];
    updatedVessels[vesselIdx] = {
      ...updatedVessels[vesselIdx],
      approvalStatus: 'executed',
      executedAt: new Date().toISOString()
    };

    setPlan({
      ...plan,
      vessels: updatedVessels,
      summary: calculatePlanSummary(updatedVessels)
    });
    toast.success(`${vessel.vesselName} executed!`);
    refetchVessels?.();
    setVesselActionLoading(null);
  };

  const handleRevertToDraft = (vesselIdx) => {
    const vessel = plan.vessels[vesselIdx];
    const updatedVessels = [...plan.vessels];
    updatedVessels[vesselIdx] = {
      ...updatedVessels[vesselIdx],
      approvalStatus: 'draft',
      submittedAt: null,
      approvedAt: null,
      approvedBy: null,
      rejectedAt: null,
      rejectedBy: null,
      rejectionReason: null
    };

    setPlan({
      ...plan,
      vessels: updatedVessels,
      summary: calculatePlanSummary(updatedVessels)
    });
    toast.success(`${vessel.vesselName} reverted to draft`);
  };

  const handleSaveAllocations = (vesselIdx, allocations) => {
    const updatedVessels = [...plan.vessels];
    updatedVessels[vesselIdx].allocations = allocations;

    setPlan({
      ...plan,
      vessels: updatedVessels,
      summary: calculatePlanSummary(updatedVessels)
    });
    toast.success('Allocations updated');
  };

  // Bulk actions
  const handleSubmitAll = async () => {
    for (let i = 0; i < plan.vessels.length; i++) {
      if (plan.vessels[i].approvalStatus === 'draft') {
        await handleSubmitVessel(i);
      }
    }
  };

  const handleApproveAll = async () => {
    for (let i = 0; i < plan.vessels.length; i++) {
      if (plan.vessels[i].approvalStatus === 'submitted') {
        await handleApproveVessel(i);
      }
    }
  };

  const handleExecuteAll = async () => {
    for (let i = 0; i < plan.vessels.length; i++) {
      if (plan.vessels[i].approvalStatus === 'approved') {
        await handleExecuteVessel(i);
      }
    }
  };

  // Save & Export
  const handleSavePlan = async () => {
    setSaving(true);
    try {
      await api.post('/dispatch-plans', plan);
      toast.success('Plan saved successfully');
    } catch {
      localStorage.setItem('dispatchPlanDraft', JSON.stringify(plan));
      toast.success('Plan saved locally');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPlan = () => {
    const exportData = {
      ...plan,
      exportedAt: new Date().toISOString(),
      format: 'SAP_COMPATIBLE'
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dispatch-plan-${plan.planId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Plan exported');
  };

  // Filter vessels
  const filteredVessels = useMemo(() => {
    if (!plan) return [];
    return plan.vessels.filter(v => {
      const matchesStatus = statusFilter === 'all' || v.approvalStatus === statusFilter;
      const matchesSearch = !searchQuery ||
        v.vesselName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.port?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [plan, statusFilter, searchQuery]);

  if (loading || vesselsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner message="Loading dispatch plan..." />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Ship className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-700">No Vessels Available</h2>
          <p className="text-gray-500 mt-2">Add vessels to create a dispatch plan</p>
        </div>
      </div>
    );
  }


  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl">
                  <Layers className="w-6 h-6 text-white" />
                </div>
                Dispatch Plan
              </h1>
              <p className="text-gray-500 mt-1">
                Plan ID: {plan.planId} • Created {new Date(plan.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-100 px-3 py-1.5 rounded-lg">
                <Clock className="w-4 h-4" />
                <span>{lastUpdate.toLocaleTimeString()}</span>
              </div>
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`p-2 rounded-lg ${autoRefresh ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-600'}`}
              >
                <RefreshCw className={`w-4 h-4 ${autoRefresh ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
              </button>
              <button
                onClick={handleSavePlan}
                disabled={saving}
                className="px-4 py-2 border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 flex items-center gap-2 font-medium"
              >
                <Save className="w-4 h-4" />
                Save
              </button>
              <button
                onClick={handleExportPlan}
                className="px-4 py-2 border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 flex items-center gap-2 font-medium"
              >
                <Download className="w-4 h-4" />
                Export
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Status Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard
            icon={Layers}
            label="Total Vessels"
            value={plan.summary.totalVessels}
            subValue={`${(plan.summary.totalCargo / 1000).toFixed(0)}K MT`}
            color="purple"
            onClick={() => setStatusFilter('all')}
            active={statusFilter === 'all'}
          />
          <StatCard
            icon={FileText}
            label="Draft"
            value={plan.summary.draft}
            color="gray"
            onClick={() => setStatusFilter('draft')}
            active={statusFilter === 'draft'}
          />
          <StatCard
            icon={Clock}
            label="Pending"
            value={plan.summary.submitted}
            color="amber"
            onClick={() => setStatusFilter('submitted')}
            active={statusFilter === 'submitted'}
          />
          <StatCard
            icon={CheckCircle}
            label="Approved"
            value={plan.summary.approved}
            color="green"
            onClick={() => setStatusFilter('approved')}
            active={statusFilter === 'approved'}
          />
          <StatCard
            icon={XCircle}
            label="Rejected"
            value={plan.summary.rejected}
            color="red"
            onClick={() => setStatusFilter('rejected')}
            active={statusFilter === 'rejected'}
          />
          <StatCard
            icon={Play}
            label="Executed"
            value={plan.summary.executed}
            color="blue"
            onClick={() => setStatusFilter('executed')}
            active={statusFilter === 'executed'}
          />
        </div>

        {/* Bulk Actions & Search */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search vessels..."
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Summary */}
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <span><strong>{plan.summary.totalRakes}</strong> rakes</span>
              {plan.summary.unallocated > 0 && (
                <span className="text-amber-600">
                  <strong>{(plan.summary.unallocated / 1000).toFixed(0)}K</strong> MT unallocated
                </span>
              )}
            </div>

            {/* Bulk Actions */}
            <div className="flex gap-2">
              {plan.summary.draft > 0 && (
                <button
                  onClick={handleSubmitAll}
                  className="px-4 py-2 bg-amber-500 text-white rounded-xl hover:bg-amber-600 text-sm font-medium flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  Submit All ({plan.summary.draft})
                </button>
              )}
              {plan.summary.submitted > 0 && (
                <button
                  onClick={handleApproveAll}
                  className="px-4 py-2 bg-green-500 text-white rounded-xl hover:bg-green-600 text-sm font-medium flex items-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  Approve All ({plan.summary.submitted})
                </button>
              )}
              {plan.summary.approved > 0 && (
                <button
                  onClick={handleExecuteAll}
                  className="px-4 py-2 bg-blue-500 text-white rounded-xl hover:bg-blue-600 text-sm font-medium flex items-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  Execute All ({plan.summary.approved})
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Vessel Cards */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              Vessel Allocations
              {statusFilter !== 'all' && (
                <span className="ml-2 text-sm font-normal text-gray-500">
                  ({filteredVessels.length} {statusFilter})
                </span>
              )}
            </h2>
            {statusFilter !== 'all' && (
              <button
                onClick={() => setStatusFilter('all')}
                className="text-sm text-indigo-600 hover:text-indigo-700"
              >
                Show all
              </button>
            )}
          </div>

          {filteredVessels.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
              <Ship className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-700">No vessels found</h3>
              <p className="text-gray-500 mt-1">
                {searchQuery ? 'Try a different search term' : 'No vessels match the selected filter'}
              </p>
            </div>
          ) : (
            filteredVessels.map((vessel, idx) => {
              const originalIdx = plan.vessels.findIndex(v => v.vesselId === vessel.vesselId);
              return (
                <VesselCard
                  key={vessel.vesselId}
                  vessel={vessel}
                  vesselIdx={originalIdx}
                  isExpanded={expandedVessels[vessel.vesselId]}
                  onToggle={() => setExpandedVessels(prev => ({
                    ...prev,
                    [vessel.vesselId]: !prev[vessel.vesselId]
                  }))}
                  onSubmit={() => handleSubmitVessel(originalIdx)}
                  onApprove={() => handleApproveVessel(originalIdx)}
                  onReject={() => handleRejectVessel(originalIdx)}
                  onExecute={() => handleExecuteVessel(originalIdx)}
                  onRevert={() => handleRevertToDraft(originalIdx)}
                  onEditAllocations={() => setEditingVessel({ vessel, idx: originalIdx })}
                  isLoading={vesselActionLoading === vessel.vesselId}
                />
              );
            })
          )}
        </div>

        {/* Success Banner */}
        {plan.summary.executed === plan.summary.totalVessels && plan.summary.totalVessels > 0 && (
          <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-2xl p-6 text-white text-center">
            <CheckCircle className="w-12 h-12 mx-auto mb-3" />
            <h3 className="text-xl font-bold">All Vessels Executed</h3>
            <p className="text-green-100 mt-2">
              All {plan.summary.totalVessels} vessel allocations are now active
            </p>
          </div>
        )}
      </div>

      {/* Allocation Editor Modal */}
      <AllocationEditorModal
        isOpen={!!editingVessel}
        onClose={() => setEditingVessel(null)}
        vessel={editingVessel?.vessel}
        plants={plants}
        onSave={(allocations) => handleSaveAllocations(editingVessel?.idx, allocations)}
      />
    </div>
  );
};

export default DispatchPlan;
