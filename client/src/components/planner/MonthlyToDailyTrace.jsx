/**
 * Monthly To Daily Trace Component
 * Shows traceability from monthly allocation lines to daily assignments
 */

import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    GitBranch, Calendar, Ship, Package, AlertTriangle,
    TrendingUp, TrendingDown, Check, Clock, RefreshCw
} from 'lucide-react';

const MonthlyToDailyTrace = ({ monthlyPlanId, monthlyLineId }) => {
    const [links, setLinks] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (monthlyLineId) {
            fetchTraceability();
        }
    }, [monthlyPlanId, monthlyLineId]);

    const fetchTraceability = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/scheduler/traceability/${monthlyLineId}`, {
                params: { monthlyPlanId }
            });
            setLinks(res.data.links || []);
            setStats(res.data.stats);
        } catch (error) {
            console.error('Error fetching traceability:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString('en-IN', {
            day: '2-digit', month: 'short'
        });
    };

    const getStatusColor = (status) => {
        const colors = {
            PLANNED: 'bg-gray-100 text-gray-700',
            SCHEDULED: 'bg-blue-100 text-blue-700',
            IN_PROGRESS: 'bg-yellow-100 text-yellow-700',
            COMPLETED: 'bg-green-100 text-green-700',
            EXCEPTION: 'bg-red-100 text-red-700',
            CANCELLED: 'bg-gray-200 text-gray-500'
        };
        return colors[status] || 'bg-gray-100 text-gray-700';
    };

    if (loading) {
        return (
            <div className="p-8 text-center">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-gray-400" />
                <p className="text-gray-500">Loading traceability...</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Stats Summary */}
            {stats && (
                <div className="bg-white rounded-lg shadow p-4">
                    <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                        <GitBranch className="w-4 h-4" />
                        Allocation Line Summary
                    </h3>
                    <div className="grid grid-cols-5 gap-3">
                        <div className="p-3 bg-blue-50 rounded-lg text-center">
                            <div className="text-xl font-bold text-blue-700">
                                {(stats.totalPlanned / 1000).toFixed(0)}K
                            </div>
                            <div className="text-xs text-blue-600">Planned Tons</div>
                        </div>
                        <div className="p-3 bg-green-50 rounded-lg text-center">
                            <div className="text-xl font-bold text-green-700">
                                {(stats.totalActual / 1000).toFixed(0)}K
                            </div>
                            <div className="text-xs text-green-600">Actual Tons</div>
                        </div>
                        <div className={`p-3 rounded-lg text-center ${stats.variancePercent > 0 ? 'bg-red-50' : 'bg-green-50'
                            }`}>
                            <div className={`text-xl font-bold flex items-center justify-center gap-1 ${stats.variancePercent > 0 ? 'text-red-700' : 'text-green-700'
                                }`}>
                                {stats.variancePercent > 0 ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                                {Math.abs(stats.variancePercent).toFixed(1)}%
                            </div>
                            <div className={`text-xs ${stats.variancePercent > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                Variance
                            </div>
                        </div>
                        <div className="p-3 bg-purple-50 rounded-lg text-center">
                            <div className="text-xl font-bold text-purple-700">
                                {stats.completedCount}/{stats.assignmentCount}
                            </div>
                            <div className="text-xs text-purple-600">Completed</div>
                        </div>
                        <div className="p-3 bg-orange-50 rounded-lg text-center">
                            <div className="text-xl font-bold text-orange-700">
                                {stats.exceptionCount}
                            </div>
                            <div className="text-xs text-orange-600">Exceptions</div>
                        </div>
                    </div>
                </div>
            )}

            {/* Daily Assignments Timeline */}
            <div className="bg-white rounded-lg shadow">
                <div className="p-4 border-b">
                    <h3 className="font-semibold text-gray-900">Daily Assignments</h3>
                </div>
                <div className="divide-y max-h-[400px] overflow-y-auto">
                    {links.length === 0 ? (
                        <div className="p-8 text-center text-gray-500">
                            <Calendar className="w-10 h-10 mx-auto mb-2 opacity-50" />
                            No daily assignments linked yet
                        </div>
                    ) : (
                        links.map(link => (
                            <div key={link.linkId} className="p-4 hover:bg-gray-50">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-3">
                                        <Calendar className="w-4 h-4 text-gray-400" />
                                        <span className="font-medium">{formatDate(link.date)}</span>
                                        <span className={`px-2 py-0.5 text-xs rounded-full ${getStatusColor(link.status)}`}>
                                            {link.status}
                                        </span>
                                        {link.hasException && (
                                            <AlertTriangle className="w-4 h-4 text-red-500" />
                                        )}
                                    </div>
                                    <span className="text-sm text-gray-500">{link.assignmentId}</span>
                                </div>
                                <div className="grid grid-cols-4 gap-4 text-sm">
                                    <div>
                                        <span className="text-gray-500">Planned:</span>
                                        <span className="ml-1 font-medium">{(link.plannedTons / 1000).toFixed(1)}K</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Actual:</span>
                                        <span className="ml-1 font-medium">{(link.actualTons / 1000).toFixed(1)}K</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Variance:</span>
                                        <span className={`ml-1 font-medium ${link.variancePercent > 5 ? 'text-red-600' :
                                                link.variancePercent < -5 ? 'text-green-600' :
                                                    'text-gray-700'
                                            }`}>
                                            {link.variancePercent > 0 ? '+' : ''}{link.variancePercent?.toFixed(1) || 0}%
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        {link.status === 'COMPLETED' ? (
                                            <Check className="w-4 h-4 text-green-500 inline" />
                                        ) : (
                                            <Clock className="w-4 h-4 text-gray-400 inline" />
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

export default MonthlyToDailyTrace;
