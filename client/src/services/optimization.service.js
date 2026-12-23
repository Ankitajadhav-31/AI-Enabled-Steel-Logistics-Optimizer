import api from './api';

export const optimizationService = {
  // Run optimization
  runOptimization: async (optimizationData) => {
    const response = await api.post('/optimization/run', optimizationData);
    return response.data;
  },

  // Get optimization results
  getOptimizationResults: async (id) => {
    const response = await api.get(`/optimization/results/${id}`);
    return response.data;
  },

  // Get all optimization history
  getOptimizationHistory: async () => {
    const response = await api.get('/optimization/history');
    return response.data;
  },

  // Get latest optimization
  getLatestOptimization: async () => {
    const response = await api.get('/optimization/latest');
    return response.data;
  },

  // Export optimization results
  exportResults: async (id, format = 'excel') => {
    const response = await api.get(`/optimization/export/${id}`, {
      params: { format },
      responseType: 'blob',
    });
    return response.data;
  },
};
