import React, { useState, useEffect } from 'react';
import { Brain, TrendingUp, AlertTriangle, Clock, DollarSign, RefreshCw, Info, ChevronDown, ChevronUp } from 'lucide-react';
import api from '../../services/api';

const AIPredictionPanel = ({ vessel, onPredictionUpdate }) => {
    const [prediction, setPrediction] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [expanded, setExpanded] = useState(true);

    const fetchPrediction = async () => {
        if (!vessel) return;

        setLoading(true);
        setError(null);

        try {
            // Map vessel data from database schema to ML API format
            const cargoQty = vessel.cargo?.quantity || 50000;
            const vesselType = vessel.vesselType || 'Panamax';
            const dwt = vessel.dwt || cargoQty * 1.15;
            
            // Get port assignment info if available
            const portAssignment = vessel.portAssignments?.[0];
            const portCode = portAssignment?.port?.code || 'PAR';
            
            // Prepare input data for delay prediction
            const delayInput = {
                discharge_port_code: portCode,
                vessel_type: vesselType,
                cargo_qty_mt: cargoQty,
                dwt: dwt,
                berth_occupancy_pct: 70, // Default, could be fetched from port data
                port_congestion_score: 0.6,
                discharge_rate_mt_day: 5500,
                eta_hour: vessel.eta ? new Date(vessel.eta).getHours() : 10,
                eta_dayofweek: vessel.eta ? new Date(vessel.eta).getDay() : 3,
                eta_month: vessel.eta ? new Date(vessel.eta).getMonth() + 1 : 6,
                wind_max_kts: 15,
                wave_max_m: 1.5,
                cargo_per_dwt: cargoQty / dwt
            };

            // Get delay prediction from ML API (using new /ml route)
            const delayRes = await api.post('/ml/predict/delay', delayInput);
            const delayData = delayRes.data;

            // Prepare input for demurrage prediction
            const demurrageInput = {
                discharge_port_code: portCode,
                vessel_type: vesselType,
                cargo_qty_mt: cargoQty,
                berth_occupancy_pct: 70,
                port_congestion_score: 0.6,
                preberthing_wait_hours: delayData.predictions?.point_estimate || 15,
                laytime_allowed_days: 7,
                demurrage_rate_usd_day: vessel.costs?.demurrage || 18000
            };

            // Get demurrage prediction from ML API (using new /ml route)
            const demurrageRes = await api.post('/ml/predict/demurrage', demurrageInput);
            const demurrageData = demurrageRes.data;

            const combinedPrediction = {
                delay: {
                    predictedWaitHours: delayData.predictions?.point_estimate,
                    q10: delayData.predictions?.q10,
                    q50: delayData.predictions?.q50,
                    q90: delayData.predictions?.q90,
                    confidence: delayData.predictions?.confidence,
                    riskBand: delayData.predictions?.risk_level?.toUpperCase(),
                    modelVersion: 'ml-v1.0'
                },
                demurrage: {
                    expectedDemurrageUsd: demurrageData.predictions?.expected_amount_usd,
                    expectedDemurrageInr: demurrageData.predictions?.expected_amount_usd * 83,
                    probability: demurrageData.predictions?.probability,
                    riskScore: demurrageData.predictions?.risk_score,
                    riskLevel: demurrageData.predictions?.risk_level,
                    modelVersion: 'ml-v1.0'
                },
                timestamp: new Date().toISOString(),
                vesselInfo: {
                    name: vessel.vesselName,
                    code: vessel.vesselCode,
                    cargoQty: cargoQty,
                    vesselType: vesselType
                }
            };

            setPrediction(combinedPrediction);

            if (onPredictionUpdate) {
                onPredictionUpdate(combinedPrediction);
            }
        } catch (err) {
            console.error('AI Prediction error:', err);
            setError(err.response?.data?.error || err.message || 'Failed to get prediction');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (vessel) {
            fetchPrediction();
        }
    }, [vessel?.vesselId, vessel?._id]);

    const getRiskColor = (risk) => {
        switch (risk?.toUpperCase()) {
            case 'HIGH': return 'text-red-600 bg-red-100';
            case 'MEDIUM': return 'text-orange-600 bg-orange-100';
            case 'LOW': return 'text-green-600 bg-green-100';
            default: return 'text-gray-600 bg-gray-100';
        }
    };

    const formatCurrency = (amount, currency = 'USD') => {
        if (!amount) return 'N/A';
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(amount);
    };

    if (!vessel) {
        return (
            <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                    <Brain className="w-5 h-5 text-purple-600" />
                    <h3 className="text-lg font-semibold text-gray-900">AI Predictions</h3>
                </div>
                <p className="text-gray-500 text-sm">Select a vessel to see AI predictions</p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            {/* Header */}
            <div
                className="flex items-center justify-between p-4 bg-gradient-to-r from-purple-50 to-indigo-50 cursor-pointer"
                onClick={() => setExpanded(!expanded)}
            >
                <div className="flex items-center gap-2">
                    <Brain className="w-5 h-5 text-purple-600" />
                    <h3 className="text-lg font-semibold text-gray-900">AI Predictions</h3>
                    {prediction && (
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getRiskColor(prediction.delay?.riskBand)}`}>
                            {prediction.delay?.riskBand} Risk
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={(e) => { e.stopPropagation(); fetchPrediction(); }}
                        disabled={loading}
                        className="p-1.5 hover:bg-white rounded-lg transition-colors"
                        title="Refresh prediction"
                    >
                        <RefreshCw className={`w-4 h-4 text-gray-600 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    {expanded ? <ChevronUp className="w-4 h-4 text-gray-600" /> : <ChevronDown className="w-4 h-4 text-gray-600" />}
                </div>
            </div>

            {expanded && (
                <div className="p-4">
                    {loading && !prediction && (
                        <div className="flex items-center justify-center py-8">
                            <RefreshCw className="w-6 h-6 text-purple-600 animate-spin" />
                            <span className="ml-2 text-gray-600">Analyzing vessel data...</span>
                        </div>
                    )}

                    {error && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                            <div className="flex items-center gap-2 text-red-700">
                                <AlertTriangle className="w-4 h-4" />
                                <span className="text-sm font-medium">{error}</span>
                            </div>
                        </div>
                    )}

                    {prediction && (
                        <div className="space-y-4">
                            {/* Delay Prediction */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-blue-600" />
                                        <span className="font-medium text-gray-900">Pre-Berthing Delay</span>
                                    </div>
                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRiskColor(prediction.delay?.riskBand)}`}>
                                        {prediction.delay?.riskBand}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-2xl font-bold text-gray-900">
                                            {prediction.delay?.predictedWaitHours?.toFixed(1) || 'N/A'}
                                            <span className="text-sm font-normal text-gray-500 ml-1">hours</span>
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1">Predicted wait time</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-600">
                                            Confidence: <span className="font-medium">{Math.round((prediction.delay?.confidence || 0) * 100)}%</span>
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            Model: {prediction.delay?.modelVersion?.split('-')[0] || 'N/A'}
                                        </p>
                                    </div>
                                </div>

                                {prediction.delay?.approxReason && (
                                    <div className="mt-3 pt-3 border-t border-gray-200">
                                        <div className="flex items-start gap-2">
                                            <Info className="w-4 h-4 text-gray-400 mt-0.5" />
                                            <p className="text-xs text-gray-600">{prediction.delay.approxReason}</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Demurrage Prediction */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <div className="flex items-center gap-2 mb-3">
                                    <DollarSign className="w-4 h-4 text-green-600" />
                                    <span className="font-medium text-gray-900">Expected Demurrage</span>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-2xl font-bold text-gray-900">
                                            {formatCurrency(prediction.demurrage?.expectedDemurrageUsd)}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1">USD estimate</p>
                                    </div>
                                    <div>
                                        <p className="text-lg font-semibold text-gray-700">
                                            ₹{Math.round((prediction.demurrage?.expectedDemurrageInr || 0) / 1000)}K
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1">INR estimate</p>
                                    </div>
                                </div>

                                {prediction.demurrage?.approxReason && (
                                    <div className="mt-3 pt-3 border-t border-gray-200">
                                        <div className="flex items-start gap-2">
                                            <Info className="w-4 h-4 text-gray-400 mt-0.5" />
                                            <p className="text-xs text-gray-600">{prediction.demurrage.approxReason}</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Feature Importance */}
                            {prediction.delay?.featureImportance?.length > 0 && (
                                <div className="bg-gray-50 rounded-lg p-4">
                                    <div className="flex items-center gap-2 mb-3">
                                        <TrendingUp className="w-4 h-4 text-purple-600" />
                                        <span className="font-medium text-gray-900">Key Factors</span>
                                    </div>
                                    <div className="space-y-2">
                                        {prediction.delay.featureImportance.slice(0, 4).map((feat, idx) => (
                                            <div key={idx} className="flex items-center gap-2">
                                                <div className="flex-1">
                                                    <div className="flex justify-between text-xs mb-1">
                                                        <span className="text-gray-600 capitalize">
                                                            {feat.feature.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')}
                                                        </span>
                                                        <span className="text-gray-500">{Math.round(feat.importance * 100)}%</span>
                                                    </div>
                                                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                                                        <div
                                                            className="bg-purple-500 h-1.5 rounded-full"
                                                            style={{ width: `${feat.importance * 100}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Cache indicator */}
                            {prediction.delay?.fromCache && (
                                <p className="text-xs text-gray-400 text-center">
                                    Cached prediction • Last updated: {new Date(prediction.timestamp).toLocaleTimeString()}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default AIPredictionPanel;
