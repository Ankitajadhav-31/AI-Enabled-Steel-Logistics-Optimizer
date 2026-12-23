import api from './api';

export const vesselService = {
  // Get all vessels
  getAllVessels: async () => {
    const response = await api.get('/vessels');
    return response.data;
  },

  // Get vessel by ID
  getVesselById: async (id) => {
    const response = await api.get(`/vessels/${id}`);
    return response.data;
  },

  // Create new vessel
  createVessel: async (vesselData) => {
    const response = await api.post('/vessels', vesselData);
    return response.data;
  },

  // Update vessel
  updateVessel: async (id, vesselData) => {
    const response = await api.put(`/vessels/${id}`, vesselData);
    return response.data;
  },

  // Delete vessel
  deleteVessel: async (id) => {
    const response = await api.delete(`/vessels/${id}`);
    return response.data;
  },

  // Get vessel tracking data
  getVesselTracking: async () => {
    const response = await api.get('/vessels/tracking');
    return response.data;
  },
};
