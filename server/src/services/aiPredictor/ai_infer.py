#!/usr/bin/env python3
"""
ai_infer.py

Inference script for AI predictions.
Called by Node.js wrapper via subprocess.

Usage:
    python ai_infer.py --model-type delay --input '{"parcelTons": 50000, ...}'
    python ai_infer.py --model-type demurrage --input '{"predictedWaitHours": 12, ...}'
"""

import sys
import json
import argparse
from pathlib import Path
import numpy as np
import joblib

DEFAULT_MODEL_DIR = Path("models/ai")


def load_latest_model(model_dir: Path, model_type: str):
    """Load the latest model for the given type (delay or demurrage)"""
    registry_path = model_dir / "registry.json"
    
    if not registry_path.exists():
        raise FileNotFoundError(f"Model registry not found at {registry_path}")
    
    registry = json.loads(registry_path.read_text(encoding="utf-8"))
    
    # Find latest model of the given type
    prefix = "port_delay_xgb" if model_type == "delay" else "demurrage_xgb"
    matching = [m for m in registry if m.get("name_base") == prefix]
    
    if not matching:
        raise FileNotFoundError(f"No {model_type} model found in registry")
    
    # Get latest by trained_at
    latest = max(matching, key=lambda x: x.get("trained_at", ""))
    
    # Load model and preprocessor
    model_path = Path(latest["model_path"])
    preprocessor_path = Path(latest["preprocessor_path"])
    
    if not model_path.exists():
        raise FileNotFoundError(f"Model file not found: {model_path}")
    if not preprocessor_path.exists():
        raise FileNotFoundError(f"Preprocessor file not found: {preprocessor_path}")
    
    model = joblib.load(str(model_path))
    preprocessor = joblib.load(str(preprocessor_path))
    
    return model, preprocessor, latest


def predict_delay(input_data: dict, model_dir: Path):
    """Predict pre-berthing delay in hours"""
    model, preprocessor, meta = load_latest_model(model_dir, "delay")
    
    features = meta.get("features", [])
    
    # Build input DataFrame
    import pandas as pd
    df = pd.DataFrame([input_data])
    
    # Select available features
    avail_feats = [f for f in features if f in df.columns]
    X = df[avail_feats].copy()
    
    # Add missing features with NaN
    for f in features:
        if f not in X.columns:
            X[f] = np.nan
    
    X = X[features]  # Reorder
    
    # Transform
    X_proc = preprocessor.transform(X)
    
    # Predict
    prediction = model.predict(X_proc)[0]
    
    # Get feature importance
    feature_importance = meta.get("feature_importance", [])[:5]
    
    # Calculate risk band
    if prediction < 8:
        risk_band = "LOW"
    elif prediction < 16:
        risk_band = "MEDIUM"
    else:
        risk_band = "HIGH"
    
    return {
        "predictedWaitHours": round(float(prediction), 2),
        "riskBand": risk_band,
        "featureImportance": feature_importance,
        "modelVersion": meta.get("version"),
        "confidence": 0.85,  # Placeholder
        "approxReason": generate_reason(input_data, feature_importance, "delay")
    }


def predict_demurrage(input_data: dict, model_dir: Path):
    """Predict demurrage cost in USD"""
    model, preprocessor, meta = load_latest_model(model_dir, "demurrage")
    
    features = meta.get("features", [])
    
    import pandas as pd
    df = pd.DataFrame([input_data])
    
    avail_feats = [f for f in features if f in df.columns]
    X = df[avail_feats].copy()
    
    for f in features:
        if f not in X.columns:
            X[f] = np.nan
    
    X = X[features]
    
    X_proc = preprocessor.transform(X)
    prediction = model.predict(X_proc)[0]
    
    feature_importance = meta.get("feature_importance", [])[:5]
    
    # Convert to INR (approximate rate)
    usd_to_inr = 83.2
    
    return {
        "expectedDemurrageUsd": round(float(prediction), 2),
        "expectedDemurrageInr": round(float(prediction) * usd_to_inr, 2),
        "featureImportance": feature_importance,
        "modelVersion": meta.get("version"),
        "confidence": 0.80,
        "approxReason": generate_reason(input_data, feature_importance, "demurrage")
    }


def generate_reason(input_data: dict, feature_importance: list, model_type: str):
    """Generate human-readable reason for prediction"""
    reasons = []
    
    for feat in feature_importance[:3]:
        fname = feat.get("feature", "")
        
        if fname == "berthOccupancyPct" and input_data.get("berthOccupancyPct", 0) > 0.7:
            reasons.append("high berth occupancy")
        elif fname == "portCongestionScore" and input_data.get("portCongestionScore", 0) > 0.6:
            reasons.append("port congestion")
        elif fname == "windMaxKts_24h" and input_data.get("windMaxKts_24h", 0) > 25:
            reasons.append("high wind conditions")
        elif fname == "waveMaxM_24h" and input_data.get("waveMaxM_24h", 0) > 2:
            reasons.append("rough sea conditions")
        elif fname == "prevPortDelayHours" and input_data.get("prevPortDelayHours", 0) > 8:
            reasons.append("previous port delays")
        elif fname == "vesselType":
            reasons.append(f"vessel type ({input_data.get('vesselType', 'unknown')})")
        elif fname == "parcelTons" and input_data.get("parcelTons", 0) > 50000:
            reasons.append("large cargo size")
        elif fname == "predictedWaitHours" and input_data.get("predictedWaitHours", 0) > 12:
            reasons.append("expected waiting time")
    
    if not reasons:
        reasons = ["historical patterns"]
    
    if model_type == "delay":
        return f"Predicted wait driven by: {', '.join(reasons)}"
    else:
        return f"Demurrage estimate based on: {', '.join(reasons)}"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-type", required=True, choices=["delay", "demurrage"])
    parser.add_argument("--input", required=True, help="JSON input data")
    parser.add_argument("--model-dir", default=str(DEFAULT_MODEL_DIR))
    
    args = parser.parse_args()
    
    try:
        input_data = json.loads(args.input)
        model_dir = Path(args.model_dir)
        
        if args.model_type == "delay":
            result = predict_delay(input_data, model_dir)
        else:
            result = predict_demurrage(input_data, model_dir)
        
        print(json.dumps(result))
        sys.exit(0)
        
    except Exception as e:
        error_result = {
            "error": str(e),
            "success": False
        }
        print(json.dumps(error_result))
        sys.exit(1)


if __name__ == "__main__":
    main()
