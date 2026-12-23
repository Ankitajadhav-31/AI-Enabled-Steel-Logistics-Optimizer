#!/usr/bin/env python3
"""
aiModelTrainer.py

Train AI models for:
- port pre-berthing delay (target = waitHours)
- demurrage cost (target = demurrageUsd)

Usage:
    python aiModelTrainer.py --all
    python aiModelTrainer.py --train-delay
    python aiModelTrainer.py --train-demurrage
"""

import os
import json
import argparse
import hashlib
import datetime
from pathlib import Path
import warnings
warnings.filterwarnings("ignore", category=FutureWarning)

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.preprocessing import OrdinalEncoder
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
import joblib

try:
    import xgboost as xgb
    HAS_XGB = True
except ImportError:
    from sklearn.ensemble import GradientBoostingRegressor
    HAS_XGB = False
    print("[WARN] xgboost not installed, using sklearn GradientBoostingRegressor")

# Optional SHAP
try:
    import shap
    HAS_SHAP = True
except ImportError:
    HAS_SHAP = False

# Defaults
DEFAULT_DATA_DIR = Path("server/data/ai_training")
DEFAULT_OUT_DIR = Path("models/ai")


def now_iso():
    return datetime.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"


def ensure_dir(d: Path):
    d.mkdir(parents=True, exist_ok=True)


def load_json_file(path: Path):
    if not path.exists():
        print(f"[WARN] Missing file: {path}")
        return []
    return json.loads(path.read_text(encoding="utf-8"))


def load_all_inputs(data_dir: Path):
    files = {
        "portDelayHistory": data_dir / "portDelayHistory.json",
        "demurrageHistory": data_dir / "demurrageHistory.json",
        "vesselMovements": data_dir / "vesselMovements.json",
        "berthLogs": data_dir / "berthLogs.json",
        "weatherEvents": data_dir / "weatherEvents.json",
        "modelConfig": data_dir / "modelConfig.json"
    }
    
    dfs = {}
    for k, p in files.items():
        if k == "modelConfig":
            cfg = {}
            if p.exists():
                cfg = json.loads(p.read_text(encoding="utf-8"))
            dfs[k] = cfg
        else:
            arr = load_json_file(p)
            dfs[k] = pd.DataFrame(arr)
    
    return dfs


def merge_delay_features(port_delay_df, vessel_df, berth_logs_df, weather_df):
    """Build dataset for delay model"""
    df = port_delay_df.copy()
    
    # Parse dates
    for col in ["eta", "ata", "berthStart"]:
        if col in df.columns:
            df[col] = pd.to_datetime(df[col], errors="coerce")
    
    # Derive day features
    if "eta" in df.columns:
        df["month"] = df["eta"].dt.month.fillna(df.get("month", np.nan))
        df["dayOfWeek"] = df["eta"].dt.dayofweek.fillna(df.get("dayOfWeek", np.nan))
    
    # Berth logs merge
    if not berth_logs_df.empty:
        berth_logs_df = berth_logs_df.copy()
        berth_logs_df["logDate"] = pd.to_datetime(berth_logs_df["logDate"], errors="coerce").dt.date
        berth_map = berth_logs_df.set_index(["portCode", "logDate"]).to_dict("index")
        
        def get_berth_features(row):
            port = row.get("dischargePort")
            eta = row.get("eta")
            if pd.isnull(eta) or port is None:
                return pd.Series({"avgDischargeRateTpd": np.nan, "craneAvailabilityPct": np.nan})
            
            key = (port, eta.date())
            entry = berth_map.get(key, {})
            return pd.Series({
                "avgDischargeRateTpd": entry.get("avgDischargeRateTpd", np.nan),
                "craneAvailabilityPct": entry.get("craneAvailabilityPct", np.nan)
            })
        
        berth_feats = df.apply(get_berth_features, axis=1)
        df = pd.concat([df, berth_feats], axis=1)
    
    # Weather aggregation
    if not weather_df.empty:
        weather_df2 = weather_df.copy()
        weather_df2["startTime"] = pd.to_datetime(weather_df2["startTime"], errors="coerce")
        weather_df2["endTime"] = pd.to_datetime(weather_df2["endTime"], errors="coerce")
        
        def agg_weather(row):
            port = row.get("dischargePort")
            eta = row.get("eta")
            if pd.isnull(eta) or port is None:
                return pd.Series({"windMaxKts_24h": 0.0, "waveMaxM_24h": 0.0, "visibilityAvgKm_24h": np.nan})
            
            window_start = eta - pd.Timedelta(hours=24)
            evs = weather_df2[
                (weather_df2["portCode"] == port) &
                (weather_df2["startTime"] <= eta) &
                (weather_df2["endTime"] >= window_start)
            ]
            
            if evs.empty:
                return pd.Series({"windMaxKts_24h": 0.0, "waveMaxM_24h": 0.0, "visibilityAvgKm_24h": 10.0})
            
            return pd.Series({
                "windMaxKts_24h": evs["maxWindKts"].dropna().max() if "maxWindKts" in evs else 0.0,
                "waveMaxM_24h": evs["waveHeightM"].dropna().max() if "waveHeightM" in evs else 0.0,
                "visibilityAvgKm_24h": evs["visibilityKm"].dropna().mean() if "visibilityKm" in evs else 10.0
            })
        
        weather_feats = df.apply(agg_weather, axis=1)
        df = pd.concat([df, weather_feats], axis=1)
    
    # Numeric conversions
    numeric_cols = ["parcelTons", "prevPortDelayHours", "berthOccupancyPct", "avgDischargeRateTpd",
                    "craneAvailabilityPct", "windMaxKts_24h", "waveMaxM_24h", "visibilityAvgKm_24h",
                    "portCongestionScore", "month", "dayOfWeek"]
    for c in numeric_cols:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce")
    
    return df


def merge_demurrage_features(demurrage_df, port_delay_df, vessel_df, berth_logs_df, weather_df):
    """Build dataset for demurrage model"""
    df = demurrage_df.copy()
    
    # Join with port delay history
    if not port_delay_df.empty:
        pd_map = port_delay_df.set_index("voyageNo").to_dict("index")
        
        def enrich_from_portdelay(r):
            pr = pd_map.get(r.get("voyageNo"), {})
            return pd.Series({
                "parcelTons": pr.get("parcelTons", r.get("parcelTons", np.nan)),
                "predictedWaitHours": pr.get("waitHours", r.get("waitHours", np.nan)),
                "berthOccupancyPct": pr.get("berthOccupancyPct", np.nan),
                "portCongestionScore": pr.get("portCongestionScore", np.nan),
                "vesselType": pr.get("vesselType", r.get("vesselType"))
            })
        
        en = df.apply(enrich_from_portdelay, axis=1)
        df = pd.concat([df, en], axis=1)
    
    # Numeric conversions
    numcols = ["parcelTons", "predictedWaitHours", "demurrageDays", "demurrageUsd",
               "berthOccupancyPct", "portCongestionScore"]
    for c in numcols:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce")
    
    return df


def build_preprocessor(X_train: pd.DataFrame):
    cat_cols = X_train.select_dtypes(include=["object", "category"]).columns.tolist()
    num_cols = X_train.select_dtypes(include=[np.number]).columns.tolist()
    
    num_pipeline = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="median"))
    ])
    
    cat_pipeline = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="constant", fill_value="_MISSING_")),
        ("encoder", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1))
    ])
    
    preprocessor = ColumnTransformer(
        transformers=[
            ("num", num_pipeline, num_cols),
            ("cat", cat_pipeline, cat_cols)
        ],
        remainder="drop"
    )
    
    return preprocessor, num_cols + cat_cols


def train_model(X_train, y_train, X_val=None, y_val=None, seed=42):
    if HAS_XGB:
        params = {
            "n_estimators": 100,
            "learning_rate": 0.1,
            "max_depth": 4,
            "subsample": 0.8,
            "colsample_bytree": 0.8,
            "random_state": seed,
            "verbosity": 0
        }
        model = xgb.XGBRegressor(**params)
        if X_val is not None:
            model.fit(X_train, y_train, 
                     eval_set=[(X_val, y_val)],
                     verbose=False)
        else:
            model.fit(X_train, y_train)
    else:
        model = GradientBoostingRegressor(
            n_estimators=100,
            learning_rate=0.1,
            max_depth=4,
            random_state=seed
        )
        model.fit(X_train, y_train)
    
    return model


def evaluate_regression(y_true, y_pred):
    mae = mean_absolute_error(y_true, y_pred)
    mse = mean_squared_error(y_true, y_pred)
    rmse = np.sqrt(mse)  # Calculate RMSE manually for sklearn compatibility
    r2 = r2_score(y_true, y_pred)
    return {"mae": float(mae), "rmse": float(rmse), "r2": float(r2)}


def get_feature_importance(model, feature_list):
    """Extract feature importance from model"""
    if hasattr(model, 'feature_importances_'):
        importances = model.feature_importances_
        return [{"feature": f, "importance": float(imp)} 
                for f, imp in sorted(zip(feature_list, importances), 
                                    key=lambda x: x[1], reverse=True)]
    return []


def save_model_and_metadata(model, preprocessor, feature_list, metrics, outdir: Path, name_base: str, feature_importance=None):
    ts = datetime.datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
    version = f"{name_base}-{ts}"
    ensure_dir(outdir)
    
    # Save model
    model_path = outdir / f"{version}.model.joblib"
    joblib.dump(model, str(model_path))
    print(f"[INFO] Saved model to {model_path}")
    
    # Save preprocessor
    preprocessor_path = outdir / f"{version}.preprocessor.joblib"
    joblib.dump(preprocessor, str(preprocessor_path))
    print(f"[INFO] Saved preprocessor to {preprocessor_path}")
    
    # Save metadata
    meta = {
        "version": version,
        "name_base": name_base,
        "trained_at": now_iso(),
        "model_path": str(model_path),
        "preprocessor_path": str(preprocessor_path),
        "features": feature_list,
        "metrics": metrics,
        "feature_importance": feature_importance[:10] if feature_importance else []
    }
    
    meta_path = outdir / f"{version}.meta.json"
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"[INFO] Saved metadata to {meta_path}")
    
    # Update registry
    registry_path = outdir / "registry.json"
    registry = []
    if registry_path.exists():
        try:
            registry = json.loads(registry_path.read_text(encoding="utf-8"))
        except:
            registry = []
    
    registry.append(meta)
    registry_path.write_text(json.dumps(registry, indent=2), encoding="utf-8")
    print(f"[INFO] Registry updated: {registry_path}")
    
    return meta


def run_training(X, y, model_name_base, outdir: Path, seed=42):
    # Split
    X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.2, random_state=seed)
    
    # Build preprocessor
    preprocessor, feature_order = build_preprocessor(X_train)
    
    # Fit preprocessor
    X_train_proc = preprocessor.fit_transform(X_train)
    X_val_proc = preprocessor.transform(X_val)
    
    feature_list = X_train.columns.tolist()
    
    # Train model
    model = train_model(X_train_proc, y_train, X_val_proc, y_val, seed=seed)
    
    # Evaluate
    y_pred_val = model.predict(X_val_proc)
    metrics = evaluate_regression(y_val, y_pred_val)
    
    # Feature importance
    feature_importance = get_feature_importance(model, feature_list)
    
    # Save
    meta = save_model_and_metadata(model, preprocessor, feature_list, metrics, outdir, model_name_base, feature_importance)
    
    return model, preprocessor, metrics, feature_importance, meta


def main(args):
    data_dir = Path(args.data_dir)
    out_dir = Path(args.outdir)
    ensure_dir(out_dir)
    
    print(f"[INFO] Loading data from {data_dir}")
    inputs = load_all_inputs(data_dir)
    cfg = inputs.get("modelConfig", {})
    
    delay_cfg = cfg.get("delayModel", {})
    dem_cfg = cfg.get("demurrageModel", {})
    
    if args.train_delay or args.all:
        print("\n" + "="*60)
        print("[INFO] Training DELAY model...")
        print("="*60)
        
        feat_list = delay_cfg.get("features", [])
        
        # Prepare dataset
        df = merge_delay_features(
            inputs.get("portDelayHistory", pd.DataFrame()),
            inputs.get("vesselMovements", pd.DataFrame()),
            inputs.get("berthLogs", pd.DataFrame()),
            inputs.get("weatherEvents", pd.DataFrame())
        )
        
        if "waitHours" not in df.columns:
            print("[ERROR] No 'waitHours' target in data")
        else:
            y = df["waitHours"].astype(float)
            avail_feats = [f for f in feat_list if f in df.columns]
            X = df[avail_feats].copy()
            
            # Drop rows with missing target
            mask = ~y.isna()
            X = X.loc[mask]
            y = y.loc[mask]
            
            print(f"[INFO] Training with {X.shape[0]} rows, {X.shape[1]} features")
            print(f"[INFO] Features: {avail_feats}")
            
            if X.shape[0] >= 5:
                model, preprocessor, metrics, feat_imp, meta = run_training(
                    X, y, "port_delay_xgb", out_dir, seed=args.seed
                )
                print(f"\n[SUCCESS] Delay model trained!")
                print(f"  MAE: {metrics['mae']:.2f} hours")
                print(f"  RMSE: {metrics['rmse']:.2f} hours")
                print(f"  R²: {metrics['r2']:.3f}")
                print(f"  Top features: {[f['feature'] for f in feat_imp[:5]]}")
            else:
                print(f"[ERROR] Not enough data: {X.shape[0]} rows")
    
    if args.train_demurrage or args.all:
        print("\n" + "="*60)
        print("[INFO] Training DEMURRAGE model...")
        print("="*60)
        
        feat_list = dem_cfg.get("features", [])
        
        # Prepare dataset
        df = merge_demurrage_features(
            inputs.get("demurrageHistory", pd.DataFrame()),
            inputs.get("portDelayHistory", pd.DataFrame()),
            inputs.get("vesselMovements", pd.DataFrame()),
            inputs.get("berthLogs", pd.DataFrame()),
            inputs.get("weatherEvents", pd.DataFrame())
        )
        
        if "demurrageUsd" not in df.columns:
            print("[ERROR] No 'demurrageUsd' target in data")
        else:
            y = df["demurrageUsd"].astype(float)
            avail_feats = [f for f in feat_list if f in df.columns]
            X = df[avail_feats].copy()
            
            mask = ~y.isna()
            X = X.loc[mask]
            y = y.loc[mask]
            
            print(f"[INFO] Training with {X.shape[0]} rows, {X.shape[1]} features")
            print(f"[INFO] Features: {avail_feats}")
            
            if X.shape[0] >= 5:
                model, preprocessor, metrics, feat_imp, meta = run_training(
                    X, y, "demurrage_xgb", out_dir, seed=args.seed
                )
                print(f"\n[SUCCESS] Demurrage model trained!")
                print(f"  MAE: ${metrics['mae']:.2f}")
                print(f"  RMSE: ${metrics['rmse']:.2f}")
                print(f"  R²: {metrics['r2']:.3f}")
                print(f"  Top features: {[f['feature'] for f in feat_imp[:5]]}")
            else:
                print(f"[ERROR] Not enough data: {X.shape[0]} rows")
    
    print("\n[DONE] Training complete!")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="AI model trainer for port delay and demurrage")
    parser.add_argument("--data-dir", type=str, default=str(DEFAULT_DATA_DIR))
    parser.add_argument("--outdir", type=str, default=str(DEFAULT_OUT_DIR))
    parser.add_argument("--train-delay", action="store_true")
    parser.add_argument("--train-demurrage", action="store_true")
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--seed", type=int, default=42)
    
    args = parser.parse_args()
    main(args)
