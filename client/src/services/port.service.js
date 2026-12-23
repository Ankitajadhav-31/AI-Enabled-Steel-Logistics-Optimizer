import api from './api';

export const portService = {
  // Get all ports
  getAllPorts: async () => {
    const response = await api.get('/ports');
    return response.data;
  },

  // Get port by ID
  getPortById: async (id) => {
    const response = await api.get(`/ports/${id}`);
    return response.data;
  },

  // Create new port
  createPort: async (portData) => {
    const response = await api.post('/ports', portData);
    return response.data;
  },

  // Update port
  updatePort: async (id, portData) => {
    const response = await api.put(`/ports/${id}`, portData);
    return response.data;
  },

  // Delete port
  deletePort: async (id) => {
    const response = await api.delete(`/ports/${id}`);
    return response.data;
  },

  // Get port congestion data
  getPortCongestion: async () => {
    const response = await api.get('/ports/congestion');
    return response.data;
  },
};
