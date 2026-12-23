import { useState } from 'react';
import { Anchor, Ship, Factory, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';

const ConstraintManagement = () => {
  const [portCapacity, setPortCapacity] = useState({
    paradip: 80,
    haldia: 75,
    vizag: 85,
    chennai: 70,
  });

  const [railRates, setRailRates] = useState({
    availableRakes: 20,
    rakeTurnaroundTime: 72,
    maxRakesPerPlant: 5,
  });

  const [vesselConstraints, setVesselConstraints] = useState({
    maxPortCalls: 3,
    minParcelSize: 15,
    laycanBuffer: 3,
  });

  const [sequentialRules, setSequentialRules] = useState({
    enforceHaldiaSecond: true,
    minimizeTotalCost: true,
  });

  const [plantCapacity, setPlantCapacity] = useState({
    jamshedpur: 120,
    rourkela: 110,
    bokaro: 100,
    durgapur: 90,
    bhilai: 130,
  });

  const [dynamicCapacity, setDynamicCapacity] = useState(true);
  const [rakeBooking, setRakeBooking] = useState(true);
  const [lowStockAlert, setLowStockAlert] = useState(30);

  const defaultValues = {
    portCapacity: { paradip: 80, haldia: 75, vizag: 85, chennai: 70 },
    railRates: { availableRakes: 20, rakeTurnaroundTime: 72, maxRakesPerPlant: 5 },
    vesselConstraints: { maxPortCalls: 3, minParcelSize: 15, laycanBuffer: 3 },
    sequentialRules: { enforceHaldiaSecond: true, minimizeTotalCost: true },
    plantCapacity: { jamshedpur: 120, rourkela: 110, bokaro: 100, durgapur: 90, bhilai: 130 },
    dynamicCapacity: true,
    rakeBooking: true,
    lowStockAlert: 30
  };

  const handleResetToDefaults = () => {
    setPortCapacity(defaultValues.portCapacity);
    setRailRates(defaultValues.railRates);
    setVesselConstraints(defaultValues.vesselConstraints);
    setSequentialRules(defaultValues.sequentialRules);
    setPlantCapacity(defaultValues.plantCapacity);
    setDynamicCapacity(defaultValues.dynamicCapacity);
    setRakeBooking(defaultValues.rakeBooking);
    setLowStockAlert(defaultValues.lowStockAlert);
    toast.success('All constraints reset to default values');
  };

  const handleSaveAllChanges = () => {
    const constraints = {
      portCapacity,
      railRates,
      vesselConstraints,
      sequentialRules,
      plantCapacity,
      dynamicCapacity,
      rakeBooking,
      lowStockAlert,
      updatedAt: new Date().toISOString()
    };

    // Save to localStorage
    localStorage.setItem('systemConstraints', JSON.stringify(constraints));
    toast.success('All constraints saved successfully');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Constraint Management</h1>
          <p className="text-sm text-gray-500 mt-1">Configure system constraints and operational parameters</p>
        </div>
        <button
          onClick={handleSaveAllChanges}
          className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark"
        >
          Save All Changes
        </button>
      </div>

      {/* Port Capacity Constraints */}
      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <div className="flex items-center gap-2 mb-6">
          <Anchor className="w-5 h-5 text-blue-600" />
          <h2 className="text-base font-semibold text-gray-900">Port Capacity Constraints</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Object.entries(portCapacity).map(([port, value]) => (
            <div key={port}>
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm font-medium text-gray-700 capitalize">{port} Port Capacity</label>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-gray-900">{value}</span>
                  <span className="text-xs text-gray-500">k MT</span>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={value}
                onChange={(e) => setPortCapacity({ ...portCapacity, [port]: parseInt(e.target.value) })}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-gray-900"
              />
              <p className="text-xs text-gray-500 mt-1">Current utilization: {value}%</p>
            </div>
          ))}
        </div>

        <div className="mt-6 p-4 bg-gray-50 rounded-lg">
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium text-gray-900">Enable Dynamic Capacity Adjustment</p>
              <p className="text-xs text-gray-500">Automatically adjust based on real-time traffic availability</p>
            </div>
            <div className="relative">
              <input
                type="checkbox"
                checked={dynamicCapacity}
                onChange={(e) => setDynamicCapacity(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </div>
          </label>
        </div>
      </div>

      {/* Rail Rate Availability */}
      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <div className="flex items-center gap-2 mb-6">
          <TrendingUp className="w-5 h-5 text-purple-600" />
          <h2 className="text-base font-semibold text-gray-900">Rail Rake Availability</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm font-medium text-gray-700">Available Rakes per Day</label>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-gray-900">{railRates.availableRakes}</span>
                <span className="text-xs text-gray-500">rakes</span>
              </div>
            </div>
            <input
              type="range"
              min="0"
              max="50"
              value={railRates.availableRakes}
              onChange={(e) => setRailRates({ ...railRates, availableRakes: parseInt(e.target.value) })}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-gray-900"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm font-medium text-gray-700">Max Rakes per Plant per Day</label>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-gray-900">{railRates.maxRakesPerPlant}</span>
              </div>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              value={railRates.maxRakesPerPlant}
              onChange={(e) => setRailRates({ ...railRates, maxRakesPerPlant: parseInt(e.target.value) })}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-gray-900"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="text-sm font-medium text-gray-700 mb-2 block">Rake Turnaround Time</label>
            <div className="flex items-center gap-4">
              <input
                type="number"
                value={railRates.rakeTurnaroundTime}
                onChange={(e) => setRailRates({ ...railRates, rakeTurnaroundTime: parseInt(e.target.value) })}
                className="w-32 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
              />
              <span className="text-sm text-gray-600">hours</span>
            </div>
          </div>
        </div>

        <div className="mt-6 p-4 bg-gray-50 rounded-lg">
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium text-gray-900">Enable Rake Booking System</p>
              <p className="text-xs text-gray-500">Integrate with Railway Booking API</p>
            </div>
            <div className="relative">
              <input
                type="checkbox"
                checked={rakeBooking}
                onChange={(e) => setRakeBooking(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </div>
          </label>
        </div>
      </div>

      {/* Vessel-Level Constraints */}
      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <div className="flex items-center gap-2 mb-6">
          <Ship className="w-5 h-5 text-blue-600" />
          <h2 className="text-base font-semibold text-gray-900">Vessel-Level Constraints</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm font-medium text-gray-700">Maximum Port Calls per Vessel</label>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-gray-900">{vesselConstraints.maxPortCalls}</span>
                <span className="text-xs text-gray-500">ports</span>
              </div>
            </div>
            <input
              type="range"
              min="1"
              max="5"
              value={vesselConstraints.maxPortCalls}
              onChange={(e) => setVesselConstraints({ ...vesselConstraints, maxPortCalls: parseInt(e.target.value) })}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-gray-900"
            />
            <p className="text-xs text-gray-500 mt-1">A vessel can discharge at up to {vesselConstraints.maxPortCalls} different ports</p>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">Laycan Buffer Days</label>
            <div className="flex items-center gap-4">
              <input
                type="number"
                value={vesselConstraints.laycanBuffer}
                onChange={(e) => setVesselConstraints({ ...vesselConstraints, laycanBuffer: parseInt(e.target.value) })}
                className="w-32 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
              />
              <span className="text-sm text-gray-600">days</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">Grace period for laycan violations</p>
          </div>

          <div className="lg:col-span-2">
            <label className="text-sm font-medium text-gray-700 mb-2 block">Minimum Parcel Size per Port</label>
            <div className="flex items-center gap-4">
              <input
                type="number"
                value={vesselConstraints.minParcelSize}
                onChange={(e) => setVesselConstraints({ ...vesselConstraints, minParcelSize: parseInt(e.target.value) })}
                className="w-32 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
              />
              <span className="text-sm text-gray-600">k MT</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">Minimum quantity to discharge at any port</p>
          </div>
        </div>
      </div>

      {/* Sequential Discharge Rules */}
      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <div className="flex items-center gap-2 mb-6">
          <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <h2 className="text-base font-semibold text-gray-900">Sequential Discharge Rules</h2>
        </div>

        <div className="space-y-4">
          <div className="p-4 bg-orange-50 rounded-lg border-l-4 border-orange-500">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm font-medium text-gray-900">⚠️ Enforce Haldia Second Rule</p>
                <p className="text-xs text-gray-500">Critical: Haldia discharge must always occur as second port (after first discharge)</p>
              </div>
              <div className="relative">
                <input
                  type="checkbox"
                  checked={sequentialRules.enforceHaldiaSecond}
                  onChange={(e) => setSequentialRules({ ...sequentialRules, enforceHaldiaSecond: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
              </div>
            </label>
          </div>

          <div className="p-4 bg-blue-50 rounded-lg">
            <label className="text-sm font-medium text-gray-700 mb-3 block">Coking Coal Quality Constraints</label>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-gray-600 mb-2 block">Min GCV (kcal/kg)</label>
                <input type="number" defaultValue="6500" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
              </div>
              <div>
                <label className="text-xs text-gray-600 mb-2 block">Max Ash %</label>
                <input type="number" defaultValue="18" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
              </div>
              <div>
                <label className="text-xs text-gray-600 mb-2 block">Max Sulfur %</label>
                <input type="number" defaultValue="0.8" step="0.1" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Plant Stock Capacity Constraints */}
      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <div className="flex items-center gap-2 mb-6">
          <Factory className="w-5 h-5 text-green-600" />
          <h2 className="text-base font-semibold text-gray-900">Plant Stock Capacity Constraints</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {Object.entries(plantCapacity).map(([plant, value]) => (
            <div key={plant} className="p-4 bg-gray-50 rounded-lg">
              <label className="text-sm font-medium text-gray-700 capitalize mb-3 block">{plant} Steel Plant</label>
              <div className="flex items-center gap-3 mb-2">
                <input
                  type="number"
                  value={value}
                  onChange={(e) => setPlantCapacity({ ...plantCapacity, [plant]: parseInt(e.target.value) })}
                  className="w-24 px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                />
                <span className="text-sm text-gray-600">k MT</span>
              </div>
              <p className="text-xs text-gray-500">Max coking coal capacity (k MT)</p>
              <p className="text-xs text-gray-500 mt-1">Current stock: {Math.floor(value * 0.71)}k MT ({Math.floor((value * 0.71 / value) * 100)}%)</p>
            </div>
          ))}
        </div>

        <div className="mt-6">
          <label className="text-sm font-medium text-gray-700 mb-3 block">Low Stock Alert Threshold</label>
          <div className="flex items-center gap-4">
            <input
              type="number"
              value={lowStockAlert}
              onChange={(e) => setLowStockAlert(parseInt(e.target.value))}
              className="w-24 px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
            />
            <span className="text-sm text-gray-600">%</span>
          </div>
          <p className="text-xs text-gray-500 mt-1">Send alerts when stock falls below this percentage</p>
        </div>
      </div>

      {/* Cost Optimization Constraints */}
      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <div className="flex items-center gap-2 mb-6">
          <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-base font-semibold text-gray-900">Cost Optimization Objectives</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 bg-green-50 rounded-lg">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm font-medium text-gray-900">Minimize Total Logistics Cost</p>
                <p className="text-xs text-gray-500">Ocean freight + Port charges + Rail freight + Demurrage</p>
              </div>
              <div className="relative">
                <input
                  type="checkbox"
                  checked={sequentialRules.minimizeTotalCost}
                  onChange={(e) => setSequentialRules({ ...sequentialRules, minimizeTotalCost: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
              </div>
            </label>
          </div>

          <div className="p-4 bg-blue-50 rounded-lg">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm font-medium text-gray-900">Prioritize Demurrage Avoidance</p>
                <p className="text-xs text-gray-500">Minimize vessel waiting time and demurrage charges</p>
              </div>
              <div className="relative">
                <input
                  type="checkbox"
                  defaultChecked={true}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </div>
            </label>
          </div>
        </div>

        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
          <p className="text-sm font-medium text-gray-700 mb-3">Cost Component Weights:</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-xs text-gray-600 mb-2 block">Ocean Freight</label>
              <input type="number" defaultValue="40" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
              <p className="text-xs text-gray-500 mt-1">% weight</p>
            </div>
            <div>
              <label className="text-xs text-gray-600 mb-2 block">Port Charges</label>
              <input type="number" defaultValue="15" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
              <p className="text-xs text-gray-500 mt-1">% weight</p>
            </div>
            <div>
              <label className="text-xs text-gray-600 mb-2 block">Rail Freight</label>
              <input type="number" defaultValue="35" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
              <p className="text-xs text-gray-500 mt-1">% weight</p>
            </div>
            <div>
              <label className="text-xs text-gray-600 mb-2 block">Demurrage</label>
              <input type="number" defaultValue="10" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
              <p className="text-xs text-gray-500 mt-1">% weight</p>
            </div>
          </div>
        </div>
      </div>

      {/* Monsoon and Seasonal Constraints */}
      <div className="bg-white rounded-xl border border-gray-100 p-6">
        <div className="flex items-center gap-2 mb-6">
          <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
          </svg>
          <h2 className="text-base font-semibold text-gray-900">Monsoon & Seasonal Constraints</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 bg-blue-50 rounded-lg">
            <label className="text-sm font-medium text-gray-700 mb-3 block">Monsoon Season (June-September)</label>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-600 mb-2 block">Port Discharge Delay Factor</label>
                <input type="number" defaultValue="1.5" step="0.1" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
                <p className="text-xs text-gray-500 mt-1">Multiplier for discharge time</p>
              </div>
              <div>
                <label className="text-xs text-gray-600 mb-2 block">Buffer Stock Requirement</label>
                <input type="number" defaultValue="20" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
                <p className="text-xs text-gray-500 mt-1">% additional stock</p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-orange-50 rounded-lg">
            <label className="text-sm font-medium text-gray-700 mb-3 block">Peak Production Season</label>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-600 mb-2 block">Increased Consumption Factor</label>
                <input type="number" defaultValue="1.2" step="0.1" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
                <p className="text-xs text-gray-500 mt-1">Multiplier for consumption</p>
              </div>
              <div>
                <label className="text-xs text-gray-600 mb-2 block">Priority Delivery Threshold</label>
                <input type="number" defaultValue="40" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary text-sm" />
                <p className="text-xs text-gray-500 mt-1">% stock level</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between items-center">
        <div className="text-sm text-gray-600">
          <p>Last updated: <span className="font-medium">Nov 26, 2024 10:30 AM</span></p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleResetToDefaults}
            className="px-6 py-2 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            Reset to Defaults
          </button>
          <button
            onClick={handleSaveAllChanges}
            className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark"
          >
            Save All Changes
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConstraintManagement;
