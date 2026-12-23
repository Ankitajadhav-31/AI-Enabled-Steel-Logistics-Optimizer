/**
 * Planner Dashboard - Enhanced Real-time Version
 * Port-to-plant dispatch optimization for integrated steel plants
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Ship, Calendar, TrendingUp, Package, AlertCircle, CheckCircle, Clock,
  MapPin, DollarSign, Anchor, Train, Factory, Flame, ArrowRight,
  TrendingDown, AlertTriangle, X, FileCheck, Send, RefreshCw, Eye,
  ChevronRight, Activity, Zap, Target, BarChart3, PieChart as PieChartIcon,
  Navigation, Truck, Bell, Settings, Filter, MoreHorizontal
} from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { useVessels } from '../../hooks/useVessels';
import { usePorts } from '../../hooks/usePorts';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import { ContingencyPanel } from '../../components/contingency';
import { getRecentPlans, getPendingApprovalCount, PLAN_STATUS } from '../../services/optimizationPlans';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 60000; // 1 minute

const CHART_COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4'];

// ============ STAT CARD COMPONENT ============
const StatCard = ({ icon: Icon, label, value, subValue, color, trend, onClick, pulse }) => {
  const colorMap = {
    blue: { bg: 'bg-blue-50', icon: 'bg-blue-500', text: 'text-blue-600', ring: 'ring-blue-500' },
    purple: { bg: 'bg-purple-50', icon: 'bg-purple-500', text: 'text-purple-600', ring: 'ring-purple-500' },
    green: { bg: 'bg-green-50', icon: 'bg-green-500', text: 'text-green-600', ring: 'ring-green-500' },
    red: { bg: 'bg-red-50', icon: 'bg-red-500', text: 'text-red-600', ring: 'ring-red-500' },
    orange: { bg: 'bg-orange-50', icon: 'bg-orange-500', text: 'text-orange-600', ring: 'ring-orange-500' },
    cyan: { bg: 'bg-cyan-50', icon: 'bg-cyan-500', text: 'text-cyan-600', ring: 'ring-cyan-500' }
  };

  const colors = colorMap[color] || colorMap.blue;

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 md:p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all ${onClick ? 'cursor-pointer' : ''} relative overflow-hidden`}
    >
      {pulse && (
        <div className="absolute top-2 right-2 sm:top-3 sm:right-3">
          <span className="flex h-2.5 w-2.5 sm:h-3 sm:w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 sm:h-3 sm:w-3 bg-red-500"></span>
          </span>
        </div>
      )}
      <div className="flex items-start justify-between">
        <div className={`p-2 sm:p-3 rounded-lg sm:rounded-xl ${colors.icon}`}>
          <Icon className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white" />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-xs font-medium ${trend > 0 ? 'text-green-600' : trend < 0 ? 'text-red-600' : 'text-gray-500'}`}>
            {trend > 0 ? <TrendingUp className="w-3 h-3" /> : trend < 0 ? <TrendingDown className="w-3 h-3" /> : null}
            <span className="hidden xs:inline">{trend !== 0 && `${Math.abs(trend)}%`}</span>
          </div>
        )}
      </div>
      <div className="mt-2 sm:mt-3 md:mt-4">
        <p className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">{value}</p>
        <p className="text-xs sm:text-sm text-gray-500 mt-0.5 sm:mt-1 truncate">{label}</p>
        {subValue && <p className="text-xs text-gray-400 mt-0.5 truncate hidden xs:block">{subValue}</p>}
      </div>
    </div>
  );
};

// ============ VESSEL CARD COMPONENT ============
const VesselCard = ({ vessel, onViewPrediction, onGenerateContingency }) => {
  const statusColors = {
    sailing: 'bg-blue-100 text-blue-700',
    berthed: 'bg-green-100 text-green-700',
    delayed: 'bg-red-100 text-red-700',
    anchored: 'bg-orange-100 text-orange-700'
  };

  const riskColors = {
    High: 'text-red-600',
    high: 'text-red-600',
    Medium: 'text-orange-600',
    medium: 'text-orange-600',
    Low: 'text-green-600',
    low: 'text-green-600'
  };

  return (
    <div className="bg-white rounded-lg sm:rounded-xl border border-gray-200 p-3 sm:p-4 hover:shadow-lg hover:border-blue-300 transition-all">
      <div className="flex items-start justify-between mb-2 sm:mb-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="p-2 sm:p-2.5 bg-blue-100 rounded-lg sm:rounded-xl flex-shrink-0">
            <Ship className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
          </div>
          <div className="min-w-0">
            <h4 className="font-semibold text-gray-900 text-sm sm:text-base truncate">{vessel.name}</h4>
            <p className="text-xs text-gray-500 truncate">{vessel.id} • {vessel.supplier}</p>
          </div>
        </div>
        <span className={`px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs font-medium flex-shrink-0 ${statusColors[vessel.status] || 'bg-gray-100 text-gray-700'}`}>
          {vessel.status}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 text-xs sm:text-sm mb-2 sm:mb-3">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
          <span className="text-gray-700 truncate">{vessel.cargo}</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
          <span className="text-gray-700 truncate">{vessel.quantity}</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Anchor className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
          <span className="text-gray-700 truncate">{vessel.port}</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-400 flex-shrink-0" />
          <span className="text-gray-700 truncate">ETA: {vessel.eta}</span>
        </div>
      </div>

      <div className="pt-2 sm:pt-3 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <div className="flex items-center gap-2 sm:gap-4 text-xs">
            <span className={`font-medium ${riskColors[vessel.delayRisk] || 'text-gray-600'}`}>
              Delay: {vessel.delayRisk}
            </span>
            <span className={`font-medium ${riskColors[vessel.demurrageRisk] || 'text-gray-600'}`}>
              <span className="hidden xs:inline">Demurrage: </span>{vessel.demurrageRisk}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onViewPrediction(vessel)}
            className="flex-1 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 flex items-center justify-center gap-1"
          >
            <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden xs:inline">Prediction</span>
            <span className="xs:hidden">View</span>
          </button>
          {(vessel.delayRisk === 'High' || vessel.delayRisk === 'high') && (
            <button
              onClick={() => onGenerateContingency(vessel)}
              className="flex-1 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-orange-600 bg-orange-50 rounded-lg hover:bg-orange-100 flex items-center justify-center gap-1"
            >
              <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Contingency</span>
              <span className="sm:hidden">Alert</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============ PLANT STOCK CARD ============
const PlantStockCard = ({ plant, onClick }) => {
  const statusColors = {
    critical: { bg: 'bg-red-50', bar: 'bg-red-500', text: 'text-red-600', border: 'border-red-200' },
    warning: { bg: 'bg-orange-50', bar: 'bg-orange-500', text: 'text-orange-600', border: 'border-orange-200' },
    good: { bg: 'bg-green-50', bar: 'bg-green-500', text: 'text-green-600', border: 'border-green-200' }
  };

  const colors = statusColors[plant.status] || statusColors.good;

  return (
    <div
      onClick={onClick}
      className={`p-3 sm:p-4 rounded-lg sm:rounded-xl border ${colors.border} ${colors.bg} hover:shadow-md transition-all cursor-pointer`}
    >
      <div className="flex items-center justify-between mb-2 sm:mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Factory className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600 flex-shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 text-sm sm:text-base truncate">{plant.plant}</p>
            <p className="text-xs text-gray-500 truncate">{plant.location}</p>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className={`text-base sm:text-lg font-bold ${colors.text}`}>
            {Math.round(plant.currentStock / 1000)}K MT
          </p>
          <p className="text-xs text-gray-500">{plant.currentPercentage}%</p>
        </div>
      </div>

      <div className="w-full bg-gray-200 rounded-full h-2 sm:h-2.5 mb-2">
        <div
          className={`h-2 sm:h-2.5 rounded-full ${colors.bar} transition-all`}
          style={{ width: `${Math.min(plant.currentPercentage, 100)}%` }}
        />
      </div>

      <div className="flex justify-between text-xs text-gray-600">
        <span className="truncate">{plant.consumption.toLocaleString()} MT/day</span>
        <span className={`flex-shrink-0 ${plant.daysToStockout < 15 ? 'text-red-600 font-semibold' : ''}`}>
          {plant.daysToStockout}d left
        </span>
      </div>
    </div>
  );
};


// ============ PORT STATUS CARD ============
const PortStatusCard = ({ port }) => {
  const congestionColors = {
    High: { bg: 'bg-red-100', text: 'text-red-700', bar: 'bg-red-500' },
    Medium: { bg: 'bg-orange-100', text: 'text-orange-700', bar: 'bg-orange-500' },
    Low: { bg: 'bg-green-100', text: 'text-green-700', bar: 'bg-green-500' }
  };

  const colors = congestionColors[port.congestion] || congestionColors.Low;

  return (
    <div className="p-3 sm:p-4 bg-gray-50 rounded-lg sm:rounded-xl hover:bg-gray-100 transition-colors">
      <div className="flex items-center justify-between mb-1.5 sm:mb-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Anchor className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-500 flex-shrink-0" />
          <span className="font-medium text-gray-900 text-sm sm:text-base truncate">{port.name}</span>
        </div>
        <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${colors.bg} ${colors.text}`}>
          {port.congestion}
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-1.5 sm:h-2 mb-1.5 sm:mb-2">
        <div
          className={`h-1.5 sm:h-2 rounded-full ${colors.bar} transition-all`}
          style={{ width: `${port.utilization}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-gray-500">
        <span>{port.vessels} vessels</span>
        <span>{port.utilization}%</span>
      </div>
    </div>
  );
};

// ============ OPTIMIZATION CARD ============
const OptimizationCard = ({ opt, onClick }) => {
  const statusConfig = {
    [PLAN_STATUS.IMPLEMENTED]: { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-100' },
    [PLAN_STATUS.APPROVED]: { icon: FileCheck, color: 'text-blue-600', bg: 'bg-blue-100' },
    [PLAN_STATUS.PENDING_APPROVAL]: { icon: Clock, color: 'text-orange-500', bg: 'bg-orange-100' },
    [PLAN_STATUS.REJECTED]: { icon: X, color: 'text-red-500', bg: 'bg-red-100' },
    default: { icon: Send, color: 'text-gray-400', bg: 'bg-gray-100' }
  };

  const config = statusConfig[opt.status] || statusConfig.default;
  const StatusIcon = config.icon;

  return (
    <div
      onClick={onClick}
      className="p-3 sm:p-4 border border-gray-200 rounded-lg sm:rounded-xl hover:border-blue-300 hover:shadow-md transition-all cursor-pointer"
    >
      <div className="flex items-center justify-between mb-2 gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className={`p-1.5 sm:p-2 rounded-lg ${config.bg} flex-shrink-0`}>
            <StatusIcon className={`w-4 h-4 sm:w-5 sm:h-5 ${config.color}`} />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 text-xs sm:text-sm truncate">{opt.vessel}</p>
            <p className="text-xs text-gray-500 truncate">{opt.time}</p>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="font-bold text-green-600 text-base sm:text-lg">{opt.savings}</p>
          <span className={`text-xs px-1.5 sm:px-2 py-0.5 rounded-full ${config.bg} ${config.color}`}>
            {opt.status?.replace('_', ' ') || 'draft'}
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between text-xs text-gray-600 mt-2 pt-2 border-t border-gray-100">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Train className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
          <span className="truncate">{opt.route}</span>
        </div>
        <span className="flex-shrink-0">{opt.totalCargo?.toLocaleString() || 0} MT</span>
      </div>
    </div>
  );
};

// ============ ACTION ITEM ============
const ActionItem = ({ item, onToggle }) => {
  const priorityColors = {
    high: 'bg-red-100 text-red-700',
    medium: 'bg-yellow-100 text-yellow-700',
    low: 'bg-green-100 text-green-700'
  };

  const categoryIcons = {
    optimization: TrendingUp,
    stock: Package,
    port: Anchor,
    vessel: Ship
  };

  const CategoryIcon = categoryIcons[item.category] || AlertCircle;

  return (
    <div className={`flex items-start gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-lg sm:rounded-xl transition-colors ${item.completed ? 'bg-gray-50' : 'bg-white border border-gray-200 hover:border-blue-300'}`}>
      <button
        onClick={() => onToggle(item.id)}
        className={`mt-0.5 w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 flex items-center justify-center transition-colors flex-shrink-0 ${item.completed ? 'bg-green-500 border-green-500' : 'border-gray-300 hover:border-blue-500'
          }`}
      >
        {item.completed && <CheckCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white" />}
      </button>
      <div className="flex-1 min-w-0">
        <p className={`text-xs sm:text-sm ${item.completed ? 'line-through text-gray-400' : 'font-medium text-gray-900'}`}>
          {item.task}
        </p>
        <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 sm:mt-1">
          <CategoryIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-gray-400" />
          <span className="text-xs text-gray-500">{item.category}</span>
        </div>
      </div>
      <span className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0 ${priorityColors[item.priority]}`}>
        {item.priority}
      </span>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const PlannerDashboard = () => {
  const navigate = useNavigate();

  // Data hooks
  const { vessels, loading: vesselsLoading, error: vesselsError, refetch: refetchVessels } = useVessels();
  const { ports, loading: portsLoading, error: portsError } = usePorts();
  const { plants, loading: plantsLoading, error: plantsError } = usePlants();

  // Local state
  const [activeContingency, setActiveContingency] = useState(null);
  const [recentOptimizations, setRecentOptimizations] = useState([]);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [actionItems, setActionItems] = useState([]);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedTimeRange, setSelectedTimeRange] = useState('week');

  const loading = vesselsLoading || portsLoading || plantsLoading;
  const error = vesselsError || portsError || plantsError;

  // Calculate plant stock status
  const plantStockStatus = useMemo(() => {
    return plants?.map(plant => {
      let coalStock = 0;
      if (typeof plant.currentStock?.coal?.quantity === 'number') {
        coalStock = plant.currentStock.coal.quantity;
      } else if (typeof plant.currentStock === 'number') {
        coalStock = plant.currentStock;
      }

      const coalMaxStock = plant.capacity?.coalStorage || plant.maxStock || 150000;
      const coalConsumption = plant.consumption?.coal || plant.dailyConsumption || 0;
      const stockPercentage = coalMaxStock > 0 ? (coalStock / coalMaxStock) * 100 : 0;
      const daysToStockout = coalConsumption > 0 ? Math.floor(coalStock / coalConsumption) : 0;

      return {
        plant: plant.name.replace(' Steel Plant', ''),
        plantId: plant.code,
        location: typeof plant.location === 'string' ? plant.location : plant.location?.state || 'N/A',
        currentStock: coalStock,
        currentPercentage: Math.round(stockPercentage),
        status: stockPercentage < 50 ? 'critical' : stockPercentage < 70 ? 'warning' : 'good',
        consumption: coalConsumption,
        daysToStockout
      };
    }) || [];
  }, [plants]);

  // Calculate stats
  const stats = useMemo(() => {
    const validPlants = plantStockStatus.filter(p =>
      typeof p.currentStock === 'number' && !isNaN(p.currentStock)
    );
    const totalStock = validPlants.reduce((sum, p) => sum + p.currentStock, 0);
    const avgDaysToStockout = validPlants.length > 0
      ? Math.round(validPlants.reduce((sum, p) => sum + p.daysToStockout, 0) / validPlants.length)
      : 0;
    const activeVessels = vessels?.filter(v => v.status === 'sailing' || v.status === 'berthed').length || 0;
    const criticalPlants = plantStockStatus.filter(p => p.status === 'critical').length;
    const highRiskVessels = vessels?.filter(v => v.delayRisk === 'High' || v.delayRisk === 'high').length || 0;

    return {
      totalStock,
      avgDaysToStockout,
      activeVessels,
      totalVessels: vessels?.length || 0,
      criticalPlants,
      highRiskVessels,
      pendingApprovals: pendingApprovalCount
    };
  }, [plantStockStatus, vessels, pendingApprovalCount]);

  // Transform vessels for display
  const upcomingVessels = useMemo(() => {
    return vessels?.slice(0, 6).map(vessel => ({
      name: vessel.name,
      id: vessel.vesselId || vessel._id,
      eta: vessel.eta ? new Date(vessel.eta).toLocaleDateString() : 'TBD',
      status: vessel.status || 'sailing',
      cargo: vessel.cargoType || 'Coking Coal',
      quantity: `${vessel.cargoQuantity?.toLocaleString() || 0} MT`,
      port: vessel.dischargePort || 'TBD',
      supplier: vessel.supplier || 'N/A',
      delayRisk: vessel.delayRisk || 'Low',
      demurrageRisk: typeof vessel.demurrageRisk === 'object'
        ? vessel.demurrageRisk?.level || 'Low'
        : vessel.demurrageRisk || 'Low'
    })) || [];
  }, [vessels]);

  // Transform ports data
  const portsData = useMemo(() => {
    return ports?.map(port => ({
      name: port.name,
      vessels: port.currentStatus?.vesselsAtPort || 0,
      congestion: port.currentStatus?.congestion || 'Low',
      utilization: port.currentStatus?.occupancy || 0
    })) || [];
  }, [ports]);

  // Weekly arrivals chart data
  const weeklyArrivals = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const today = new Date();
    const dayOfWeek = today.getDay();

    return days.map((day, index) => {
      const dayDate = new Date(today);
      const daysToAdd = index - (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
      dayDate.setDate(today.getDate() + daysToAdd);

      const vesselsOnDay = vessels?.filter(v => {
        if (!v.eta) return false;
        const vesselDate = new Date(v.eta);
        return vesselDate.toDateString() === dayDate.toDateString();
      }).length || 0;

      return { day, vessels: vesselsOnDay, cargo: vesselsOnDay * 45000 };
    });
  }, [vessels]);

  // Cost breakdown data
  const costBreakdown = useMemo(() => {
    if (!vessels || vessels.length === 0) return [];
    return [
      { name: 'Ocean Freight', value: 45, color: '#3b82f6' },
      { name: 'Port Charges', value: 28, color: '#8b5cf6' },
      { name: 'Rail Freight', value: 35, color: '#10b981' },
      { name: 'Demurrage', value: 18, color: '#f59e0b' }
    ];
  }, [vessels]);


  // Load optimizations and action items
  useEffect(() => {
    const plans = getRecentPlans(5);
    setRecentOptimizations(plans.map(plan => ({
      id: plan.id,
      name: plan.name,
      vessel: plan.vessels?.[0]?.name || 'Multiple Vessels',
      time: new Date(plan.createdAt).toLocaleString(),
      savings: `₹${((plan.totalCost || 0) / 100000).toFixed(1)}L`,
      route: `${plan.plantsServed || 0} plants served`,
      status: plan.status,
      totalCargo: plan.totalCargo
    })));
    setPendingApprovalCount(getPendingApprovalCount());
  }, []);

  // Generate action items from real data
  useEffect(() => {
    const items = [
      ...upcomingVessels
        .filter(v => v.delayRisk === 'High' || v.delayRisk === 'high')
        .map(v => ({
          id: `vessel-${v.id}`,
          task: `Review ${v.name} - High demurrage risk detected`,
          priority: 'high',
          completed: false,
          category: 'vessel'
        })),
      ...plantStockStatus
        .filter(p => p.status === 'critical')
        .map(p => ({
          id: `stock-${p.plantId}`,
          task: `${p.plant} stock critical - ${Math.round(p.currentStock / 1000)}K MT remaining`,
          priority: 'high',
          completed: false,
          category: 'stock'
        })),
      ...portsData
        .filter(p => p.congestion === 'High')
        .map(p => ({
          id: `port-${p.name}`,
          task: `${p.name} congestion high - ${p.utilization}% utilization`,
          priority: 'medium',
          completed: false,
          category: 'port'
        }))
    ].slice(0, 8);
    setActionItems(items);
  }, [upcomingVessels, plantStockStatus, portsData]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      handleRefresh(true);
    }, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Refresh handler
  const handleRefresh = async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      if (refetchVessels) await refetchVessels();
      setLastUpdate(new Date());
      if (!silent) toast.success('Dashboard refreshed');
    } catch (e) {
      if (!silent) toast.error('Failed to refresh');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Toggle action item
  const toggleActionItem = (id) => {
    setActionItems(prev => prev.map(item =>
      item.id === id ? { ...item, completed: !item.completed } : item
    ));
  };

  // Generate contingency
  const handleGenerateContingency = (vessel) => {
    setActiveContingency({
      triggerId: `EVT-${Date.now()}`,
      vesselId: vessel.id,
      voyageNo: vessel.id,
      currentPort: 'AT SEA',
      plannedNextPort: vessel.port,
      eta: vessel.eta,
      reason: 'High delay risk detected - pre-berthing congestion expected',
      vesselDraftM: 17.5,
      parcelTons: parseInt(vessel.quantity?.replace(/[^0-9]/g, '')) || 50000,
      priority: 'HIGH'
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner message="Loading dashboard..." />
      </div>
    );
  }

  if (error) return <ErrorMessage error={error} />;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-3 sm:py-4">
          <div className="flex flex-col gap-3 sm:gap-4">
            <div className="flex items-start sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 flex items-center gap-2 sm:gap-3">
                  <div className="p-1.5 sm:p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg sm:rounded-xl flex-shrink-0">
                    <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white" />
                  </div>
                  <span className="truncate">Logistics Planning</span>
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5 sm:mt-1 hidden xs:block">Port-to-plant dispatch optimization</p>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                <div className="hidden md:flex items-center gap-2 text-sm text-gray-500 bg-gray-100 px-3 py-1.5 rounded-lg">
                  <Clock className="w-4 h-4" />
                  <span>{lastUpdate.toLocaleTimeString()}</span>
                </div>
                <button
                  onClick={() => setAutoRefresh(!autoRefresh)}
                  className={`p-1.5 sm:p-2 rounded-lg transition-colors ${autoRefresh ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-600'}`}
                  title={autoRefresh ? 'Auto-refresh ON' : 'Auto-refresh OFF'}
                >
                  <RefreshCw className={`w-4 h-4 ${autoRefresh ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
                </button>
                <button
                  onClick={() => handleRefresh()}
                  disabled={isRefreshing}
                  className="p-1.5 sm:p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <button
                onClick={() => navigate('/planner/vessel-input')}
                className="px-3 sm:px-4 py-1.5 sm:py-2 border border-gray-200 rounded-lg sm:rounded-xl hover:bg-gray-50 flex items-center gap-1.5 sm:gap-2 font-medium text-sm"
              >
                <Ship className="w-4 h-4" />
                <span className="hidden xs:inline">Add Vessel</span>
                <span className="xs:hidden">Add</span>
              </button>
              <button
                onClick={() => navigate('/planner/optimization')}
                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg sm:rounded-xl hover:from-blue-700 hover:to-indigo-700 flex items-center gap-1.5 sm:gap-2 font-medium shadow-lg shadow-blue-500/25 text-sm"
              >
                <Zap className="w-4 h-4" />
                <span className="hidden xs:inline">Run Optimization</span>
                <span className="xs:hidden">Optimize</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6">
        {/* Alert Banner */}
        {stats.highRiskVessels > 0 && !activeContingency && (
          <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-xl sm:rounded-2xl p-3 sm:p-4 text-white shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="p-1.5 sm:p-2 bg-white/20 rounded-lg sm:rounded-xl flex-shrink-0">
                  <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm sm:text-base">{stats.highRiskVessels} High-Risk Vessel{stats.highRiskVessels > 1 ? 's' : ''}</p>
                  <p className="text-xs sm:text-sm text-orange-100 hidden xs:block">
                    Generate contingency options for vessels with delay risk
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  onClick={() => {
                    const highRiskVessel = upcomingVessels.find(v => v.delayRisk === 'High' || v.delayRisk === 'high');
                    if (highRiskVessel) handleGenerateContingency(highRiskVessel);
                  }}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 bg-white text-orange-600 rounded-lg sm:rounded-xl font-medium hover:bg-orange-50 text-sm"
                >
                  <span className="hidden xs:inline">Generate Options</span>
                  <span className="xs:hidden">Options</span>
                </button>
                <button className="p-1.5 sm:p-2 hover:bg-white/20 rounded-lg">
                  <X className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Contingency Panel */}
        {activeContingency && (
          <ContingencyPanel
            triggerEvent={activeContingency}
            onClose={() => setActiveContingency(null)}
          />
        )}

        {/* KPI Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3 md:gap-4">
          <StatCard
            icon={Package}
            label="Total Stock"
            value={stats.totalStock > 0 ? `${Math.round(stats.totalStock / 1000)}K` : '0'}
            subValue="MT across all plants"
            color="blue"
          />
          <StatCard
            icon={Ship}
            label="Active Vessels"
            value={stats.activeVessels}
            subValue={`${stats.totalVessels} total`}
            color="purple"
          />
          <StatCard
            icon={AlertCircle}
            label="Critical Alerts"
            value={stats.criticalPlants}
            subValue="Plants below minimum"
            color="red"
            pulse={stats.criticalPlants > 0}
          />
          <StatCard
            icon={Clock}
            label="Avg Days Left"
            value={stats.avgDaysToStockout > 0 ? stats.avgDaysToStockout : 'N/A'}
            subValue="To stockout"
            color="green"
          />
          <StatCard
            icon={AlertTriangle}
            label="High Risk"
            value={stats.highRiskVessels}
            subValue="Vessels at risk"
            color="orange"
            pulse={stats.highRiskVessels > 0}
          />
          <StatCard
            icon={FileCheck}
            label="Pending"
            value={stats.pendingApprovals}
            subValue="Awaiting approval"
            color="cyan"
            onClick={() => navigate('/planner/plan-approval')}
          />
        </div>


        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Weekly Arrivals */}
          <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-3 sm:mb-4 gap-2">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 truncate">Weekly Arrivals</h3>
              <select
                value={selectedTimeRange}
                onChange={(e) => setSelectedTimeRange(e.target.value)}
                className="text-xs sm:text-sm border border-gray-200 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 flex-shrink-0"
              >
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={weeklyArrivals}>
                <defs>
                  <linearGradient id="colorVessels" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" stroke="#9ca3af" style={{ fontSize: '12px' }} />
                <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #e5e7eb',
                    borderRadius: '12px',
                    fontSize: '12px'
                  }}
                />
                <Area type="monotone" dataKey="vessels" stroke="#3b82f6" strokeWidth={2} fill="url(#colorVessels)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Cost Distribution */}
          <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-sm">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">Cost Distribution</h3>
            {costBreakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={costBreakdown}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {costBreakdown.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[220px] flex items-center justify-center text-gray-400">
                <p>No cost data available</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 mt-2">
              {costBreakdown.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-gray-600">{item.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Port Utilization */}
          <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">Port Status</h3>
              <button
                onClick={() => navigate('/planner/port-status')}
                className="text-xs sm:text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
              >
                <span className="hidden xs:inline">View All</span>
                <span className="xs:hidden">All</span>
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
            <div className="space-y-2 sm:space-y-3">
              {portsData.slice(0, 4).map((port, idx) => (
                <PortStatusCard key={idx} port={port} />
              ))}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Upcoming Vessels */}
          <div className="lg:col-span-2 bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">Upcoming Vessels</h3>
              <button
                onClick={() => navigate('/planner/vessel-tracking')}
                className="text-xs sm:text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
              >
                <span className="hidden xs:inline">View All</span>
                <span className="xs:hidden">All</span>
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {upcomingVessels.slice(0, 4).map((vessel, idx) => (
                <VesselCard
                  key={idx}
                  vessel={vessel}
                  onViewPrediction={() => navigate('/planner/ai-prediction')}
                  onGenerateContingency={handleGenerateContingency}
                />
              ))}
            </div>
            {upcomingVessels.length === 0 && (
              <div className="text-center py-8 sm:py-12 text-gray-500">
                <Ship className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-2 sm:mb-3 text-gray-300" />
                <p className="text-sm sm:text-base">No upcoming vessels</p>
              </div>
            )}
          </div>

          {/* Plant Stock Status */}
          <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">Plant Stock</h3>
              <button
                onClick={() => navigate('/planner/stock')}
                className="text-xs sm:text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
              >
                Details <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
            <div className="space-y-2 sm:space-y-3">
              {plantStockStatus.map((plant, idx) => (
                <PlantStockCard
                  key={idx}
                  plant={plant}
                  onClick={() => navigate('/planner/stock')}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Recent Optimizations */}
          <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-3 sm:mb-4 gap-2">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 truncate">Recent Optimizations</h3>
                {pendingApprovalCount > 0 && (
                  <span className="px-1.5 sm:px-2 py-0.5 sm:py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-medium flex-shrink-0">
                    {pendingApprovalCount}
                  </span>
                )}
              </div>
              <button
                onClick={() => navigate('/planner/plan-approval')}
                className="text-xs sm:text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 flex-shrink-0"
              >
                <span className="hidden xs:inline">View All</span>
                <span className="xs:hidden">All</span>
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
            <div className="space-y-2 sm:space-y-3">
              {recentOptimizations.length > 0 ? (
                recentOptimizations.map((opt) => (
                  <OptimizationCard
                    key={opt.id}
                    opt={opt}
                    onClick={() => navigate('/planner/plan-approval')}
                  />
                ))
              ) : (
                <div className="text-center py-6 sm:py-8 text-gray-500">
                  <TrendingUp className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-2 sm:mb-3 text-gray-300" />
                  <p className="text-sm">No optimization history yet</p>
                  <p className="text-xs mt-1 hidden xs:block">Run your first optimization to see results</p>
                </div>
              )}
            </div>
            <button
              onClick={() => navigate('/planner/optimization')}
              className="w-full mt-3 sm:mt-4 py-2.5 sm:py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-lg sm:rounded-xl hover:from-green-700 hover:to-emerald-700 flex items-center justify-center gap-2 font-medium shadow-lg shadow-green-500/25 text-sm sm:text-base"
            >
              <Zap className="w-4 h-4" />
              <span className="hidden xs:inline">Run New Optimization</span>
              <span className="xs:hidden">Optimize</span>
            </button>
          </div>

          {/* Action Items */}
          <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">Priority Actions</h3>
              <span className="text-xs sm:text-sm text-gray-500">
                {actionItems.filter(i => !i.completed).length} left
              </span>
            </div>
            <div className="space-y-2 max-h-[300px] sm:max-h-[400px] overflow-y-auto">
              {actionItems.length > 0 ? (
                actionItems.map((item) => (
                  <ActionItem
                    key={item.id}
                    item={item}
                    onToggle={toggleActionItem}
                  />
                ))
              ) : (
                <div className="text-center py-6 sm:py-8 text-gray-500">
                  <CheckCircle className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-2 sm:mb-3 text-gray-300" />
                  <p className="text-sm">All caught up!</p>
                  <p className="text-xs mt-1 hidden xs:block">No pending action items</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Railway Rake Utilization */}
        <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-3 sm:mb-4 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Train className="w-4 h-4 sm:w-5 sm:h-5 text-gray-700 flex-shrink-0" />
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 truncate">Railway Rake Utilization</h3>
            </div>
            <span className="text-xs sm:text-sm text-gray-500 bg-gray-100 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full flex-shrink-0">
              {vessels?.length ? vessels.length * 3 : 0} active
            </span>
          </div>
          <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              { route: 'Paradip-Jamshedpur', shortRoute: 'Paradip-JSR', from: 'PARADIP', to: 'JSR' },
              { route: 'Haldia-Bokaro', shortRoute: 'Haldia-BSL', from: 'HALDIA', to: 'BSL' },
              { route: 'Vizag-Rourkela', shortRoute: 'Vizag-RKL', from: 'VIZAG', to: 'RKL' },
              { route: 'Chennai-Bhilai', shortRoute: 'Chennai-BSP', from: 'CHENNAI', to: 'BSP' }
            ].map((r, idx) => {
              const relevantVessels = vessels?.filter(v =>
                v.dischargePort?.includes(r.from) || v.allowedPorts?.includes(r.from)
              ).length || 0;
              const rakes = Math.max(relevantVessels * 3, 6);
              const utilization = Math.min(relevantVessels * 15 + 60, 95);

              return (
                <div key={idx} className="p-3 sm:p-4 bg-gradient-to-br from-purple-50 to-indigo-50 rounded-lg sm:rounded-xl border border-purple-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs sm:text-sm font-medium text-gray-900 truncate">
                      <span className="hidden sm:inline">{r.route}</span>
                      <span className="sm:hidden">{r.shortRoute}</span>
                    </span>
                    <span className="text-base sm:text-lg font-bold text-purple-600 flex-shrink-0">{rakes}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-1.5 sm:h-2 mb-1.5 sm:mb-2">
                    <div
                      className="bg-purple-600 h-1.5 sm:h-2 rounded-full transition-all"
                      style={{ width: `${utilization}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-600">{utilization}% utilized</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PlannerDashboard;
