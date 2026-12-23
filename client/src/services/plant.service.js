import api from './api';

export const plantService = {
  // Get all plants
  getAllPlants: async () => {
    const response = await api.get('/plants');
    return response.data;
  },

  // Get plant by ID
  getPlantById: async (id) => {
    const response = await api.get(`/plants/${id}`);
    return response.data;
  },

  // Create new plant
  createPlant: async (plantData) => {
    const response = await api.post('/plants', plantData);
    return response.data;
  },

  // Update plant
  updatePlant: async (id, plantData) => {
    const response = await api.put(`/plants/${id}`, plantData);
    return response.data;
  },

  // Delete plant
  deletePlant: async (id) => {
    const response = await api.delete(`/plants/${id}`);
    return response.data;
  },

  // Get plant stock levels
  getPlantStocks: async () => {
    const response = await api.get('/plants/stocks');
    return response.data;
  },

  // Update plant stock
  updatePlantStock: async (id, stockData) => {
    const response = await api.put(`/plants/${id}/stock`, stockData);
    return response.data;
  },
};
