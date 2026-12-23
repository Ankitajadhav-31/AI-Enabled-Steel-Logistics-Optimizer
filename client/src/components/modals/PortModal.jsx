import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

const PortModal = ({ isOpen, onClose, onSubmit, port = null }) => {
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    location: {
      state: '',
      coordinates: { latitude: 0, longitude: 0 }
    },
    capacity: {
      coal: 100000,
      limestone: 50000
    },
    berths: {
      coal: 2,
      limestone: 1
    },
    dischargingRate: {
      coal: 5000,
      limestone: 3000
    },
    charges: {
      portCharges: 50,
      demurrageRate: 15000,
      storageCharges: 5
    },
    currentStatus: {
      occupancy: 0,
      congestion: 0,
      avgWaitTime: 0,
      vesselsAtPort: 0,
      railRakesAvailable: 10
    },
    isActive: true
  });

  useEffect(() => {
    if (port) {
      setFormData({
        name: port.name || '',
        code: port.code || '',
        location: port.location || { state: '', coordinates: { latitude: 0, longitude: 0 } },
        capacity: port.capacity || { coal: 100000, limestone: 50000 },
        berths: port.berths || { coal: 2, limestone: 1 },
        dischargingRate: port.dischargingRate || { coal: 5000, limestone: 3000 },
        charges: port.charges || { portCharges: 50, demurrageRate: 15000, storageCharges: 5 },
        currentStatus: port.currentStatus || { occupancy: 0, congestion: 0, avgWaitTime: 0, vesselsAtPort: 0, railRakesAvailable: 10 },
        isActive: port.isActive !== undefined ? port.isActive : true
      });
    } else {
      setFormData({
        name: '',
        code: '',
        location: {
          state: '',
          coordinates: { latitude: 0, longitude: 0 }
        },
        capacity: {
          coal: 100000,
          limestone: 50000
        },
        berths: {
          coal: 2,
          limestone: 1
        },
        dischargingRate: {
          coal: 5000,
          limestone: 3000
        },
        charges: {
          portCharges: 50,
          demurrageRate: 15000,
          storageCharges: 5
        },
        currentStatus: {
          occupancy: 0,
          congestion: 0,
          avgWaitTime: 0,
          vesselsAtPort: 0,
          railRakesAvailable: 10
        },
        isActive: true
      });
    }
  }, [port, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {port ? 'Edit Port' : 'Add New Port'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Port Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Port Code *</label>
              <input
                type="text"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                required
              />
            </div>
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Coal Capacity (MT) *</label>
              <input
                type="number"
                value={formData.capacity.coal}
                onChange={(e) => setFormData({ ...formData, capacity: { ...formData.capacity, coal: parseInt(e.target.value) } })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Limestone Capacity (MT) *</label>
              <input
                type="number"
                value={formData.capacity.limestone}
                onChange={(e) => setFormData({ ...formData, capacity: { ...formData.capacity, limestone: parseInt(e.target.value) } })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Coal Berths *</label>
              <input
                type="number"
                value={formData.berths.coal}
                onChange={(e) => setFormData({ ...formData, berths: { ...formData.berths, coal: parseInt(e.target.value) } })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Limestone Berths *</label>
              <input
                type="number"
                value={formData.berths.limestone}
                onChange={(e) => setFormData({ ...formData, berths: { ...formData.berths, limestone: parseInt(e.target.value) } })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Port Charges (₹/MT)</label>
              <input
                type="number"
                value={formData.charges.portCharges}
                onChange={(e) => setFormData({ ...formData, charges: { ...formData.charges, portCharges: parseInt(e.target.value) } })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Demurrage Rate (₹/day)</label>
              <input
                type="number"
                value={formData.charges.demurrageRate}
                onChange={(e) => setFormData({ ...formData, charges: { ...formData.charges, demurrageRate: parseInt(e.target.value) } })}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary"
              />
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
              {port ? 'Update Port' : 'Add Port'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PortModal;
