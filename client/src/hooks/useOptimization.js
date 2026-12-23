/**
 * Custom Hook for Optimization Engine
 * Provides functions to run optimization and what-if analysis
 */

import { useState } from 'react';
import axios from '../services/api';
import toast from 'react-hot-toast';

export const useOptimization = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  /**
   * Run optimization for vessel-port-plant allocation
   */
  const runOptimization = async (options = {}) => {
    setLoading(true);
    setError(null);

    try {
      const response = await axios.post('/optimization/run', options);

      if (response.data.success) {
        setResult(response.data.data);
        toast.success('Optimization completed successfully');
        return response.data.data;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Optimization failed';
      setError(errorMsg);
      toast.error(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Run AI-enhanced optimization with ML-predicted demurrage
   */
  const runAIOptimization = async (options = {}) => {
    setLoading(true);
    setError(null);

    try {
      const response = await axios.post('/optimization/run-with-ai', options);

      if (response.data.success) {
        setResult(response.data.data);
        toast.success('AI-enhanced optimization completed');
        return response.data.data;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'AI optimization failed';
      setError(errorMsg);
      toast.error(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Run what-if analysis with multiple scenarios
   */
  const runWhatIfAnalysis = async (scenarios) => {
    setLoading(true);
    setError(null);

    try {
      const response = await axios.post('/optimization/what-if', { scenarios });

      if (response.data.success) {
        toast.success('What-if analysis completed');
        return response.data.data;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'What-if analysis failed';
      setError(errorMsg);
      toast.error(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Check optimization service health
   */
  const checkServiceHealth = async () => {
    try {
      const response = await axios.get('/optimization/status');
      return response.data;
    } catch (err) {
      console.error('Optimization service health check failed:', err);
      return { success: false, data: { status: 'unavailable' } };
    }
  };

  return {
    runOptimization,
    runAIOptimization,
    runWhatIfAnalysis,
    checkServiceHealth,
    loading,
    error,
    result
  };
};
