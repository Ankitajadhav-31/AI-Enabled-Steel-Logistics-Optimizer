/**
 * Plan Submission - Enhanced Multi-Step Wizard
 * Create and submit comprehensive logistics plans for approval
 */

import { useState, useEffect, useMemo } from 'react';
import {
  Send, CheckCircle, AlertTriangle, FileText, Ship, Train, Anchor,
  Factory, Package, Target, ChevronRight, ChevronLeft, Save,
  RefreshCw, Settings, Info, Check, Search, BarChart3
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useVessels } from '../../hooks/useVessels';
import { useRakes } from '../../hooks/useRakes';
import { usePorts } from '../../hooks/usePorts';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const PLAN_TYPES = [
  { value: 'weekly', label: 'Weekly', days: 7 },
  { value: 'monthly', label: 'Monthly', days: 30 },
  { value: 'quarterly', label: 'Quarterly', days: 90 }
];

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low', color: 'bg-gray-100 text-gray-700' },
  { value: 'normal', label: 'Normal', color: 'bg-blue-100 text-blue-700' },
  { value: 'high', label: 'High', color: 'bg-orange-100 text-orange-700' },
  { value: 'urgent', label: 'Urgent', color: 'bg-red-100 text-red-700' }
];

const STEPS = [
  { id: 1, title: 'Plan Details', icon: FileText, description: 'Basic information' },
  { id: 2, title: 'Resources', icon: Ship, description: 'Select vessels & rakes' },
  { id: 3, title: 'Allocations', icon: Settings, description: 'Configure capacities' },
  { id: 4, title: 'Review', icon: CheckCircle, description: 'Submit plan' }
];

// ============ STEP INDICATOR ============
const StepIndicator = ({ steps, currentStep, onStepClick }) => (
  <div className="flex items-center justify-between mb-8">
    {steps.map((step, index) => {
      const Icon = step.icon;
      const isActive = currentStep === step.id;
      const isCompleted = currentStep > step.id;

      return (
        <div key={step.id} className="flex items-center">
          <button
            onClick={() => isCompleted && onStepClick(step.id)}
            disabled={!isCompleted && !isActive}
            className="flex flex-col items-center"
          >
            <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
              isActive ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30' :
              isCompleted ? 'bg-green-500 text-white cursor-pointer' :
              'bg-gray-100 text-gray-400'
            }`}>
              {isCompleted ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
            </div>
            <p className={`text-xs mt-2 font-medium ${
              isActive ? 'text-blue-600' : isCompleted ? 'text-green-600' : 'text-gray-400'
            }`}>
              {step.title}
            </p>
            <p className="text-xs text-gray-400 hidden sm:block">{step.description}</p>
          </button>
          {index < steps.length - 1 && (
            <div className={`w-16 h-1 mx-3 rounded ${currentStep > step.id ? 'bg-green-500' : 'bg-gray-200'}`} />
          )}
        </div>
      );
    })}
  </div>
);

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, color, subValue }) => {
  const colorMap = {
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    green: 'bg-green-50 text-green-600 border-green-200',
    purple: 'bg-purple-50 text-purple-600 border-purple-200',
    orange: 'bg-orange-50 text-orange-600 border-orange-200',
    cyan: 'bg-cyan-50 text-cyan-600 border-cyan-200',
    pink: 'bg-pink-50 text-pink-600 border-pink-200'
  };

  return (
    <div className={`rounded-xl p-4 border ${colorMap[color] || colorMap.blue}`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-4 h-4" />
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="text-2xl font-bold">{value}</p>
      {subValue && <p className="text-xs opacity-70">{subValue}</p>}
    </div>
  );
};

// ============ VESSEL SELECTION CARD ============
const VesselSelectionCard = ({ vessel, selected, onToggle }) => (
  <div
    onClick={onToggle}
    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
      selected
        ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
        : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
    }`}
  >
    <div className="flex items-start gap-3">
      <div className={`mt-1 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
        selected ? 'bg-blue-600 border-blue-600' : 'border-gray-300'
      }`}>
        {selected && <Check className="w-3 h-3 text-white" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-gray-900 truncate">{vessel.name}</h4>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
            vessel.status === 'scheduled' ? 'bg-blue-100 text-blue-700' :
            vessel.status === 'in-transit' ? 'bg-amber-100 text-amber-700' :
            'bg-green-100 text-green-700'
          }`}>
            {vessel.status}
          </span>
        </div>
        <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
          <span className="flex items-center gap-1">
            <Package className="w-3.5 h-3.5" />
            {((vessel.cargo?.quantity || vessel.cargoQuantity || 0) / 1000).toFixed(0)}K MT
          </span>
          <span className="flex items-center gap-1">
            <Anchor className="w-3.5 h-3.5" />
            {vessel.dischargePort || 'TBD'}
          </span>
        </div>
        {vessel.eta && (
          <p className="text-xs text-gray-400 mt-1">
            ETA: {new Date(vessel.eta).toLocaleDateString()}
          </p>
        )}
      </div>
    </div>
  </div>
);

// ============ RAKE SELECTION CARD ============
const RakeSelectionCard = ({ rake, selected, onToggle }) => (
  <div
    onClick={onToggle}
    className={`p-3 rounded-xl border-2 cursor-pointer transition-all text-center ${
      selected
        ? 'border-green-500 bg-green-50'
        : 'border-gray-200 hover:border-green-300 hover:bg-gray-50'
    }`}
  >
    <div className={`w-10 h-10 mx-auto rounded-full flex items-center justify-center ${
      selected ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-400'
    }`}>
      <Train className="w-5 h-5" />
    </div>
    <p className="text-sm font-medium text-gray-900 mt-2 truncate">
      {rake.rakeId || rake.rakeNumber || `R-${rake._id?.slice(-4)}`}
    </p>
    <p className="text-xs text-gray-500">{rake.status || 'Available'}</p>
  </div>
);

// ============ ALLOCATION ROW ============
const AllocationRow = ({ item, type, enabled, value, onChange, onToggle }) => {
  const Icon = type === 'port' ? Anchor : Factory;
  const color = type === 'port' ? 'purple' : 'orange';

  return (
    <div className={`flex items-center gap-3 p-3 rounded-xl transition-colors ${
      enabled ? 'bg-gray-50' : 'bg-gray-100 opacity-60'
    }`}>
      <button
        onClick={onToggle}
        className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
          enabled ? `bg-${color}-500 border-${color}-500` : 'border-gray-300'
        }`}
      >
        {enabled && <Check className="w-3 h-3 text-white" />}
      </button>
      <div className={`p-2 rounded-lg ${enabled ? `bg-${color}-100` : 'bg-gray-200'}`}>
        <Icon className={`w-4 h-4 ${enabled ? `text-${color}-600` : 'text-gray-400'}`} />
      </div>
      <span className="flex-1 font-medium text-gray-900">{item.name}</span>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value) || 0)}
        disabled={!enabled}
        className="w-28 px-3 py-2 border border-gray-200 rounded-lg text-sm text-right focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-400"
      />
      <span className="text-xs text-gray-500 w-16">
        {type === 'port' ? 'MT/day' : 'MT/mo'}
      </span>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const PlanSubmission = () => {
  const navigate = useNavigate();
  const { vessels, loading: vesselsLoading } = useVessels();
  const { rakes, loading: rakesLoading } = useRakes();
  const { ports, loading: portsLoading } = usePorts();
  const { plants, loading: plantsLoading } = usePlants();

  const [activeStep, setActiveStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const [vesselSearch, setVesselSearch] = useState('');

  const [planData, setPlanData] = useState({
    planName: `Logistics Plan - ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`,
    planType: 'monthly',
    startDate: '',
    endDate: '',
    description: '',
    priority: 'normal',
    selectedVessels: [],
    selectedRakes: [],
    portCapacities: {},
    plantDemands: {},
    notes: ''
  });

  const loading = vesselsLoading || rakesLoading || portsLoading || plantsLoading;

  // Auto-populate dates based on plan type
  useEffect(() => {
    const today = new Date();
    let start, end;

    switch (planData.planType) {
      case 'weekly':
        start = new Date(today);
        start.setDate(today.getDate() - today.getDay() + 1);
        end = new Date(start);
        end.setDate(start.getDate() + 6);
        break;
      case 'monthly':
        start = new Date(today.getFullYear(), today.getMonth(), 1);
        end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        break;
      case 'quarterly':
        const quarter = Math.floor(today.getMonth() / 3);
        start = new Date(today.getFullYear(), quarter * 3, 1);
        end = new Date(today.getFullYear(), quarter * 3 + 3, 0);
        break;
      default:
        return;
    }

    setPlanData(prev => ({
      ...prev,
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0]
    }));
  }, [planData.planType]);

  // Initialize selections when data loads
  useEffect(() => {
    if (vessels && ports && plants) {
      const scheduledVessels = vessels
        .filter(v => ['scheduled', 'in-transit', 'arrived', 'sailing'].includes(v.status))
        .map(v => v._id);

      const scheduledRakes = rakes
        ?.filter(r => r.status === 'ACTIVE' || r.status === 'RESERVED' || r.status === 'available')
        .map(r => r._id) || [];

      const portCaps = {};
      ports.forEach(p => {
        portCaps[p._id] = {
          name: p.name,
          capacity: p.dailyCapacity || p.capacity || 50000,
          enabled: true
        };
      });

      const plantDems = {};
      plants.forEach(p => {
        plantDems[p._id] = {
          name: p.name || p.code,
          demand: p.monthlyDemand || p.minStock || 100000,
          enabled: true
        };
      });

      setPlanData(prev => ({
        ...prev,
        selectedVessels: scheduledVessels,
        selectedRakes: scheduledRakes,
        portCapacities: portCaps,
        plantDemands: plantDems
      }));
    }
  }, [vessels, rakes, ports, plants]);

  // Calculate summary stats
  const stats = useMemo(() => {
    const selectedVesselData = vessels?.filter(v => planData.selectedVessels.includes(v._id)) || [];
    const totalCargo = selectedVesselData.reduce((sum, v) =>
      sum + (v.cargo?.quantity || v.cargoQuantity || 0), 0
    );
    const totalDemand = Object.values(planData.plantDemands)
      .filter(p => p.enabled)
      .reduce((sum, p) => sum + p.demand, 0);
    const totalCapacity = Object.values(planData.portCapacities)
      .filter(p => p.enabled)
      .reduce((sum, p) => sum + p.capacity, 0);

    return {
      vessels: planData.selectedVessels.length,
      rakes: planData.selectedRakes.length,
      ports: Object.values(planData.portCapacities).filter(p => p.enabled).length,
      plants: Object.values(planData.plantDemands).filter(p => p.enabled).length,
      totalCargo,
      totalDemand,
      totalCapacity,
      balance: totalCargo - totalDemand
    };
  }, [vessels, planData]);

  // Filter vessels
  const filteredVessels = useMemo(() => {
    if (!vessels) return [];
    const activeVessels = vessels.filter(v =>
      ['scheduled', 'in-transit', 'arrived', 'sailing'].includes(v.status)
    );
    if (!vesselSearch) return activeVessels;
    return activeVessels.filter(v =>
      v.name?.toLowerCase().includes(vesselSearch.toLowerCase()) ||
      v.dischargePort?.toLowerCase().includes(vesselSearch.toLowerCase())
    );
  }, [vessels, vesselSearch]);

  // Validation
  const validateStep = (step) => {
    const errors = [];

    if (step >= 1) {
      if (!planData.planName.trim()) errors.push('Plan name is required');
      if (!planData.startDate) errors.push('Start date is required');
      if (!planData.endDate) errors.push('End date is required');
      if (planData.startDate && planData.endDate && new Date(planData.startDate) > new Date(planData.endDate)) {
        errors.push('End date must be after start date');
      }
    }

    if (step >= 2) {
      if (planData.selectedVessels.length === 0) errors.push('At least one vessel must be selected');
    }

    setValidationErrors(errors);
    return errors.length === 0;
  };

  // Navigation
  const nextStep = () => {
    if (validateStep(activeStep)) {
      setActiveStep(prev => Math.min(prev + 1, 4));
    } else {
      toast.error('Please fix validation errors');
    }
  };

  const prevStep = () => {
    setActiveStep(prev => Math.max(prev - 1, 1));
  };

  // Toggle selections
  const toggleVessel = (vesselId) => {
    setPlanData(prev => ({
      ...prev,
      selectedVessels: prev.selectedVessels.includes(vesselId)
        ? prev.selectedVessels.filter(id => id !== vesselId)
        : [...prev.selectedVessels, vesselId]
    }));
  };

  const toggleRake = (rakeId) => {
    setPlanData(prev => ({
      ...prev,
      selectedRakes: prev.selectedRakes.includes(rakeId)
        ? prev.selectedRakes.filter(id => id !== rakeId)
        : [...prev.selectedRakes, rakeId]
    }));
  };

  const toggleAllVessels = () => {
    const allIds = filteredVessels.map(v => v._id);
    const allSelected = allIds.every(id => planData.selectedVessels.includes(id));
    setPlanData(prev => ({
      ...prev,
      selectedVessels: allSelected ? [] : allIds
    }));
  };

  const toggleAllRakes = () => {
    const allIds = rakes?.map(r => r._id) || [];
    const allSelected = allIds.every(id => planData.selectedRakes.includes(id));
    setPlanData(prev => ({
      ...prev,
      selectedRakes: allSelected ? [] : allIds
    }));
  };

  // Submit plan
  const handleSubmit = async () => {
    if (!validateStep(4)) {
      toast.error('Please fix validation errors');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        planName: planData.planName,
        planPeriod: planData.planType,
        startDate: planData.startDate,
        endDate: planData.endDate,
        description: planData.description,
        priority: planData.priority,
        vesselAllocations: planData.selectedVessels,
        rakeSchedules: planData.selectedRakes,
        portAllocations: Object.entries(planData.portCapacities)
          .filter(([_, p]) => p.enabled)
          .map(([id, p]) => ({ portId: id, capacity: p.capacity })),
        plantAllocations: Object.entries(planData.plantDemands)
          .filter(([_, p]) => p.enabled)
          .map(([id, p]) => ({ plantId: id, demand: p.demand })),
        notes: planData.notes,
        submittedBy: 'Central Logistics Planner',
        submittedAt: new Date().toISOString(),
        status: 'submitted'
      };

      await api.post('/plans', payload);
      toast.success('Logistics plan submitted successfully!');
      navigate('/planner/plan-history');
    } catch (error) {
      console.error('Submit error:', error);
      // Save locally as fallback
      localStorage.setItem('submittedPlan', JSON.stringify({ ...planData, status: 'submitted', submittedAt: new Date().toISOString() }));
      toast.success('Plan saved locally');
      navigate('/planner');
    } finally {
      setSubmitting(false);
    }
  };

  // Save draft
  const handleSaveDraft = () => {
    localStorage.setItem('planSubmissionDraft', JSON.stringify({
      ...planData,
      status: 'draft',
      savedAt: new Date().toISOString()
    }));
    toast.success('Draft saved');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner message="Loading plan data..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl">
              <Send className="w-6 h-6 text-white" />
            </div>
            Plan Submission
          </h1>
          <p className="text-gray-500 mt-1">Create and submit comprehensive logistics plan for approval</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
          <StatCard icon={Ship} label="Vessels" value={stats.vessels} color="blue" />
          <StatCard icon={Train} label="Rakes" value={stats.rakes} color="green" />
          <StatCard icon={Anchor} label="Ports" value={stats.ports} color="purple" />
          <StatCard icon={Factory} label="Plants" value={stats.plants} color="orange" />
          <StatCard icon={Package} label="Cargo" value={`${(stats.totalCargo / 1000).toFixed(0)}K`} subValue="MT" color="cyan" />
          <StatCard icon={Target} label="Demand" value={`${(stats.totalDemand / 1000).toFixed(0)}K`} subValue="MT" color="pink" />
          <div className={`rounded-xl p-4 border ${stats.balance >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
            <div className={`flex items-center gap-2 mb-1 ${stats.balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {stats.balance >= 0 ? <CheckCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              <span className="text-xs font-medium">Balance</span>
            </div>
            <p className={`text-2xl font-bold ${stats.balance >= 0 ? 'text-green-700' : 'text-red-700'}`}>
              {stats.balance >= 0 ? '+' : ''}{(stats.balance / 1000).toFixed(0)}K
            </p>
          </div>
        </div>

        {/* Main Form Card */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          {/* Step Indicator */}
          <div className="p-6 border-b border-gray-100 bg-gray-50">
            <StepIndicator
              steps={STEPS}
              currentStep={activeStep}
              onStepClick={setActiveStep}
            />
          </div>


          {/* Step Content */}
          <div className="p-6">
            {/* Step 1: Plan Details */}
            {activeStep === 1 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600" />
                  Plan Details
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Plan Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={planData.planName}
                      onChange={(e) => setPlanData({ ...planData, planName: e.target.value })}
                      placeholder="e.g., December 2024 Monthly Logistics Plan"
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Plan Type</label>
                    <div className="grid grid-cols-3 gap-3">
                      {PLAN_TYPES.map(type => (
                        <button
                          key={type.value}
                          onClick={() => setPlanData({ ...planData, planType: type.value })}
                          className={`p-4 rounded-xl border-2 text-center transition-all ${
                            planData.planType === type.value
                              ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                              : 'border-gray-200 hover:border-blue-300'
                          }`}
                        >
                          <p className="font-medium text-gray-900">{type.label}</p>
                          <p className="text-xs text-gray-500">{type.days} days</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Start Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={planData.startDate}
                      onChange={(e) => setPlanData({ ...planData, startDate: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      End Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={planData.endDate}
                      onChange={(e) => setPlanData({ ...planData, endDate: e.target.value })}
                      min={planData.startDate}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Priority</label>
                    <div className="grid grid-cols-4 gap-2">
                      {PRIORITY_OPTIONS.map(opt => (
                        <button
                          key={opt.value}
                          onClick={() => setPlanData({ ...planData, priority: opt.value })}
                          className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                            planData.priority === opt.value
                              ? `${opt.color} ring-2 ring-offset-1`
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                    <textarea
                      value={planData.description}
                      onChange={(e) => setPlanData({ ...planData, description: e.target.value })}
                      placeholder="Describe the key objectives and considerations..."
                      rows={3}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 resize-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Select Resources */}
            {activeStep === 2 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Ship className="w-5 h-5 text-blue-600" />
                  Select Resources
                </h3>

                {/* Vessels */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-medium text-gray-900">
                      Vessels ({planData.selectedVessels.length} of {filteredVessels.length} selected)
                    </h4>
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          value={vesselSearch}
                          onChange={(e) => setVesselSearch(e.target.value)}
                          placeholder="Search vessels..."
                          className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm w-48"
                        />
                      </div>
                      <button
                        onClick={toggleAllVessels}
                        className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                      >
                        {filteredVessels.every(v => planData.selectedVessels.includes(v._id)) ? 'Deselect All' : 'Select All'}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-72 overflow-y-auto p-1">
                    {filteredVessels.map(vessel => (
                      <VesselSelectionCard
                        key={vessel._id}
                        vessel={vessel}
                        selected={planData.selectedVessels.includes(vessel._id)}
                        onToggle={() => toggleVessel(vessel._id)}
                      />
                    ))}
                    {filteredVessels.length === 0 && (
                      <div className="col-span-2 text-center py-8 text-gray-500">
                        <Ship className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                        <p>No vessels found</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Rakes */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-medium text-gray-900">
                      Rakes ({planData.selectedRakes.length} selected)
                    </h4>
                    <button
                      onClick={toggleAllRakes}
                      className="text-sm text-green-600 hover:text-green-700 font-medium"
                    >
                      {rakes?.every(r => planData.selectedRakes.includes(r._id)) ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>
                  {rakes && rakes.length > 0 ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 max-h-48 overflow-y-auto p-1">
                      {rakes.map(rake => (
                        <RakeSelectionCard
                          key={rake._id}
                          rake={rake}
                          selected={planData.selectedRakes.includes(rake._id)}
                          onToggle={() => toggleRake(rake._id)}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 bg-gray-50 rounded-xl text-gray-500">
                      <Train className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p>No rakes available</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 3: Configure Allocations */}
            {activeStep === 3 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Settings className="w-5 h-5 text-blue-600" />
                  Configure Allocations
                </h3>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Port Capacities */}
                  <div>
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <Anchor className="w-4 h-4 text-purple-600" />
                      Port Capacities
                    </h4>
                    <div className="space-y-2">
                      {Object.entries(planData.portCapacities).map(([portId, port]) => (
                        <AllocationRow
                          key={portId}
                          item={port}
                          type="port"
                          enabled={port.enabled}
                          value={port.capacity}
                          onChange={(value) => setPlanData(prev => ({
                            ...prev,
                            portCapacities: {
                              ...prev.portCapacities,
                              [portId]: { ...port, capacity: value }
                            }
                          }))}
                          onToggle={() => setPlanData(prev => ({
                            ...prev,
                            portCapacities: {
                              ...prev.portCapacities,
                              [portId]: { ...port, enabled: !port.enabled }
                            }
                          }))}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Plant Demands */}
                  <div>
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <Factory className="w-4 h-4 text-orange-600" />
                      Plant Demands
                    </h4>
                    <div className="space-y-2">
                      {Object.entries(planData.plantDemands).map(([plantId, plant]) => (
                        <AllocationRow
                          key={plantId}
                          item={plant}
                          type="plant"
                          enabled={plant.enabled}
                          value={plant.demand}
                          onChange={(value) => setPlanData(prev => ({
                            ...prev,
                            plantDemands: {
                              ...prev.plantDemands,
                              [plantId]: { ...plant, demand: value }
                            }
                          }))}
                          onToggle={() => setPlanData(prev => ({
                            ...prev,
                            plantDemands: {
                              ...prev.plantDemands,
                              [plantId]: { ...plant, enabled: !plant.enabled }
                            }
                          }))}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Additional Notes</label>
                  <textarea
                    value={planData.notes}
                    onChange={(e) => setPlanData({ ...planData, notes: e.target.value })}
                    placeholder="Any special instructions or considerations..."
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                </div>
              </div>
            )}


            {/* Step 4: Review & Submit */}
            {activeStep === 4 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-blue-600" />
                  Review & Submit
                </h3>

                {/* Validation Errors */}
                {validationErrors.length > 0 && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
                    <h4 className="font-medium text-red-800 mb-2 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      Please fix the following:
                    </h4>
                    <ul className="list-disc list-inside text-sm text-red-700 space-y-1">
                      {validationErrors.map((error, idx) => (
                        <li key={idx}>{error}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Review Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Plan Info */}
                  <div className="p-5 bg-blue-50 rounded-xl border border-blue-200">
                    <h4 className="font-semibold text-blue-900 mb-4 flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      Plan Information
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Name</span>
                        <span className="font-medium text-gray-900">{planData.planName || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Type</span>
                        <span className="font-medium text-gray-900 capitalize">{planData.planType}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Period</span>
                        <span className="font-medium text-gray-900">
                          {planData.startDate} → {planData.endDate}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Priority</span>
                        <span className={`font-medium capitalize px-2 py-0.5 rounded ${
                          PRIORITY_OPTIONS.find(p => p.value === planData.priority)?.color
                        }`}>
                          {planData.priority}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Resource Summary */}
                  <div className="p-5 bg-green-50 rounded-xl border border-green-200">
                    <h4 className="font-semibold text-green-900 mb-4 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4" />
                      Resource Summary
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="text-center p-3 bg-white rounded-lg">
                        <Ship className="w-5 h-5 mx-auto text-blue-600 mb-1" />
                        <p className="text-xl font-bold text-gray-900">{stats.vessels}</p>
                        <p className="text-xs text-gray-500">Vessels</p>
                      </div>
                      <div className="text-center p-3 bg-white rounded-lg">
                        <Train className="w-5 h-5 mx-auto text-green-600 mb-1" />
                        <p className="text-xl font-bold text-gray-900">{stats.rakes}</p>
                        <p className="text-xs text-gray-500">Rakes</p>
                      </div>
                      <div className="text-center p-3 bg-white rounded-lg">
                        <Anchor className="w-5 h-5 mx-auto text-purple-600 mb-1" />
                        <p className="text-xl font-bold text-gray-900">{stats.ports}</p>
                        <p className="text-xs text-gray-500">Ports</p>
                      </div>
                      <div className="text-center p-3 bg-white rounded-lg">
                        <Factory className="w-5 h-5 mx-auto text-orange-600 mb-1" />
                        <p className="text-xl font-bold text-gray-900">{stats.plants}</p>
                        <p className="text-xs text-gray-500">Plants</p>
                      </div>
                    </div>
                  </div>

                  {/* Cargo Balance */}
                  <div className={`p-5 rounded-xl border ${
                    stats.balance >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'
                  }`}>
                    <h4 className={`font-semibold mb-4 flex items-center gap-2 ${
                      stats.balance >= 0 ? 'text-emerald-900' : 'text-red-900'
                    }`}>
                      <Package className="w-4 h-4" />
                      Cargo Balance
                    </h4>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Total Cargo</span>
                        <span className="font-medium text-gray-900">{stats.totalCargo.toLocaleString()} MT</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Total Demand</span>
                        <span className="font-medium text-gray-900">{stats.totalDemand.toLocaleString()} MT</span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-gray-200">
                        <span className="text-gray-600">Balance</span>
                        <span className={`font-bold ${stats.balance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                          {stats.balance >= 0 ? '+' : ''}{stats.balance.toLocaleString()} MT
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  {planData.description && (
                    <div className="p-5 bg-gray-50 rounded-xl border border-gray-200">
                      <h4 className="font-semibold text-gray-900 mb-2">Description</h4>
                      <p className="text-sm text-gray-600">{planData.description}</p>
                    </div>
                  )}
                </div>

                {/* Info Box */}
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3">
                  <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <h4 className="font-medium text-blue-900">What happens next?</h4>
                    <p className="text-sm text-blue-700 mt-1">
                      After submission, your plan will be reviewed by the approval team. You can track 
                      the status in Plan History. Once approved, the plan can be executed.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Navigation Footer */}
          <div className="flex items-center justify-between p-6 border-t border-gray-200 bg-gray-50">
            <button
              onClick={prevStep}
              disabled={activeStep === 1}
              className="px-4 py-2.5 text-gray-600 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            <div className="flex gap-3">
              <button
                onClick={handleSaveDraft}
                className="px-4 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-100 flex items-center gap-2 font-medium"
              >
                <Save className="w-4 h-4" />
                Save Draft
              </button>

              {activeStep < 4 ? (
                <button
                  onClick={nextStep}
                  className="px-6 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 flex items-center gap-2 font-medium"
                >
                  Continue
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 flex items-center gap-2 font-medium disabled:opacity-50 shadow-lg shadow-blue-500/25"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Submit Plan
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PlanSubmission;
