"""
Step 1: Data Preprocessing Pipeline
Load all CSV files and prepare unified dataset for ML training
"""

import pandas as pd
import numpy as np
from datetime import datetime
import warnings
warnings.filterwarnings('ignore')

print("="*80)
print("STEP 1: DATA PREPROCESSING")
print("="*80)

# 1. Load all datasets
print("\n1. Loading datasets...")
ports = pd.read_csv("../Dataset/port_features_merged.csv")
berths = pd.read_csv("../Dataset/port_berth_particulars.csv")
berth_occ = pd.read_csv("../Dataset/port_berth_occupancy.csv")
throughput = pd.read_csv("../Dataset/port_throughput.csv")

# Load vessel events with date parsing
vess = pd.read_csv("../Dataset/synthetic_vessel_events.csv", 
                   parse_dates=[
                       "eta_discharge", "ata_discharge", 
                       "berthing_time_discharge", "discharging_start", "discharging_end",
                       "eta_load", "ata_load", "loading_start", "loading_end"
                   ])

print(f"✓ Loaded {len(ports)} port-year records")
print(f"✓ Loaded {len(berths)} berth records")
print(f"✓ Loaded {len(berth_occ)} berth occupancy records")
print(f"✓ Loaded {len(throughput)} throughput records")
print(f"✓ Loaded {len(vess)} vessel events")

# 2. Merge port features into vessel events
print("\n2. Merging port features with vessel events...")
vess = vess.merge(
    ports, 
    how="left", 
    left_on=["discharge_port_code", "fiscal_year"], 
    right_on=["port_code", "fiscal_year"],
    suffixes=('', '_port')
)

# Fill missing discharge rates with defaults
vess['median_discharge_rate_mt_day'] = vess['median_discharge_rate_mt_day'].fillna(5000)
vess['mean_berth_occupancy_pct'] = vess['mean_berth_occupancy_pct'].fillna(70)

print(f"✓ Merged port features (shape: {vess.shape})")

# 3. Feature Engineering
print("\n3. Engineering features...")

# Temporal features
vess['eta_hour'] = vess['eta_discharge'].dt.hour
vess['eta_dayofweek'] = vess['eta_discharge'].dt.dayofweek
vess['eta_month'] = vess['eta_discharge'].dt.month
vess['eta_quarter'] = vess['eta_discharge'].dt.quarter
vess['is_weekend'] = vess['eta_dayofweek'].isin([5, 6]).astype(int)

# Vessel features
vess['cargo_per_dwt'] = vess['cargo_qty_mt'] / vess['dwt']

# Create vessel_age if not present (synthetic data for demo)
if 'vessel_age' not in vess.columns:
    np.random.seed(42)
    vess['vessel_age'] = np.random.randint(5, 20, size=len(vess))

vess['vessel_age_category'] = pd.cut(vess['vessel_age'], bins=[0, 5, 10, 15, 100], 
                                      labels=['new', 'medium', 'old', 'very_old'])

# Delay calculations (targets)
vess['preberthing_delay_hours'] = vess['preberthing_delay_discharge_hours']
vess['total_delay_hours'] = (
    (vess['ata_discharge'] - vess['eta_discharge']).dt.total_seconds() / 3600
)

# Demurrage features
vess['demurrage_flag'] = (vess['demurrage_incurred'] == True).astype(int)

# Handle laytime_allowed column name variations
laytime_col = 'laytime_allowed' if 'laytime_allowed' in vess.columns else 'laytime_allowed_days'
if laytime_col in vess.columns:
    vess['time_buffer_days'] = vess[laytime_col] - (
        (vess['discharging_end'] - vess['discharging_start']).dt.total_seconds() / 86400
    )
else:
    vess['time_buffer_days'] = 2.0  # Default value

# Port congestion features
vess['congestion_category'] = pd.cut(
    vess['mean_berth_occupancy_pct'], 
    bins=[0, 50, 70, 85, 100], 
    labels=['low', 'medium', 'high', 'critical']
)

# Cost features (if available)
if 'total_cost_inr' in vess.columns:
    vess['cost_per_mt'] = vess['total_cost_inr'] / vess['cargo_qty_mt']

print(f"✓ Created temporal features (hour, day, month, quarter)")
print(f"✓ Created vessel features (cargo_per_dwt, age_category)")
print(f"✓ Created target variables (delays, demurrage)")
print(f"✓ Created congestion features")

# 4. Handle missing values
print("\n4. Handling missing values...")
numeric_cols = vess.select_dtypes(include=[np.number]).columns
for col in numeric_cols:
    if vess[col].isnull().sum() > 0:
        vess[col].fillna(vess[col].median(), inplace=True)

categorical_cols = vess.select_dtypes(include=['object']).columns
for col in categorical_cols:
    if vess[col].isnull().sum() > 0:
        vess[col].fillna('unknown', inplace=True)

print(f"✓ Filled missing values in {len(numeric_cols)} numeric columns")
print(f"✓ Filled missing values in {len(categorical_cols)} categorical columns")

# 5. Remove outliers (optional - use IQR method)
print("\n5. Detecting outliers...")
def remove_outliers(df, column, lower_percentile=1, upper_percentile=99):
    lower = df[column].quantile(lower_percentile / 100)
    upper = df[column].quantile(upper_percentile / 100)
    return df[(df[column] >= lower) & (df[column] <= upper)]

original_len = len(vess)
vess = remove_outliers(vess, 'preberthing_delay_hours', 1, 99)
print(f"✓ Removed {original_len - len(vess)} outlier records ({((original_len - len(vess))/original_len*100):.1f}%)")

# 6. Train/Test Split (time-based)
print("\n6. Creating train/test split...")
vess = vess.sort_values('eta_discharge')
split_idx = int(len(vess) * 0.8)

train_df = vess.iloc[:split_idx].copy()
test_df = vess.iloc[split_idx:].copy()

print(f"✓ Train set: {len(train_df)} records ({len(train_df)/len(vess)*100:.1f}%)")
print(f"✓ Test set: {len(test_df)} records ({len(test_df)/len(vess)*100:.1f}%)")
print(f"✓ Train date range: {train_df['eta_discharge'].min()} to {train_df['eta_discharge'].max()}")
print(f"✓ Test date range: {test_df['eta_discharge'].min()} to {test_df['eta_discharge'].max()}")

# 7. Save processed datasets
print("\n7. Saving processed datasets...")
train_df.to_csv("processed_train.csv", index=False)
test_df.to_csv("processed_test.csv", index=False)
vess.to_csv("processed_full.csv", index=False)

print(f"✓ Saved processed_train.csv ({len(train_df)} records)")
print(f"✓ Saved processed_test.csv ({len(test_df)} records)")
print(f"✓ Saved processed_full.csv ({len(vess)} records)")

# 8. Summary statistics
print("\n" + "="*80)
print("DATA SUMMARY")
print("="*80)
print(f"\nTotal records: {len(vess)}")
print(f"Date range: {vess['eta_discharge'].min()} to {vess['eta_discharge'].max()}")
print(f"Unique vessels: {vess['vessel_id'].nunique()}")
print(f"Unique ports: {vess['discharge_port_code'].nunique()}")
print(f"Unique suppliers: {vess['supplier'].nunique()}")

print("\nTarget Variable Statistics:")
print(f"  Preberthing Delay (hours):")
print(f"    Mean: {vess['preberthing_delay_hours'].mean():.2f}")
print(f"    Median: {vess['preberthing_delay_hours'].median():.2f}")
print(f"    Std: {vess['preberthing_delay_hours'].std():.2f}")
print(f"    Min: {vess['preberthing_delay_hours'].min():.2f}")
print(f"    Max: {vess['preberthing_delay_hours'].max():.2f}")

print(f"\n  Demurrage Incurred: {vess['demurrage_flag'].sum()} / {len(vess)} ({vess['demurrage_flag'].mean()*100:.1f}%)")
if 'demurrage_amount_usd' in vess.columns:
    demurrage_cases = vess[vess['demurrage_flag'] == 1]
    print(f"  Avg Demurrage Amount: ${demurrage_cases['demurrage_amount_usd'].mean():,.0f}")

print("\n" + "="*80)
print("PREPROCESSING COMPLETE!")
print("="*80)
print("\nNext step: Run 02_train_delay_model.py")
