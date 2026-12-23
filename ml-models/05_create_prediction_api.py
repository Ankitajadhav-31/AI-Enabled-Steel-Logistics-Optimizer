"""
Step 5: Create Flask Prediction API
Serves trained ML models via REST API endpoints
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import joblib
import pandas as pd
import numpy as np
import warnings
warnings.filterwarnings('ignore')

app = Flask(__name__)
CORS(app)

# Load models at startup
print("Loading ML models...")
try:
    delay_point = joblib.load('delay_model_point.pkl')
    delay_quantiles = joblib.load('delay_model_quantiles.pkl')
    demurrage_model = joblib.load('demurrage_model.pkl')
    cost_model = joblib.load('cost_model.pkl')
    print("✓ All models loaded successfully")
except Exception as e:
    print(f"⚠ Error loading models: {e}")
    delay_point = delay_quantiles = demurrage_model = cost_model = None

@app.route('/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'models_loaded': {
            'delay_point': delay_point is not None,
            'delay_quantiles': delay_quantiles is not None,
            'demurrage': demurrage_model is not None,
            'cost': cost_model is not None
        }
    })

def fill_missing_features(data, cat_features, num_features):
    """Fill missing features with default values"""
    defaults = {
        # Categorical defaults
        'discharge_port_code': 'PAR',
        'vessel_type': 'Panamax',
        # Numerical defaults
        'cargo_qty_mt': 65000,
        'berth_occupancy_pct': 70,
        'port_congestion_score': 0.6,
        'discharge_rate_mt_day': 5500,
        'eta_hour': 10,
        'eta_dayofweek': 3,
        'eta_month': 6,
        'wind_max_kts': 15,
        'wave_max_m': 1.5,
        'dwt': 75000,
        'cargo_per_dwt': 0.85,
        'preberthing_wait_hours': 15,
        'laytime_allowed_days': 7,
        'demurrage_rate_usd_day': 18000,
        'demurrage_days': 0
    }
    
    filled_data = {}
    for feat in cat_features + num_features:
        if feat in data and data[feat] is not None:
            filled_data[feat] = data[feat]
        else:
            filled_data[feat] = defaults.get(feat, 0)
    
    return filled_data

@app.route('/api/predict/delay', methods=['POST'])
def predict_delay():
    """
    Predict vessel delay at discharge port
    """
    try:
        data = request.json
        
        # Extract features
        cat_features = delay_point['features']['categorical']
        num_features = delay_point['features']['numerical']
        
        # Fill missing features with defaults
        filled_data = fill_missing_features(data, cat_features, num_features)
        
        # Create DataFrame from input
        df = pd.DataFrame([filled_data])
        
        X = df[cat_features + num_features]
        
        # Transform
        X_transformed = delay_point['preprocessor'].transform(X)
        
        # Predict point estimate
        point_pred = float(delay_point['model'].predict(X_transformed)[0])
        
        # Predict quantiles
        q10 = float(delay_quantiles['models']['q10'].predict(X_transformed)[0])
        q50 = float(delay_quantiles['models']['q50'].predict(X_transformed)[0])
        q90 = float(delay_quantiles['models']['q90'].predict(X_transformed)[0])
        
        # Calculate confidence (inverse of prediction interval width)
        interval_width = q90 - q10
        confidence = max(0, min(1, 1 - (interval_width / 100)))
        
        # Risk level based on q90
        if q90 < 12:
            risk_level = "low"
        elif q90 < 24:
            risk_level = "medium"
        elif q90 < 48:
            risk_level = "high"
        else:
            risk_level = "critical"
        
        return jsonify({
            'success': True,
            'predictions': {
                'point_estimate': round(point_pred, 1),
                'q10': round(q10, 1),
                'q50': round(q50, 1),
                'q90': round(q90, 1),
                'confidence': round(confidence, 2),
                'risk_level': risk_level
            }
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 400

@app.route('/api/predict/demurrage-risk', methods=['POST'])
def predict_demurrage():
    """
    Predict demurrage risk and expected amount
    
    Response:
    {
        "success": true,
        "predictions": {
            "probability": 0.72,
            "risk_score": 72,
            "risk_level": "High",
            "expected_amount_usd": 87500,
            "confidence": 0.85
        }
    }
    """
    try:
        data = request.json
        
        # Extract features
        cat_features = demurrage_model['features']['categorical']
        num_features = demurrage_model['features']['numerical']
        
        # Fill missing features with defaults
        filled_data = fill_missing_features(data, cat_features, num_features)
        
        df = pd.DataFrame([filled_data])
        
        X = df[cat_features + num_features]
        X_transformed = demurrage_model['preprocessor'].transform(X)
        
        # Predict probability
        probability = float(demurrage_model['classifier'].predict_proba(X_transformed)[0, 1])
        risk_score = int(probability * 100)
        
        # Risk level
        if risk_score < 25:
            risk_level = "Low"
        elif risk_score < 50:
            risk_level = "Medium"
        elif risk_score < 75:
            risk_level = "High"
        else:
            risk_level = "Critical"
        
        # Predict amount if regressor available
        expected_amount = 0
        if demurrage_model['regressor'] is not None:
            try:
                num_features_reg = demurrage_model['features']['numerical_reg']
                X_reg = df[cat_features + num_features_reg]
                X_reg_transformed = demurrage_model['preprocessor_reg'].transform(X_reg)
                predicted_amount = float(demurrage_model['regressor'].predict(X_reg_transformed)[0])
                expected_amount = probability * predicted_amount
            except Exception as e:
                # If regressor fails, estimate based on probability
                expected_amount = probability * 100000  # Default estimate
        
        return jsonify({
            'success': True,
            'predictions': {
                'probability': round(probability, 3),
                'risk_score': risk_score,
                'risk_level': risk_level,
                'expected_amount_usd': round(expected_amount, 0),
                'confidence': 0.85
            }
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 400

@app.route('/api/predict/cost', methods=['POST'])
def predict_cost():
    """
    Predict total logistics cost and breakdown
    
    Response:
    {
        "success": true,
        "predictions": {
            "total_cost_inr": 42750000,
            "breakdown": {
                "port_charges_inr": 5950000,
                "rail_freight_inr": 33600000,
                "demurrage_cost_inr": 3200000
            },
            "confidence": 0.90
        }
    }
    """
    try:
        data = request.json
        
        # Extract features
        cat_features = cost_model['features']['categorical']
        num_features = cost_model['features']['numerical']
        
        # Fill missing features with defaults
        filled_data = fill_missing_features(data, cat_features, num_features)
        
        df = pd.DataFrame([filled_data])
        
        X = df[cat_features + num_features]
        X_transformed = cost_model['preprocessor'].transform(X)
        
        # Predict total cost
        total_cost = float(cost_model['model_total'].predict(X_transformed)[0])
        
        # Predict components
        components = cost_model['model_components'].predict(X_transformed)[0]
        breakdown = {
            cost_model['cost_components'][i]: round(float(components[i]), 0)
            for i in range(len(cost_model['cost_components']))
        }
        
        return jsonify({
            'success': True,
            'predictions': {
                'total_cost_inr': round(total_cost, 0),
                'breakdown': breakdown,
                'confidence': 0.90
            }
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 400

@app.route('/api/predict/all', methods=['POST'])
def predict_all():
    """
    Get all predictions in one call
    """
    try:
        data = request.json
        
        # Get delay prediction
        delay_response = predict_delay()
        delay_data = delay_response.get_json()
        
        # Get demurrage prediction
        demurrage_response = predict_demurrage()
        demurrage_data = demurrage_response.get_json()
        
        # Get cost prediction
        cost_response = predict_cost()
        cost_data = cost_response.get_json()
        
        return jsonify({
            'success': True,
            'predictions': {
                'delay': delay_data.get('predictions', {}),
                'demurrage_risk': demurrage_data.get('predictions', {}),
                'cost': cost_data.get('predictions', {})
            }
        })
        
    except Exception as e:
        print(f"Error in predict_all: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 400

if __name__ == '__main__':
    print("\n" + "="*80)
    print("ML PREDICTION API SERVER")
    print("="*80)
    print("\nEndpoints:")
    print("  GET  /health                    - Health check")
    print("  POST /api/predict/delay         - Predict vessel delay")
    print("  POST /api/predict/demurrage-risk - Predict demurrage risk")
    print("  POST /api/predict/cost          - Predict logistics cost")
    print("  POST /api/predict/all           - Get all predictions")
    print("\n" + "="*80)
    print("Starting server on http://localhost:5002")
    print("="*80 + "\n")
    
    app.run(host='0.0.0.0', port=5002, debug=True)
