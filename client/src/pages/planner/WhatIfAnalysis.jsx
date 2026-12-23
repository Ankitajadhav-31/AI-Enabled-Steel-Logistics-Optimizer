/**
 * What-If Analysis - Enhanced Scenario Comparison Tool
 * Compare multiple scenarios with dynamic charts, real-time calculations, and comprehensive exports
 */
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GitCompare, Play, Save, TrendingUp, TrendingDown, Download, Trash2, RefreshCw,
  BarChart3, X, Plus, Copy, Settings, Zap, Target, DollarSign, Clock, Ship,
  Factory, Anchor, Train, AlertTriangle, CheckCircle, ChevronDown, ChevronUp,
  Layers, Eye, Edit, ArrowRight, Info, Package, Gauge, FileText
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, PieChart, Pie, Cell
} from 'recharts';
import { useOptimization } from '../../hooks/useOptimization';
import { useVessels } from '../../hooks/useVessels';
import { usePorts } from '../../hooks/usePorts';
import { usePlants } from '../../hooks/usePlants';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const CHART_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'];

const DEFAULT_PARAMETERS = {
  portCongestion: 50,
  fuelCostIndex: 100,
  demurrageRate: 5000,
  weatherDelay: 0,
  plantCapacity: 100,
  railAvailability: 100,
  vesselDelay: 0,
  qualityPremium: 0
};

const PARAMETER_CONFIG = [
  { key: 'portCongestion', label: 'Port Congestion', min: 0, max: 100, step: 5, unit: '%', icon: Anchor, color: 'blue', description: 'Level of port congestion affecting discharge rates' },
  { key: 'fuelCostIndex', label: 'Fuel Cost Index', min: 50, max: 200, step: 5, unit: '%', icon: Gauge, color: 'orange', description: 'Relative fuel cost compared to baseline' },
  { key: 'weatherDelay', label: 'Weather Delay', min: 0, max: 14, step: 1, unit: ' days', icon: Clock, color: 'purple', description: 'Expected weather-related delays' },
  { key: 'plantCapacity', label: 'Plant Capacity', min: 50, max: 120, step: 5, unit: '%', icon: Factory, color: 'green', description: 'Plant receiving capacity utilization' },
  { key: 'railAvailability', label: 'Rail Availability', min: 50, max: 100, step: 5, unit: '%', icon: Train, color: 'teal', description: 'Rake availability for transport' },
  { key: 'vesselDelay', label: 'Vessel Delay', min: 0, max: 10, step: 1, unit: ' days', icon: Ship, color: 'indigo', description: 'Expected vessel arrival delays' },
  { key: 'demurrageRate', label: 'Demurrage Rate', min: 3000, max: 10000, step: 500, unit: '/day', icon: DollarSign, color: 'red', description: 'Daily demurrage charge per vessel' },
  { key: 'qualityPremium', label: 'Quality Premium', min: -10, max: 20, step: 1, unit: '%', icon: Target, color: 'pink', description: 'Quality-based price adjustment' }
];

// ============ UTILITY FUNCTIONS ============
const formatCurrency = (value) => {
  if (!value) return '₹0';
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
  return `₹${value.toLocaleString()}`;
};

const formatNumber = (value, decimals = 0) => {
  if (value === undefined || value === null) return '0';
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: decimals });
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subValue, color = 'blue', trend }) => {
  const colorMap = {
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    green: 'bg-green-50 text-green-600 border-green-200',
    red: 'bg-red-50 text-red-600 border-red-200',
    purple: 'bg-purple-50 text-purple-600 border-purple-200',
    orange: 'bg-orange-50 text-orange-600 border-orange-200'
  };

  return (
    <div className={`bg-white rounded-2xl p-5 border ${colorMap[color]?.split(' ')[2] || 'border-gray-200'} shadow-sm`}>
      <div className="flex items-center justify-between mb-3">
        <div className={`p-3 rounded-xl ${colorMap[color]?.split(' ').slice(0, 2).join(' ') || 'bg-gray-100 text-gray-600'}`}>
          <Icon className="w-5 h-5" />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${
            trend >= 0 ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'
          }`}>
            {trend >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {Math.abs(trend).toFixed(1)}%
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
      {subValue && <p className="text-xs text-gray-400 mt-1">{subValue}</p>}
    </div>
  );
};

// ============ PARAMETER SLIDER ============
const ParameterSlider = ({ config, value, onChange, disabled }) => {
  const Icon = config.icon;
  const colorMap = {
    blue: 'accent-blue-600',
    green: 'accent-green-600',
    orange: 'accent-orange-600',
    purple: 'accent-purple-600',
    red: 'accent-red-600',
    teal: 'accent-teal-600',
    indigo: 'accent-indigo-600',
    pink: 'accent-pink-600'
  };

  return (
    <div className="p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Icon className={`w-4 h-4 text-${config.color}-500`} />
          <span className="text-sm font-medium text-gray-700">{config.label}</span>
        </div>
        <span className={`text-sm font-bold text-${config.color}-600`}>
          {config.key === 'demurrageRate' ? `₹${value}` : value}{config.unit}
        </span>
      </div>
      <input
        type="range"
        min={config.min}
        max={config.max}
        step={config.step}
        value={value}
        onChange={(e) => onChange(config.key, Number(e.target.value))}
        disabled={disabled}
        className={`w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer ${colorMap[config.color]} disabled:opacity-50`}
      />
      <div className="flex justify-between text-xs text-gray-400 mt-1">
        <span>{config.key === 'demurrageRate' ? `₹${config.min}` : config.min}{config.unit}</span>
        <span>{config.key === 'demurrageRate' ? `₹${config.max}` : config.max}{config.unit}</span>
      </div>
      <p className="text-xs text-gray-500 mt-2">{config.description}</p>
    </div>
  );
};


// ============ SCENARIO CARD ============
const ScenarioCard = ({ scenario, isActive, onSelect, onDelete, onDuplicate }) => {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div
      className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${
        isActive
          ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
          : 'border-gray-200 bg-white hover:border-blue-300'
      }`}
      onClick={() => onSelect(scenario)}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${isActive ? 'bg-blue-500' : 'bg-gray-300'}`} />
          <span className="font-semibold text-gray-900 truncate">{scenario.name}</span>
        </div>
        <div className="relative" ref={menuRef}>
          <button
            onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
            className="p-1 hover:bg-gray-100 rounded"
          >
            <ChevronDown className="w-4 h-4 text-gray-500" />
          </button>
          {showMenu && (
            <div className="absolute right-0 mt-1 w-36 bg-white rounded-lg border border-gray-200 shadow-lg z-10 py-1">
              <button
                onClick={(e) => { e.stopPropagation(); onDuplicate(scenario); setShowMenu(false); }}
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
              >
                <Copy className="w-4 h-4" /> Duplicate
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(scenario); setShowMenu(false); }}
                className="w-full px-3 py-2 text-left text-sm hover:bg-red-50 text-red-600 flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="text-xs text-gray-500 mb-2">
        {scenario.timestamp ? new Date(scenario.timestamp).toLocaleString() : 'Not saved'}
      </div>
      {scenario.results && (
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="bg-white/50 rounded p-2">
            <p className="text-gray-500">Cost</p>
            <p className="font-semibold text-gray-900">{formatCurrency(scenario.results.totalCost)}</p>
          </div>
          <div className="bg-white/50 rounded p-2">
            <p className="text-gray-500">Days</p>
            <p className="font-semibold text-gray-900">{scenario.results.deliveryDays || 0}</p>
          </div>
        </div>
      )}
    </div>
  );
};

// ============ COMPARISON TABLE ============
const ComparisonTable = ({ scenarios, baseScenario }) => {
  const metrics = [
    { key: 'totalCost', label: 'Total Cost', format: formatCurrency, better: 'lower' },
    { key: 'demurrageCost', label: 'Demurrage Cost', format: formatCurrency, better: 'lower' },
    { key: 'railFreight', label: 'Rail Freight', format: formatCurrency, better: 'lower' },
    { key: 'portCharges', label: 'Port Charges', format: formatCurrency, better: 'lower' },
    { key: 'deliveryDays', label: 'Delivery Days', format: (v) => `${v} days`, better: 'lower' },
    { key: 'utilizationPct', label: 'Utilization', format: (v) => `${v}%`, better: 'higher' },
    { key: 'totalCargo', label: 'Total Cargo', format: (v) => `${formatNumber(v)} MT`, better: 'higher' }
  ];

  const baseResults = baseScenario?.results || {};

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left font-semibold text-gray-700">Metric</th>
            {scenarios.map((s, idx) => (
              <th key={idx} className="px-4 py-3 text-right font-semibold text-gray-700">
                <div className="flex items-center justify-end gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                  {s.name}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {metrics.map(metric => (
            <tr key={metric.key} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-medium text-gray-900">{metric.label}</td>
              {scenarios.map((s, idx) => {
                const value = s.results?.[metric.key] || 0;
                const baseValue = baseResults[metric.key] || 0;
                const diff = value - baseValue;
                const isBase = idx === 0;
                const isBetter = metric.better === 'lower' ? diff < 0 : diff > 0;

                return (
                  <td key={idx} className="px-4 py-3 text-right">
                    <div className="font-medium text-gray-900">{metric.format(value)}</div>
                    {!isBase && baseValue > 0 && (
                      <div className={`text-xs ${isBetter ? 'text-green-600' : 'text-red-600'}`}>
                        {diff > 0 ? '+' : ''}{metric.format(diff)}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ============ MAIN COMPONENT ============
const WhatIfAnalysis = () => {
  const navigate = useNavigate();
  
  // State
  const [scenarios, setScenarios] = useState([
    { id: 'base', name: 'Base Scenario', parameters: { ...DEFAULT_PARAMETERS }, results: null, timestamp: null }
  ]);
  const [activeScenarioId, setActiveScenarioId] = useState('base');
  const [loading, setLoading] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [activeTab, setActiveTab] = useState('parameters');
  const exportMenuRef = useRef(null);

  // Hooks
  const { runWhatIfAnalysis } = useOptimization();
  const { vessels } = useVessels();
  const { ports } = usePorts();
  const { plants } = usePlants();

  // Close export menu on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) setShowExportMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Note: Scenarios start with only Base Scenario
  // Users can add new scenarios manually using "Add Scenario" button
  // Saved scenarios can be loaded from localStorage if needed in future

  // Get active scenario
  const activeScenario = useMemo(() => 
    scenarios.find(s => s.id === activeScenarioId) || scenarios[0],
    [scenarios, activeScenarioId]
  );

  // Calculate dynamic results based on parameters and real data
  const calculateResults = useCallback((params) => {
    // Ensure params has all required values with defaults
    const safeParams = {
      portCongestion: params?.portCongestion ?? DEFAULT_PARAMETERS.portCongestion,
      fuelCostIndex: params?.fuelCostIndex ?? DEFAULT_PARAMETERS.fuelCostIndex,
      demurrageRate: params?.demurrageRate ?? DEFAULT_PARAMETERS.demurrageRate,
      weatherDelay: params?.weatherDelay ?? DEFAULT_PARAMETERS.weatherDelay,
      plantCapacity: params?.plantCapacity ?? DEFAULT_PARAMETERS.plantCapacity,
      railAvailability: params?.railAvailability ?? DEFAULT_PARAMETERS.railAvailability,
      vesselDelay: params?.vesselDelay ?? DEFAULT_PARAMETERS.vesselDelay,
      qualityPremium: params?.qualityPremium ?? DEFAULT_PARAMETERS.qualityPremium
    };

    // Base values from real data or defaults
    const activeVessels = vessels?.filter(v => ['in-transit', 'arrived', 'scheduled'].includes(v.status)) || [];
    const totalCargoBase = activeVessels.reduce((sum, v) => sum + (v.cargo?.quantity || v.cargoQuantity || 50000), 0) || 200000;
    
    const baseCost = 15000000;
    const baseDemurrage = 2000000;
    const baseRailFreight = 4000000;
    const basePortCharges = 3000000;

    // Calculate multipliers
    const congestionMultiplier = 1 + ((safeParams.portCongestion - 50) / 100) * 0.5;
    const fuelMultiplier = safeParams.fuelCostIndex / 100;
    const weatherMultiplier = 1 + (safeParams.weatherDelay * 0.03);
    const capacityMultiplier = safeParams.plantCapacity / 100;
    const railMultiplier = 2 - (safeParams.railAvailability / 100);
    const vesselDelayMultiplier = 1 + (safeParams.vesselDelay * 0.02);
    const demurrageMultiplier = safeParams.demurrageRate / 5000;
    const qualityMultiplier = 1 + (safeParams.qualityPremium / 100);

    // Calculate costs
    const demurrageCost = Math.round(baseDemurrage * congestionMultiplier * demurrageMultiplier * (1 + safeParams.weatherDelay * 0.15) * vesselDelayMultiplier);
    const railFreight = Math.round(baseRailFreight * fuelMultiplier * railMultiplier);
    const portCharges = Math.round(basePortCharges * congestionMultiplier);
    const totalCost = Math.round((baseCost + demurrageCost + railFreight + portCharges) * weatherMultiplier * qualityMultiplier);

    // Calculate operational metrics
    const deliveryDays = Math.round(14 + safeParams.weatherDelay + safeParams.vesselDelay + (safeParams.portCongestion - 50) / 15);
    const utilizationPct = Math.round(Math.min(100, Math.max(50, 90 * capacityMultiplier - safeParams.portCongestion / 8 + safeParams.railAvailability / 10)));
    const totalCargo = Math.round(totalCargoBase * capacityMultiplier * (safeParams.railAvailability / 100));

    return {
      totalCost,
      demurrageCost,
      railFreight,
      portCharges,
      deliveryDays,
      utilizationPct,
      totalCargo,
      costPerMT: totalCargo > 0 ? Math.round(totalCost / totalCargo) : 0,
      efficiency: Math.round((utilizationPct / deliveryDays) * 10)
    };
  }, [vessels]);

  // Run analysis for all scenarios - API only
  const handleRunAnalysis = async () => {
    setLoading(true);
    try {
      const apiScenarios = scenarios.map(s => ({ 
        name: s.name, 
        options: s.parameters || DEFAULT_PARAMETERS 
      }));
      
      const apiResults = await runWhatIfAnalysis(apiScenarios);
      
      if (apiResults && apiResults.length > 0) {
        setScenarios(prev => prev.map((s, idx) => ({
          ...s,
          results: apiResults[idx] || null
        })));
        toast.success('What-if analysis completed');
      } else {
        toast.error('No results returned from optimization service');
      }
    } catch (error) {
      console.error('Analysis error:', error);
      toast.error('Optimization service unavailable. Please ensure the service is running.');
    } finally {
      setLoading(false);
    }
  };

  // Update parameter
  const handleParameterChange = (key, value) => {
    setScenarios(prev => prev.map(s =>
      s.id === activeScenarioId
        ? { ...s, parameters: { ...s.parameters, [key]: value }, results: null }
        : s
    ));
  };

  // Add new scenario
  const handleAddScenario = () => {
    const newId = `scenario-${Date.now()}`;
    const newScenario = {
      id: newId,
      name: `Scenario ${scenarios.length}`,
      parameters: { ...DEFAULT_PARAMETERS },
      results: null,
      timestamp: null
    };
    setScenarios(prev => [...prev, newScenario]);
    setActiveScenarioId(newId);
    toast.success('New scenario created');
  };

  // Duplicate scenario
  const handleDuplicateScenario = (scenario) => {
    const newId = `scenario-${Date.now()}`;
    const newScenario = {
      ...scenario,
      id: newId,
      name: `${scenario.name} (Copy)`,
      timestamp: null
    };
    setScenarios(prev => [...prev, newScenario]);
    setActiveScenarioId(newId);
    toast.success('Scenario duplicated');
  };

  // Delete scenario
  const handleDeleteScenario = (scenario) => {
    if (scenario.id === 'base') {
      toast.error('Cannot delete base scenario');
      return;
    }
    setScenarios(prev => prev.filter(s => s.id !== scenario.id));
    if (activeScenarioId === scenario.id) {
      setActiveScenarioId('base');
    }
    toast.success('Scenario deleted');
  };

  // Save scenarios
  const handleSaveScenarios = () => {
    const toSave = scenarios.filter(s => s.id !== 'base').map(s => ({
      ...s,
      timestamp: s.timestamp || new Date().toISOString()
    }));
    localStorage.setItem('whatIfScenarios', JSON.stringify(toSave));
    setScenarios(prev => prev.map(s => 
      s.id !== 'base' ? { ...s, timestamp: s.timestamp || new Date().toISOString() } : s
    ));
    toast.success('Scenarios saved');
  };

  // Rename scenario
  const handleRenameScenario = (newName) => {
    if (!newName.trim()) return;
    setScenarios(prev => prev.map(s =>
      s.id === activeScenarioId ? { ...s, name: newName } : s
    ));
  };


  // Export functions
  const handleExportCSV = () => {
    const scenariosWithResults = scenarios.filter(s => s.results);
    if (scenariosWithResults.length === 0) {
      toast.error('Run analysis first');
      return;
    }

    let csv = 'What-If Analysis Export\n';
    csv += `Generated: ${new Date().toLocaleString()}\n\n`;
    csv += 'SCENARIOS COMPARISON\n';
    csv += 'Metric,' + scenariosWithResults.map(s => s.name).join(',') + '\n';
    
    const metrics = ['totalCost', 'demurrageCost', 'railFreight', 'portCharges', 'deliveryDays', 'utilizationPct', 'totalCargo'];
    metrics.forEach(m => {
      csv += `${m},` + scenariosWithResults.map(s => s.results?.[m] || 0).join(',') + '\n';
    });

    csv += '\nPARAMETERS\n';
    csv += 'Parameter,' + scenariosWithResults.map(s => s.name).join(',') + '\n';
    Object.keys(DEFAULT_PARAMETERS).forEach(p => {
      csv += `${p},` + scenariosWithResults.map(s => s.parameters?.[p] ?? DEFAULT_PARAMETERS[p]).join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `what-if-analysis-${Date.now()}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Exported as CSV');
    setShowExportMenu(false);
  };

  const handleExportJSON = () => {
    const data = {
      exportDate: new Date().toISOString(),
      scenarios: scenarios.map(s => ({
        name: s.name,
        parameters: s.parameters,
        results: s.results
      }))
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `what-if-analysis-${Date.now()}.json`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Exported as JSON');
    setShowExportMenu(false);
  };

  const handleExportPDF = () => {
    const scenariosWithResults = scenarios.filter(s => s.results);
    if (scenariosWithResults.length === 0) {
      toast.error('Run analysis first');
      return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>What-If Analysis Report</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; margin: 20px; color: #1f2937; }
          .header { background: linear-gradient(135deg, #6366F1, #8B5CF6); color: white; padding: 30px; border-radius: 12px; margin-bottom: 24px; }
          .header h1 { margin: 0; font-size: 28px; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th, td { padding: 12px; text-align: left; border-bottom: 1px solid #e5e7eb; }
          th { background: #f3f4f6; font-weight: 600; }
          .section { margin: 24px 0; }
          .section-title { font-size: 18px; font-weight: 600; margin-bottom: 12px; }
          .metric-card { display: inline-block; padding: 16px; margin: 8px; background: #f9fafb; border-radius: 8px; min-width: 150px; }
          @media print { body { -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>📊 What-If Analysis Report</h1>
          <p>Generated: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="section">
          <div class="section-title">Scenarios Compared: ${scenariosWithResults.length}</div>
          ${scenariosWithResults.map(s => `
            <div class="metric-card">
              <strong>${s.name}</strong><br>
              Cost: ${formatCurrency(s.results?.totalCost)}<br>
              Days: ${s.results?.deliveryDays || 0}
            </div>
          `).join('')}
        </div>

        <div class="section">
          <div class="section-title">Results Comparison</div>
          <table>
            <tr><th>Metric</th>${scenariosWithResults.map(s => `<th>${s.name}</th>`).join('')}</tr>
            <tr><td>Total Cost</td>${scenariosWithResults.map(s => `<td>${formatCurrency(s.results?.totalCost)}</td>`).join('')}</tr>
            <tr><td>Demurrage</td>${scenariosWithResults.map(s => `<td>${formatCurrency(s.results?.demurrageCost)}</td>`).join('')}</tr>
            <tr><td>Rail Freight</td>${scenariosWithResults.map(s => `<td>${formatCurrency(s.results?.railFreight)}</td>`).join('')}</tr>
            <tr><td>Delivery Days</td>${scenariosWithResults.map(s => `<td>${s.results?.deliveryDays} days</td>`).join('')}</tr>
            <tr><td>Utilization</td>${scenariosWithResults.map(s => `<td>${s.results?.utilizationPct}%</td>`).join('')}</tr>
          </table>
        </div>

        <div class="section">
          <div class="section-title">Parameters Used</div>
          <table>
            <tr><th>Parameter</th>${scenariosWithResults.map(s => `<th>${s.name}</th>`).join('')}</tr>
            ${PARAMETER_CONFIG.map(p => `
              <tr>
                <td>${p.label}</td>
                ${scenariosWithResults.map(s => `<td>${s.parameters?.[p.key] ?? DEFAULT_PARAMETERS[p.key]}${p.unit}</td>`).join('')}
              </tr>
            `).join('')}
          </table>
        </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.onload = () => printWindow.print();
    toast.success('PDF report generated');
    setShowExportMenu(false);
  };

  // Chart data
  const chartData = useMemo(() => {
    const scenariosWithResults = scenarios.filter(s => s.results);
    if (scenariosWithResults.length === 0) return { bar: [], radar: [], pie: [] };

    const barData = [
      { name: 'Total Cost', ...Object.fromEntries(scenariosWithResults.map(s => [s.name, (s.results?.totalCost || 0) / 100000])) },
      { name: 'Demurrage', ...Object.fromEntries(scenariosWithResults.map(s => [s.name, (s.results?.demurrageCost || 0) / 100000])) },
      { name: 'Rail Freight', ...Object.fromEntries(scenariosWithResults.map(s => [s.name, (s.results?.railFreight || 0) / 100000])) },
      { name: 'Port Charges', ...Object.fromEntries(scenariosWithResults.map(s => [s.name, (s.results?.portCharges || 0) / 100000])) }
    ];

    const radarData = PARAMETER_CONFIG.slice(0, 6).map(p => ({
      parameter: p.label,
      ...Object.fromEntries(scenariosWithResults.map(s => {
        const paramValue = s.parameters?.[p.key] ?? DEFAULT_PARAMETERS[p.key];
        return [s.name, ((paramValue - p.min) / (p.max - p.min)) * 100];
      }))
    }));

    const baseResults = scenariosWithResults[0]?.results;
    const pieData = baseResults ? [
      { name: 'Demurrage', value: baseResults.demurrageCost, color: '#EF4444' },
      { name: 'Rail Freight', value: baseResults.railFreight, color: '#F59E0B' },
      { name: 'Port Charges', value: baseResults.portCharges, color: '#3B82F6' },
      { name: 'Other', value: Math.max(0, baseResults.totalCost - baseResults.demurrageCost - baseResults.railFreight - baseResults.portCharges), color: '#8B5CF6' }
    ].filter(d => d.value > 0) : [];

    return { bar: barData, radar: radarData, pie: pieData, scenarios: scenariosWithResults };
  }, [scenarios]);

  // Impact summary
  const impactSummary = useMemo(() => {
    if (scenarios.length < 2 || !scenarios[0].results || !scenarios[1]?.results) return null;
    
    const base = scenarios[0].results;
    const compare = scenarios[1].results;
    
    return {
      costDiff: compare.totalCost - base.totalCost,
      costPct: base.totalCost > 0 ? ((compare.totalCost - base.totalCost) / base.totalCost) * 100 : 0,
      daysDiff: compare.deliveryDays - base.deliveryDays,
      utilizationDiff: compare.utilizationPct - base.utilizationPct
    };
  }, [scenarios]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-indigo-50/30">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl shadow-lg shadow-indigo-500/25">
                <GitCompare className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">What-If Analysis</h1>
                <p className="text-sm text-gray-500">Compare scenarios and analyze cost impacts</p>
              </div>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={handleAddScenario}
                className="px-4 py-2.5 border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Scenario
              </button>
              <button
                onClick={handleSaveScenarios}
                className="px-4 py-2.5 border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                Save All
              </button>
              <div className="relative" ref={exportMenuRef}>
                <button
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="px-4 py-2.5 border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Export
                  <ChevronDown className={`w-4 h-4 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} />
                </button>
                {showExportMenu && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl border border-gray-200 shadow-xl z-20 py-2">
                    <button onClick={handleExportPDF} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-red-500" /> PDF Report
                    </button>
                    <button onClick={handleExportCSV} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-green-500" /> CSV Data
                    </button>
                    <button onClick={handleExportJSON} className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-blue-500" /> JSON Export
                    </button>
                  </div>
                )}
              </div>
              <button
                onClick={handleRunAnalysis}
                disabled={loading}
                className="px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 flex items-center gap-2 font-medium shadow-lg shadow-indigo-500/25 disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5" />}
                Run Analysis
              </button>
            </div>
          </div>
        </div>
      </div>


      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Scenarios & Parameters Section - Full Width */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Scenarios List */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-600" />
                Scenarios ({scenarios.length})
              </h3>
              <button
                onClick={handleAddScenario}
                className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                title="Add Scenario"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {scenarios.map(s => (
                <ScenarioCard
                  key={s.id}
                  scenario={s}
                  isActive={s.id === activeScenarioId}
                  onSelect={(sc) => setActiveScenarioId(sc.id)}
                  onDelete={handleDeleteScenario}
                  onDuplicate={handleDuplicateScenario}
                />
              ))}
            </div>
            {/* Active Scenario Name */}
            <div className="mt-4 pt-4 border-t border-gray-200">
              <label className="block text-sm font-medium text-gray-700 mb-2">Active Scenario Name</label>
              <input
                type="text"
                value={activeScenario?.name || ''}
                onChange={(e) => handleRenameScenario(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Enter scenario name"
              />
            </div>
          </div>

          {/* Parameters - Takes 2 columns */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-indigo-600" />
              Scenario Parameters
              <span className="ml-auto text-sm font-normal text-gray-500">
                Adjust values for: <span className="font-medium text-indigo-600">{activeScenario?.name || 'Base Scenario'}</span>
              </span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {PARAMETER_CONFIG.map(config => (
                <ParameterSlider
                  key={config.key}
                  config={config}
                  value={activeScenario?.parameters?.[config.key] ?? DEFAULT_PARAMETERS[config.key]}
                  onChange={handleParameterChange}
                  disabled={loading}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Results Section */}
        <div className="space-y-6">
            {/* Impact Summary Cards */}
            {impactSummary && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard
                  icon={DollarSign}
                  label="Cost Impact"
                  value={`${impactSummary.costDiff >= 0 ? '+' : ''}${formatCurrency(impactSummary.costDiff)}`}
                  color={impactSummary.costDiff <= 0 ? 'green' : 'red'}
                  trend={impactSummary.costPct}
                />
                <StatCard
                  icon={Clock}
                  label="Delivery Change"
                  value={`${impactSummary.daysDiff >= 0 ? '+' : ''}${impactSummary.daysDiff} days`}
                  color={impactSummary.daysDiff <= 0 ? 'green' : 'orange'}
                />
                <StatCard
                  icon={Gauge}
                  label="Utilization Change"
                  value={`${impactSummary.utilizationDiff >= 0 ? '+' : ''}${impactSummary.utilizationDiff}%`}
                  color={impactSummary.utilizationDiff >= 0 ? 'green' : 'red'}
                />
                <StatCard
                  icon={Target}
                  label="Scenarios"
                  value={scenarios.filter(s => s.results).length}
                  subValue="with results"
                  color="purple"
                />
              </div>
            )}

            {/* Tabs */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="border-b border-gray-200">
                <div className="flex">
                  {[
                    { id: 'charts', label: 'Charts', icon: BarChart3 },
                    { id: 'comparison', label: 'Comparison', icon: GitCompare },
                    { id: 'parameters', label: 'Parameter View', icon: Settings }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-colors ${
                        activeTab === tab.id
                          ? 'border-b-2 border-indigo-600 text-indigo-600 bg-indigo-50/50'
                          : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <tab.icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-6">
                {/* Charts Tab */}
                {activeTab === 'charts' && (
                  <div className="space-y-6">
                    {chartData.bar.length > 0 ? (
                      <>
                        {/* Cost Comparison Bar Chart */}
                        <div>
                          <h4 className="font-semibold text-gray-900 mb-4">Cost Comparison (₹ Lakhs)</h4>
                          <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={chartData.bar}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                              <YAxis tick={{ fontSize: 12 }} />
                              <Tooltip formatter={(value) => `₹${value.toFixed(2)}L`} />
                              <Legend />
                              {chartData.scenarios.map((s, idx) => (
                                <Bar key={s.id} dataKey={s.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} radius={[4, 4, 0, 0]} />
                              ))}
                            </BarChart>
                          </ResponsiveContainer>
                        </div>

                        {/* Cost Breakdown Pie */}
                        {chartData.pie.length > 0 && (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div>
                              <h4 className="font-semibold text-gray-900 mb-4">Base Scenario Cost Breakdown</h4>
                              <ResponsiveContainer width="100%" height={250}>
                                <PieChart>
                                  <Pie data={chartData.pie} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={2} dataKey="value">
                                    {chartData.pie.map((entry, index) => (
                                      <Cell key={index} fill={entry.color} />
                                    ))}
                                  </Pie>
                                  <Tooltip formatter={(value) => formatCurrency(value)} />
                                </PieChart>
                              </ResponsiveContainer>
                              <div className="flex flex-wrap justify-center gap-3 mt-2">
                                {chartData.pie.map((item, idx) => (
                                  <div key={idx} className="flex items-center gap-1 text-xs">
                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                                    <span>{item.name}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Radar Chart */}
                            <div>
                              <h4 className="font-semibold text-gray-900 mb-4">Parameter Comparison</h4>
                              <ResponsiveContainer width="100%" height={250}>
                                <RadarChart data={chartData.radar}>
                                  <PolarGrid stroke="#e5e7eb" />
                                  <PolarAngleAxis dataKey="parameter" tick={{ fontSize: 10 }} />
                                  <PolarRadiusAxis tick={{ fontSize: 10 }} />
                                  {chartData.scenarios.map((s, idx) => (
                                    <Radar key={s.id} name={s.name} dataKey={s.name} stroke={CHART_COLORS[idx % CHART_COLORS.length]} fill={CHART_COLORS[idx % CHART_COLORS.length]} fillOpacity={0.3} />
                                  ))}
                                  <Legend />
                                </RadarChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="h-64 flex items-center justify-center text-gray-400">
                        <div className="text-center">
                          <Play className="w-16 h-16 mx-auto mb-4 opacity-30" />
                          <p className="text-lg">Click "Run Analysis" to see comparison charts</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Comparison Tab */}
                {activeTab === 'comparison' && (
                  <div>
                    {scenarios.some(s => s.results) ? (
                      <ComparisonTable scenarios={scenarios.filter(s => s.results)} baseScenario={scenarios[0]} />
                    ) : (
                      <div className="h-64 flex items-center justify-center text-gray-400">
                        <div className="text-center">
                          <GitCompare className="w-16 h-16 mx-auto mb-4 opacity-30" />
                          <p className="text-lg">Run analysis to see detailed comparison</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Parameters Tab */}
                {activeTab === 'parameters' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left font-semibold text-gray-700">Parameter</th>
                          {scenarios.map((s, idx) => (
                            <th key={idx} className="px-4 py-3 text-center font-semibold text-gray-700">
                              <div className="flex items-center justify-center gap-2">
                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                                {s.name}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {PARAMETER_CONFIG.map(config => {
                          const Icon = config.icon;
                          return (
                            <tr key={config.key} className="hover:bg-gray-50">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <Icon className={`w-4 h-4 text-${config.color}-500`} />
                                  <span className="font-medium text-gray-900">{config.label}</span>
                                </div>
                              </td>
                              {scenarios.map((s, idx) => {
                                const paramValue = s.parameters?.[config.key] ?? DEFAULT_PARAMETERS[config.key];
                                return (
                                  <td key={idx} className="px-4 py-3 text-center font-medium text-gray-700">
                                    {config.key === 'demurrageRate' ? `₹${paramValue}` : paramValue}{config.unit}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

          {/* Info Box */}
          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-2xl p-5">
            <div className="flex items-start gap-4">
              <div className="p-2 bg-indigo-100 rounded-xl">
                <Info className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <h4 className="font-semibold text-indigo-900 mb-1">How What-If Analysis Works</h4>
                <p className="text-sm text-indigo-700">
                  Adjust parameters like port congestion, fuel costs, and weather delays to see how they impact total logistics costs. 
                  Create multiple scenarios to compare different conditions and find the optimal strategy. 
                  Results are calculated using your actual vessel and plant data for accurate projections.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatIfAnalysis;
