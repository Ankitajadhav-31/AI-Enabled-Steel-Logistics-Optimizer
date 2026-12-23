"""
Step 3: Train Demurrage Risk & Amount Prediction Model
Two-stage model: (1) Classifier for demurrage occurrence, (2) Regressor for amount
"""

import pandas as pd
import numpy as np
from xgboost import XGBClassifier, XGBRegressor
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.metrics import (
    roc_auc_score, classification_report, confusion_matrix,
    mean_absolute_error, mean_squared_error, r2_score
)
import joblib
import warnings
warnings.filterwarnings('ignore')

print("="*80)
print("STEP 3: TRAIN DEMURRAGE RISK & AMOUNT MODEL")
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
    'congestion_category'
]

numerical_features = [
    'cargo_qty_mt',
    'dwt',
    'cargo_per_dwt',
    'median_discharge_rate_mt_day',
    'mean_berth_occupancy_pct',
    'congestion_index',
    'preberthing_delay_hours',
    'total_delay_hours',
    'time_buffer_days',
    'demurrage_rate_usd_per_day'
]

# Add laytime_allowed if available
if 'laytime_allowed' in train_df.columns:
    numerical_features.append('laytime_allowed')
elif 'laytime_allowed_days' in train_df.columns:
    numerical_features.append('laytime_allowed_days')

# Filter available features
categorical_features = [f for f in categorical_features if f in train_df.columns]
numerical_features = [f for f in numerical_features if f in train_df.columns]

print(f"✓ Categorical features: {len(categorical_features)}")
print(f"✓ Numerical features: {len(numerical_features)}")

# 3. Prepare data for classification
print("\n3. Preparing classification data...")

X_train = train_df[categorical_features + numerical_features]
y_train_cls = train_df['demurrage_flag']
X_test = test_df[categorical_features + numerical_features]
y_test_cls = test_df['demurrage_flag']

print(f"✓ Demurrage cases in train: {y_train_cls.sum()} / {len(y_train_cls)} ({y_train_cls.mean()*100:.1f}%)")
print(f"✓ Demurrage cases in test: {y_test_cls.sum()} / {len(y_test_cls)} ({y_test_cls.mean()*100:.1f}%)")

# 4. Create preprocessing pipeline
print("\n4. Creating preprocessing pipeline...")

preprocessor = ColumnTransformer([
    ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features),
    ("num", StandardScaler(), numerical_features)
])

X_train_transformed = preprocessor.fit_transform(X_train)
X_test_transformed = preprocessor.transform(X_test)

print(f"✓ Transformed shape: {X_train_transformed.shape}")

# 5. Train Classification Model (Demurrage Occurrence)
print("\n5. Training demurrage occurrence classifier...")

# Calculate scale_pos_weight for imbalanced data
scale_pos_weight = (len(y_train_cls) - y_train_cls.sum()) / y_train_cls.sum()

clf = XGBClassifier(
    n_estimators=300,
    max_depth=6,
    learning_rate=0.08,
    scale_pos_weight=scale_pos_weight,
    random_state=42,
    eval_metric='auc'
)

clf.fit(
    X_train_transformed, 
    y_train_cls,
    eval_set=[(X_test_transformed, y_test_cls)],
    verbose=False
)

print("✓ Classifier trained")

# 6. Evaluate Classifier
print("\n6. Evaluating classifier...")

y_pred_proba_train = clf.predict_proba(X_train_transformed)[:, 1]
y_pred_proba_test = clf.predict_proba(X_test_transformed)[:, 1]
y_pred_cls_test = clf.predict(X_test_transformed)

train_auc = roc_auc_score(y_train_cls, y_pred_proba_train)
test_auc = roc_auc_score(y_test_cls, y_pred_proba_test)

print(f"\nTrain AUC: {train_auc:.4f}")
print(f"Test AUC: {test_auc:.4f}")

print("\nClassification Report (Test):")
print(classification_report(y_test_cls, y_pred_cls_test, 
                          target_names=['No Demurrage', 'Demurrage']))

print("\nConfusion Matrix (Test):")
cm = confusion_matrix(y_test_cls, y_pred_cls_test)
print(f"  True Negatives: {cm[0,0]}")
print(f"  False Positives: {cm[0,1]}")
print(f"  False Negatives: {cm[1,0]}")
print(f"  True Positives: {cm[1,1]}")

# 7. Train Regression Model (Demurrage Amount)
print("\n7. Training demurrage amount regressor...")

# Filter to only demurrage cases
train_demurrage = train_df[train_df['demurrage_flag'] == 1].copy()
test_demurrage = test_df[test_df['demurrage_flag'] == 1].copy()

if len(train_demurrage) > 0 and 'demurrage_amount_usd' in train_demurrage.columns:
    X_train_reg = train_demurrage[categorical_features + numerical_features + ['demurrage_days']]
    y_train_reg = train_demurrage['demurrage_amount_usd']
    
    X_test_reg = test_demurrage[categorical_features + numerical_features + ['demurrage_days']]
    y_test_reg = test_demurrage['demurrage_amount_usd']
    
    # Add demurrage_days to numerical features for regression
    numerical_features_reg = numerical_features + ['demurrage_days']
    
    preprocessor_reg = ColumnTransformer([
        ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features),
        ("num", StandardScaler(), numerical_features_reg)
    ])
    
    X_train_reg_transformed = preprocessor_reg.fit_transform(X_train_reg)
    X_test_reg_transformed = preprocessor_reg.transform(X_test_reg)
    
    reg = XGBRegressor(
        n_estimators=500,
        max_depth=6,
        learning_rate=0.05,
        random_state=42
    )
    
    reg.fit(
        X_train_reg_transformed,
        y_train_reg,
        eval_set=[(X_test_reg_transformed, y_test_reg)],
        verbose=False
    )
    
    print("✓ Regressor trained")
    
    # 8. Evaluate Regressor
    print("\n8. Evaluating regressor...")
    
    y_pred_reg_train = reg.predict(X_train_reg_transformed)
    y_pred_reg_test = reg.predict(X_test_reg_transformed)
    
    train_mae_reg = mean_absolute_error(y_train_reg, y_pred_reg_train)
    test_mae_reg = mean_absolute_error(y_test_reg, y_pred_reg_test)
    train_rmse_reg = np.sqrt(mean_squared_error(y_train_reg, y_pred_reg_train))
    test_rmse_reg = np.sqrt(mean_squared_error(y_test_reg, y_pred_reg_test))
    train_r2_reg = r2_score(y_train_reg, y_pred_reg_train)
    test_r2_reg = r2_score(y_test_reg, y_pred_reg_test)
    
    print(f"\nTrain Metrics (Amount):")
    print(f"  MAE: ${train_mae_reg:,.0f}")
    print(f"  RMSE: ${train_rmse_reg:,.0f}")
    print(f"  R²: {train_r2_reg:.4f}")
    
    print(f"\nTest Metrics (Amount):")
    print(f"  MAE: ${test_mae_reg:,.0f}")
    print(f"  RMSE: ${test_rmse_reg:,.0f}")
    print(f"  R²: {test_r2_reg:.4f}")
    
    has_regressor = True
else:
    print("⚠ Not enough demurrage cases for regression training")
    reg = None
    preprocessor_reg = None
    has_regressor = False

# 9. Calculate Expected Demurrage
print("\n9. Calculating expected demurrage...")

test_results = test_df.copy()
test_results['demurrage_probability'] = y_pred_proba_test

if has_regressor:
    # Predict amount for all cases
    X_all_reg = test_df[categorical_features + numerical_features + ['demurrage_days']]
    X_all_reg_transformed = preprocessor_reg.transform(X_all_reg)
    predicted_amounts = reg.predict(X_all_reg_transformed)
    
    # Expected demurrage = P(demurrage) * E(amount | demurrage)
    test_results['predicted_demurrage_amount'] = predicted_amounts
    test_results['expected_demurrage'] = (
        test_results['demurrage_probability'] * test_results['predicted_demurrage_amount']
    )
    
    print(f"✓ Mean expected demurrage: ${test_results['expected_demurrage'].mean():,.0f}")
    print(f"✓ Median expected demurrage: ${test_results['expected_demurrage'].median():,.0f}")

# 10. Risk Scoring
print("\n10. Creating risk scores...")

# Risk score 0-100 based on probability
test_results['demurrage_risk_score'] = (test_results['demurrage_probability'] * 100).round(0)
test_results['risk_level'] = pd.cut(
    test_results['demurrage_risk_score'],
    bins=[0, 25, 50, 75, 100],
    labels=['Low', 'Medium', 'High', 'Critical']
)

print("\nRisk Distribution:")
print(test_results['risk_level'].value_counts().sort_index())

# 11. Save models
print("\n11. Saving models...")

model_package = {
    'classifier': clf,
    'regressor': reg if has_regressor else None,
    'preprocessor': preprocessor,
    'preprocessor_reg': preprocessor_reg if has_regressor else None,
    'features': {
        'categorical': categorical_features,
        'numerical': numerical_features,
        'numerical_reg': numerical_features_reg if has_regressor else None
    },
    'metrics': {
        'train_auc': train_auc,
        'test_auc': test_auc,
        'test_mae_amount': test_mae_reg if has_regressor else None,
        'test_rmse_amount': test_rmse_reg if has_regressor else None
    }
}

joblib.dump(model_package, 'demurrage_model.pkl')
print("✓ Saved demurrage_model.pkl")

# 12. Save predictions
test_results.to_csv('demurrage_predictions.csv', index=False)
print("✓ Saved demurrage_predictions.csv")

print("\n" + "="*80)
print("DEMURRAGE MODEL TRAINING COMPLETE!")
print("="*80)
print(f"\n✅ Test AUC: {test_auc:.4f}")
print(f"✅ Target: >0.85 (Status: {'PASS' if test_auc > 0.85 else 'NEEDS IMPROVEMENT'})")
if has_regressor:
    print(f"✅ Amount MAE: ${test_mae_reg:,.0f}")
print("\nNext step: Run 04_train_cost_model.py")
