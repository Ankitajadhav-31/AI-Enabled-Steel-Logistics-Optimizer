import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';

/**
 * WaterfallChart Component
 * Displays cost deltas as a waterfall visualization
 * 
 * @param {Array} data - Array of { step, base, scenario, delta, explanation }
 * @param {string} title - Chart title
 */
const WaterfallChart = ({ data = [], title = 'Cost Delta Waterfall' }) => {
    // Transform data for waterfall display
    const chartData = data
        .filter(d => d.step !== 'Base total' && d.step !== 'Scenario total')
        .map(d => ({
            name: d.step.replace('Inr', '').replace(/([A-Z])/g, ' $1').trim(),
            delta: d.delta || 0,
            base: d.base || 0,
            scenario: d.scenario || 0,
            explanation: d.explanation || ''
        }));

    const formatValue = (value) => {
        if (value === null || value === undefined) return '-';
        const absVal = Math.abs(value);
        if (absVal >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
        if (absVal >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
        return `₹${value.toLocaleString()}`;
    };

    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            const data = payload[0].payload;
            return (
                <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
                    <p className="font-medium text-gray-900">{data.name}</p>
                    <p className="text-sm text-gray-600">Base: {formatValue(data.base)}</p>
                    <p className="text-sm text-gray-600">Scenario: {formatValue(data.scenario)}</p>
                    <p className={`text-sm font-medium ${data.delta >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                        Delta: {data.delta >= 0 ? '+' : ''}{formatValue(data.delta)}
                    </p>
                    {data.explanation && (
                        <p className="text-xs text-gray-500 mt-1">{data.explanation}</p>
                    )}
                </div>
            );
        }
        return null;
    };

    // Calculate total delta
    const totalDelta = chartData.reduce((sum, d) => sum + d.delta, 0);

    return (
        <div className="bg-white rounded-xl p-4 border border-gray-100">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
                <div className={`px-3 py-1 rounded-full text-sm font-medium ${totalDelta >= 0 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                    }`}>
                    Total: {totalDelta >= 0 ? '+' : ''}{formatValue(totalDelta)}
                </div>
            </div>

            <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData} layout="vertical" margin={{ top: 10, right: 30, left: 100, bottom: 10 }}>
                    <XAxis
                        type="number"
                        tickFormatter={formatValue}
                        domain={['dataMin', 'dataMax']}
                    />
                    <YAxis
                        dataKey="name"
                        type="category"
                        width={90}
                        tick={{ fontSize: 12 }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <ReferenceLine x={0} stroke="#666" strokeDasharray="3 3" />
                    <Bar dataKey="delta" radius={[0, 4, 4, 0]}>
                        {chartData.map((entry, index) => (
                            <Cell
                                key={`cell-${index}`}
                                fill={entry.delta >= 0 ? '#ef4444' : '#22c55e'}
                            />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>

            {/* Legend */}
            <div className="flex justify-center gap-6 mt-4 text-sm">
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-red-500 rounded"></div>
                    <span className="text-gray-600">Cost Increase</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-green-500 rounded"></div>
                    <span className="text-gray-600">Cost Decrease</span>
                </div>
            </div>
        </div>
    );
};

export default WaterfallChart;
