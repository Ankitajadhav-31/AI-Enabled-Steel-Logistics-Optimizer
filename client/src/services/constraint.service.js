import api from './api';

export const constraintService = {
  // Get all constraints
  getAllConstraints: async () => {
    const response = await api.get('/constraints');
    return response.data;
  },

  // Update constraints
  updateConstraints: async (constraintData) => {
    const response = await api.put('/constraints', constraintData);
    return response.data;
  },

  // Reset constraints to defaults
  resetConstraints: async () => {
    const response = await api.post('/constraints/reset');
    return response.data;
  },

  // Get constraint validation
  validateConstraints: async (constraintData) => {
    const response = await api.post('/constraints/validate', constraintData);
    return response.data;
  },
};
