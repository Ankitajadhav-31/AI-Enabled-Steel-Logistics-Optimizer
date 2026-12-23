/**
 * Custom Hook for ML Predictions
 * Provides functions to get delay, demurrage, and cost predictions
 */

import { useState } from 'react';
import axios from '../services/api';
import toast from 'react-hot-toast';

export const usePredictions = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [predictions, setPredictions] = useState(null);

  /**
   * Predict vessel delay at discharge port
   */
  const predictDelay = async (vesselId, portCode) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await axios.post(
        `/predictions/delay/${vesselId}`,
        { portCode }
      );
      
      if (response.data.success) {
        toast.success('Delay prediction completed');
        return response.data.prediction;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Delay prediction failed';
      setError(errorMsg);
      toast.error(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Predict demurrage risk
   */
  const predictDemurrage = async (vesselId, portCode) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await axios.post(
        `/predictions/demurrage/${vesselId}`,
        { portCode }
      );
      
      if (response.data.success) {
        toast.success('Demurrage risk calculated');
        return response.data.prediction;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Demurrage prediction failed';
      setError(errorMsg);
      toast.error(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Predict logistics cost
   */
  const predictCost = async (vesselId, portCode) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await axios.post(
        `/predictions/cost/${vesselId}`,
        { portCode }
      );
      
      if (response.data.success) {
        toast.success('Cost prediction completed');
        return response.data.prediction;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Cost prediction failed';
      setError(errorMsg);
      toast.error(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Get all predictions at once
   */
  const predictAll = async (vesselId, portCode) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await axios.post(
        `/predictions/all/${vesselId}`,
        { portCode }
      );
      
      if (response.data.success) {
        setPredictions(response.data.predictions);
        toast.success('All predictions completed');
        return response.data.predictions;
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Predictions failed';
      setError(errorMsg);
      toast.error(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Check ML API health
   */
  const checkHealth = async () => {
    try {
      const response = await axios.get('/predictions/health');
      return response.data;
    } catch (err) {
      console.error('ML API health check failed:', err);
      return { success: false, mlApi: { status: 'unhealthy' } };
    }
  };

  return {
    predictDelay,
    predictDemurrage,
    predictCost,
    predictAll,
    checkHealth,
    loading,
    error,
    predictions
  };
};
