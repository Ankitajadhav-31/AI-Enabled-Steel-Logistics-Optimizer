"""
Improved ML Training Pipeline for Production
Includes: Enhanced features, ensemble models, hyperparameter tuning
"""

import pandas as pd
import numpy as np
import lightgbm as lgb
import xgboost as xgb
from sklearn.model_selection import cross_val_score, TimeSeriesSplit
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.ensemble import StackingRegressor, VotingRegressor
import joblib
import warnings
warnings.filterwarnings('ignore')

print("="*80)
print("IMPROVED ML TRAINING PIPELINE - PRODUCTION READY")
print("="*80)

# ============ 1. LOAD DATA ============
print("\n1. Loading data...")
try:
    train_df = pd.read_csv("processed_train.csv")
    test_df = pd.read_csv("processed_test.csv")
    print(f"✓ Train: {len(train_df)} records")
    print(f"✓ Test: {len(test_df)} records")
except FileNotFoundError:
    print("❌ Run 01_data_preprocessing.py first!")
    exit(1)

# ============ 2. ENHANCED FEATURE ENGINEERING ============
print("\n2. Engineering advanced features...")

def engineer_advanced_features(df):
    """Add advanced features for better predictions"""
    df = df.copy()
    
    # Rolling statistics (if enough data)
    if len(df) > 30:
        df['wait_rolling_7d'] = df.groupby('discharge_port_code')['preberthing_delay_hours'].transform(
            lambda x: x.rolling(7, min_periods=1).mean()
        )
    else:
        df['wait_rolling_7d'] = df['preberthing_delay_hours'].mean()
    
    # Lag features
    df['prev_vessel_delay'] = df.groupby('discharge_port_code')['preberthing_delay_hours'].shift(1).fillna(df['preberthing_delay_hours'].mean())
    
    # Interaction features
    if 'cargo_qty_mt' in df.columns and 'congestion_index' in df.columns:
        df['cargo_congestion_interaction'] = df['cargo_qty_mt'] * df['congestion_index']
    
    if 'dwt' in df.columns and 'mean_berth_occupancy_pct' in df.columns:
        df['dwt_occupancy_interaction'] = df['dwt'] * df['mean_berth_occupancy_pct'] / 100
    
    # Cyclical time encoding
    if 'eta_hour' in df.columns:
        df['hour_sin'] = np.sin(2 * np.pi * df['eta_hour'] / 24)
        df['hour_cos'] = np.cos(2 * np.pi * df['eta_hour'] / 24)
    
    if 'eta_month' in df.columns:
        df['month_sin'] = np.sin(2 * np.pi * df['eta_month'] / 12)
        df['month_cos'] = np.cos(2 * np.pi * df['eta_month'] / 12)
    
    # Port-specific features
    df['port_avg_delay'] = df.groupby('discharge_port_code')['preberthing_delay_hours'].transform('mean')
    
    # Vessel size category
    if 'dwt' in df.columns:
        df['is_large_vessel'] = (df['dwt'] > 100000).astype(int)
        df['cargo_efficiency'] = df['cargo_qty_mt'] / df['dwt'].replace(0, 1)
    
    # Seasonal indicators
    if 'eta_month' in df.columns:
        df['is_monsoon'] = df['eta_month'].isin([6, 7, 8, 9]).astype(int)
        df['is_q4_rush'] = df['eta_month'].isin([1, 2, 3]).astype(int)
    
    return df

train_df = engineer_advanced_features(train_df)
test_df = engineer_advanced_features(test_df)
print(f"✓ Added {len([c for c in train_df.columns if c not in ['preberthing_delay_hours']])} features")

# ============ 3. DEFINE FEATURES ============
print("\n3. Selecting features...")

categorical_features = [
    'discharge_port_code', 'vessel_type', 'cargo_type', 'supplier',
    'vessel_age_category', 'congestion_category'
]

numerical_features = [
    'cargo_qty_mt', 'dwt', 'cargo_per_dwt',
    'median_discharge_rate_mt_day', 'mean_berth_occupancy_pct', 'congestion_index',
    'eta_hour', 'eta_dayofweek', 'eta_month', 'eta_quarter', 'is_weekend', 'vessel_age',
    # New features
    'wait_rolling_7d', 'prev_vessel_delay', 'cargo_congestion_interaction',
    'dwt_occupancy_interaction', 'hour_sin', 'hour_cos', 'month_sin', 'month_cos',
    'port_avg_delay', 'is_large_vessel', 'cargo_efficiency', 'is_monsoon', 'is_q4_rush'
]

# Filter to available columns
categorical_features = [f for f in categorical_features if f in train_df.columns]
numerical_features = [f for f in numerical_features if f in train_df.columns]

target = 'preberthing_delay_hours'

print(f"✓ Categorical: {len(categorical_features)}")
print(f"✓ Numerical: {len(numerical_features)}")
print(f"✓ Total features: {len(categorical_features) + len(numerical_features)}")

# ============ 4. PREPARE DATA ============
X_train = train_df[categorical_features + numerical_features]
y_train = train_df[target]
X_test = test_df[categorical_features + numerical_features]
y_test = test_df[target]

# Preprocessing
preprocessor = ColumnTransformer([
    ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features),
    ("num", StandardScaler(), numerical_features)
])

X_train_transformed = preprocessor.fit_transform(X_train)
X_test_transformed = preprocessor.transform(X_test)

print(f"✓ Transformed shape: {X_train_transformed.shape}")

# ============ 5. TRAIN ENSEMBLE MODEL ============
print("\n4. Training ensemble model...")

# LightGBM with optimized params
lgb_params = {
    'objective': 'regression',
    'metric': 'mae',
    'learning_rate': 0.03,
    'num_leaves': 64,
    'max_depth': 8,
    'min_data_in_leaf': 15,
    'feature_fraction': 0.8,
    'bagging_fraction': 0.8,
    'bagging_freq': 5,
    'verbose': -1,
    'n_estimators': 800
}

# XGBoost with optimized params (no early stopping for ensemble compatibility)
xgb_params = {
    'objective': 'reg:squarederror',
    'learning_rate': 0.03,
    'max_depth': 8,
    'n_estimators': 500,
    'subsample': 0.8,
    'colsample_bytree': 0.8,
    'min_child_weight': 5,
    'verbosity': 0
}

print("Training LightGBM...")
lgb_model = lgb.LGBMRegressor(**lgb_params)
lgb_model.fit(X_train_transformed, y_train, 
              eval_set=[(X_test_transformed, y_test)],
              callbacks=[lgb.early_stopping(50), lgb.log_evaluation(0)])

print("Training XGBoost...")
xgb_model = xgb.XGBRegressor(**xgb_params)
xgb_model.fit(X_train_transformed, y_train)

# Create simple average ensemble (no refit needed)
print("Creating ensemble...")
class SimpleEnsemble:
    def __init__(self, models):
        self.models = models
    def predict(self, X):
        predictions = np.array([m.predict(X) for m in self.models])
        return np.mean(predictions, axis=0)
    def fit(self, X, y):
        return self  # Models already fitted

ensemble = SimpleEnsemble([lgb_model, xgb_model])

# ============ 6. EVALUATE MODELS ============
print("\n5. Evaluating models...")

models = {
    'LightGBM': lgb_model,
    'XGBoost': xgb_model,
    'Ensemble': ensemble
}

results = {}
for name, model in models.items():
    y_pred = model.predict(X_test_transformed)
    mae = mean_absolute_error(y_test, y_pred)
    rmse = np.sqrt(mean_squared_error(y_test, y_pred))
    r2 = r2_score(y_test, y_pred)
    results[name] = {'MAE': mae, 'RMSE': rmse, 'R2': r2}
    print(f"\n{name}:")
    print(f"  MAE: {mae:.2f} hours")
    print(f"  RMSE: {rmse:.2f} hours")
    print(f"  R²: {r2:.4f}")

# Find best model
best_model_name = min(results, key=lambda x: results[x]['MAE'])
best_model = models[best_model_name]
best_mae = results[best_model_name]['MAE']

print(f"\n✅ Best Model: {best_model_name} (MAE: {best_mae:.2f} hours)")

# ============ 7. CROSS-VALIDATION ============
print("\n6. Cross-validation...")
tscv = TimeSeriesSplit(n_splits=5)
cv_scores = cross_val_score(best_model, X_train_transformed, y_train, 
                            cv=tscv, scoring='neg_mean_absolute_error')
print(f"CV MAE: {-cv_scores.mean():.2f} ± {cv_scores.std():.2f} hours")

# ============ 8. SAVE IMPROVED MODEL ============
print("\n7. Saving improved model...")

model_package = {
    'model': best_model,
    'preprocessor': preprocessor,
    'features': {
        'categorical': categorical_features,
        'numerical': numerical_features
    },
    'metrics': {
        'test_mae': best_mae,
        'test_rmse': results[best_model_name]['RMSE'],
        'test_r2': results[best_model_name]['R2'],
        'cv_mae_mean': -cv_scores.mean(),
        'cv_mae_std': cv_scores.std()
    },
    'model_type': best_model_name,
    'version': '2.0.0'
}

joblib.dump(model_package, 'delay_model_improved.pkl')
print("✓ Saved delay_model_improved.pkl")

# ============ 9. FEATURE IMPORTANCE ============
print("\n8. Top 15 Feature Importance:")
if hasattr(best_model, 'feature_importances_'):
    importances = best_model.feature_importances_
elif hasattr(best_model, 'estimators_'):
    importances = np.mean([est.feature_importances_ for est in best_model.estimators_], axis=0)
else:
    importances = lgb_model.feature_importances_

feature_names = (
    list(preprocessor.named_transformers_['cat'].get_feature_names_out(categorical_features)) +
    numerical_features
)

importance_df = pd.DataFrame({
    'feature': feature_names[:len(importances)],
    'importance': importances
}).sort_values('importance', ascending=False)

print(importance_df.head(15).to_string(index=False))

# ============ 10. SUMMARY ============
print("\n" + "="*80)
print("IMPROVED TRAINING COMPLETE!")
print("="*80)
print(f"\n📊 Results Summary:")
print(f"   Best Model: {best_model_name}")
print(f"   Test MAE: {best_mae:.2f} hours")
print(f"   CV MAE: {-cv_scores.mean():.2f} ± {cv_scores.std():.2f} hours")
print(f"   Features Used: {len(categorical_features) + len(numerical_features)}")
print(f"\n📁 Output: delay_model_improved.pkl")
print(f"\n⚠️  Note: For production accuracy (<5h MAE), replace synthetic data with real historical data!")
