import { useState, useEffect } from 'react';
import { vesselService } from '../services/vessel.service';
import { toast } from 'react-hot-toast';

export const useVessels = () => {
  const [vessels, setVessels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchVessels = async () => {
    try {
      setLoading(true);
      const data = await vesselService.getAllVessels();
      setVessels(data);
      setError(null);
    } catch (err) {
      setError(err.message);
      toast.error('Failed to fetch vessels');
    } finally {
      setLoading(false);
    }
  };

  const createVessel = async (vesselData) => {
    try {
      const newVessel = await vesselService.createVessel(vesselData);
      setVessels([...vessels, newVessel]);
      toast.success('Vessel created successfully');
      return newVessel;
    } catch (err) {
      toast.error('Failed to create vessel');
      throw err;
    }
  };

  const updateVessel = async (id, vesselData) => {
    try {
      const updatedVessel = await vesselService.updateVessel(id, vesselData);
      setVessels(vessels.map(v => v.id === id ? updatedVessel : v));
      toast.success('Vessel updated successfully');
      return updatedVessel;
    } catch (err) {
      toast.error('Failed to update vessel');
      throw err;
    }
  };

  const deleteVessel = async (id) => {
    try {
      await vesselService.deleteVessel(id);
      setVessels(vessels.filter(v => v.id !== id));
      toast.success('Vessel deleted successfully');
    } catch (err) {
      toast.error('Failed to delete vessel');
      throw err;
    }
  };

  useEffect(() => {
    fetchVessels();
  }, []);

  return {
    vessels,
    loading,
    error,
    fetchVessels,
    createVessel,
    updateVessel,
    deleteVessel,
  };
};
