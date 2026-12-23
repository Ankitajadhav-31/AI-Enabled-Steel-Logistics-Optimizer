import { useState, useMemo } from 'react';
import { useVessels } from '../../hooks/useVessels';
import { useOptimization } from '../../hooks/useOptimization';
import LoadingSpinner from '../../components/LoadingSpinner';

const CostAnalysis = () => {
    const [selectedVessel, setSelectedVessel] = useState('all');
    const { vessels, loading: vesselsLoading } = useVessels();
    const { data: optimizationData, loading: optLoading } = useOptimization();

    const loading = vesselsLoading || optLoading;

    // Calculate cost data from real vessels
    const costData = useMemo(() => {
        if (!vessels || vessels.length === 0) return [];

        return vessels.map(vessel => {
            const cargoSize = vessel.cargoQuantity || vessel.cargo?.quantity || 75000;
            const oceanFreight = cargoSize * 35; // ₹35 per MT
            const portCharges = cargoSize * 6; // ₹6 per MT
            const railFreight = cargoSize * 16; // ₹16 per MT
            const demurrage = vessel.demurrageRisk === 'High' || vessel.demurrageRisk === 'high'
                ? (vessel.demurrageRate || 15000) * 2
                : 0;
            const totalCost = oceanFreight + portCharges + railFreight + demurrage;

            return {
                vessel: vessel.name || vessel.vesselName || `Vessel ${vessel._id?.slice(-4) || 'Unknown'}`,
                port: vessel.dischargePort || vessel.currentPort || 'TBD',
                oceanFreight,
                portCharges,
                railFreight,
                demurrage,
                totalCost,
                cargoSize,
                costPerTon: totalCost / cargoSize, // Keep as number, format in display
            };
        });
    }, [vessels]);

    // Calculate total cost breakdown
    const costBreakdown = useMemo(() => {
        if (costData.length === 0) {
            return {
                oceanFreight: 0,
                portCharges: 0,
                railFreight: 0,
                demurrage: 0,
                total: 0,
            };
        }

        return costData.reduce((acc, vessel) => ({
            oceanFreight: acc.oceanFreight + vessel.oceanFreight,
            portCharges: acc.portCharges + vessel.portCharges,
            railFreight: acc.railFreight + vessel.railFreight,
            demurrage: acc.demurrage + vessel.demurrage,
            total: acc.total + vessel.totalCost,
        }), {
            oceanFreight: 0,
            portCharges: 0,
            railFreight: 0,
            demurrage: 0,
            total: 0,
        });
    }, [costData]);

    const filteredData = selectedVessel === 'all'
        ? costData
        : costData.filter(d => d.vessel === selectedVessel);

    if (loading) return <LoadingSpinner message="Loading cost analysis..." />;

    if (!vessels || vessels.length === 0) {
        return (
            <div className="p-6">
                <div className="mb-6">
                    <h1 className="text-2xl font-bold text-gray-900">Cost Analysis</h1>
                    <p className="text-gray-600 mt-1">Analyze ocean freight, port charges, rail freight, and demurrage costs</p>
                </div>
                <div className="bg-white rounded-lg shadow p-12 text-center">
                    <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-gray-600 text-lg mb-4">No vessel data available for cost analysis</p>
                    <p className="text-gray-500 text-sm">Add vessels to see cost breakdown and analysis</p>
                </div>
            </div>
        );
    }

    if (costData.length === 0) {
        return (
            <div className="p-6">
                <div className="mb-6">
                    <h1 className="text-2xl font-bold text-gray-900">Cost Analysis</h1>
                    <p className="text-gray-600 mt-1">Analyze ocean freight, port charges, rail freight, and demurrage costs</p>
                </div>
                <div className="bg-white rounded-lg shadow p-12 text-center">
                    <p className="text-gray-600">Unable to calculate cost data. Please check vessel information.</p>
                    <p className="text-gray-500 text-sm mt-2">Vessels found: {vessels.length}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-6">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900">Cost Analysis</h1>
                <p className="text-gray-600 mt-1">Analyze ocean freight, port charges, rail freight, and demurrage costs</p>
            </div>

            {/* Cost Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-white rounded-lg shadow p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-gray-600">Ocean Freight</span>
                        <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M3 12v3c0 1.657 3.134 3 7 3s7-1.343 7-3v-3c0 1.657-3.134 3-7 3s-7-1.343-7-3z" />
                            <path d="M3 7v3c0 1.657 3.134 3 7 3s7-1.343 7-3V7c0 1.657-3.134 3-7 3S3 8.657 3 7z" />
                            <path d="M17 5c0 1.657-3.134 3-7 3S3 6.657 3 5s3.134-3 7-3 7 1.343 7 3z" />
                        </svg>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">₹{(costBreakdown.oceanFreight / 10000000).toFixed(2)}Cr</div>
                    <div className="text-xs text-gray-500 mt-1">{((costBreakdown.oceanFreight / costBreakdown.total) * 100).toFixed(1)}% of total</div>
                </div>

                <div className="bg-white rounded-lg shadow p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-gray-600">Port Charges</span>
                        <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                        </svg>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">₹{(costBreakdown.portCharges / 100000).toFixed(2)}L</div>
                    <div className="text-xs text-gray-500 mt-1">{((costBreakdown.portCharges / costBreakdown.total) * 100).toFixed(1)}% of total</div>
                </div>

                <div className="bg-white rounded-lg shadow p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-gray-600">Rail Freight</span>
                        <svg className="w-5 h-5 text-purple-600" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M8 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM15 16.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" />
                            <path d="M3 4a1 1 0 00-1 1v10a1 1 0 001 1h1.05a2.5 2.5 0 014.9 0H10a1 1 0 001-1V5a1 1 0 00-1-1H3zM14 7a1 1 0 00-1 1v6.05A2.5 2.5 0 0115.95 16H17a1 1 0 001-1v-5a1 1 0 00-.293-.707l-2-2A1 1 0 0015 7h-1z" />
                        </svg>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">₹{(costBreakdown.railFreight / 10000000).toFixed(2)}Cr</div>
                    <div className="text-xs text-gray-500 mt-1">{((costBreakdown.railFreight / costBreakdown.total) * 100).toFixed(1)}% of total</div>
                </div>

                <div className="bg-white rounded-lg shadow p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-gray-600">Demurrage</span>
                        <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                        </svg>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">₹{(costBreakdown.demurrage / 100000).toFixed(2)}L</div>
                    <div className="text-xs text-gray-500 mt-1">{((costBreakdown.demurrage / costBreakdown.total) * 100).toFixed(1)}% of total</div>
                </div>
            </div>

            {/* Filter and Total */}
            <div className="bg-white rounded-lg shadow p-4 mb-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <label className="text-sm font-medium text-gray-700">Filter by Vessel:</label>
                        <select
                            value={selectedVessel}
                            onChange={(e) => setSelectedVessel(e.target.value)}
                            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="all">All Vessels</option>
                            {costData.map(d => (
                                <option key={d.vessel} value={d.vessel}>{d.vessel}</option>
                            ))}
                        </select>
                    </div>
                    <div className="text-right">
                        <div className="text-sm text-gray-600">Total Cost</div>
                        <div className="text-3xl font-bold text-gray-900">₹{(costBreakdown.total / 10000000).toFixed(2)} Cr</div>
                    </div>
                </div>
            </div>

            {/* Detailed Cost Table */}
            <div className="bg-white rounded-lg shadow overflow-hidden">
                <div className="p-4 border-b">
                    <h2 className="text-lg font-semibold text-gray-900">Detailed Cost Breakdown</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Vessel</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Port</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Ocean Freight</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Port Charges</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Rail Freight</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Demurrage</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total Cost</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Cost/Ton</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredData.map((data, idx) => (
                                <tr key={idx} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        {data.vessel}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                        {data.port}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900">
                                        ₹{(data.oceanFreight / 100000).toFixed(2)}L
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900">
                                        ₹{(data.portCharges / 100000).toFixed(2)}L
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900">
                                        ₹{(data.railFreight / 100000).toFixed(2)}L
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900">
                                        {data.demurrage > 0 ? `₹${(data.demurrage / 100000).toFixed(2)}L` : '-'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-semibold text-gray-900">
                                        ₹{(data.totalCost / 100000).toFixed(2)}L
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-600">
                                        ₹{data.costPerTon.toFixed(2)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Cost Comparison Chart Placeholder */}
            <div className="mt-6 bg-white rounded-lg shadow p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Cost Distribution</h2>
                <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                    <div className="text-center text-gray-500">
                        <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                        <p className="mt-2">Cost distribution chart will be displayed here</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CostAnalysis;
