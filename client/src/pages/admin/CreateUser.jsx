import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Mail, Lock, Shield, Building2, Anchor, Save } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

const CreateUser = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [roles, setRoles] = useState([]);
    const [plants, setPlants] = useState([]);
    const [ports, setPorts] = useState([]);

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        confirmPassword: '',
        firstName: '',
        lastName: '',
        role: 'planner',
        plantAccess: [],
        portAccess: []
    });

    useEffect(() => {
        fetchRoles();
        fetchPlants();
        fetchPorts();
    }, []);

    const fetchRoles = async () => {
        try {
            const response = await api.get('/user-management/roles');
            setRoles(response.data.roles || []);
        } catch (error) {
            console.error('Error fetching roles:', error);
            toast.error('Failed to load roles');
        }
    };

    const fetchPlants = async () => {
        try {
            const response = await api.get('/user-management/plants');
            setPlants(response.data.plants || []);
        } catch (error) {
            console.error('Error fetching plants:', error);
        }
    };

    const fetchPorts = async () => {
        try {
            const response = await api.get('/user-management/ports');
            setPorts(response.data.ports || []);
        } catch (error) {
            console.error('Error fetching ports:', error);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (formData.password !== formData.confirmPassword) {
            toast.error('Passwords do not match');
            return;
        }

        if (formData.password.length < 6) {
            toast.error('Password must be at least 6 characters');
            return;
        }

        setLoading(true);

        try {
            const selectedRole = roles.find(r => r.name === formData.role);

            await api.post('/user-management/users', {
                email: formData.email,
                password: formData.password,
                firstName: formData.firstName,
                lastName: formData.lastName,
                role: formData.role,
                roles: selectedRole ? [selectedRole._id] : [],
                plantAccess: formData.plantAccess,
                portAccess: formData.portAccess
            });

            toast.success('User created successfully');
            navigate('/admin/users');
        } catch (error) {
            console.error('Error creating user:', error);
            toast.error(error.response?.data?.message || 'Failed to create user');
        } finally {
            setLoading(false);
        }
    };

    const handlePlantToggle = (plantCode) => {
        setFormData(prev => ({
            ...prev,
            plantAccess: prev.plantAccess.includes(plantCode)
                ? prev.plantAccess.filter(p => p !== plantCode)
                : [...prev.plantAccess, plantCode]
        }));
    };

    const handlePortToggle = (portCode) => {
        setFormData(prev => ({
            ...prev,
            portAccess: prev.portAccess.includes(portCode)
                ? prev.portAccess.filter(p => p !== portCode)
                : [...prev.portAccess, portCode]
        }));
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/admin/users')}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Create New User</h1>
                        <p className="text-gray-600 mt-1">Add a new user to the system</p>
                    </div>
                </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="max-w-4xl">
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
                    {/* Basic Information */}
                    <div className="p-6 border-b border-gray-200">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <User className="w-5 h-5" />
                            Basic Information
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    First Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.firstName}
                                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="John"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Last Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.lastName}
                                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="Doe"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                                    <Mail className="w-4 h-4" />
                                    Email Address *
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="john.doe@company.com"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Password */}
                    <div className="p-6 border-b border-gray-200">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <Lock className="w-5 h-5" />
                            Password
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Password * (min 6 characters)
                                </label>
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="••••••••"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Confirm Password *
                                </label>
                                <input
                                    type="password"
                                    required
                                    value={formData.confirmPassword}
                                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Role Selection */}
                    <div className="p-6 border-b border-gray-200">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <Shield className="w-5 h-5" />
                            Role & Permissions
                        </h2>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Select Role *
                            </label>
                            <select
                                value={formData.role}
                                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            >
                                {roles.map((role) => (
                                    <option key={role._id} value={role.name}>
                                        {role.displayName} - {role.description}
                                    </option>
                                ))}
                            </select>
                            <p className="text-sm text-gray-500 mt-2">
                                {roles.find(r => r.name === formData.role)?.permissions.length || 0} permissions included
                            </p>
                        </div>
                    </div>

                    {/* Plant Access */}
                    <div className="p-6 border-b border-gray-200">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <Building2 className="w-5 h-5" />
                            Plant Access (Optional)
                        </h2>
                        <p className="text-sm text-gray-600 mb-4">
                            Leave empty to grant access to all plants, or select specific plants
                        </p>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {plants.map((plant) => (
                                <label
                                    key={plant._id}
                                    className="flex items-center gap-2 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer"
                                >
                                    <input
                                        type="checkbox"
                                        checked={formData.plantAccess.includes(plant.code)}
                                        onChange={() => handlePlantToggle(plant.code)}
                                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                                    />
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">{plant.name}</p>
                                        <p className="text-xs text-gray-500">{plant.code}</p>
                                    </div>
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* Port Access */}
                    <div className="p-6">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <Anchor className="w-5 h-5" />
                            Port Access (Optional)
                        </h2>
                        <p className="text-sm text-gray-600 mb-4">
                            Leave empty to grant access to all ports, or select specific ports
                        </p>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {ports.map((port) => (
                                <label
                                    key={port._id}
                                    className="flex items-center gap-2 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer"
                                >
                                    <input
                                        type="checkbox"
                                        checked={formData.portAccess.includes(port.code)}
                                        onChange={() => handlePortToggle(port.code)}
                                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                                    />
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">{port.name}</p>
                                        <p className="text-xs text-gray-500">{port.code}</p>
                                    </div>
                                </label>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-3 mt-6">
                    <button
                        type="submit"
                        disabled={loading}
                        className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        <Save className="w-4 h-4" />
                        {loading ? 'Creating...' : 'Create User'}
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/admin/users')}
                        className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    );
};

export default CreateUser;
