"""
Step 6: Integrate ML Predictions with OR-Tools Optimizer
Demonstrates how to use ML predictions to enhance optimization
"""

import pandas as pd
import numpy as np
import joblib
import requests
import json

print("="*80)
print("STEP 6: INTEGRATE ML PREDICTIONS WITH OPTIMIZER")
print("="*80)

# 1. Load test data
print("\n1. Loading test data...")
test_df = pd.read_csv("processed_test.csv")
sample_vessel = test_df.iloc[0]

print(f"✓ Sample vessel: {sample_vessel.get('vessel_id', 'N/A')}")
print(f"✓ Cargo: {sample_vessel['cargo_qty_mt']} MT")
print(f"✓ Port: {sample_vessel['discharge_port_code']}")

# 2. Prepare prediction input
print("\n2. Preparing prediction input...")

prediction_input = {
    "vessel_id": str(sample_vessel.get('vessel_id', 'VSL-001')),
    "discharge_port_code": str(sample_vessel['discharge_port_code']),
    "vessel_type": str(sample_vessel['vessel_type']),
    "cargo_type": str(sample_vessel['cargo_type']),
    "cargo_qty_mt": float(sample_vessel['cargo_qty_mt']),
    "dwt": float(sample_vessel['dwt']),
    "supplier": str(sample_vessel['supplier']),
    "median_discharge_rate_mt_day": float(sample_vessel['median_discharge_rate_mt_day']),
    "mean_berth_occupancy_pct": float(sample_vessel['mean_berth_occupancy_pct']),
    "congestion_index": float(sample_vessel.get('congestion_index', 0.7)),
    "eta_hour": int(sample_vessel['eta_hour']),
    "eta_dayofweek": int(sample_vessel['eta_dayofweek']),
    "eta_month": int(sample_vessel['eta_month']),
    "eta_quarter": int(sample_vessel['eta_quarter']),
    "is_weekend": int(sample_vessel['is_weekend']),
    "vessel_age": int(sample_vessel['vessel_age']),
    "vessel_age_category": str(sample_vessel.get('vessel_age_category', 'medium')),
    "congestion_category": str(sample_vessel.get('congestion_category', 'medium')),
    "cargo_per_dwt": float(sample_vessel['cargo_per_dwt']),
    "preberthing_delay_hours": float(sample_vessel.get('preberthing_delay_hours', 0)),
    "total_delay_hours": float(sample_vessel.get('total_delay_hours', 0)),
    "time_buffer_days": float(sample_vessel.get('time_buffer_days', 2)),
    "laytime_allowed": float(sample_vessel.get('laytime_allowed', 5)),
    "demurrage_rate_usd_per_day": float(sample_vessel.get('demurrage_rate_usd_per_day', 25000)),
    "demurrage_days": float(sample_vessel.get('demurrage_days', 0))
}

print("✓ Prediction input prepared")

# 3. Get ML predictions (using loaded models directly)
print("\n3. Getting ML predictions...")

try:
    # Load models
    delay_point = joblib.load('delay_model_point.pkl')
    delay_quantiles = joblib.load('delay_model_quantiles.pkl')
    demurrage_model = joblib.load('demurrage_model.pkl')
    cost_model = joblib.load('cost_model.pkl')
    
    # Prepare input DataFrame
    df = pd.DataFrame([prediction_input])
    
    # Delay prediction
    cat_features = delay_point['features']['categorical']
    num_features = delay_point['features']['numerical']
    X = df[cat_features + num_features]
    X_transformed = delay_point['preprocessor'].transform(X)
    
    delay_q10 = float(delay_quantiles['models']['q10'].predict(X_transformed)[0])
    delay_q50 = float(delay_quantiles['models']['q50'].predict(X_transformed)[0])
    delay_q90 = float(delay_quantiles['models']['q90'].predict(X_transformed)[0])
    
    print(f"✓ Delay predictions:")
    print(f"  q10: {delay_q10:.1f} hours")
    print(f"  q50: {delay_q50:.1f} hours")
    print(f"  q90: {delay_q90:.1f} hours")
    
    # Demurrage prediction
    cat_features_dem = demurrage_model['features']['categorical']
    num_features_dem = demurrage_model['features']['numerical']
    X_dem = df[cat_features_dem + num_features_dem]
    X_dem_transformed = demurrage_model['preprocessor'].transform(X_dem)
    
    demurrage_prob = float(demurrage_model['classifier'].predict_proba(X_dem_transformed)[0, 1])
    demurrage_risk_score = int(demurrage_prob * 100)
    
    print(f"✓ Demurrage predictions:")
    print(f"  Probability: {demurrage_prob:.3f}")
    print(f"  Risk Score: {demurrage_risk_score}/100")
    
except Exception as e:
    print(f"⚠ Error loading models: {e}")
    # Use default values
    delay_q10, delay_q50, delay_q90 = 12, 24, 36
    demurrage_prob, demurrage_risk_score = 0.5, 50

# 4. Generate scenarios
print("\n4. Generating optimization scenarios...")

def sample_scenarios(q10, q50, q90, n_scenarios=20):
    """Generate delay scenarios using quantile predictions"""
    # Sample from mixture of quantiles
    choices = np.random.choice([q10, q50, q90], size=n_scenarios, p=[0.2, 0.6, 0.2])
    # Add noise
    noise = np.random.normal(0, (q90 - q10) / 6, size=n_scenarios)
    scenarios = np.maximum(0, choices + noise)
    return scenarios

delay_scenarios = sample_scenarios(delay_q10, delay_q50, delay_q90, n_scenarios=20)

print(f"✓ Generated {len(delay_scenarios)} scenarios")
print(f"  Mean delay: {delay_scenarios.mean():.1f} hours")
print(f"  Std delay: {delay_scenarios.std():.1f} hours")
print(f"  Min delay: {delay_scenarios.min():.1f} hours")
print(f"  Max delay: {delay_scenarios.max():.1f} hours")

# 5. Risk-adjusted optimization input
print("\n5. Creating risk-adjusted optimization input...")

# Base optimization input (simplified)
optimization_input = {
    "vessels": {
        "VSL-001": {
            "name": prediction_input['vessel_id'],
            "cargoQuantity": prediction_input['cargo_qty_mt'],
            "cargoType": prediction_input['cargo_type'],
            "allowedPorts": ["INPBD", "INHAL"],  # Paradip, Haldia
            "maxPorts": 2
        }
    },
    "ports": {
        "INPBD": {
            "name": "Paradip",
            "code": "INPBD",
            "capacity": {"coal": 100000, "limestone": 50000},
            "charges": {
                "portCharges": 850,
                "demurrageRate": 25000
            },
            "dischargingRate": {"coal": 5000},
            "currentStatus": {
                "avgWaitTime": delay_q50,  # Use ML prediction
                "congestion": prediction_input['mean_berth_occupancy_pct']
            }
        },
        "INHAL": {
            "name": "Haldia",
            "code": "INHAL",
            "capacity": {"coal": 80000, "limestone": 40000},
            "charges": {
                "portCharges": 900,
                "demurrageRate": 28000
            },
            "dischargingRate": {"coal": 4500},
            "currentStatus": {
                "avgWaitTime": delay_q50 * 0.75,  # Assume Haldia is less congested
                "congestion": 65
            }
        }
    },
    "plants": {
        "JSR": {
            "name": "Jamshedpur",
            "code": "JSR",
            "demand": 70000,
            "minStock": 50000,
            "maxStock": 120000,
            "distanceFromPorts": {
                "INPBD": 320,
                "INHAL": 580
            }
        }
    },
    "rakeCapacity": {
        ("INPBD", "JSR"): 40000,
        ("INHAL", "JSR"): 35000
    },
    "options": {
        "timeLimit": 60,
        "demurrageRiskPenalty": demurrage_risk_score * 1000  # Risk-adjusted penalty
    }
}

print("✓ Optimization input created with ML predictions")
print(f"  Port wait time (Paradip): {delay_q50:.1f} hours")
print(f"  Demurrage risk penalty: ₹{demurrage_risk_score * 1000:,}")

# 6. Save optimization input
print("\n6. Saving optimization input...")
with open('optimization_input_ml_enhanced.json', 'w') as f:
    json.dump(optimization_input, f, indent=2)
print("✓ Saved optimization_input_ml_enhanced.json")

# 7. Expected value calculation
print("\n7. Calculating expected costs...")

# Simulate costs for each scenario
scenario_costs = []
for delay in delay_scenarios:
    # Simple cost calculation
    wait_cost = delay * 1000  # ₹1000/hour
    demurrage_cost = max(0, (delay - 24) * 25000 / 24)  # Demurrage after 24h
    scenario_cost = wait_cost + demurrage_cost
    scenario_costs.append(scenario_cost)

expected_cost = np.mean(scenario_costs)
cost_std = np.std(scenario_costs)
cost_95_percentile = np.percentile(scenario_costs, 95)

print(f"✓ Expected cost: ₹{expected_cost:,.0f}")
print(f"✓ Cost std dev: ₹{cost_std:,.0f}")
print(f"✓ 95th percentile cost: ₹{cost_95_percentile:,.0f}")

# 8. Recommendations
print("\n8. Generating recommendations...")

recommendations = []

if delay_q90 > 48:
    recommendations.append("⚠ HIGH DELAY RISK: Consider alternative port or delay vessel")
if demurrage_risk_score > 75:
    recommendations.append("⚠ HIGH DEMURRAGE RISK: Negotiate laytime extension or expedite discharge")
if prediction_input['mean_berth_occupancy_pct'] > 80:
    recommendations.append("⚠ PORT CONGESTION: Port is highly congested, expect delays")

if len(recommendations) == 0:
    recommendations.append("✓ All risk indicators are within acceptable range")

print("\nRecommendations:")
for rec in recommendations:
    print(f"  {rec}")

print("\n" + "="*80)
print("ML-OPTIMIZER INTEGRATION COMPLETE!")
print("="*80)
print("\nNext steps:")
print("1. Call OR-Tools optimizer with optimization_input_ml_enhanced.json")
print("2. Compare results with baseline (no ML predictions)")
print("3. Measure cost savings and risk reduction")
print("\nTo run optimizer:")
print("  python ../server/src/optimization/optimization_engine.py optimization_input_ml_enhanced.json")
