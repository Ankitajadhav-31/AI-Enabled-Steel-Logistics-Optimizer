import api from './api';

export const whatIfService = {
  // Run what-if analysis
  runWhatIfAnalysis: async (scenarioData) => {
    const response = await api.post('/whatif/analyze', scenarioData);
    return response.data;
  },

  // Save scenario
  saveScenario: async (scenarioData) => {
    const response = await api.post('/whatif/scenarios', scenarioData);
    return response.data;
  },

  // Get saved scenarios
  getSavedScenarios: async () => {
    const response = await api.get('/whatif/scenarios');
    return response.data;
  },

  // Get scenario by ID
  getScenarioById: async (id) => {
    const response = await api.get(`/whatif/scenarios/${id}`);
    return response.data;
  },

  // Delete scenario
  deleteScenario: async (id) => {
    const response = await api.delete(`/whatif/scenarios/${id}`);
    return response.data;
  },

  // Compare scenarios
  compareScenarios: async (scenarioIds) => {
    const response = await api.post('/whatif/compare', { scenarioIds });
    return response.data;
  },
};
