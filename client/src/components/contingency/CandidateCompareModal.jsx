import React from 'react';
import { X, TrendingUp, TrendingDown, Minus, Ship, Clock, AlertTriangle } from 'lucide-react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
    ResponsiveContainer, Cell
} from 'recharts';

const CandidateCompareModal = ({ option, baseCostBreakdown, onClose }) => {
    if (!option) return null;

    const estimate = option.fullEstimate || option.fastEstimate;
    const baseTotal = baseCostBreakdown?.totalCostInr || 150000000;
    const baseComponents = baseCostBreakdown?.components || {};

    // Prepare waterfall data
    const waterfallData = option.waterfall || [
        { step: 'Base Total', base: baseTotal, scenario: null, delta: 0 },
        ...Object.entries(estimate?.costBreakdown?.components || {}).map(([key, value]) => ({
            step: key.replace('Inr', '').replace(/([A-Z])/g, ' $1').trim(),
            base: baseComponents[key] || 0,
            scenario: value,
            delta: value - (baseComponents[key] || 0)
        })).filter(d => d.base > 0 || d.scenario > 0),
        {
            step: 'Scenario Total',
            base: null,
            scenario: estimate?.costBreakdown?.totalCostInr,
            delta: estimate?.costDeltaInr
        }
    ];

    // Prepare comparison bar chart data
    const comparisonData = Object.entries(estimate?.costBreakdown?.components || {})
        .filter(([_, value]) => value > 0)
        .map(([key, value]) => ({
            name: key.replace('Inr', '').replace(/([A-Z])/g, ' $1').trim(),
            baseline: (baseComponents[key] || 0) / 100000,
            scenario: value / 100000
        }));

    const formatCurrency = (value) => {
        if (value === undefined || value === null) return '-';
        const absValue = Math.abs(value);
        if (absValue >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
        if (absValue >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
        return `₹${value.toLocaleString()}`;
    };

    const formatLakhs = (value) => `₹${value.toFixed(1)}L`;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-purple-600 to-indigo-600 p-4 text-white flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold">Compare: {option.name}</h2>
                        <p className="text-sm text-purple-200">{option.type} Option - Rank #{option.rank}</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto max-h-[calc(90vh-80px)]">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-4 gap-4 mb-6">
                        <div className="bg-gray-50 rounded-lg p-4">
                            <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
                                <TrendingUp className="w-4 h-4" />
                                Cost Delta
                            </div>
                            <p className={`text-2xl font-bold ${estimate?.costDeltaInr < 0 ? 'text-green-600' : 'text-red-600'
                                }`}>
                                {estimate?.costDeltaInr >= 0 ? '+' : ''}{formatCurrency(estimate?.costDeltaInr)}
                            </p>
                            <p className="text-sm text-gray-500">
                                {estimate?.costDeltaPercent?.toFixed(2)}% vs baseline
                            </p>
                        </div>

                        <div className="bg-gray-50 rounded-lg p-4">
                            <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
                                <Clock className="w-4 h-4" />
                                ETA Impact
                            </div>
                            <p className="text-2xl font-bold text-gray-900">
                                +{estimate?.etaChange?.deltaHours?.toFixed(1)}h
                            </p>
                            <p className="text-sm text-gray-500">
                                New ETA: {estimate?.etaChange?.newEta ?
                                    new Date(estimate.etaChange.newEta).toLocaleDateString() : '-'}
                            </p>
                        </div>

                        <div className="bg-gray-50 rounded-lg p-4">
                            <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
                                <AlertTriangle className="w-4 h-4" />
                                Risk Score
                            </div>
                            <p className={`text-2xl font-bold ${estimate?.riskScore < 0.3 ? 'text-green-600' :
                                    estimate?.riskScore < 0.6 ? 'text-yellow-600' : 'text-red-600'
                                }`}>
                                {((estimate?.riskScore || 0) * 100).toFixed(0)}%
                            </p>
                            <p className="text-sm text-gray-500">
                                Confidence: {((estimate?.confidence || 0) * 100).toFixed(0)}%
                            </p>
                        </div>

                        <div className="bg-gray-50 rounded-lg p-4">
                            <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
                                <Ship className="w-4 h-4" />
                                Demurrage
                            </div>
                            <div className="flex items-center gap-2">
                                {estimate?.demurrageAvoided > 0 && (
                                    <span className="text-green-600 text-sm">
                                        -{formatCurrency(estimate.demurrageAvoided)} avoided
                                    </span>
                                )}
                                {estimate?.demurrageAdded > 0 && (
                                    <span className="text-red-600 text-sm">
                                        +{formatCurrency(estimate.demurrageAdded)} added
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Cost Comparison Chart */}
                    <div className="bg-gray-50 rounded-lg p-4 mb-6">
                        <h3 className="font-semibold text-gray-900 mb-4">Cost Comparison by Component</h3>
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={comparisonData} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis type="number" tickFormatter={formatLakhs} />
                                <YAxis type="category" dataKey="name" width={120} />
                                <Tooltip formatter={(value) => formatLakhs(value)} />
                                <Legend />
                                <Bar dataKey="baseline" name="Baseline" fill="#94a3b8" />
                                <Bar dataKey="scenario" name="Scenario" fill="#8b5cf6" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Waterfall Table */}
                    <div className="bg-gray-50 rounded-lg p-4 mb-6">
                        <h3 className="font-semibold text-gray-900 mb-4">Cost Waterfall</h3>
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-gray-200">
                                    <th className="text-left py-2 px-3">Component</th>
                                    <th className="text-right py-2 px-3">Baseline</th>
                                    <th className="text-right py-2 px-3">Scenario</th>
                                    <th className="text-right py-2 px-3">Delta</th>
                                </tr>
                            </thead>
                            <tbody>
                                {waterfallData.map((row, i) => (
                                    <tr key={i} className={`border-b border-gray-100 ${row.step.includes('Total') ? 'bg-gray-100 font-semibold' : ''
                                        }`}>
                                        <td className="py-2 px-3">{row.step}</td>
                                        <td className="text-right py-2 px-3">
                                            {row.base !== null ? formatCurrency(row.base) : '-'}
                                        </td>
                                        <td className="text-right py-2 px-3">
                                            {row.scenario !== null ? formatCurrency(row.scenario) : '-'}
                                        </td>
                                        <td className={`text-right py-2 px-3 ${row.delta > 0 ? 'text-red-600' :
                                                row.delta < 0 ? 'text-green-600' : ''
                                            }`}>
                                            {row.delta !== 0 && (
                                                <span className="flex items-center justify-end gap-1">
                                                    {row.delta > 0 ? <TrendingUp className="w-3 h-3" /> :
                                                        row.delta < 0 ? <TrendingDown className="w-3 h-3" /> :
                                                            <Minus className="w-3 h-3" />}
                                                    {row.delta > 0 ? '+' : ''}{formatCurrency(row.delta)}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Implementation Actions */}
                    <div className="bg-gray-50 rounded-lg p-4">
                        <h3 className="font-semibold text-gray-900 mb-4">Implementation Actions</h3>
                        <div className="space-y-3">
                            {(option.implementationActions || []).map((action, i) => (
                                <div key={i} className="flex items-start gap-3 bg-white p-3 rounded-lg border border-gray-200">
                                    <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-sm font-medium">
                                        {i + 1}
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-medium text-gray-900">{action.action}</p>
                                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                                            <span>Responsible: {action.responsible}</span>
                                            {action.deadline && (
                                                <span>Deadline: {new Date(action.deadline).toLocaleString()}</span>
                                            )}
                                        </div>
                                    </div>
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${action.status === 'COMPLETE' ? 'bg-green-100 text-green-700' :
                                            action.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' :
                                                'bg-gray-100 text-gray-700'
                                        }`}>
                                        {action.status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Approvals Required */}
                    {option.approvalsRequired?.length > 0 && (
                        <div className="bg-yellow-50 rounded-lg p-4 mt-4">
                            <h3 className="font-semibold text-yellow-800 mb-3">Approvals Required</h3>
                            <div className="space-y-2">
                                {option.approvalsRequired.map((approval, i) => (
                                    <div key={i} className="flex items-center justify-between bg-white p-3 rounded-lg border border-yellow-200">
                                        <div>
                                            <p className="font-medium text-gray-900">{approval.role}</p>
                                            <p className="text-sm text-gray-500">{approval.reason}</p>
                                        </div>
                                        {approval.approved ? (
                                            <span className="text-green-600 text-sm">
                                                ✓ Approved by {approval.approvedBy}
                                            </span>
                                        ) : (
                                            <span className="text-yellow-600 text-sm">Pending</span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CandidateCompareModal;
