import api from './api';

export const alertService = {
  // Get all alerts
  getAllAlerts: async () => {
    const response = await api.get('/alerts');
    return response.data.data; // Extract the data array
  },

  // Mark alert as read
  markAsRead: async (id) => {
    const response = await api.put(`/alerts/${id}/read`);
    return response.data.data;
  },

  // Mark all alerts as read
  markAllAsRead: async () => {
    const response = await api.put('/alerts/read-all');
    return response.data;
  },

  // Resolve alert
  resolveAlert: async (id) => {
    const response = await api.put(`/alerts/${id}/resolve`);
    return response.data.data;
  },

  // Delete alert
  deleteAlert: async (id) => {
    const response = await api.delete(`/alerts/${id}`);
    return response.data;
  },

  // Get alert statistics
  getAlertStats: async () => {
    const response = await api.get('/alerts/stats');
    return response.data;
  },
};
