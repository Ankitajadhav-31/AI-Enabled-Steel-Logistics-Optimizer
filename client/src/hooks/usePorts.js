import { useState, useEffect } from 'react';
import { portService } from '../services/port.service';
import { toast } from 'react-hot-toast';

export const usePorts = () => {
  const [ports, setPorts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchPorts = async () => {
    try {
      setLoading(true);
      const data = await portService.getAllPorts();
      setPorts(data);
      setError(null);
    } catch (err) {
      setError(err.message);
      toast.error('Failed to fetch ports');
    } finally {
      setLoading(false);
    }
  };

  const createPort = async (portData) => {
    try {
      const newPort = await portService.createPort(portData);
      setPorts([...ports, newPort]);
      toast.success('Port created successfully');
      return newPort;
    } catch (err) {
      toast.error('Failed to create port');
      throw err;
    }
  };

  const updatePort = async (id, portData) => {
    try {
      const updatedPort = await portService.updatePort(id, portData);
      setPorts(ports.map(p => p.id === id ? updatedPort : p));
      toast.success('Port updated successfully');
      return updatedPort;
    } catch (err) {
      toast.error('Failed to update port');
      throw err;
    }
  };

  const deletePort = async (id) => {
    try {
      await portService.deletePort(id);
      setPorts(ports.filter(p => p.id !== id));
      toast.success('Port deleted successfully');
    } catch (err) {
      toast.error('Failed to delete port');
      throw err;
    }
  };

  useEffect(() => {
    fetchPorts();
  }, []);

  return {
    ports,
    loading,
    error,
    fetchPorts,
    createPort,
    updatePort,
    deletePort,
  };
};
