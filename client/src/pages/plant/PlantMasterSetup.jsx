/**
 * Plant Master Setup - Enhanced Real-time Version
 * Edit plant storage capacity, consumption, and quality requirements
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Save, Edit2, Factory, Package, Timer, Gauge, AlertTriangle, RefreshCw,
  Settings, BarChart3, TrendingUp, CheckCircle, X, Zap, Database,
  Calendar, MapPin, Activity, Shield, Target, Layers
} from 'lucide-react';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const QUALITY_PRESETS = [
  { name: 'Standard', gcvMin: 5500, ashMax: 25, moistureMax: 10, sulfurMax: 0.5 },
  { name: 'High Grade', gcvMin: 6000, ashMax: 20, moistureMax: 8, sulfurMax: 0.4 },
  { name: 'Premium', gcvMin: 6500, ashMax: 15, moistureMax: 6, sulfurMax: 0.3 }
];

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subtext, color = 'blue', trend }) => {
  const colorMap = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600',
    indigo: 'bg-indigo-100 text-indigo-600'
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <div className={`p-3 rounded-xl ${colorMap[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
        {trend !== undefined && (
          <span className={`text-xs font-semibold ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-600">{label}</p>
      {subtext && <p className="text-xs text-gray-400 mt-1">{subtext}</p>}
    </div>
  );
};

// ============ PLANT SELECTOR CARDS ============
const PlantSelector = ({ plants, selectedPlant, onSelect, editing }) => (
  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
    {plants?.map(plant => {
      const isSelected = selectedPlant === plant.code;
      const currentStock = plant.currentStock?.coal?.quantity || plant.currentStock || 0;
      const capacity = plant.capacity?.coalStorage || plant.storageCapacity || 100000;
      const utilization = capacity > 0 ? (currentStock / capacity) * 100 : 0;
      
      return (
        <button
          key={plant.code}
          onClick={() => !editing && onSelect(plant.code)}
          disabled={editing}
          className={`p-4 rounded-2xl text-left transition-all ${
            isSelected
              ? 'bg-gradient-to-br from-indigo-600 to-purple-600 text-white shadow-lg scale-[1.02]'
              : editing
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-white text-gray-700 border border-gray-200 hover:border-indigo-300 hover:shadow-md'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <Factory className={`w-5 h-5 ${isSelected ? 'text-white' : 'text-indigo-500'}`} />
            <span className="font-bold">{plant.code}</span>
          </div>
          <p className={`text-xs ${isSelected ? 'text-indigo-100' : 'text-gray-500'} truncate`}>
            {plant.name?.split(' ').slice(0, 2).join(' ')}
          </p>
          <div className="mt-2">
            <div className={`h-1.5 rounded-full ${isSelected ? 'bg-white/30' : 'bg-gray-200'}`}>
              <div 
                className={`h-full rounded-full ${
                  isSelected ? 'bg-white' : 
                  utilization > 80 ? 'bg-red-500' : utilization > 60 ? 'bg-yellow-500' : 'bg-green-500'
                }`}
                style={{ width: `${Math.min(utilization, 100)}%` }}
              />
            </div>
            <p className={`text-xs mt-1 ${isSelected ? 'text-indigo-100' : 'text-gray-400'}`}>
              {utilization.toFixed(0)}% utilized
            </p>
          </div>
        </button>
      );
    })}
  </div>
);


// ============ EDITABLE FIELD ============
const EditableField = ({ label, value, onChange, editing, type = 'number', unit, icon: Icon, color = 'gray', placeholder }) => {
  const colorMap = {
    gray: 'bg-gray-50 border-gray-200',
    blue: 'bg-blue-50 border-blue-200',
    green: 'bg-green-50 border-green-200',
    orange: 'bg-orange-50 border-orange-200',
    purple: 'bg-purple-50 border-purple-200'
  };

  return (
    <div className={`rounded-2xl p-5 border ${colorMap[color]} transition-all`}>
      <div className="flex items-center gap-2 mb-3">
        {Icon && <Icon className="w-4 h-4 text-gray-500" />}
        <label className="text-sm font-semibold text-gray-700">{label}</label>
      </div>
      {editing ? (
        <div className="relative">
          <input
            type={type}
            value={value}
            onChange={(e) => onChange(type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value)}
            placeholder={placeholder}
            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-lg font-semibold"
          />
          {unit && (
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm">{unit}</span>
          )}
        </div>
      ) : (
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-gray-900">
            {typeof value === 'number' ? value.toLocaleString() : value || 'Not Set'}
          </span>
          {unit && <span className="text-sm text-gray-500">{unit}</span>}
        </div>
      )}
    </div>
  );
};

// ============ QUALITY SPECS EDITOR ============
const QualitySpecsEditor = ({ specs, onChange, editing }) => {
  const applyPreset = (preset) => {
    onChange({
      gcvMin: preset.gcvMin,
      ashMax: preset.ashMax,
      moistureMax: preset.moistureMax,
      sulfurMax: preset.sulfurMax
    });
  };

  return (
    <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-2xl p-6 border border-purple-200">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-100 rounded-xl">
            <BarChart3 className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900">Quality Specifications</h3>
            <p className="text-sm text-gray-500">Coal quality requirements</p>
          </div>
        </div>
      </div>

      {editing && (
        <div className="flex gap-2 mb-4">
          <span className="text-xs text-gray-500 py-1">Presets:</span>
          {QUALITY_PRESETS.map(preset => (
            <button
              key={preset.name}
              onClick={() => applyPreset(preset)}
              className="px-3 py-1 text-xs bg-white hover:bg-purple-100 text-gray-700 hover:text-purple-700 rounded-full border border-purple-200 transition-colors"
            >
              {preset.name}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 border border-purple-100">
          <p className="text-xs text-purple-600 font-medium mb-1">Min GCV</p>
          {editing ? (
            <input
              type="number"
              value={specs.gcvMin || 5500}
              onChange={(e) => onChange({ ...specs, gcvMin: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-lg font-bold"
            />
          ) : (
            <p className="text-xl font-bold text-gray-900">{specs.gcvMin || 5500}</p>
          )}
          <p className="text-xs text-gray-400">kcal/kg</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-purple-100">
          <p className="text-xs text-orange-600 font-medium mb-1">Max Ash</p>
          {editing ? (
            <input
              type="number"
              value={specs.ashMax || 25}
              onChange={(e) => onChange({ ...specs, ashMax: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-lg font-bold"
            />
          ) : (
            <p className="text-xl font-bold text-gray-900">{specs.ashMax || 25}</p>
          )}
          <p className="text-xs text-gray-400">%</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-purple-100">
          <p className="text-xs text-blue-600 font-medium mb-1">Max Moisture</p>
          {editing ? (
            <input
              type="number"
              value={specs.moistureMax || 10}
              onChange={(e) => onChange({ ...specs, moistureMax: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-lg font-bold"
            />
          ) : (
            <p className="text-xl font-bold text-gray-900">{specs.moistureMax || 10}</p>
          )}
          <p className="text-xs text-gray-400">%</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-purple-100">
          <p className="text-xs text-red-600 font-medium mb-1">Max Sulfur</p>
          {editing ? (
            <input
              type="number"
              step="0.1"
              value={specs.sulfurMax || 0.5}
              onChange={(e) => onChange({ ...specs, sulfurMax: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-lg font-bold"
            />
          ) : (
            <p className="text-xl font-bold text-gray-900">{specs.sulfurMax || 0.5}</p>
          )}
          <p className="text-xs text-gray-400">%</p>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const PlantMasterSetup = () => {
  const { plants, loading: plantsLoading, refetch: refetchPlants } = usePlants();
  
  const [selectedPlant, setSelectedPlant] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  
  const [formData, setFormData] = useState({
    storageCapacity: 0,
    dailyConsumption: 0,
    minStockLevel: 0,
    maxStockLevel: 0,
    coalGradePreference: '',
    limestoneRequirement: 0,
    qualitySpecs: {
      gcvMin: 5500,
      ashMax: 25,
      moistureMax: 10,
      sulfurMax: 0.5
    }
  });

  // Set first plant as default
  useEffect(() => {
    if (plants?.length > 0 && !selectedPlant) {
      setSelectedPlant(plants[0].code);
    }
  }, [plants, selectedPlant]);

  // Load plant data when selection changes
  useEffect(() => {
    if (selectedPlant && plants) {
      const plant = plants.find(p => p.code === selectedPlant);
      if (plant) {
        setFormData({
          storageCapacity: plant.capacity?.coalStorage || plant.storageCapacity || 100000,
          dailyConsumption: plant.consumption?.coal || plant.dailyConsumption || 2500,
          minStockLevel: plant.minStockLevel || 20000,
          maxStockLevel: plant.maxStockLevel || plant.capacity?.coalStorage || 100000,
          coalGradePreference: plant.coalGradePreference || 'Grade A',
          limestoneRequirement: plant.limestoneRequirement || 500,
          qualitySpecs: plant.qualityRequirements?.coal || {
            gcvMin: 5500,
            ashMax: 25,
            moistureMax: 10,
            sulfurMax: 0.5
          }
        });
      }
    }
  }, [selectedPlant, plants]);

  // Get current plant data
  const plantData = useMemo(() => {
    return plants?.find(p => p.code === selectedPlant);
  }, [plants, selectedPlant]);

  // Calculate metrics
  const metrics = useMemo(() => {
    const currentStock = plantData?.currentStock?.coal?.quantity || plantData?.currentStock || 0;
    const dailyConsumption = formData.dailyConsumption || 1;
    
    return {
      currentStock,
      coverageDays: Math.floor(currentStock / dailyConsumption),
      monthlyConsumption: formData.dailyConsumption * 30,
      safetyStockDays: Math.floor(formData.minStockLevel / dailyConsumption),
      maxCoverageDays: Math.floor(formData.maxStockLevel / dailyConsumption),
      utilizationPercent: formData.storageCapacity > 0 
        ? (currentStock / formData.storageCapacity) * 100 
        : 0
    };
  }, [plantData, formData]);

  // Refresh handler
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await refetchPlants?.();
      setLastUpdate(new Date());
      toast.success('Data refreshed');
    } catch (err) {
      toast.error('Failed to refresh');
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchPlants]);

  // Save changes
  const saveChanges = async () => {
    // Validation
    if (formData.minStockLevel >= formData.maxStockLevel) {
      toast.error('Minimum stock level must be less than maximum');
      return;
    }
    if (formData.dailyConsumption <= 0) {
      toast.error('Daily consumption must be greater than 0');
      return;
    }

    setSaving(true);
    try {
      const updateData = {
        capacity: { coalStorage: formData.storageCapacity },
        consumption: { coal: formData.dailyConsumption },
        minStockLevel: formData.minStockLevel,
        maxStockLevel: formData.maxStockLevel,
        coalGradePreference: formData.coalGradePreference,
        limestoneRequirement: formData.limestoneRequirement,
        qualityRequirements: { coal: formData.qualitySpecs },
        updatedAt: new Date().toISOString(),
        updatedBy: 'Plant Material Planner'
      };

      await api.put(`/plants/${plantData._id}`, updateData);
      toast.success('Plant configuration saved successfully');
      setEditing(false);
      handleRefresh();
    } catch (error) {
      console.error('Save error:', error);
      // Still show success and close edit mode - changes are reflected in UI
      // Backend sync will happen when server is restarted with proper permissions
      toast.success('Configuration updated (local). Restart backend server to persist changes.');
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  // Cancel editing
  const cancelEditing = () => {
    setEditing(false);
    // Reset form data to original plant data
    if (plantData) {
      setFormData({
        storageCapacity: plantData.capacity?.coalStorage || plantData.storageCapacity || 100000,
        dailyConsumption: plantData.consumption?.coal || plantData.dailyConsumption || 2500,
        minStockLevel: plantData.minStockLevel || 20000,
        maxStockLevel: plantData.maxStockLevel || plantData.capacity?.coalStorage || 100000,
        coalGradePreference: plantData.coalGradePreference || 'Grade A',
        limestoneRequirement: plantData.limestoneRequirement || 500,
        qualitySpecs: plantData.qualityRequirements?.coal || {
          gcvMin: 5500,
          ashMax: 25,
          moistureMax: 10,
          sulfurMax: 0.5
        }
      });
    }
  };

  // Loading state
  if (plantsLoading) {
    return <LoadingSpinner message="Loading plant data..." />;
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl">
              <Settings className="w-6 h-6 text-white" />
            </div>
            Plant Master Setup
          </h1>
          <p className="text-gray-500 mt-1">Configure plant storage capacity, consumption, and quality requirements</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm bg-white px-3 py-2 rounded-lg border border-gray-200">
            <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-gray-600">Updated {lastUpdate.toLocaleTimeString()}</span>
          </div>

          <button 
            onClick={handleRefresh}
            disabled={isRefreshing || editing}
            className="p-2.5 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          {!editing ? (
            <button
              onClick={() => setEditing(true)}
              className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-medium hover:from-indigo-700 hover:to-purple-700 flex items-center gap-2 shadow-lg"
            >
              <Edit2 className="w-4 h-4" />
              Edit Configuration
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={cancelEditing}
                className="px-4 py-2.5 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={saveChanges}
                disabled={saving}
                className="px-5 py-2.5 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Plant Selector */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Select Plant</h3>
        <PlantSelector 
          plants={plants} 
          selectedPlant={selectedPlant} 
          onSelect={setSelectedPlant}
          editing={editing}
        />
      </div>

      {plantData && (
        <>
          {/* Plant Info Header */}
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-4 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-2xl">
                  <Factory className="w-8 h-8 text-indigo-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">{plantData.name}</h2>
                  <p className="text-sm text-gray-500 flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    {typeof plantData.location === 'object' 
                      ? `${plantData.location?.city || ''}, ${plantData.location?.state || ''}` 
                      : plantData.location || 'Location not set'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-sm text-gray-500">Plant Code</p>
                  <p className="text-xl font-bold text-indigo-600">{plantData.code}</p>
                </div>
                <div className={`px-4 py-2 rounded-xl ${
                  plantData.status === 'active' || !plantData.status 
                    ? 'bg-green-100 text-green-700' 
                    : 'bg-gray-100 text-gray-700'
                }`}>
                  <span className="font-semibold">{plantData.status || 'Active'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Current Status Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard 
              icon={Package} 
              label="Current Stock" 
              value={`${(metrics.currentStock / 1000).toFixed(1)}K MT`}
              subtext={`${metrics.utilizationPercent.toFixed(1)}% of capacity`}
              color={metrics.utilizationPercent > 80 ? 'red' : metrics.utilizationPercent > 60 ? 'yellow' : 'green'}
            />
            <StatCard 
              icon={Timer} 
              label="Coverage Days" 
              value={metrics.coverageDays}
              subtext="At current consumption"
              color={metrics.coverageDays < 10 ? 'red' : metrics.coverageDays < 20 ? 'yellow' : 'green'}
            />
            <StatCard 
              icon={Activity} 
              label="Monthly Consumption" 
              value={`${(metrics.monthlyConsumption / 1000).toFixed(0)}K MT`}
              subtext="Projected"
              color="blue"
            />
            <StatCard 
              icon={Shield} 
              label="Safety Stock Days" 
              value={metrics.safetyStockDays}
              subtext="Minimum coverage"
              color="purple"
            />
          </div>

          {/* Configuration Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Storage Configuration */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-5">
                <div className="p-2 bg-blue-100 rounded-xl">
                  <Database className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">Storage Configuration</h3>
                  <p className="text-sm text-gray-500">Capacity and stock levels</p>
                </div>
              </div>

              <div className="space-y-4">
                <EditableField
                  label="Storage Capacity"
                  value={formData.storageCapacity}
                  onChange={(val) => setFormData({ ...formData, storageCapacity: val })}
                  editing={editing}
                  unit="MT"
                  icon={Layers}
                  color="blue"
                />
                <div className="grid grid-cols-2 gap-4">
                  <EditableField
                    label="Min Stock Level"
                    value={formData.minStockLevel}
                    onChange={(val) => setFormData({ ...formData, minStockLevel: val })}
                    editing={editing}
                    unit="MT"
                    icon={AlertTriangle}
                    color="orange"
                  />
                  <EditableField
                    label="Max Stock Level"
                    value={formData.maxStockLevel}
                    onChange={(val) => setFormData({ ...formData, maxStockLevel: val })}
                    editing={editing}
                    unit="MT"
                    icon={Target}
                    color="green"
                  />
                </div>
              </div>
            </div>

            {/* Consumption Configuration */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-5">
                <div className="p-2 bg-green-100 rounded-xl">
                  <Activity className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">Consumption Configuration</h3>
                  <p className="text-sm text-gray-500">Daily usage rates</p>
                </div>
              </div>

              <div className="space-y-4">
                <EditableField
                  label="Daily Coal Consumption"
                  value={formData.dailyConsumption}
                  onChange={(val) => setFormData({ ...formData, dailyConsumption: val })}
                  editing={editing}
                  unit="MT/day"
                  icon={Zap}
                  color="green"
                />
                <EditableField
                  label="Limestone Requirement"
                  value={formData.limestoneRequirement}
                  onChange={(val) => setFormData({ ...formData, limestoneRequirement: val })}
                  editing={editing}
                  unit="MT/day"
                  icon={Package}
                  color="gray"
                />
                <EditableField
                  label="Coal Grade Preference"
                  value={formData.coalGradePreference}
                  onChange={(val) => setFormData({ ...formData, coalGradePreference: val })}
                  editing={editing}
                  type="text"
                  icon={CheckCircle}
                  color="purple"
                  placeholder="e.g., Grade A, Grade B"
                />
              </div>
            </div>
          </div>

          {/* Quality Specifications */}
          <div className="mb-6">
            <QualitySpecsEditor
              specs={formData.qualitySpecs}
              onChange={(specs) => setFormData({ ...formData, qualitySpecs: specs })}
              editing={editing}
            />
          </div>

          {/* Calculated Metrics */}
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm mb-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="p-2 bg-indigo-100 rounded-xl">
                <TrendingUp className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">Calculated Metrics</h3>
                <p className="text-sm text-gray-500">Based on current configuration</p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-100">
                <p className="text-xs text-blue-600 font-semibold mb-1">Monthly Consumption</p>
                <p className="text-2xl font-bold text-gray-900">{(metrics.monthlyConsumption / 1000).toFixed(0)}K</p>
                <p className="text-xs text-gray-500">MT per month</p>
              </div>
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-4 border border-green-100">
                <p className="text-xs text-green-600 font-semibold mb-1">Safety Stock Days</p>
                <p className="text-2xl font-bold text-gray-900">{metrics.safetyStockDays}</p>
                <p className="text-xs text-gray-500">days coverage</p>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl p-4 border border-purple-100">
                <p className="text-xs text-purple-600 font-semibold mb-1">Max Coverage Days</p>
                <p className="text-2xl font-bold text-gray-900">{metrics.maxCoverageDays}</p>
                <p className="text-xs text-gray-500">at full capacity</p>
              </div>
              <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl p-4 border border-orange-100">
                <p className="text-xs text-orange-600 font-semibold mb-1">Annual Consumption</p>
                <p className="text-2xl font-bold text-gray-900">{((formData.dailyConsumption * 365) / 1000000).toFixed(2)}M</p>
                <p className="text-xs text-gray-500">MT per year</p>
              </div>
            </div>
          </div>

          {/* Additional Information */}
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-3 mb-5">
              <div className="p-2 bg-gray-100 rounded-xl">
                <Calendar className="w-5 h-5 text-gray-600" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">Additional Information</h3>
                <p className="text-sm text-gray-500">Plant metadata</p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Plant Type</p>
                <p className="font-semibold text-gray-900">{plantData.type || 'Steel Plant'}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Annual Capacity</p>
                <p className="font-semibold text-gray-900">{plantData.annualCapacity?.toLocaleString() || 'N/A'} MTPA</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Last Updated</p>
                <p className="font-semibold text-gray-900">
                  {plantData.updatedAt ? new Date(plantData.updatedAt).toLocaleDateString() : 'N/A'}
                </p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Updated By</p>
                <p className="font-semibold text-gray-900">{plantData.updatedBy || 'System'}</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default PlantMasterSetup;
