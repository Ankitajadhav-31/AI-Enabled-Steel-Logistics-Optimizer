/**
 * Vessel Prediction Badge
 * Shows quick ML prediction summary on vessel cards
 */

import { useState, useEffect } from 'react';
import { Brain, Clock, AlertTriangle, TrendingUp } from 'lucide-react';
import { usePredictions } from '../hooks/usePredictions';

const VesselPredictionBadge = ({ vesselId, portCode, compact = false }) => {
  const { predictAll, loading } = usePredictions();
  const [predictions, setPredictions] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    // Auto-fetch predictions on mount
    const fetchPredictions = async () => {
      try {
        const result = await predictAll(vesselId, portCode);
        setPredictions(result);
      } catch (error) {
        console.error('Failed to fetch predictions:', error);
      }
    };

    if (vesselId && portCode) {
      fetchPredictions();
    }
  }, [vesselId, portCode]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Brain className="w-3 h-3 animate-pulse" />
        <span>Analyzing...</span>
      </div>
    );
  }

  if (!predictions) {
    return null;
  }

  const { delay, demurrage } = predictions;

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        {/* Delay Badge */}
        {delay && (
          <div className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
            delay.risk_level === 'critical' ? 'bg-red-100 text-red-700' :
            delay.risk_level === 'high' ? 'bg-orange-100 text-orange-700' :
            delay.risk_level === 'medium' ? 'bg-yellow-100 text-yellow-700' :
            'bg-green-100 text-green-700'
          }`}>
            <Clock className="w-3 h-3" />
            <span>{delay.point_estimate?.toFixed(0)}h</span>
          </div>
        )}

        {/* Demurrage Badge */}
        {demurrage && demurrage.risk_score > 50 && (
          <div className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
            demurrage.risk_score > 75 ? 'bg-red-100 text-red-700' :
            'bg-orange-100 text-orange-700'
          }`}>
            <AlertTriangle className="w-3 h-3" />
            <span>{demurrage.risk_score}/100</span>
          </div>
        )}

        {/* AI Badge */}
        <div className="flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-medium">
          <Brain className="w-3 h-3" />
          <span>AI</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        onClick={() => setShowDetails(!showDetails)}
        className="flex items-center gap-2 text-sm text-purple-600 hover:text-purple-700 font-medium"
      >
        <Brain className="w-4 h-4" />
        <span>AI Predictions</span>
        <TrendingUp className="w-3 h-3" />
      </button>

      {showDetails && (
        <div className="space-y-2 p-3 bg-gray-50 rounded-lg">
          {/* Delay */}
          {delay && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Delay:</span>
              <span className={`font-semibold ${
                delay.risk_level === 'critical' ? 'text-red-600' :
                delay.risk_level === 'high' ? 'text-orange-600' :
                'text-gray-900'
              }`}>
                {delay.point_estimate?.toFixed(1)}h ({delay.risk_level})
              </span>
            </div>
          )}

          {/* Demurrage */}
          {demurrage && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Demurrage Risk:</span>
              <span className={`font-semibold ${
                demurrage.risk_score > 75 ? 'text-red-600' :
                demurrage.risk_score > 50 ? 'text-orange-600' :
                'text-green-600'
              }`}>
                {demurrage.risk_score}/100
              </span>
            </div>
          )}

          {/* Expected Cost */}
          {demurrage && demurrage.expected_amount_usd > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Expected Demurrage:</span>
              <span className="font-semibold text-red-600">
                ${(demurrage.expected_amount_usd / 1000).toFixed(0)}K
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default VesselPredictionBadge;
