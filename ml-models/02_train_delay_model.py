"""
Step 2: Train Vessel Delay Prediction Model
Predicts preberthing delay hours with point estimates and quantiles (q10, q50, q90)
"""

import pandas as pd
import numpy as np
import lightgbm as lgb
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
import joblib
import matplotlib.pyplot as plt
import warnings
warnings.filterwarnings('ignore')

print("="*80)
print("STEP 2: TRAIN VESSEL DELAY PREDICTION MODEL")
print("="*80)

# 1. Load processed data
print("\n1. Loading processed data...")
train_df = pd.read_csv("processed_train.csv")
test_df = pd.read_csv("processed_test.csv")
print(f"✓ Train: {len(train_df)} records")
print(f"✓ Test: {len(test_df)} records")

# 2. Define features
print("\n2. Defining features...")

categorical_features = [
    'discharge_port_code',
    'vessel_type',
    'cargo_type',
    'supplier',
    'vessel_age_category',
    'congestion_category'
]

numerical_features = [
    'cargo_qty_mt',
    'dwt',
    'cargo_per_dwt',
    'median_discharge_rate_mt_day',
    'mean_berth_occupancy_pct',
    'congestion_index',
    'eta_hour',
    'eta_dayofweek',
    'eta_month',
    'eta_quarter',
    'is_weekend',
    'vessel_age'
]

target = 'preberthing_delay_hours'

# Filter available features
categorical_features = [f for f in categorical_features if f in train_df.columns]
numerical_features = [f for f in numerical_features if f in train_df.columns]

print(f"✓ Categorical features: {len(categorical_features)}")
print(f"  {categorical_features}")
print(f"✓ Numerical features: {len(numerical_features)}")
print(f"  {numerical_features}")

# 3. Prepare X, y
X_train = train_df[categorical_features + numerical_features]
y_train = train_df[target]
X_test = test_df[categorical_features + numerical_features]
y_test = test_df[target]

print(f"\n✓ X_train shape: {X_train.shape}")
print(f"✓ y_train shape: {y_train.shape}")

# 4. Create preprocessing pipeline
print("\n3. Creating preprocessing pipeline...")

preprocessor = ColumnTransformer([
    ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features),
    ("num", StandardScaler(), numerical_features)
])

X_train_transformed = preprocessor.fit_transform(X_train)
X_test_transformed = preprocessor.transform(X_test)

print(f"✓ Transformed shape: {X_train_transformed.shape}")
print(f"✓ Total features after encoding: {X_train_transformed.shape[1]}")

# 5. Train Point Estimate Model (Mean)
print("\n4. Training LightGBM point estimate model...")

lgb_train = lgb.Dataset(X_train_transformed, label=y_train)
lgb_test = lgb.Dataset(X_test_transformed, label=y_test, reference=lgb_train)

params_point = {
    "objective": "regression",
    "metric": "mae",
    "learning_rate": 0.05,
    "num_leaves": 64,
    "max_depth": 8,
    "min_data_in_leaf": 20,
    "feature_fraction": 0.8,
    "bagging_fraction": 0.8,
    "bagging_freq": 5,
    "verbose": -1
}

print("Training...")
model_point = lgb.train(
    params_point,
    lgb_train,
    num_boost_round=1000,
    valid_sets=[lgb_train, lgb_test],
    valid_names=['train', 'test'],
    callbacks=[
        lgb.early_stopping(stopping_rounds=50),
        lgb.log_evaluation(period=100)
    ]
)

print(f"✓ Best iteration: {model_point.best_iteration}")
print(f"✓ Best score: {model_point.best_score}")

# 6. Evaluate Point Model
print("\n5. Evaluating point model...")
y_pred_train = model_point.predict(X_train_transformed)
y_pred_test = model_point.predict(X_test_transformed)

train_mae = mean_absolute_error(y_train, y_pred_train)
test_mae = mean_absolute_error(y_test, y_pred_test)
train_rmse = np.sqrt(mean_squared_error(y_train, y_pred_train))
test_rmse = np.sqrt(mean_squared_error(y_test, y_pred_test))
train_r2 = r2_score(y_train, y_pred_train)
test_r2 = r2_score(y_test, y_pred_test)

print(f"\nTrain Metrics:")
print(f"  MAE: {train_mae:.2f} hours")
print(f"  RMSE: {train_rmse:.2f} hours")
print(f"  R²: {train_r2:.4f}")

print(f"\nTest Metrics:")
print(f"  MAE: {test_mae:.2f} hours")
print(f"  RMSE: {test_rmse:.2f} hours")
print(f"  R²: {test_r2:.4f}")

# 7. Train Quantile Models (q10, q50, q90)
print("\n6. Training quantile models...")

quantiles = [0.1, 0.5, 0.9]
quantile_models = {}

for q in quantiles:
    print(f"\nTraining q{int(q*100)} model...")
    
    params_quantile = {
        "objective": "quantile",
        "alpha": q,
        "metric": "quantile",
        "learning_rate": 0.04,
        "num_leaves": 64,
        "max_depth": 8,
        "min_data_in_leaf": 20,
        "feature_fraction": 0.8,
        "bagging_fraction": 0.8,
        "bagging_freq": 5,
        "verbose": -1
    }
    
    model_q = lgb.train(
        params_quantile,
        lgb_train,
        num_boost_round=800,
        valid_sets=[lgb_train, lgb_test],
        valid_names=['train', 'test'],
        callbacks=[
            lgb.early_stopping(stopping_rounds=50),
            lgb.log_evaluation(period=0)
        ]
    )
    
    quantile_models[f'q{int(q*100)}'] = model_q
    print(f"✓ q{int(q*100)} trained (best iteration: {model_q.best_iteration})")

# 8. Evaluate Quantile Models
print("\n7. Evaluating quantile models...")

quantile_predictions = {}
for name, model in quantile_models.items():
    pred = model.predict(X_test_transformed)
    quantile_predictions[name] = pred
    
    # Calculate coverage (% of actuals below this quantile)
    q_value = int(name[1:]) / 100
    coverage = (y_test <= pred).mean()
    print(f"  {name}: Expected coverage {q_value:.0%}, Actual coverage {coverage:.1%}")

# 9. Save models
print("\n8. Saving models...")

# Save point model
joblib.dump({
    'model': model_point,
    'preprocessor': preprocessor,
    'features': {
        'categorical': categorical_features,
        'numerical': numerical_features
    },
    'metrics': {
        'train_mae': train_mae,
        'test_mae': test_mae,
        'train_rmse': train_rmse,
        'test_rmse': test_rmse,
        'train_r2': train_r2,
        'test_r2': test_r2
    }
}, 'delay_model_point.pkl')

# Save quantile models
joblib.dump({
    'models': quantile_models,
    'preprocessor': preprocessor,
    'features': {
        'categorical': categorical_features,
        'numerical': numerical_features
    }
}, 'delay_model_quantiles.pkl')

print("✓ Saved delay_model_point.pkl")
print("✓ Saved delay_model_quantiles.pkl")

# 10. Feature Importance
print("\n9. Feature importance (top 15)...")
feature_names = (
    list(preprocessor.named_transformers_['cat'].get_feature_names_out(categorical_features)) +
    numerical_features
)
importance = model_point.feature_importance(importance_type='gain')
feature_importance = pd.DataFrame({
    'feature': feature_names,
    'importance': importance
}).sort_values('importance', ascending=False)

print(feature_importance.head(15).to_string(index=False))

# 11. Save predictions for analysis
print("\n10. Saving predictions...")
test_results = test_df[[target, 'vessel_id', 'discharge_port_code', 'cargo_qty_mt']].copy()
test_results['predicted_delay'] = y_pred_test
test_results['prediction_error'] = y_pred_test - y_test
test_results['q10'] = quantile_predictions['q10']
test_results['q50'] = quantile_predictions['q50']
test_results['q90'] = quantile_predictions['q90']

test_results.to_csv('delay_predictions.csv', index=False)
print("✓ Saved delay_predictions.csv")

print("\n" + "="*80)
print("DELAY MODEL TRAINING COMPLETE!")
print("="*80)
print(f"\n✅ Test MAE: {test_mae:.2f} hours")
print(f"✅ Target: <5 hours (Status: {'PASS' if test_mae < 5 else 'NEEDS IMPROVEMENT'})")
print("\nNext step: Run 03_train_demurrage_model.py")
