import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

const PlantModal = ({ isOpen, onClose, onSubmit, plant = null }) => {
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    location: {
      state: '',
      city: ''
    },
    capacity: {
      steelProduction: '',
      coalStorage: '',
      limestoneStorage: ''
    },
    consumption: {
      coal: '',
      limestone: ''
    },
    qualityRequirements: {
      coal: {
        minGCV: 6500,
        maxAsh: 18,
        maxSulfur: 0.8
      },
      limestone: {
        minCaCO3: 90,
        maxSiO2: 5,
        maxMgO: 3
      }
    },
    thresholds: {
      minCoalStock: '',
      minLimestoneStock: '',
      criticalLevel: 30
    }
  });

  useEffect(() => {
    if (plant) {
      setFormData({
        name: plant.name || '',
        code: plant.code || '',
        location: plant.location || { state: '', city: '' },
        capacity: plant.capacity || { steelProduction: '', coalStorage: '', limestoneStorage: '' },
        consumption: plant.consumption || { coal: '', limestone: '' },
        qualityRequirements: plant.qualityRequirements || {
          coal: { minGCV: 6500, maxAsh: 18, maxSulfur: 0.8 },
          limestone: { minCaCO3: 90, maxSiO2: 5, maxMgO: 3 }
        },
        thresholds: plant.thresholds || { minCoalStock: '', minLimestoneStock: '', criticalLevel: 30 }
      });
    } else {
      setFormData({
        name: '',
        code: '',
        location: { state: '', city: '' },
        capacity: { steelProduction: '', coalStorage: '', limestoneStorage: '' },
        consumption: { coal: '', limestone: '' },
        qualityRequirements: {
          coal: { minGCV: 6500, maxAsh: 18, maxSulfur: 0.8 },
          limestone: { minCaCO3: 90, maxSiO2: 5, maxMgO: 3 }
        },
        thresholds: { minCoalStock: '', minLimestoneStock: '', criticalLevel: 30 }
      });
    }
  }, [plant, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {plant ? 'Edit Plant' : 'Add New Plant'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Basic Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Plant Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Plant Code *</label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">State *</label>
                <input
                  type="text"
                  value={formData.location.state}
                  onChange={(e) => setFormData({ ...formData, location: { ...formData.location, state: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">City</label>
                <input
                  type="text"
                  value={formData.location.city}
                  onChange={(e) => setFormData({ ...formData, location: { ...formData.location, city: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
          </div>

          {/* Capacity */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Capacity</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Steel Production (MTPA) *</label>
                <input
                  type="number"
                  step="0.1"
                  value={formData.capacity.steelProduction}
                  onChange={(e) => setFormData({ ...formData, capacity: { ...formData.capacity, steelProduction: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Coal Storage (MT) *</label>
                <input
                  type="number"
                  value={formData.capacity.coalStorage}
                  onChange={(e) => setFormData({ ...formData, capacity: { ...formData.capacity, coalStorage: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Limestone Storage (MT) *</label>
                <input
                  type="number"
                  value={formData.capacity.limestoneStorage}
                  onChange={(e) => setFormData({ ...formData, capacity: { ...formData.capacity, limestoneStorage: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
            </div>
          </div>

          {/* Consumption */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Daily Consumption</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Coal (MT/day) *</label>
                <input
                  type="number"
                  value={formData.consumption.coal}
                  onChange={(e) => setFormData({ ...formData, consumption: { ...formData.consumption, coal: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Limestone (MT/day) *</label>
                <input
                  type="number"
                  value={formData.consumption.limestone}
                  onChange={(e) => setFormData({ ...formData, consumption: { ...formData.consumption, limestone: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
            </div>
          </div>

          {/* Thresholds */}
          <div>
            <h3 className="text-lg font-semibold mb-4">Stock Thresholds</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Min Coal Stock (MT) *</label>
                <input
                  type="number"
                  value={formData.thresholds.minCoalStock}
                  onChange={(e) => setFormData({ ...formData, thresholds: { ...formData.thresholds, minCoalStock: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Min Limestone Stock (MT) *</label>
                <input
                  type="number"
                  value={formData.thresholds.minLimestoneStock}
                  onChange={(e) => setFormData({ ...formData, thresholds: { ...formData.thresholds, minLimestoneStock: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Critical Level (%)</label>
                <input
                  type="number"
                  value={formData.thresholds.criticalLevel}
                  onChange={(e) => setFormData({ ...formData, thresholds: { ...formData.thresholds, criticalLevel: e.target.value } })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark"
            >
              {plant ? 'Update Plant' : 'Add Plant'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PlantModal;
