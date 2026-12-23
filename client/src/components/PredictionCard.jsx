/**
 * Prediction Card Component
 * Displays ML predictions for vessel delay, demurrage, and cost
 */

import { TrendingUp, AlertTriangle, DollarSign, Clock, Target } from 'lucide-react';

const PredictionCard = ({ predictions, loading }) => {
  if (loading) {
    return (
      <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-200 rounded w-3/4"></div>
          <div className="h-8 bg-gray-200 rounded"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  if (!predictions) {
    return null;
  }

  const { delay, demurrage, cost } = predictions;

  // Get risk color
  const getRiskColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'low': return 'text-green-600 bg-green-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'high': return 'text-orange-600 bg-orange-100';
      case 'critical': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="space-y-4">
      {/* Delay Prediction */}
      {delay && (
        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-3 rounded-lg">
                <Clock className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Delay Prediction</h3>
                <p className="text-sm text-gray-500">Pre-berthing delay estimate</p>
              </div>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${getRiskColor(delay.risk_level)}`}>
              {delay.risk_level}
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600 mb-1">Point Estimate</p>
              <p className="text-2xl font-bold text-gray-900">{delay.point_estimate?.toFixed(1)}h</p>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600 mb-1">Best Case (q10)</p>
              <p className="text-2xl font-bold text-green-600">{delay.q10?.toFixed(1)}h</p>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600 mb-1">Likely (q50)</p>
              <p className="text-2xl font-bold text-blue-600">{delay.q50?.toFixed(1)}h</p>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600 mb-1">Worst Case (q90)</p>
              <p className="text-2xl font-bold text-red-600">{delay.q90?.toFixed(1)}h</p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-gray-600">Confidence: {(delay.confidence * 100).toFixed(0)}%</span>
            <span className="text-gray-600">Range: {(delay.q90 - delay.q10).toFixed(1)}h</span>
          </div>
        </div>
      )}

      {/* Demurrage Risk */}
      {demurrage && (
        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="bg-orange-100 p-3 rounded-lg">
                <AlertTriangle className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Demurrage Risk</h3>
                <p className="text-sm text-gray-500">Risk assessment & expected cost</p>
              </div>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${getRiskColor(demurrage.risk_level)}`}>
              {demurrage.risk_level}
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600 mb-1">Risk Score</p>
              <p className="text-3xl font-bold text-orange-600">{demurrage.risk_score}/100</p>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600 mb-1">Probability</p>
              <p className="text-3xl font-bold text-gray-900">{(demurrage.probability * 100).toFixed(0)}%</p>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-600 mb-1">Expected Amount</p>
              <p className="text-2xl font-bold text-red-600">${(demurrage.expected_amount_usd / 1000).toFixed(0)}K</p>
            </div>
          </div>

          <div className="mt-4">
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div 
                className={`h-3 rounded-full transition-all ${
                  demurrage.risk_score > 75 ? 'bg-red-500' :
                  demurrage.risk_score > 50 ? 'bg-orange-500' :
                  demurrage.risk_score > 25 ? 'bg-yellow-500' :
                  'bg-green-500'
                }`}
                style={{ width: `${demurrage.risk_score}%` }}
              ></div>
            </div>
          </div>
        </div>
      )}

      {/* Cost Prediction */}
      {cost && (
        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="bg-green-100 p-3 rounded-lg">
                <DollarSign className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Cost Prediction</h3>
                <p className="text-sm text-gray-500">Total logistics cost breakdown</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-600">Total Cost</p>
              <p className="text-2xl font-bold text-gray-900">₹{(cost.total_cost_inr / 10000000).toFixed(2)}Cr</p>
            </div>
          </div>

          <div className="space-y-3">
            {cost.breakdown && (
              <>
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                  <span className="text-sm font-medium text-gray-700">Port Charges</span>
                  <span className="text-sm font-bold text-blue-600">
                    ₹{(cost.breakdown.port_charges_inr / 10000000).toFixed(2)}Cr
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                  <span className="text-sm font-medium text-gray-700">Rail Freight</span>
                  <span className="text-sm font-bold text-purple-600">
                    ₹{(cost.breakdown.rail_freight_inr / 10000000).toFixed(2)}Cr
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                  <span className="text-sm font-medium text-gray-700">Demurrage</span>
                  <span className="text-sm font-bold text-red-600">
                    ₹{(cost.breakdown.demurrage_cost_inr / 10000000).toFixed(2)}Cr
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-gray-600">Confidence: {(cost.confidence * 100).toFixed(0)}%</span>
            <span className="text-gray-600">Per MT: ₹{(cost.total_cost_inr / 70000).toFixed(0)}</span>
          </div>
        </div>
      )}

      {/* AI Insights */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200">
        <div className="flex items-start gap-3">
          <div className="bg-white p-2 rounded-lg shadow-sm">
            <Target className="w-5 h-5 text-blue-600" />
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-gray-900 mb-2">AI Recommendations</h4>
            <ul className="space-y-2 text-sm text-gray-700">
              {delay && delay.risk_level === 'critical' && (
                <li className="flex items-start gap-2">
                  <span className="text-red-500 mt-0.5">•</span>
                  <span>High delay risk detected. Consider alternative port or delay vessel arrival.</span>
                </li>
              )}
              {demurrage && demurrage.risk_score > 75 && (
                <li className="flex items-start gap-2">
                  <span className="text-orange-500 mt-0.5">•</span>
                  <span>High demurrage risk. Negotiate laytime extension or expedite discharge operations.</span>
                </li>
              )}
              {delay && demurrage && delay.q90 < 24 && demurrage.risk_score < 50 && (
                <li className="flex items-start gap-2">
                  <span className="text-green-500 mt-0.5">•</span>
                  <span>Low risk profile. Current plan is optimal for this vessel.</span>
                </li>
              )}
              <li className="flex items-start gap-2">
                <span className="text-blue-500 mt-0.5">•</span>
                <span>Predictions based on historical data and current port conditions.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PredictionCard;
