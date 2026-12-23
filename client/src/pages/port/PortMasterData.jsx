/**
 * Port Master Data - Enhanced Real-time Version
 * Manage port capacities, rates, and operational parameters
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Save, Edit2, Anchor, RefreshCw, MapPin, Layers, DollarSign,
  Clock, Package, Activity, Settings, X, CheckCircle, AlertTriangle
} from 'lucide-react';
import { usePorts } from '../../hooks/usePorts';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

const REFRESH_INTERVAL = 30000;

// Capacity Gauge Component
const CapacityGauge = ({ current, capacity, label, unit, color = 'blue' }) => {
  const percentage = capacity > 0 ? (current / capacity) * 100 : 0;
  const colorClasses = {
    blue: { bg: 'bg-blue-500', light: 'bg-blue-100', text: 'text-blue-700' },
    green: { bg: 'bg-green-500', light: 'bg-green-100', text: 'text-green-700' },
    orange: { bg: 'bg-orange-500', light: 'bg-orange-100', text: 'text-orange-700' },
    red: { bg: 'bg-red-500', light: 'bg-red-100', text: 'text-red-700' }
  };
  const colors = colorClasses[color] || colorClasses.blue;

  return (
    <div className={`${colors.light} rounded-2xl p-5`}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-semibold text-gray-900">{label}</h4>
        <span className={`text-sm font-medium ${colors.text}`}>{percentage.toFixed(1)}%</span>
      </div>
      <div className="relative h-3 bg-white rounded-full overflow-hidden mb-3">
        <div className={`absolute left-0 top-0 h-full ${colors.bg} transition-all duration-500 rounded-full`} style={{ width: `${Math.min(percentage, 100)}%` }} />
      </div>
      <div className="flex justify-between text-sm text-gray-600">
        <span>{current.toLocaleString()} {unit}</span>
        <span>{capacity.toLocaleString()} {unit}</span>
      </div>
    </div>
  );
};

// Editable Field Component
const EditableField = ({ label, value, onChange, type = 'text', unit, editing, validation }) => {
  const [localValue, setLocalValue] = useState(value);
  const [error, setError] = useState('');

  useEffect(() => { setLocalValue(value); }, [value]);

  const handleChange = (e) => {
    const newValue = type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value;
    setLocalValue(newValue);
    if (validation) setError(validation(newValue));
    onChange(newValue);
  };

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
      {editing ? (
        <div>
          <div className="relative">
            <input
              type={type}
              value={localValue}
              onChange={handleChange}
              className={`w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent ${error ? 'border-red-300' : 'border-gray-300'}`}
            />
            {unit && <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-sm text-gray-500">{unit}</span>}
          </div>
          {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
        </div>
      ) : (
        <div className="bg-gray-50 rounded-xl p-4">
          <div className="text-2xl font-bold text-gray-900">
            {type === 'number' ? (localValue || 0).toLocaleString() : localValue}
            {unit && <span className="text-lg text-gray-500 ml-1">{unit}</span>}
          </div>
        </div>
      )}
    </div>
  );
};

// Port Tabs Component
const PortTabs = ({ ports, selectedPort, onSelect }) => (
  <div className="flex gap-2 overflow-x-auto pb-2">
    {ports.map((port) => (
      <button
        key={port.code}
        onClick={() => onSelect(port.code)}
        className={`px-5 py-3 rounded-xl font-medium transition-all whitespace-nowrap ${
          selectedPort === port.code
            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg'
            : 'bg-white text-gray-700 border border-gray-200 hover:border-blue-300 hover:bg-blue-50'
        }`}
      >
        <div className="flex items-center gap-2">
          <Anchor className="w-4 h-4" />
          <span>{port.code}</span>
        </div>
      </button>
    ))}
  </div>
);


// Main Component
const PortMasterData = () => {
  const { ports, loading: portsLoading, refetch: refetchPorts } = usePorts();
  const [selectedPort, setSelectedPort] = useState('');
  const [portData, setPortData] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  
  const [formData, setFormData] = useState({
    capacity: { storage: 0, berths: 0, dischargeRate: 0 },
    rates: { stevedoringRate: 0, storageCharges: 0, handlingCharges: 0, demurrageRate: 0 },
    operational: { freeStorageDays: 0, maxVesselSize: 0, operatingHours: 24, craneCount: 0 }
  });

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => handleRefresh(), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Set initial port
  useEffect(() => {
    if (ports?.length > 0 && !selectedPort) {
      setSelectedPort(ports[0].code);
    }
  }, [ports, selectedPort]);

  // Load port data
  useEffect(() => {
    if (selectedPort && ports) {
      const port = ports.find(p => p.code === selectedPort);
      if (port) {
        setPortData(port);
        setFormData({
          capacity: {
            storage: port.capacity?.storage || port.capacity || 150000,
            berths: port.capacity?.berths || port.berths || 4,
            dischargeRate: port.capacity?.dischargeRate || port.unloadingRate || 12000
          },
          rates: {
            stevedoringRate: port.rates?.stevedoringRate || port.stevedoringRate || 45,
            storageCharges: port.rates?.storageCharges || port.storageCharges || 2.5,
            handlingCharges: port.rates?.handlingCharges || port.handlingCharges || 15,
            demurrageRate: port.rates?.demurrageRate || port.demurrageRate || 8500
          },
          operational: {
            freeStorageDays: port.operational?.freeStorageDays || port.freeStorageDays || 15,
            maxVesselSize: port.operational?.maxVesselSize || port.maxVesselSize || 80000,
            operatingHours: port.operational?.operatingHours || 24,
            craneCount: port.operational?.craneCount || port.craneCount || 2
          }
        });
      }
    }
  }, [selectedPort, ports]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (refetchPorts) await refetchPorts();
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchPorts]);

  const handleSave = async () => {
    if (!portData) return;
    setSaving(true);
    try {
      await api.put(`/ports/${portData._id}`, {
        capacity: formData.capacity.storage,
        berths: formData.capacity.berths,
        unloadingRate: formData.capacity.dischargeRate,
        stevedoringRate: formData.rates.stevedoringRate,
        storageCharges: formData.rates.storageCharges,
        handlingCharges: formData.rates.handlingCharges,
        demurrageRate: formData.rates.demurrageRate,
        freeStorageDays: formData.operational.freeStorageDays,
        maxVesselSize: formData.operational.maxVesselSize,
        operatingHours: formData.operational.operatingHours,
        craneCount: formData.operational.craneCount,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Port Operations Manager'
      });
      toast.success('Port master data updated successfully');
      setEditing(false);
      if (refetchPorts) await refetchPorts();
    } catch (error) {
      console.error('Save failed:', error);
      toast.error('Failed to update port data');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditing(false);
    if (portData) {
      setFormData({
        capacity: {
          storage: portData.capacity?.storage || portData.capacity || 150000,
          berths: portData.capacity?.berths || portData.berths || 4,
          dischargeRate: portData.capacity?.dischargeRate || portData.unloadingRate || 12000
        },
        rates: {
          stevedoringRate: portData.rates?.stevedoringRate || portData.stevedoringRate || 45,
          storageCharges: portData.rates?.storageCharges || portData.storageCharges || 2.5,
          handlingCharges: portData.rates?.handlingCharges || portData.handlingCharges || 15,
          demurrageRate: portData.rates?.demurrageRate || portData.demurrageRate || 8500
        },
        operational: {
          freeStorageDays: portData.operational?.freeStorageDays || portData.freeStorageDays || 15,
          maxVesselSize: portData.operational?.maxVesselSize || portData.maxVesselSize || 80000,
          operatingHours: portData.operational?.operatingHours || 24,
          craneCount: portData.operational?.craneCount || portData.craneCount || 2
        }
      });
    }
  };

  const validatePositive = (value) => value <= 0 ? 'Value must be greater than 0' : '';
  const validateCapacity = (value) => value > 1000000 ? 'Capacity seems too high' : validatePositive(value);

  // Simulated current utilization
  const currentStock = portData?.currentStatus?.stockLevel || Math.floor(formData.capacity.storage * 0.6);
  const currentVessels = portData?.currentStatus?.vesselsAtBerth || 2;

  if (portsLoading) return <LoadingSpinner message="Loading port master data..." />;

  if (!portData) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh]">
        <Anchor className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">No Port Selected</h2>
        <p className="text-gray-500">Please select a port to view master data.</p>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-xl"><Settings className="w-6 h-6 text-blue-600" /></div>
            Port Master Data
          </h1>
          <p className="text-gray-500 mt-1">Manage port capacities, rates, and operational parameters</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-gray-500">{isRefreshing ? 'Updating...' : `Last: ${lastUpdate}`}</span>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} className="rounded border-gray-300" />
            Auto-refresh
          </label>
          <button onClick={handleRefresh} disabled={isRefreshing} className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
          {!editing ? (
            <button onClick={() => setEditing(true)} className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 flex items-center gap-2 shadow-lg transition-all">
              <Edit2 className="w-4 h-4" />Edit Data
            </button>
          ) : (
            <div className="flex gap-3">
              <button onClick={handleCancel} className="px-4 py-2 border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="px-5 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 disabled:opacity-50 flex items-center gap-2 transition-colors">
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Port Selector */}
      <div className="mb-6"><PortTabs ports={ports || []} selectedPort={selectedPort} onSelect={setSelectedPort} /></div>

      {/* Port Info Header */}
      <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm mb-6">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-4 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl">
            <Anchor className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{portData.name}</h2>
            <p className="text-gray-500">Code: {portData.code}</p>
            <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
              <div className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                <span>{typeof portData.location === 'object' ? (portData.location?.state || portData.location?.city || 'India') : (portData.location || 'India')}</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                <span>Updated: {portData.updatedAt ? new Date(portData.updatedAt).toLocaleDateString() : 'Never'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Utilization Gauges */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <CapacityGauge current={currentStock} capacity={formData.capacity.storage} label="Storage Utilization" unit="MT" color="blue" />
          <CapacityGauge current={currentVessels} capacity={formData.capacity.berths} label="Berth Utilization" unit="berths" color="green" />
          <CapacityGauge current={formData.capacity.dischargeRate * 0.7} capacity={formData.capacity.dischargeRate} label="Discharge Capacity" unit="MT/day" color="orange" />
        </div>
      </div>

      {/* Configuration Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Capacity */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-100 rounded-xl"><Layers className="w-5 h-5 text-blue-600" /></div>
            <h3 className="text-lg font-semibold text-gray-900">Capacity</h3>
          </div>
          <div className="space-y-4">
            <EditableField label="Storage Capacity" value={formData.capacity.storage} onChange={(v) => setFormData({ ...formData, capacity: { ...formData.capacity, storage: v } })} type="number" unit="MT" editing={editing} validation={validateCapacity} />
            <EditableField label="Number of Berths" value={formData.capacity.berths} onChange={(v) => setFormData({ ...formData, capacity: { ...formData.capacity, berths: v } })} type="number" editing={editing} validation={validatePositive} />
            <EditableField label="Discharge Rate" value={formData.capacity.dischargeRate} onChange={(v) => setFormData({ ...formData, capacity: { ...formData.capacity, dischargeRate: v } })} type="number" unit="MT/day" editing={editing} validation={validatePositive} />
          </div>
        </div>

        {/* Rates */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-green-100 rounded-xl"><DollarSign className="w-5 h-5 text-green-600" /></div>
            <h3 className="text-lg font-semibold text-gray-900">Rates & Charges</h3>
          </div>
          <div className="space-y-4">
            <EditableField label="Stevedoring Rate" value={formData.rates.stevedoringRate} onChange={(v) => setFormData({ ...formData, rates: { ...formData.rates, stevedoringRate: v } })} type="number" unit="₹/MT" editing={editing} validation={validatePositive} />
            <EditableField label="Storage Charges" value={formData.rates.storageCharges} onChange={(v) => setFormData({ ...formData, rates: { ...formData.rates, storageCharges: v } })} type="number" unit="₹/MT/day" editing={editing} validation={validatePositive} />
            <EditableField label="Handling Charges" value={formData.rates.handlingCharges} onChange={(v) => setFormData({ ...formData, rates: { ...formData.rates, handlingCharges: v } })} type="number" unit="₹/MT" editing={editing} validation={validatePositive} />
            <EditableField label="Demurrage Rate" value={formData.rates.demurrageRate} onChange={(v) => setFormData({ ...formData, rates: { ...formData.rates, demurrageRate: v } })} type="number" unit="₹/day" editing={editing} validation={validatePositive} />
          </div>
        </div>

        {/* Operations */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-purple-100 rounded-xl"><Activity className="w-5 h-5 text-purple-600" /></div>
            <h3 className="text-lg font-semibold text-gray-900">Operations</h3>
          </div>
          <div className="space-y-4">
            <EditableField label="Free Storage Days" value={formData.operational.freeStorageDays} onChange={(v) => setFormData({ ...formData, operational: { ...formData.operational, freeStorageDays: v } })} type="number" unit="days" editing={editing} validation={validatePositive} />
            <EditableField label="Max Vessel Size" value={formData.operational.maxVesselSize} onChange={(v) => setFormData({ ...formData, operational: { ...formData.operational, maxVesselSize: v } })} type="number" unit="MT" editing={editing} validation={validatePositive} />
            <EditableField label="Operating Hours" value={formData.operational.operatingHours} onChange={(v) => setFormData({ ...formData, operational: { ...formData.operational, operatingHours: v } })} type="number" unit="hrs/day" editing={editing} validation={(v) => v > 24 ? 'Cannot exceed 24 hours' : validatePositive(v)} />
            <EditableField label="Crane Count" value={formData.operational.craneCount} onChange={(v) => setFormData({ ...formData, operational: { ...formData.operational, craneCount: v } })} type="number" editing={editing} validation={validatePositive} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default PortMasterData;
