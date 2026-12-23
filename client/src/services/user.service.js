import api from './api';

export const userService = {
  // Get all users (Admin/Super-Admin only)
  getAllUsers: async () => {
    const response = await api.get('/user-management/users');
    return response.data.users; // Extract the users array from the response
  },

  // Get user by ID
  getUserById: async (id) => {
    const response = await api.get(`/users/${id}`);
    return response.data.data;
  },

  // Create new user (Admin/Super-Admin only)
  createUser: async (userData) => {
    const response = await api.post('/user-management/users', userData);
    return response.data.user;
  },

  // Update user (Admin/Super-Admin only)
  updateUser: async (id, userData) => {
    const response = await api.put(`/user-management/users/${id}`, userData);
    return response.data.user;
  },

  // Delete user (Super-Admin only)
  deleteUser: async (id) => {
    const response = await api.delete(`/user-management/users/${id}`);
    return response.data;
  },

  // Get all roles
  getRoles: async () => {
    const response = await api.get('/user-management/roles');
    return response.data.roles;
  },

  // Get all plants for access control
  getPlants: async () => {
    const response = await api.get('/user-management/plants');
    return response.data.plants;
  },

  // Get all ports for access control
  getPorts: async () => {
    const response = await api.get('/user-management/ports');
    return response.data.ports;
  },

  // Update user profile
  updateProfile: async (userData) => {
    const response = await api.put('/users/profile', userData);
    return response.data;
  },

  // Change password
  changePassword: async (passwordData) => {
    const response = await api.put('/users/change-password', passwordData);
    return response.data;
  },
};
