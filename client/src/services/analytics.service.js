import api from './api';

export const analyticsService = {
  // Get dashboard analytics
  getDashboardAnalytics: async () => {
    const response = await api.get('/analytics/dashboard');
    return response.data;
  },

  // Get cost trends
  getCostTrends: async (startDate, endDate) => {
    const response = await api.get('/analytics/cost-trends', {
      params: { startDate, endDate },
    });
    return response.data;
  },

  // Get performance metrics
  getPerformanceMetrics: async () => {
    const response = await api.get('/analytics/performance');
    return response.data;
  },

  // Get port efficiency
  getPortEfficiency: async () => {
    const response = await api.get('/analytics/port-efficiency');
    return response.data;
  },

  // Get plant analytics
  getPlantAnalytics: async (plantId) => {
    const response = await api.get(`/analytics/plant/${plantId}`);
    return response.data;
  },

  // Get vessel performance
  getVesselPerformance: async () => {
    const response = await api.get('/analytics/vessel-performance');
    return response.data;
  },
};
