import api from './api';

export const reportService = {
  // Get all reports
  getAllReports: async () => {
    const response = await api.get('/reports');
    return response.data;
  },

  // Generate report
  generateReport: async (reportType, params) => {
    const response = await api.post('/reports/generate', { reportType, params });
    return response.data;
  },

  // Download report
  downloadReport: async (id, format = 'pdf') => {
    const response = await api.get(`/reports/${id}/download`, {
      params: { format },
      responseType: 'blob',
    });
    return response.data;
  },

  // Get report by ID
  getReportById: async (id) => {
    const response = await api.get(`/reports/${id}`);
    return response.data;
  },

  // Delete report
  deleteReport: async (id) => {
    const response = await api.delete(`/reports/${id}`);
    return response.data;
  },
};
