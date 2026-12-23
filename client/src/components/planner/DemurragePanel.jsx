import { useState, useEffect } from 'react';
import { Ship, Clock, AlertTriangle, DollarSign, TrendingUp, Zap } from 'lucide-react';
import { estimateDemurrage, formatDemurrageBreakdown } from '../../services/apiCalls/demurrageApi';
import toast from 'react-hot-toast';

/**
 * Demurrage Panel Component
 * 
 * Display demurrage & detention cost breakdown
 * Supports AI prediction integration
 * 
 * Usage in Plan Builder:
 * <DemurragePanel
 *   portCode="PARADIP"
 *   vesselId="MV_BULK_PACIFIC"
 *   arrival="2025-01-05T03:30:00Z"
 *   berthStart="2025-01-06T11:45:00Z"
 *   cargoTons={50000}
 *   onCostCalculated={(cost) => console.log(cost)}
 * />
 */
const DemurragePanel = ({
    portCode,
    vesselId,
    arrival,
    berthStart,
    cargoTons,
    dischargeRateTpd,
    laytimeHours,
    includeWeather = false,
    useAi = false,
    onCostCalculated
}) => {
    const [loading, setLoading] = useState(false);
    const [demurrageData, setDemurrageData] = useState(null);
    const [breakdown, setBreakdown] = useState(null);
    const [error, setError] = useState(null);
    const [aiEnabled, setAiEnabled] = useState(useAi);
    const [weatherEnabled, setWeatherEnabled] = useState(includeWeather);

    useEffect(() => {
        if (portCode && arrival && berthStart && cargoTons > 0) {
            calculateDemurrage();
        }
    }, [portCode, vesselId, arrival, berthStart, cargoTons, dischargeRateTpd, laytimeHours, aiEnabled, weatherEnabled]);

    const calculateDemurrage = async () => {
        try {
            setLoading(true);
            setError(null);

            const result = await estimateDemurrage({
                portCode,
                vesselId: vesselId || 'UNKNOWN',
                arrival,
                berthStart,
                cargoTons: parseFloat(cargoTons),
                dischargeRateTpd: dischargeRateTpd ? parseFloat(dischargeRateTpd) : null,
                laytimeHours: laytimeHours ? parseFloat(laytimeHours) : null,
                includeWeatherDowntime: weatherEnabled,
                useAi: aiEnabled
            });

            if (result.success) {
                setDemurrageData(result.data);
                const formattedBreakdown = formatDemurrageBreakdown(result.data);
                setBreakdown(formattedBreakdown);

                // Callback to parent component
                if (onCostCalculated) {
                    onCostCalculated(result.data);
                }
            } else {
                setError('Failed to calculate demurrage');
            }
        } catch (err) {
            console.error('Demurrage calculation error:', err);
            setError(err.message || 'Failed to calculate demurrage');
            toast.error('Failed to calculate demurrage cost');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
                <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    <span className="ml-3 text-gray-600">Calculating demurrage...</span>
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
                    Enter vessel arrival and berth details to calculate demurrage
                </p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-orange-100 rounded-lg">
                        <Clock className="w-5 h-5 text-orange-600" />
                    </div>
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900">Demurrage & Detention</h3>
                        <p className="text-sm text-gray-600">
                            {portCode} | {vesselId || 'Vessel'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setAiEnabled(!aiEnabled)}
                        className={`px-3 py-1 text-sm rounded flex items-center gap-1 ${aiEnabled
                                ? 'bg-purple-600 text-white'
                                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                    >
                        <Zap className="w-3 h-3" />
                        AI
                    </button>
                    <button
                        onClick={calculateDemurrage}
                        className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                        Recalculate
                    </button>
                </div>
            </div>

            {/* AI Prediction Banner */}
            {breakdown.ai && breakdown.ai.used && (
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                    <div className="flex items-start gap-2">
                        <Zap className="w-4 h-4 text-purple-600 mt-0.5" />
                        <div className="flex-1">
                            <div className="text-sm font-medium text-purple-900">
                                AI Prediction Applied
                            </div>
                            <div className="text-xs text-purple-700 mt-1">
                                Delay Probability: {(breakdown.ai.probDelay * 100).toFixed(0)}% |
                                Expected Delay: {breakdown.ai.expectedHours.toFixed(1)}h |
                                Cost Impact: ${breakdown.ai.impact.toLocaleString()}
                            </div>
                            {breakdown.ai.reasonScores && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {Object.entries(breakdown.ai.reasonScores).map(([key, value]) => (
                                        <span
                                            key={key}
                                            className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded"
                                        >
                                            {key}: {(value * 100).toFixed(0)}%
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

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

            {/* Time Breakdown */}
            <div className="space-y-2">
                <h4 className="text-sm font-semibold text-gray-700">Time Breakdown</h4>

                <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-blue-50 rounded-lg">
                        <div className="text-xs text-blue-700">{breakdown.waiting.label}</div>
                        <div className="text-lg font-semibold text-blue-900">
                            {breakdown.waiting.hours.toFixed(1)}h
                        </div>
                    </div>

                    <div className="p-3 bg-green-50 rounded-lg">
                        <div className="text-xs text-green-700">{breakdown.unloading.label}</div>
                        <div className="text-lg font-semibold text-green-900">
                            {breakdown.unloading.hours.toFixed(1)}h
                        </div>
                    </div>

                    {breakdown.weather.hours > 0 && (
                        <div className="p-3 bg-gray-50 rounded-lg">
                            <div className="text-xs text-gray-700">{breakdown.weather.label}</div>
                            <div className="text-lg font-semibold text-gray-900">
                                {breakdown.weather.hours.toFixed(1)}h
                            </div>
                        </div>
                    )}

                    <div className="p-3 bg-purple-50 rounded-lg">
                        <div className="text-xs text-purple-700">{breakdown.laytime.label}</div>
                        <div className="text-lg font-semibold text-purple-900">
                            {breakdown.laytime.hours.toFixed(1)}h
                        </div>
                    </div>
                </div>

                <div className="p-3 bg-orange-50 rounded-lg border-2 border-orange-200">
                    <div className="flex items-center justify-between">
                        <div className="text-sm font-medium text-orange-900">
                            {breakdown.excess.label}
                        </div>
                        <div className="text-xl font-bold text-orange-900">
                            {breakdown.excess.hours.toFixed(1)}h
                        </div>
                    </div>
                    <div className="text-xs text-orange-700 mt-1">
                        {breakdown.demurrage.days.toFixed(2)} days @ ${breakdown.demurrage.ratePerDay.toLocaleString()}/day
                    </div>
                </div>
            </div>

            {/* Cost Breakdown */}
            <div className="space-y-3">
                <h4 className="text-sm font-semibold text-gray-700">Cost Breakdown</h4>

                {/* Demurrage Cost */}
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                        <DollarSign className="w-4 h-4 text-gray-600" />
                        <div>
                            <div className="text-sm font-medium text-gray-900">
                                {breakdown.demurrage.label}
                            </div>
                            <div className="text-xs text-gray-600">
                                {breakdown.demurrage.days.toFixed(2)} days
                            </div>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="font-semibold text-gray-900">
                            ${breakdown.demurrage.usd.toLocaleString()}
                        </div>
                        <div className="text-xs text-gray-600">
                            ₹{breakdown.demurrage.inr.toLocaleString()}
                        </div>
                    </div>
                </div>

                {/* Detention Cost */}
                {breakdown.detention.usd > 0 && (
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                            <TrendingUp className="w-4 h-4 text-gray-600" />
                            <div>
                                <div className="text-sm font-medium text-gray-900">
                                    {breakdown.detention.label}
                                </div>
                                <div className="text-xs text-gray-600">
                                    {breakdown.detention.days.toFixed(1)} days beyond free period
                                </div>
                            </div>
                        </div>
                        <div className="text-right">
                            <div className="font-semibold text-gray-900">
                                ${breakdown.detention.usd.toLocaleString()}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Total */}
            <div className="pt-4 border-t-2 border-gray-300">
                <div className="flex items-center justify-between">
                    <div>
                        <div className="text-lg font-bold text-gray-900">
                            {breakdown.total.label}
                        </div>
                        <div className="text-sm text-gray-600">
                            Demurrage + Detention
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-2xl font-bold text-orange-900">
                            ${breakdown.total.usd.toLocaleString()}
                        </div>
                        <div className="text-sm text-gray-600">
                            ₹{breakdown.total.inr.toLocaleString()}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DemurragePanel;
