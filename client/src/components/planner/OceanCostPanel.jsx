import { useState, useEffect } from 'react';
import { Ship, TrendingUp, Fuel, DollarSign, AlertCircle } from 'lucide-react';
import { estimateOceanCost, formatOceanCostBreakdown } from '../../services/apiCalls/oceanApi';
import toast from 'react-hot-toast';

/**
 * Ocean Cost Panel Component
 * 
 * Display ocean freight cost breakdown in Plan Builder
 * Shows base freight, bunker cost, charter cost, and total
 * 
 * Usage in Plan Builder:
 * <OceanCostPanel
 *   loadPort="AUS_HAYPOINT"
 *   dischargePort="PARADIP"
 *   tons={100000}
 *   vesselType="CAPE"
 *   onCostCalculated={(cost) => console.log(cost)}
 * />
 */
const OceanCostPanel = ({
    loadPort,
    dischargePort,
    tons,
    vesselType = 'CAPE',
    extraDeviationNm = 0,
    onCostCalculated
}) => {
    const [loading, setLoading] = useState(false);
    const [costData, setcostData] = useState(null);
    const [breakdown, setBreakdown] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (loadPort && dischargePort && tons > 0) {
            calculateCost();
        }
    }, [loadPort, dischargePort, tons, vesselType, extraDeviationNm]);

    const calculateCost = async () => {
        try {
            setLoading(true);
            setError(null);

            const result = await estimateOceanCost({
                loadPortCode: loadPort,
                dischargePortCode: dischargePort,
                tons: parseFloat(tons),
                vesselType,
                extraDeviationNm: parseFloat(extraDeviationNm) || 0
            });

            if (result.success) {
                setcostData(result.data);
                const formattedBreakdown = formatOceanCostBreakdown(result.data);
                setBreakdown(formattedBreakdown);

                // Callback to parent component
                if (onCostCalculated) {
                    onCostCalculated(result.data);
                }
            } else {
                setError('Failed to calculate ocean cost');
            }
        } catch (err) {
            console.error('Ocean cost calculation error:', err);
            setError(err.message || 'Failed to calculate ocean cost');
            toast.error('Failed to calculate ocean freight cost');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
                <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    <span className="ml-3 text-gray-600">Calculating ocean freight...</span>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 rounded-xl p-6 border border-red-200">
                <div className="flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                    <span className="text-red-800">{error}</span>
                </div>
            </div>
        );
    }

    if (!breakdown) {
        return (
            <div className="bg-gray-50 rounded-xl p-6 border border-gray-200">
                <p className="text-gray-600 text-center">
                    Enter port details and cargo quantity to calculate ocean freight
                </p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 rounded-lg">
                        <Ship className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900">Ocean Freight Cost</h3>
                        <p className="text-sm text-gray-600">
                            {loadPort} → {dischargePort} | {vesselType}
                        </p>
                    </div>
                </div>
                <button
                    onClick={calculateCost}
                    className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                    Recalculate
                </button>
            </div>

            {/* Warnings */}
            {breakdown.warnings && breakdown.warnings.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-yellow-600 mt-0.5" />
                        <div className="text-sm text-yellow-800">
                            {breakdown.warnings.map((warning, idx) => (
                                <div key={idx}>{warning}</div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Cost Breakdown */}
            <div className="space-y-3">
                {/* Base Freight */}
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                        <DollarSign className="w-4 h-4 text-gray-600" />
                        <div>
                            <div className="text-sm font-medium text-gray-900">
                                {breakdown.baseFreight.label}
                            </div>
                            <div className="text-xs text-gray-600">
                                ${breakdown.baseFreight.perTon.toFixed(2)}/ton
                            </div>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="font-semibold text-gray-900">
                            ${breakdown.baseFreight.usd.toLocaleString()}
                        </div>
                    </div>
                </div>

                {/* Bunker Cost */}
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                        <Fuel className="w-4 h-4 text-gray-600" />
                        <div>
                            <div className="text-sm font-medium text-gray-900">
                                {breakdown.bunkerCost.label}
                            </div>
                            <div className="text-xs text-gray-600">
                                {breakdown.bunkerCost.details}
                            </div>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="font-semibold text-gray-900">
                            ${breakdown.bunkerCost.usd.toLocaleString()}
                        </div>
                        <div className="text-xs text-gray-600">
                            ${breakdown.bunkerCost.perTon.toFixed(2)}/ton
                        </div>
                    </div>
                </div>

                {/* Charter Cost */}
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                        <TrendingUp className="w-4 h-4 text-gray-600" />
                        <div>
                            <div className="text-sm font-medium text-gray-900">
                                {breakdown.charterCost.label}
                            </div>
                            <div className="text-xs text-gray-600">
                                {breakdown.charterCost.details}
                            </div>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="font-semibold text-gray-900">
                            ${breakdown.charterCost.usd.toLocaleString()}
                        </div>
                        <div className="text-xs text-gray-600">
                            ${breakdown.charterCost.perTon.toFixed(2)}/ton
                        </div>
                    </div>
                </div>

                {/* Distance Info */}
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <div className="text-sm font-medium text-blue-900">
                        {breakdown.distance.label}
                    </div>
                    <div className="text-right">
                        <div className="font-semibold text-blue-900">
                            {breakdown.distance.value}
                        </div>
                        {breakdown.distance.details && (
                            <div className="text-xs text-blue-700">
                                {breakdown.distance.details}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Total */}
            <div className="pt-4 border-t-2 border-gray-300">
                <div className="flex items-center justify-between">
                    <div>
                        <div className="text-lg font-bold text-gray-900">
                            {breakdown.total.label}
                        </div>
                        <div className="text-sm text-gray-600">
                            ${breakdown.total.perTonUsd.toFixed(2)}/ton
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-2xl font-bold text-blue-900">
                            ${breakdown.total.usd.toLocaleString()}
                        </div>
                        {breakdown.total.inr && (
                            <div className="text-sm text-gray-600">
                                ₹{breakdown.total.inr.toLocaleString()}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OceanCostPanel;
