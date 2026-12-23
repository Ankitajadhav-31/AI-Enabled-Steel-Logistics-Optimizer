"""
Steel Logistics ML Model Training Pipeline
==========================================
Trains all AI prediction models using the provided datasets.

Models trained:
1. Delay Prediction Model - Predicts pre-berthing wait hours
2. Demurrage Risk Model - Predicts demurrage probability and amount
3. Cost Prediction Model - Predicts total logistics cost

Usage:
    python train_all_models.py
"""

import pandas as pd
import numpy as np
from datetime import datetime
import joblib
import warnings
import os
import json

warnings.filterwarnings('ignore')

# Configuration
import sys
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
DATASET_DIR = os.path.join(PROJECT_ROOT, "Dataset")
OUTPUT_DIR = SCRIPT_DIR
VESSEL_DATA_FILE = "vessel_voyage_history.csv"
PORT_STATS_FILE = "port_monthly_stats.csv"

print(f"Script directory: {SCRIPT_DIR}")
print(f"Dataset directory: {DATASET_DIR}")

print("=" * 80)
print("STEEL LOGISTICS ML MODEL TRAINING PIPELINE")
print("=" * 80)
print(f"Started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
print()

# =============================================================================
# STEP 1: LOAD AND PREPROCESS DATA
# =============================================================================
print("STEP 1: Loading and preprocessing data...")
print("-" * 40)

# Load vessel voyage history
vessel_file = os.path.join(DATASET_DIR, VESSEL_DATA_FILE)
if not os.path.exists(vessel_file):
    raise FileNotFoundError(f"Required file not found: {vessel_file}")

df = pd.read_csv(vessel_file)
print(f"✓ Loaded {len(df)} voyage records from {VESSEL_DATA_FILE}")

# Load port statistics (optional)
port_stats_file = os.path.join(DATASET_DIR, PORT_STATS_FILE)
port_stats = None
if os.path.exists(port_stats_file):
    port_stats = pd.read_csv(port_stats_file)
    print(f"✓ Loaded {len(port_stats)} port statistics records")
else:
    print("⚠ Port statistics file not found (optional)")

# Parse datetime columns
datetime_cols = ['eta', 'ata', 'berthing_time', 'discharge_start', 'discharge_end']
for col in datetime_cols:
    if col in df.columns:
        df[col] = pd.to_datetime(df[col], errors='coerce')

# Feature Engineering
print("\nEngineering features...")

# Temporal features from ETA
if 'eta' in df.columns:
    df['eta_hour'] = df['eta'].dt.hour
    df['eta_dayofweek'] = df['eta'].dt.dayofweek
    df['eta_month'] = df['eta'].dt.month
    df['eta_quarter'] = df['eta'].dt.quarter
    df['is_weekend'] = df['eta_dayofweek'].isin([5, 6]).astype(int)
    print("  ✓ Created temporal features (hour, day, month, quarter)")

# Cargo per DWT ratio
if 'cargo_qty_mt' in df.columns and 'dwt' in df.columns:
    df['cargo_per_dwt'] = df['cargo_qty_mt'] / df['dwt'].replace(0, np.nan)
    df['cargo_per_dwt'] = df['cargo_per_dwt'].fillna(0.8)
    print("  ✓ Created cargo_per_dwt ratio")

# Congestion category
if 'berth_occupancy_pct' in df.columns:
    df['congestion_category'] = pd.cut(
        df['berth_occupancy_pct'],
        bins=[0, 50, 70, 85, 100],
        labels=['low', 'medium', 'high', 'critical']
    )
    print("  ✓ Created congestion categories")

# Vessel type encoding
if 'vessel_type' in df.columns:
    df['vessel_type'] = df['vessel_type'].fillna('Panamax')
    print("  ✓ Processed vessel types")

# Handle missing values
numeric_cols = df.select_dtypes(include=[np.number]).columns
for col in numeric_cols:
    if df[col].isnull().sum() > 0:
        df[col] = df[col].fillna(df[col].median())

# Ensure target variables exist
if 'preberthing_wait_hours' not in df.columns:
    if 'ata' in df.columns and 'berthing_time' in df.columns:
        df['preberthing_wait_hours'] = (df['berthing_time'] - df['ata']).dt.total_seconds() / 3600
        df['preberthing_wait_hours'] = df['preberthing_wait_hours'].clip(lower=0)
        print("  ✓ Calculated preberthing_wait_hours from timestamps")

if 'demurrage_incurred' not in df.columns:
    if 'demurrage_amount_usd' in df.columns:
        df['demurrage_incurred'] = (df['demurrage_amount_usd'] > 0).astype(int)
    else:
        df['demurrage_incurred'] = 0
    print("  ✓ Created demurrage_incurred flag")

# Convert boolean to int if needed
if df['demurrage_incurred'].dtype == bool:
    df['demurrage_incurred'] = df['demurrage_incurred'].astype(int)
elif df['demurrage_incurred'].dtype == object:
    df['demurrage_incurred'] = df['demurrage_incurred'].map({'True': 1, 'False': 0, True: 1, False: 0}).fillna(0).astype(int)

print(f"\n✓ Preprocessing complete. Final dataset: {len(df)} records, {len(df.columns)} columns")

# Data summary
print(f"\nData Summary:")
print(f"  - Date range: {df['eta'].min()} to {df['eta'].max()}")
print(f"  - Ports: {df['discharge_port_code'].nunique()} unique")
print(f"  - Vessel types: {df['vessel_type'].value_counts().to_dict()}")
print(f"  - Demurrage rate: {df['demurrage_incurred'].mean()*100:.1f}%")
print(f"  - Avg wait hours: {df['preberthing_wait_hours'].mean():.1f}")

# =============================================================================
# STEP 2: TRAIN/TEST SPLIT
# =============================================================================
print("\n" + "=" * 80)
print("STEP 2: Creating train/test split...")
print("-" * 40)

# Time-based split (80/20)
df = df.sort_values('eta')
split_idx = int(len(df) * 0.8)

train_df = df.iloc[:split_idx].copy()
test_df = df.iloc[split_idx:].copy()

print(f"✓ Train set: {len(train_df)} records ({len(train_df)/len(df)*100:.1f}%)")
print(f"✓ Test set: {len(test_df)} records ({len(test_df)/len(df)*100:.1f}%)")

# =============================================================================
# STEP 3: TRAIN DELAY PREDICTION MODEL
# =============================================================================
print("\n" + "=" * 80)
print("STEP 3: Training Delay Prediction Model...")
print("-" * 40)

try:
    from sklearn.compose import ColumnTransformer
    from sklearn.preprocessing import OneHotEncoder, StandardScaler
    from sklearn.ensemble import GradientBoostingRegressor
    from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
    
    # Define features for delay model
    categorical_features_delay = ['discharge_port_code', 'vessel_type']
    numerical_features_delay = [
        'cargo_qty_mt', 'berth_occupancy_pct', 'port_congestion_score',
        'discharge_rate_mt_day', 'eta_hour', 'eta_dayofweek', 'eta_month'
    ]
    
    # Filter to available features
    categorical_features_delay = [f for f in categorical_features_delay if f in train_df.columns]
    numerical_features_delay = [f for f in numerical_features_delay if f in train_df.columns]
    
    # Add optional features if available
    optional_num = ['wind_max_kts', 'wave_max_m', 'dwt', 'cargo_per_dwt']
    for f in optional_num:
        if f in train_df.columns:
            numerical_features_delay.append(f)
    
    print(f"  Categorical features: {categorical_features_delay}")
    print(f"  Numerical features: {numerical_features_delay}")
    
    target_delay = 'preberthing_wait_hours'
    
    # Prepare data
    X_train_delay = train_df[categorical_features_delay + numerical_features_delay]
    y_train_delay = train_df[target_delay]
    X_test_delay = test_df[categorical_features_delay + numerical_features_delay]
    y_test_delay = test_df[target_delay]
    
    # Create preprocessor
    preprocessor_delay = ColumnTransformer([
        ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features_delay),
        ("num", StandardScaler(), numerical_features_delay)
    ])
    
    X_train_transformed = preprocessor_delay.fit_transform(X_train_delay)
    X_test_transformed = preprocessor_delay.transform(X_test_delay)
    
    # Train model
    print("\n  Training GradientBoostingRegressor...")
    model_delay = GradientBoostingRegressor(
        n_estimators=200,
        max_depth=6,
        learning_rate=0.1,
        min_samples_split=10,
        min_samples_leaf=5,
        random_state=42
    )
    model_delay.fit(X_train_transformed, y_train_delay)
    
    # Evaluate
    y_pred_train = model_delay.predict(X_train_transformed)
    y_pred_test = model_delay.predict(X_test_transformed)
    
    train_mae = mean_absolute_error(y_train_delay, y_pred_train)
    test_mae = mean_absolute_error(y_test_delay, y_pred_test)
    train_rmse = np.sqrt(mean_squared_error(y_train_delay, y_pred_train))
    test_rmse = np.sqrt(mean_squared_error(y_test_delay, y_pred_test))
    train_r2 = r2_score(y_train_delay, y_pred_train)
    test_r2 = r2_score(y_test_delay, y_pred_test)
    
    print(f"\n  ✓ Delay Model Metrics:")
    print(f"    Train MAE: {train_mae:.2f} hours | Test MAE: {test_mae:.2f} hours")
    print(f"    Train RMSE: {train_rmse:.2f} hours | Test RMSE: {test_rmse:.2f} hours")
    print(f"    Train R²: {train_r2:.4f} | Test R²: {test_r2:.4f}")
    
    # Save delay model
    delay_model_package = {
        'model': model_delay,
        'preprocessor': preprocessor_delay,
        'features': {
            'categorical': categorical_features_delay,
            'numerical': numerical_features_delay
        },
        'metrics': {
            'train_mae': train_mae,
            'test_mae': test_mae,
            'train_r2': train_r2,
            'test_r2': test_r2
        },
        'trained_at': datetime.now().isoformat()
    }
    joblib.dump(delay_model_package, os.path.join(OUTPUT_DIR, 'delay_model_point.pkl'))
    print(f"\n  ✓ Saved delay_model_point.pkl")
    
    # Train quantile models for uncertainty estimation
    print("\n  Training quantile models (q10, q50, q90)...")
    from sklearn.ensemble import GradientBoostingRegressor
    
    quantile_models = {}
    for alpha, name in [(0.1, 'q10'), (0.5, 'q50'), (0.9, 'q90')]:
        model_q = GradientBoostingRegressor(
            n_estimators=150,
            max_depth=5,
            learning_rate=0.1,
            loss='quantile',
            alpha=alpha,
            random_state=42
        )
        model_q.fit(X_train_transformed, y_train_delay)
        quantile_models[name] = model_q
        print(f"    ✓ Trained {name} model")
    
    quantile_package = {
        'models': quantile_models,
        'preprocessor': preprocessor_delay,
        'features': {
            'categorical': categorical_features_delay,
            'numerical': numerical_features_delay
        }
    }
    joblib.dump(quantile_package, os.path.join(OUTPUT_DIR, 'delay_model_quantiles.pkl'))
    print(f"  ✓ Saved delay_model_quantiles.pkl")
    
except Exception as e:
    print(f"  ✗ Error training delay model: {e}")
    import traceback
    traceback.print_exc()

# =============================================================================
# STEP 4: TRAIN DEMURRAGE RISK MODEL
# =============================================================================
print("\n" + "=" * 80)
print("STEP 4: Training Demurrage Risk Model...")
print("-" * 40)

try:
    from sklearn.ensemble import GradientBoostingClassifier, GradientBoostingRegressor
    from sklearn.metrics import roc_auc_score, classification_report
    
    # Define features for demurrage model
    categorical_features_dem = ['discharge_port_code', 'vessel_type']
    numerical_features_dem = [
        'cargo_qty_mt', 'berth_occupancy_pct', 'port_congestion_score',
        'preberthing_wait_hours', 'laytime_allowed_days', 'demurrage_rate_usd_day'
    ]
    
    # Filter to available features
    categorical_features_dem = [f for f in categorical_features_dem if f in train_df.columns]
    numerical_features_dem = [f for f in numerical_features_dem if f in train_df.columns]
    
    print(f"  Categorical features: {categorical_features_dem}")
    print(f"  Numerical features: {numerical_features_dem}")
    
    # Prepare data
    X_train_dem = train_df[categorical_features_dem + numerical_features_dem]
    y_train_cls = train_df['demurrage_incurred']
    X_test_dem = test_df[categorical_features_dem + numerical_features_dem]
    y_test_cls = test_df['demurrage_incurred']
    
    print(f"\n  Demurrage cases: Train={y_train_cls.sum()}/{len(y_train_cls)} ({y_train_cls.mean()*100:.1f}%), Test={y_test_cls.sum()}/{len(y_test_cls)} ({y_test_cls.mean()*100:.1f}%)")
    
    # Create preprocessor
    preprocessor_dem = ColumnTransformer([
        ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features_dem),
        ("num", StandardScaler(), numerical_features_dem)
    ])
    
    X_train_dem_transformed = preprocessor_dem.fit_transform(X_train_dem)
    X_test_dem_transformed = preprocessor_dem.transform(X_test_dem)
    
    # Train classifier
    print("\n  Training demurrage classifier...")
    clf_demurrage = GradientBoostingClassifier(
        n_estimators=200,
        max_depth=5,
        learning_rate=0.1,
        random_state=42
    )
    clf_demurrage.fit(X_train_dem_transformed, y_train_cls)
    
    # Evaluate classifier
    y_pred_proba_train = clf_demurrage.predict_proba(X_train_dem_transformed)[:, 1]
    y_pred_proba_test = clf_demurrage.predict_proba(X_test_dem_transformed)[:, 1]
    
    train_auc = roc_auc_score(y_train_cls, y_pred_proba_train)
    test_auc = roc_auc_score(y_test_cls, y_pred_proba_test)
    
    print(f"\n  ✓ Demurrage Classifier Metrics:")
    print(f"    Train AUC: {train_auc:.4f} | Test AUC: {test_auc:.4f}")
    
    # Train regressor for demurrage amount (only on demurrage cases)
    print("\n  Training demurrage amount regressor...")
    
    train_dem_cases = train_df[train_df['demurrage_incurred'] == 1]
    test_dem_cases = test_df[test_df['demurrage_incurred'] == 1]
    
    reg_demurrage = None
    preprocessor_reg = None
    
    if len(train_dem_cases) >= 20 and 'demurrage_amount_usd' in train_df.columns:
        numerical_features_reg = numerical_features_dem + ['demurrage_days'] if 'demurrage_days' in train_df.columns else numerical_features_dem
        numerical_features_reg = [f for f in numerical_features_reg if f in train_dem_cases.columns]
        
        X_train_reg = train_dem_cases[categorical_features_dem + numerical_features_reg]
        y_train_reg = train_dem_cases['demurrage_amount_usd']
        
        preprocessor_reg = ColumnTransformer([
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features_dem),
            ("num", StandardScaler(), numerical_features_reg)
        ])
        
        X_train_reg_transformed = preprocessor_reg.fit_transform(X_train_reg)
        
        reg_demurrage = GradientBoostingRegressor(
            n_estimators=150,
            max_depth=5,
            learning_rate=0.1,
            random_state=42
        )
        reg_demurrage.fit(X_train_reg_transformed, y_train_reg)
        
        y_pred_reg = reg_demurrage.predict(X_train_reg_transformed)
        reg_mae = mean_absolute_error(y_train_reg, y_pred_reg)
        print(f"    ✓ Regressor trained. MAE: ${reg_mae:,.0f}")
    else:
        print(f"    ⚠ Not enough demurrage cases for regressor training ({len(train_dem_cases)} cases)")
    
    # Save demurrage model
    demurrage_model_package = {
        'classifier': clf_demurrage,
        'regressor': reg_demurrage,
        'preprocessor': preprocessor_dem,
        'preprocessor_reg': preprocessor_reg,
        'features': {
            'categorical': categorical_features_dem,
            'numerical': numerical_features_dem,
            'numerical_reg': numerical_features_reg if reg_demurrage else None
        },
        'metrics': {
            'train_auc': train_auc,
            'test_auc': test_auc
        },
        'trained_at': datetime.now().isoformat()
    }
    joblib.dump(demurrage_model_package, os.path.join(OUTPUT_DIR, 'demurrage_model.pkl'))
    print(f"\n  ✓ Saved demurrage_model.pkl")
    
except Exception as e:
    print(f"  ✗ Error training demurrage model: {e}")
    import traceback
    traceback.print_exc()

# =============================================================================
# STEP 5: TRAIN COST PREDICTION MODEL
# =============================================================================
print("\n" + "=" * 80)
print("STEP 5: Training Cost Prediction Model...")
print("-" * 40)

try:
    # Check if cost data is available
    cost_columns = ['demurrage_amount_usd', 'cargo_qty_mt', 'demurrage_rate_usd_day']
    has_cost_data = all(col in train_df.columns for col in cost_columns)
    
    if has_cost_data:
        # Create total cost estimate if not present
        if 'total_cost_usd' not in train_df.columns:
            # Estimate total cost from available data
            train_df['total_cost_usd'] = (
                train_df['demurrage_amount_usd'] + 
                train_df['cargo_qty_mt'] * 15  # Estimated ocean freight
            )
            test_df['total_cost_usd'] = (
                test_df['demurrage_amount_usd'] + 
                test_df['cargo_qty_mt'] * 15
            )
        
        categorical_features_cost = ['discharge_port_code', 'vessel_type']
        numerical_features_cost = [
            'cargo_qty_mt', 'preberthing_wait_hours', 'demurrage_days',
            'berth_occupancy_pct', 'discharge_rate_mt_day'
        ]
        
        categorical_features_cost = [f for f in categorical_features_cost if f in train_df.columns]
        numerical_features_cost = [f for f in numerical_features_cost if f in train_df.columns]
        
        print(f"  Categorical features: {categorical_features_cost}")
        print(f"  Numerical features: {numerical_features_cost}")
        
        X_train_cost = train_df[categorical_features_cost + numerical_features_cost]
        y_train_cost = train_df['total_cost_usd']
        X_test_cost = test_df[categorical_features_cost + numerical_features_cost]
        y_test_cost = test_df['total_cost_usd']
        
        preprocessor_cost = ColumnTransformer([
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features_cost),
            ("num", StandardScaler(), numerical_features_cost)
        ])
        
        X_train_cost_transformed = preprocessor_cost.fit_transform(X_train_cost)
        X_test_cost_transformed = preprocessor_cost.transform(X_test_cost)
        
        print("\n  Training cost prediction model...")
        model_cost = GradientBoostingRegressor(
            n_estimators=200,
            max_depth=6,
            learning_rate=0.1,
            random_state=42
        )
        model_cost.fit(X_train_cost_transformed, y_train_cost)
        
        y_pred_cost = model_cost.predict(X_test_cost_transformed)
        cost_mae = mean_absolute_error(y_test_cost, y_pred_cost)
        cost_mape = np.mean(np.abs((y_test_cost - y_pred_cost) / y_test_cost.replace(0, 1))) * 100
        
        print(f"\n  ✓ Cost Model Metrics:")
        print(f"    Test MAE: ${cost_mae:,.0f}")
        print(f"    Test MAPE: {cost_mape:.1f}%")
        
        cost_model_package = {
            'model_total': model_cost,
            'model_components': None,
            'preprocessor': preprocessor_cost,
            'features': {
                'categorical': categorical_features_cost,
                'numerical': numerical_features_cost
            },
            'cost_components': ['demurrage_cost_usd'],
            'metrics': {
                'test_mae': cost_mae,
                'test_mape': cost_mape
            },
            'trained_at': datetime.now().isoformat()
        }
        joblib.dump(cost_model_package, os.path.join(OUTPUT_DIR, 'cost_model.pkl'))
        print(f"\n  ✓ Saved cost_model.pkl")
    else:
        print("  ⚠ Insufficient cost data for training cost model")
        
except Exception as e:
    print(f"  ✗ Error training cost model: {e}")
    import traceback
    traceback.print_exc()

# =============================================================================
# STEP 6: CREATE MODEL REGISTRY
# =============================================================================
print("\n" + "=" * 80)
print("STEP 6: Creating model registry...")
print("-" * 40)

registry = []

# Check which models were created
model_files = ['delay_model_point.pkl', 'delay_model_quantiles.pkl', 'demurrage_model.pkl', 'cost_model.pkl']
for model_file in model_files:
    if os.path.exists(os.path.join(OUTPUT_DIR, model_file)):
        registry.append({
            'name_base': model_file.replace('.pkl', ''),
            'file': model_file,
            'trained_at': datetime.now().isoformat(),
            'version': '1.0.0'
        })
        print(f"  ✓ Registered: {model_file}")

# Save registry
registry_path = os.path.join(OUTPUT_DIR, 'registry.json')
with open(registry_path, 'w') as f:
    json.dump(registry, f, indent=2)
print(f"\n✓ Saved model registry to registry.json")

# =============================================================================
# SUMMARY
# =============================================================================
print("\n" + "=" * 80)
print("TRAINING COMPLETE!")
print("=" * 80)
print(f"\nModels trained: {len(registry)}")
for r in registry:
    print(f"  - {r['name_base']}")

print(f"\nOutput directory: {os.path.abspath(OUTPUT_DIR)}")
print(f"Completed at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
print("\nNext steps:")
print("  1. Start the ML API: python 05_create_prediction_api.py")
print("  2. Start the optimization service: cd ../optimization-service && python app.py")
print("  3. Test predictions via the frontend AI Predictions page")
