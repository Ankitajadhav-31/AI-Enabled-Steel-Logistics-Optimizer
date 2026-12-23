#!/usr/bin/env python3
"""
ai_infer.py - Enhanced production-ready inference script

Lightweight Python inference wrapper used by Node service.

Usage:
    # read JSON from stdin (default)
    echo '{"mode":"delay","payload":{...}}' | python3 ai_infer.py
    
    # or pass model version and/or input file
    python3 ai_infer.py --model-version port_delay_xgb-20250216T120000Z --input-file /tmp/payload.json

Contract:
    - stdin JSON: { "mode": "delay"|"demurrage"|"batch", "payload": {...} }
    - stdout JSON: { ok: true|false, modelVersion, prediction, meta }
"""

import sys
import json
import argparse
import time
from pathlib import Path
from typing import Any, Dict, List
import joblib
import numpy as np
import pandas as pd

# optional shap
try:
    import shap
    HAS_SHAP = True
except Exception:
    HAS_SHAP = False

DEFAULT_MODELS_DIR = Path("models/ai")
DEFAULT_REGISTRY = DEFAULT_MODELS_DIR / "registry.json"


# ---------------------------
# Helpers
# ---------------------------
def now_ms():
    return int(round(time.time() * 1000))


def read_stdin_json():
    try:
        raw = sys.stdin.read()
        if not raw:
            return None
        return json.loads(raw)
    except Exception as e:
        raise RuntimeError(f"Failed to read/parse JSON from stdin: {e}")


def load_registry(models_dir: Path = DEFAULT_MODELS_DIR):
    reg_path = models_dir / "registry.json"
    if not reg_path.exists():
        return []
    try:
        return json.loads(reg_path.read_text(encoding="utf-8"))
    except Exception:
        return []


def pick_latest_model(models_dir: Path = DEFAULT_MODELS_DIR, name_base: str = None):
    registry = load_registry(models_dir)
    if not registry:
        return None
    
    if name_base:
        filtered = [r for r in registry if r.get("name_base", "").startswith(name_base)]
    else:
        filtered = registry
    
    if not filtered:
        return None
    
    # registry entries have trained_at; pick last by timestamp
    sorted_list = sorted(filtered, key=lambda x: x.get("trained_at", ""), reverse=True)
    return sorted_list[0]


def load_model_artifacts(model_version_meta: Dict[str, Any]):
    """
    Expects model_path and preprocessor_path keys in meta.
    Returns (model, preprocessor, meta)
    """
    model_path = Path(model_version_meta.get("model_path", ""))
    proc_path = Path(model_version_meta.get("preprocessor_path", ""))
    
    if not model_path.exists():
        raise FileNotFoundError(f"Model file not found: {model_path}")
    if not proc_path.exists():
        raise FileNotFoundError(f"Preprocessor file not found: {proc_path}")
    
    model = joblib.load(str(model_path))
    preprocessor = joblib.load(str(proc_path))
    
    return model, preprocessor, model_version_meta


def to_dataframe_single(payload: Dict[str, Any], expected_columns: List[str] = None) -> pd.DataFrame:
    """Flatten payload keys -> single-row DF"""
    df = pd.json_normalize(payload)
    
    if expected_columns:
        # ensure columns exist (add NaN for missing)
        for c in expected_columns:
            if c not in df.columns:
                df[c] = np.nan
        df = df[expected_columns]
    
    return df


def preprocess_batch(df: pd.DataFrame, preprocessor, feature_list: List[str]):
    """
    Apply preprocessing pipeline to dataframe.
    Returns processed numpy array and feature names used.
    """
    # ensure df has feature_list columns (add NaN if missing)
    if feature_list:
        for c in feature_list:
            if c not in df.columns:
                df[c] = np.nan
        df_in = df[feature_list].copy()
    else:
        df_in = df.copy()
    
    if preprocessor is None:
        # no preprocessing; return raw values
        return df_in.values, list(df_in.columns)
    else:
        X_proc = preprocessor.transform(df_in)
        return X_proc, feature_list


def compute_feature_importance_shap(model, X_proc, feature_names, top_k=8):
    """
    Return top feature importances based on SHAP if available,
    otherwise fallback to XGBoost feature_importances_
    """
    out = []
    try:
        if HAS_SHAP:
            explainer = shap.Explainer(model)
            shap_vals = explainer(X_proc)
            mean_abs = np.abs(shap_vals.values).mean(axis=0)
            # map mean_abs to feature_names
            pairs = list(zip(feature_names, mean_abs))
            pairs_sorted = sorted(pairs, key=lambda x: x[1], reverse=True)[:top_k]
            out = [{"feature": f, "importance": float(s)} for f, s in pairs_sorted]
        else:
            # fallback to model.feature_importances_
            if hasattr(model, "feature_importances_"):
                imps = model.feature_importances_
                pairs = list(zip(feature_names, imps))
                pairs_sorted = sorted(pairs, key=lambda x: x[1], reverse=True)[:top_k]
                out = [{"feature": f, "importance": float(s)} for f, s in pairs_sorted]
    except Exception as e:
        out = []
    
    return out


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


# ---------------------------
# Mode-specific prediction helpers
# ---------------------------
def predict_delay_single(model, preprocessor, meta: Dict[str, Any], payload: Dict[str, Any]) -> Dict[str, Any]:
    """Predict delay for a single vessel-port combination"""
    feature_list = meta.get("features", [])
    
    # Build DF from payload
    df = to_dataframe_single(payload, expected_columns=feature_list)
    X_proc, feature_names = preprocess_batch(df, preprocessor, feature_list)
    
    # Predict
    preds = model.predict(X_proc)
    p50 = float(preds[0])
    
    # Calculate risk band
    if p50 < 8:
        risk_band = "LOW"
    elif p50 < 16:
        risk_band = "MEDIUM"
    else:
        risk_band = "HIGH"
    
    # For quantiles, provide simple +/- heuristic
    p10 = max(0.0, p50 - 4.0)
    p90 = p50 + 6.0
    
    # Feature importance
    fi = compute_feature_importance_shap(model, X_proc, feature_names)
    
    return {
        "predictedWaitHours": round(p50, 2),
        "riskBand": risk_band,
        "quantiles": {
            "p10": round(p10, 2),
            "p50": round(p50, 2),
            "p90": round(p90, 2)
        },
        "featureImportance": fi,
        "confidence": 0.85,
        "approxReason": generate_reason(payload, fi, "delay")
    }


def predict_demurrage_single(model, preprocessor, meta: Dict[str, Any], payload: Dict[str, Any]) -> Dict[str, Any]:
    """Predict demurrage cost for a single vessel"""
    feature_list = meta.get("features", [])
    
    # Build DF from payload
    df = to_dataframe_single(payload, expected_columns=feature_list)
    X_proc, feature_names = preprocess_batch(df, preprocessor, feature_list)
    
    # Predict
    preds = model.predict(X_proc)
    dem_usd = float(preds[0])
    
    # Convert to INR
    fx = payload.get("fxUsdInr", 83.2)
    dem_inr = dem_usd * fx
    
    # Feature importance
    fi = compute_feature_importance_shap(model, X_proc, feature_names)
    
    return {
        "expectedDemurrageUsd": round(dem_usd, 2),
        "expectedDemurrageInr": round(dem_inr, 2),
        "featureImportance": fi,
        "confidence": 0.80,
        "approxReason": generate_reason(payload, fi, "demurrage")
    }


# ---------------------------
# Main inference flow
# ---------------------------
def run_inference(mode: str, payload: Any, model_version: str = None, models_dir: Path = DEFAULT_MODELS_DIR):
    """
    Main inference entry point.
    Supports mode = delay | demurrage | batch
    """
    # Pick model
    registry = load_registry(models_dir)
    chosen = None
    
    if model_version:
        # Try exact match first
        chosen = next((r for r in registry if r.get("version") == model_version), None)
        if not chosen:
            # Try name_base match
            chosen = next((r for r in registry if r.get("name_base", "").startswith(model_version)), None)
    else:
        # Pick latest by name base
        name_base = "port_delay_xgb" if mode == "delay" else "demurrage_xgb" if mode == "demurrage" else None
        chosen = pick_latest_model(models_dir, name_base=name_base)
    
    if not chosen:
        raise RuntimeError("No model found in registry; ensure models/ai/registry.json exists and contains trained models")
    
    # Load model artifacts
    model, preprocessor, meta = load_model_artifacts(chosen)
    model_version_used = chosen.get("version") or chosen.get("name_base")
    
    # Handle batch payloads
    if mode == "batch":
        # payload expected to be: { mode: 'delay'|'demurrage', items: [ {...}, ... ] }
        inner_mode = payload.get("mode")
        items = payload.get("items", [])
        results = []
        
        for it in items:
            if inner_mode == "delay":
                r = predict_delay_single(model, preprocessor, meta, it)
            elif inner_mode == "demurrage":
                r = predict_demurrage_single(model, preprocessor, meta, it)
            else:
                raise RuntimeError("Batch inner mode must be 'delay' or 'demurrage'")
            results.append(r)
        
        return {
            "ok": True,
            "modelVersion": model_version_used,
            "prediction": {"items": results},
            "meta": {"count": len(results)}
        }
    
    # Single item payload
    if mode == "delay":
        pred = predict_delay_single(model, preprocessor, meta, payload)
    elif mode == "demurrage":
        pred = predict_demurrage_single(model, preprocessor, meta, payload)
    else:
        raise RuntimeError("Unsupported mode, must be one of: delay, demurrage, batch")
    
    return {
        "ok": True,
        "modelVersion": model_version_used,
        "prediction": pred,
        "meta": {"mode": mode, "ts_ms": now_ms()}
    }


# ---------------------------
# CLI and stdin handling
# ---------------------------
def main():
    parser = argparse.ArgumentParser(description="AI inference wrapper - reads JSON from stdin or an input file")
    parser.add_argument("--model-version", type=str, default=None, help="Optional model version to use (as in registry)")
    parser.add_argument("--model-dir", type=str, default=str(DEFAULT_MODELS_DIR), help="Directory where models/registry.json lives")
    parser.add_argument("--input-file", type=str, default=None, help="Optional JSON file to read instead of stdin")
    parser.add_argument("--mode", type=str, default=None, help="Optional mode override (delay/demurrage/batch)")
    
    # Legacy support for existing interface
    parser.add_argument("--model-type", type=str, default=None, help="Legacy: model type (delay/demurrage)")
    parser.add_argument("--input", type=str, default=None, help="Legacy: JSON input data as string")
    
    args = parser.parse_args()
    
    # Handle legacy interface
    if args.model_type and args.input:
        try:
            input_data = json.loads(args.input)
            model_dir = Path(args.model_dir)
            
            result = run_inference(args.model_type, input_data, model_version=args.model_version, models_dir=model_dir)
            
            # Legacy output format
            if result.get("ok"):
                print(json.dumps(result.get("prediction", {})))
            else:
                print(json.dumps({"error": result.get("error", "Unknown error"), "success": False}))
            sys.exit(0 if result.get("ok") else 1)
        except Exception as e:
            print(json.dumps({"error": str(e), "success": False}))
            sys.exit(1)
    
    # New stdin-based interface
    payload_json = None
    if args.input_file:
        p = Path(args.input_file)
        if not p.exists():
            print(json.dumps({"ok": False, "error": f"input-file not found: {p}"}))
            sys.exit(1)
        payload_json = json.loads(p.read_text(encoding="utf-8"))
    else:
        payload_json = read_stdin_json()
    
    if payload_json is None:
        print(json.dumps({"ok": False, "error": "No JSON provided on stdin and --input-file not used"}))
        sys.exit(1)
    
    # Normalize input shape
    mode = args.mode or payload_json.get("mode")
    if not mode:
        print(json.dumps({"ok": False, "error": "Missing 'mode' (delay|demurrage|batch) in input or --mode"}))
        sys.exit(1)
    
    mode = mode.lower()
    
    # payload: in envelope {payload: {...}} or direct payload
    payload = payload_json.get("payload") if isinstance(payload_json, dict) and "payload" in payload_json else payload_json
    
    start = now_ms()
    try:
        out = run_inference(mode, payload, model_version=args.model_version, models_dir=Path(args.model_dir))
        out["meta"]["inferenceMs"] = now_ms() - start
        print(json.dumps(out))
        sys.exit(0)
    except Exception as e:
        err = {
            "ok": False,
            "error": str(e),
            "meta": {"inferenceMs": now_ms() - start}
        }
        print(json.dumps(err))
        sys.exit(1)


if __name__ == "__main__":
    main()
