import { useState, useEffect } from 'react';
import { plantService } from '../services/plant.service';
import { toast } from 'react-hot-toast';

export const usePlants = () => {
  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchPlants = async () => {
    try {
      setLoading(true);
      const data = await plantService.getAllPlants();
      setPlants(data);
      setError(null);
    } catch (err) {
      setError(err.message);
      toast.error('Failed to fetch plants');
    } finally {
      setLoading(false);
    }
  };

  const createPlant = async (plantData) => {
    try {
      const newPlant = await plantService.createPlant(plantData);
      setPlants([...plants, newPlant]);
      toast.success('Plant created successfully');
      return newPlant;
    } catch (err) {
      toast.error('Failed to create plant');
      throw err;
    }
  };

  const updatePlant = async (id, plantData) => {
    try {
      const updatedPlant = await plantService.updatePlant(id, plantData);
      setPlants(plants.map(p => p.id === id ? updatedPlant : p));
      toast.success('Plant updated successfully');
      return updatedPlant;
    } catch (err) {
      toast.error('Failed to update plant');
      throw err;
    }
  };

  const deletePlant = async (id) => {
    try {
      await plantService.deletePlant(id);
      setPlants(plants.filter(p => p.id !== id));
      toast.success('Plant deleted successfully');
    } catch (err) {
      toast.error('Failed to delete plant');
      throw err;
    }
  };

  useEffect(() => {
    fetchPlants();
  }, []);

  return {
    plants,
    loading,
    error,
    fetchPlants,
    createPlant,
    updatePlant,
    deletePlant,
  };
};
