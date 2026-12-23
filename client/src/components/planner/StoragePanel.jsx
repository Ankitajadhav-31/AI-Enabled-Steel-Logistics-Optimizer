import { useState, useEffect } from 'react';
import { Package, Clock, AlertTriangle, TrendingUp, DollarSign } from 'lucide-react';
import { estimateStorageCost, formatStorageBreakdown, getAgeBucketColor, getAgeBucketLabel } from '../../services/apiCalls/storageApi';
import toast from 'react-hot-toast';

/**
 * Storage Cost Panel Component
 * 
 * Display storage cost breakdown with aging analysis
 * Shows per-lot costs, age buckets, and overflow penalties
 * 
 * Usage in Plan Builder:
 * <StoragePanel
 *   portCode="PARADIP"
 *   asOfDate="2025-02-15T00:00:00Z"
 *   onCostCalculated={(cost) => console.log(cost)}
 * />
 */
const StoragePanel = ({
    portCode,
    asOfDate,
    considerFreeDays = true,
    onCostCalculated
}) => {
    const [loading, setLoading] = useState(false);
    const [storageData, setStorageData] = useState(null);
    const [breakdown, setBreakdown] = useState(null);
    const [error, setError] = useState(null);
    const [showLotDetails, setShowLotDetails] = useState(false);

    useEffect(() => {
        if (portCode) {
            calculateStorage();
        }
    }, [portCode, asOfDate, considerFreeDays]);

    const calculateStorage = async () => {
        try {
            setLoading(true);
            setError(null);

            const result = await estimateStorageCost(portCode, asOfDate, considerFreeDays);

            if (result.success) {
                setStorageData(result);
                const formattedBreakdown = formatStorageBreakdown(result);
                setBreakdown(formattedBreakdown);

                // Callback to parent component
                if (onCostCalculated) {
                    onCostCalculated(result);
                }
            } else {
                setError('Failed to calculate storage cost');
            }
        } catch (err) {
            console.error('Storage calculation error:', err);
            setError(err.message || 'Failed to calculate storage cost');
            toast.error('Failed to calculate storage cost');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
                <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                    <span className="ml-3 text-gray-600">Calculating storage cost...</span>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 rounded-xl p-6 border border-red-200">
                <div className="flex items-center gap-3">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                    <span className="text-red-800">{error}</span>
                </div>
            </div>
        );
    }

    if (!breakdown) {
        return (
            <div className="bg-gray-50 rounded-xl p-6 border border-gray-200">
                <p className="text-gray-600 text-center">
                    Select a port to calculate storage cost
                </p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-100 rounded-lg">
                        <Package className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900">Storage Cost</h3>
                        <p className="text-sm text-gray-600">
                            {portCode} | {breakdown.summary.totalLots} lots
                        </p>
                    </div>
                </div>
                <button
                    onClick={calculateStorage}
                    className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
                >
                    Recalculate
                </button>
            </div>

            {/* Warnings */}
            {breakdown.warnings && breakdown.warnings.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5" />
                        <div className="text-sm text-yellow-800">
                            {breakdown.warnings.map((warning, idx) => (
                                <div key={idx}>{warning}</div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3 bg-blue-50 rounded-lg">
                    <div className="text-xs text-blue-700">Total Stock</div>
                    <div className="text-lg font-semibold text-blue-900">
                        {breakdown.summary.availableTons.toLocaleString()} MT
                    </div>
                    <div className="text-xs text-blue-600">
                        {breakdown.summary.utilizationPercent.toFixed(1)}% capacity
                    </div>
                </div>

                <div className="p-3 bg-purple-50 rounded-lg">
                    <div className="text-xs text-purple-700">Average Age</div>
                    <div className="text-lg font-semibold text-purple-900">
                        {breakdown.summary.averageAge} days
                    </div>
                </div>

                <div className="p-3 bg-green-50 rounded-lg">
                    <div className="text-xs text-green-700">Base Storage</div>
                    <div className="text-lg font-semibold text-green-900">
                        ₹{breakdown.summary.baseStorageCost.toLocaleString()}
                    </div>
                </div>

                <div className="p-3 bg-orange-50 rounded-lg">
                    <div className="text-xs text-orange-700">Overflow Penalty</div>
                    <div className="text-lg font-semibold text-orange-900">
                        ₹{breakdown.summary.overflowPenalty.toLocaleString()}
                    </div>
                </div>
            </div>

            {/* Age Buckets */}
            <div className="space-y-2">
                <h4 className="text-sm font-semibold text-gray-700">Stock Age Distribution</h4>
                <div className="grid grid-cols-4 gap-2">
                    {Object.entries(breakdown.ageBuckets).map(([key, value]) => {
                        const bucketKey = key === 'fresh' ? '<7' :
                            key === 'normal' ? '7-14' :
                                key === 'aging' ? '15-30' : '>30';
                        const colorClass = getAgeBucketColor(bucketKey);
                        const label = getAgeBucketLabel(bucketKey);

                        return (
                            <div key={key} className={`p-3 rounded-lg ${colorClass}`}>
                                <div className="text-xs font-medium">{label}</div>
                                <div className="text-lg font-bold">
                                    {value.toLocaleString()} MT
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Lot Details Toggle */}
            <div className="pt-2">
                <button
                    onClick={() => setShowLotDetails(!showLotDetails)}
                    className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                    {showLotDetails ? '▼ Hide' : '▶ Show'} Lot Details ({breakdown.lots.length} lots)
                </button>
            </div>

            {/* Lot Breakdown Table */}
            {showLotDetails && (
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Lot ID</th>
                                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">Available (MT)</th>
                                <th className="px-3 py-2 text-center text-xs font-medium text-gray-500">Age</th>
                                <th className="px-3 py-2 text-center text-xs font-medium text-gray-500">Chargeable Days</th>
                                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">Storage Cost</th>
                                <th className="px-3 py-2 text-center text-xs font-medium text-gray-500">Quality</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {breakdown.lots.map((lot) => (
                                <tr key={lot.lotId} className="hover:bg-gray-50">
                                    <td className="px-3 py-2 text-sm text-gray-900">{lot.lotId}</td>
                                    <td className="px-3 py-2 text-sm text-right text-gray-900">
                                        {lot.availableTons.toLocaleString()}
                                    </td>
                                    <td className="px-3 py-2 text-center">
                                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded ${getAgeBucketColor(lot.ageBucket)}`}>
                                            {lot.ageDays}d
                                        </span>
                                    </td>
                                    <td className="px-3 py-2 text-sm text-center text-gray-900">
                                        {lot.chargeableDays}
                                    </td>
                                    <td className="px-3 py-2 text-sm text-right font-medium text-gray-900">
                                        ₹{lot.storageCost.toLocaleString()}
                                    </td>
                                    <td className="px-3 py-2 text-sm text-center text-gray-600">
                                        {lot.qualityGrade || '-'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Total Cost */}
            <div className="pt-4 border-t-2 border-gray-300">
                <div className="flex items-center justify-between">
                    <div>
                        <div className="text-lg font-bold text-gray-900">
                            Total Storage Cost
                        </div>
                        <div className="text-sm text-gray-600">
                            Including overflow penalties
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-2xl font-bold text-green-900">
                            ₹{breakdown.summary.totalCost.toLocaleString()}
                        </div>
                        <div className="text-sm text-gray-600">
                            ₹{(breakdown.summary.totalCost / breakdown.summary.availableTons).toFixed(2)}/ton
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StoragePanel;
