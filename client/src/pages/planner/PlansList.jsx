import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

const STATUS_COLORS = {
    DRAFT: 'bg-gray-200 text-gray-800',
    SIMULATED: 'bg-blue-200 text-blue-800',
    SUBMITTED: 'bg-yellow-200 text-yellow-800',
    APPROVED: 'bg-green-200 text-green-800',
    ACTIVE: 'bg-green-500 text-white',
    COMPLETED: 'bg-purple-200 text-purple-800',
    ARCHIVED: 'bg-gray-400 text-gray-700'
};

export default function PlansList() {
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({ status: '', tag: '', owner: '' });

    useEffect(() => {
        fetchPlans();
    }, [filters]);

    const fetchPlans = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (filters.status) params.append('status', filters.status);
            if (filters.tag) params.append('tag', filters.tag);
            if (filters.owner) params.append('owner', filters.owner);

            const response = await api.get(`/plans?${params.toString()}`);
            setPlans(response.data.data || []);
        } catch (error) {
            console.error('Failed to fetch plans:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateDraft = () => {
        window.location.href = '/planner/plans/new';
    };

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">Dispatch Plans</h1>
                <button
                    onClick={handleCreateDraft}
                    className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                    + Create Draft
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded shadow mb-6 flex gap-4">
                <select
                    value={filters.status}
                    onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                    className="border rounded px-3 py-2"
                >
                    <option value="">All Statuses</option>
                    <option value="DRAFT">Draft</option>
                    <option value="SIMULATED">Simulated</option>
                    <option value="SUBMITTED">Submitted</option>
                    <option value="APPROVED">Approved</option>
                    <option value="ACTIVE">Active</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="ARCHIVED">Archived</option>
                </select>

                <input
                    type="text"
                    placeholder="Filter by tag..."
                    value={filters.tag}
                    onChange={(e) => setFilters({ ...filters, tag: e.target.value })}
                    className="border rounded px-3 py-2"
                />

                <button
                    onClick={() => setFilters({ status: '', tag: '', owner: '' })}
                    className="text-blue-600 hover:underline"
                >
                    Clear Filters
                </button>
            </div>

            {/* Plans List */}
            {loading ? (
                <div className="text-center py-12">Loading plans...</div>
            ) : plans.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                    No plans found. Create your first plan to get started.
                </div>
            ) : (
                <div className="grid gap-4">
                    {plans.map((plan) => (
                        <Link
                            key={plan.planId}
                            to={`/planner/plans/${plan.planId}`}
                            className="bg-white p-6 rounded shadow hover:shadow-lg transition"
                        >
                            <div className="flex justify-between items-start">
                                <div className="flex-1">
                                    <h3 className="text-xl font-semibold mb-2">{plan.name}</h3>
                                    <p className="text-sm text-gray-600 mb-2">ID: {plan.planId}</p>

                                    <div className="flex gap-2 mb-3">
                                        {plan.tags?.map((tag) => (
                                            <span key={tag} className="text-xs bg-gray-100 px-2 py-1 rounded">
                                                {tag}
                                            </span>
                                        ))}
                                    </div>

                                    <div className="text-sm text-gray-600">
                                        <p>Plants: {plan.coverage?.plants?.join(', ') || 'N/A'}</p>
                                        <p>Ports: {plan.coverage?.ports?.join(', ') || 'N/A'}</p>
                                        <p>Last Updated: {new Date(plan.lastUpdated).toLocaleString()}</p>
                                    </div>
                                </div>

                                <div className="text-right">
                                    <span className={`inline-block px-3 py-1 rounded text-sm font-medium ${STATUS_COLORS[plan.status]}`}>
                                        {plan.status}
                                    </span>
                                    {plan.activeFrom && (
                                        <p className="text-xs text-gray-500 mt-2">
                                            Active from: {new Date(plan.activeFrom).toLocaleDateString()}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
