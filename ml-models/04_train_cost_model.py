"""
Step 4: Train Total Cost Prediction Model
Predicts total logistics cost and component breakdown
"""

import pandas as pd
import numpy as np
from xgboost import XGBRegressor
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.multioutput import MultiOutputRegressor
import joblib
import warnings
warnings.filterwarnings('ignore')

print("="*80)
print("STEP 4: TRAIN COST PREDICTION MODEL")
print("="*80)

# 1. Load processed data
print("\n1. Loading processed data...")
train_df = pd.read_csv("processed_train.csv")
test_df = pd.read_csv("processed_test.csv")

# Check if cost columns exist
cost_columns = ['total_cost_inr', 'port_charges_inr', 'rail_freight_inr', 'demurrage_cost_inr']
has_cost_data = all(col in train_df.columns for col in cost_columns)

if not has_cost_data:
    print("⚠ Cost data not available in dataset")
    print("Creating synthetic cost estimates for demonstration...")
    
    # Create synthetic costs based on cargo quantity and distance
    for df in [train_df, test_df]:
        df['port_charges_inr'] = df['cargo_qty_mt'] * 850  # ₹850/MT
        df['rail_freight_inr'] = df['cargo_qty_mt'] * 320 * 1.5  # distance * rate
        df['demurrage_cost_inr'] = df['demurrage_amount_usd'] * 83.5 if 'demurrage_amount_usd' in df.columns else 0
        df['total_cost_inr'] = (
            df['port_charges_inr'] + 
            df['rail_freight_inr'] + 
            df['demurrage_cost_inr']
        )

print(f"✓ Train: {len(train_df)} records")
print(f"✓ Test: {len(test_df)} records")

# 2. Define features
print("\n2. Defining features...")

categorical_features = [
    'discharge_port_code',
    'vessel_type',
    'cargo_type',
    'supplier'
]

numerical_features = [
    'cargo_qty_mt',
    'dwt',
    'cargo_per_dwt',
    'median_discharge_rate_mt_day',
    'mean_berth_occupancy_pct',
    'preberthing_delay_hours',
    'total_delay_hours'
]

# Filter available features
categorical_features = [f for f in categorical_features if f in train_df.columns]
numerical_features = [f for f in numerical_features if f in train_df.columns]

print(f"✓ Categorical features: {len(categorical_features)}")
print(f"✓ Numerical features: {len(numerical_features)}")

# 3. Prepare data
X_train = train_df[categorical_features + numerical_features]
X_test = test_df[categorical_features + numerical_features]

# Single target: total cost
y_train = train_df['total_cost_inr']
y_test = test_df['total_cost_inr']

# Multi-target: cost components
cost_components = ['port_charges_inr', 'rail_freight_inr', 'demurrage_cost_inr']
y_train_multi = train_df[cost_components]
y_test_multi = test_df[cost_components]

# 4. Create preprocessing pipeline
print("\n3. Creating preprocessing pipeline...")

preprocessor = ColumnTransformer([
    ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features),
    ("num", StandardScaler(), numerical_features)
])

X_train_transformed = preprocessor.fit_transform(X_train)
X_test_transformed = preprocessor.transform(X_test)

print(f"✓ Transformed shape: {X_train_transformed.shape}")

# 5. Train Total Cost Model
print("\n4. Training total cost model...")

model_total = XGBRegressor(
    n_estimators=500,
    max_depth=6,
    learning_rate=0.05,
    random_state=42
)

model_total.fit(
    X_train_transformed,
    y_train,
    eval_set=[(X_test_transformed, y_test)],
    verbose=False
)

print("✓ Total cost model trained")

# 6. Evaluate Total Cost Model
print("\n5. Evaluating total cost model...")

y_pred_train = model_total.predict(X_train_transformed)
y_pred_test = model_total.predict(X_test_transformed)

train_mae = mean_absolute_error(y_train, y_pred_train)
test_mae = mean_absolute_error(y_test, y_pred_test)
train_rmse = np.sqrt(mean_squared_error(y_train, y_pred_train))
test_rmse = np.sqrt(mean_squared_error(y_test, y_pred_test))
train_r2 = r2_score(y_train, y_pred_train)
test_r2 = r2_score(y_test, y_pred_test)

# Calculate MAPE
train_mape = np.mean(np.abs((y_train - y_pred_train) / y_train)) * 100
test_mape = np.mean(np.abs((y_test - y_pred_test) / y_test)) * 100

print(f"\nTrain Metrics:")
print(f"  MAE: ₹{train_mae:,.0f}")
print(f"  RMSE: ₹{train_rmse:,.0f}")
print(f"  MAPE: {train_mape:.2f}%")
print(f"  R²: {train_r2:.4f}")

print(f"\nTest Metrics:")
print(f"  MAE: ₹{test_mae:,.0f}")
print(f"  RMSE: ₹{test_rmse:,.0f}")
print(f"  MAPE: {test_mape:.2f}%")
print(f"  R²: {test_r2:.4f}")

# 7. Train Component Models
print("\n6. Training cost component models...")

model_components = MultiOutputRegressor(
    XGBRegressor(
        n_estimators=400,
        max_depth=5,
        learning_rate=0.05,
        random_state=42
    )
)

model_components.fit(X_train_transformed, y_train_multi)
print("✓ Component models trained")

# 8. Evaluate Component Models
print("\n7. Evaluating component models...")

y_pred_components_test = model_components.predict(X_test_transformed)

for i, component in enumerate(cost_components):
    mae = mean_absolute_error(y_test_multi.iloc[:, i], y_pred_components_test[:, i])
    mape = np.mean(np.abs((y_test_multi.iloc[:, i] - y_pred_components_test[:, i]) / y_test_multi.iloc[:, i])) * 100
    print(f"\n{component}:")
    print(f"  MAE: ₹{mae:,.0f}")
    print(f"  MAPE: {mape:.2f}%")

# 9. Save models
print("\n8. Saving models...")

model_package = {
    'model_total': model_total,
    'model_components': model_components,
    'preprocessor': preprocessor,
    'features': {
        'categorical': categorical_features,
        'numerical': numerical_features
    },
    'cost_components': cost_components,
    'metrics': {
        'train_mae': train_mae,
        'test_mae': test_mae,
        'train_mape': train_mape,
        'test_mape': test_mape,
        'train_r2': train_r2,
        'test_r2': test_r2
    }
}

joblib.dump(model_package, 'cost_model.pkl')
print("✓ Saved cost_model.pkl")

# 10. Save predictions
test_results = test_df[['vessel_id', 'discharge_port_code', 'cargo_qty_mt', 'total_cost_inr']].copy()
test_results['predicted_total_cost'] = y_pred_test
test_results['prediction_error'] = y_pred_test - y_test
test_results['prediction_error_pct'] = (test_results['prediction_error'] / y_test) * 100

for i, component in enumerate(cost_components):
    test_results[f'predicted_{component}'] = y_pred_components_test[:, i]

test_results.to_csv('cost_predictions.csv', index=False)
print("✓ Saved cost_predictions.csv")

print("\n" + "="*80)
print("COST MODEL TRAINING COMPLETE!")
print("="*80)
print(f"\n✅ Test MAPE: {test_mape:.2f}%")
print(f"✅ Target: <10% (Status: {'PASS' if test_mape < 10 else 'NEEDS IMPROVEMENT'})")
print("\nNext step: Run 05_create_prediction_api.py")
