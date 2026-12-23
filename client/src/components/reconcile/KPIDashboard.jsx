/**
 * KPI Dashboard Component
 * Summary KPIs for reconciliation
 */

import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    TrendingUp, Clock, Ship, DollarSign,
    CheckCircle, AlertTriangle, RefreshCw
} from 'lucide-react';

const KPIDashboard = ({ planId, versionId }) => {
    const [kpis, setKpis] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchKPIs();
    }, [planId, versionId]);

    const fetchKPIs = async () => {
        try {
            setLoading(true);
            const params = {};
            if (planId) params.planId = planId;
            if (versionId) params.versionId = versionId;

            const response = await api.get('/reconcile/kpis', { params });
            setKpis(response.data.kpis);
        } catch (error) {
            console.error('Error fetching KPIs:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (value) => {
        if (!value) return '₹0';
        if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
        if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
        return `₹${value.toLocaleString()}`;
    };

    if (loading) {
        return (
            <div className="bg-white rounded-lg shadow p-8 text-center">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-gray-400" />
                <p className="text-gray-500">Loading KPIs...</p>
            </div>
        );
    }

    if (!kpis) {
        return (
            <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
                No KPI data available
            </div>
        );
    }

    const kpiCards = [
        {
            title: 'Total Matches',
            value: kpis.totalMatches,
            icon: Ship,
            color: 'blue',
            subtitle: `${kpis.reconciledCount} reconciled, ${kpis.pendingCount} pending`
        },
        {
            title: 'On-Time Delivery',
            value: `${kpis.onTimeDeliveryPct?.toFixed(1) || 0}%`,
            icon: Clock,
            color: kpis.onTimeDeliveryPct >= 80 ? 'green' : 'yellow',
            subtitle: 'ETA drift < 8 hours'
        },
        {
            title: 'Planned Demurrage',
            value: formatCurrency(kpis.totalPlannedDemurrage),
            icon: DollarSign,
            color: 'gray',
            subtitle: 'Total planned'
        },
        {
            title: 'Actual Demurrage',
            value: formatCurrency(kpis.totalActualDemurrage),
            icon: DollarSign,
            color: kpis.totalActualDemurrage > kpis.totalPlannedDemurrage ? 'red' : 'green',
            subtitle: `Delta: ${formatCurrency(kpis.totalActualDemurrage - kpis.totalPlannedDemurrage)}`
        },
        {
            title: 'Avg ETA Drift',
            value: `${kpis.avgEtaDrift?.toFixed(1) || 0}h`,
            icon: TrendingUp,
            color: kpis.avgEtaDrift <= 8 ? 'green' : 'orange',
            subtitle: 'Average hours'
        },
        {
            title: 'Disputed',
            value: kpis.disputedCount || 0,
            icon: AlertTriangle,
            color: kpis.disputedCount > 0 ? 'red' : 'green',
            subtitle: 'Matches in dispute'
        }
    ];

    const getColorClasses = (color) => {
        const colors = {
            blue: 'bg-blue-100 text-blue-600 border-blue-200',
            green: 'bg-green-100 text-green-600 border-green-200',
            yellow: 'bg-yellow-100 text-yellow-600 border-yellow-200',
            red: 'bg-red-100 text-red-600 border-red-200',
            orange: 'bg-orange-100 text-orange-600 border-orange-200',
            gray: 'bg-gray-100 text-gray-600 border-gray-200'
        };
        return colors[color] || colors.gray;
    };

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {kpiCards.map((kpi, index) => (
                <div
                    key={index}
                    className={`bg-white rounded-lg shadow p-4 border-l-4 ${getColorClasses(kpi.color).split(' ')[2]}`}
                >
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-sm text-gray-600 mb-1">{kpi.title}</p>
                            <p className="text-2xl font-bold text-gray-900">{kpi.value}</p>
                            <p className="text-xs text-gray-500 mt-1">{kpi.subtitle}</p>
                        </div>
                        <div className={`p-2 rounded-lg ${getColorClasses(kpi.color).split(' ').slice(0, 2).join(' ')}`}>
                            <kpi.icon className="w-5 h-5" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export default KPIDashboard;
