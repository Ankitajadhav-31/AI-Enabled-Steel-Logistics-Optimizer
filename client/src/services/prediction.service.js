import api from './api';

export const predictionService = {
  // Get AI predictions
  getPredictions: async (vesselData) => {
    const response = await api.post('/predictions/generate', vesselData);
    return response.data;
  },

  // Get demurrage predictions
  getDemurragePredictions: async (vesselId) => {
    const response = await api.get(`/predictions/demurrage/${vesselId}`);
    return response.data;
  },

  // Get port congestion predictions
  getPortCongestionPredictions: async (portId) => {
    const response = await api.get(`/predictions/port-congestion/${portId}`);
    return response.data;
  },

  // Get stock level predictions
  getStockPredictions: async (plantId) => {
    const response = await api.get(`/predictions/stock/${plantId}`);
    return response.data;
  },
};
