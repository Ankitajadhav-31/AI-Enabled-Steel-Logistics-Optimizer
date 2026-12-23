# Production Data Requirements for ML Models

## 🎯 Goal: Achieve <5 hours MAE for Delay Prediction

Current accuracy with synthetic data: **16.7 hours MAE**
Target accuracy with real data: **3-5 hours MAE**

---

## 📊 Required Data Sources

### 1. CRITICAL: Vessel Voyage History (Primary Training Data)

**Source:** SAP/Port MIS/Shipping Department
**Records Needed:** 2,000+ voyages (3 years minimum)
**Format:** CSV/Excel

| Field | Description | Example | Required |
|-------|-------------|---------|----------|
| voyage_id | Unique voyage identifier | VOY-2024-001 | ✅ |
| vessel_name | Vessel name | MV Pacific Star | ✅ |
| vessel_type | Panamax/Capesize/etc | Panamax | ✅ |
| dwt | Deadweight tonnage | 75000 | ✅ |
| cargo_type | Coking Coal/Thermal/etc | Coking Coal | ✅ |
| cargo_qty_mt | Cargo quantity in MT | 65000 | ✅ |
| supplier | Coal supplier name | BHP | ✅ |
| discharge_port | Port name | Paradip | ✅ |
| eta | Estimated arrival | 2024-01-15 08:00 | ✅ |
| ata | Actual arrival | 2024-01-15 10:30 | ✅ |
| berthing_time | When vessel berthed | 2024-01-16 14:00 | ✅ |
| discharge_start | Discharge start time | 2024-01-16 16:00 | ✅ |
| discharge_end | Discharge end time | 2024-01-25 08:00 | ✅ |
| demurrage_incurred | Yes/No | Yes | ✅ |
| demurrage_amount_usd | Demurrage paid | 45000 | ✅ |
| laytime_allowed_days | Contract laytime | 7 | ✅ |

**SQL Query Example:**
```sql
SELECT 
    voyage_id, vessel_name, vessel_type, dwt,
    cargo_type, cargo_qty_mt, supplier,
    discharge_port, eta, ata, berthing_time,
    discharge_start, discharge_end,
    demurrage_incurred, demurrage_amount_usd,
    laytime_allowed_days
FROM vessel_voyages
WHERE discharge_date >= DATEADD(year, -3, GETDATE())
ORDER BY discharge_date
```

---

### 2. HIGH PRIORITY: Port Berth Occupancy

**Source:** Port Authority/Port MIS
**Records Needed:** Daily data for 3 years
**Format:** CSV

| Field | Description | Example |
|-------|-------------|---------|
| date | Date | 2024-01-15 |
| port_code | Port identifier | PAR |
| berth_id | Berth number | B1 |
| occupancy_pct | Occupancy percentage | 78.5 |
| vessels_waiting | Vessels at anchorage | 5 |
| avg_wait_hours | Average wait time | 24.5 |

---

### 3. HIGH PRIORITY: Weather Data

**Source:** IMD (India Meteorological Department) / Marine Weather Services
**Records Needed:** Hourly data for 3 years
**Format:** CSV/API

| Field | Description | Example |
|-------|-------------|---------|
| datetime | Timestamp | 2024-01-15 08:00 |
| port_code | Port identifier | PAR |
| wind_speed_kts | Wind speed in knots | 15.5 |
| wind_direction | Wind direction | NE |
| wave_height_m | Wave height in meters | 2.1 |
| visibility_nm | Visibility in nautical miles | 8.0 |
| precipitation_mm | Rainfall | 0 |
| is_monsoon | Monsoon active | 0 |

**API Sources:**
- OpenWeatherMap Marine API
- Windy.com API
- IMD Data Portal

---

### 4. MEDIUM PRIORITY: AIS Vessel Tracking

**Source:** MarineTraffic / VesselFinder / Kpler
**Records Needed:** Real-time + 1 year historical
**Format:** API/CSV

| Field | Description | Example |
|-------|-------------|---------|
| timestamp | Position timestamp | 2024-01-15 08:00 |
| vessel_imo | IMO number | 9123456 |
| latitude | Position lat | 20.2667 |
| longitude | Position lon | 86.7000 |
| speed_kts | Speed over ground | 12.5 |
| heading | Heading degrees | 045 |
| distance_to_port_nm | Distance to destination | 150 |
| eta_calculated | Calculated ETA | 2024-01-16 08:00 |

---

### 5. MEDIUM PRIORITY: Rake Movement Data

**Source:** Indian Railways / FOIS
**Records Needed:** 3 years
**Format:** CSV

| Field | Description | Example |
|-------|-------------|---------|
| date | Date | 2024-01-15 |
| port_code | Origin port | PAR |
| plant_code | Destination plant | JSR |
| rakes_loaded | Rakes loaded | 8 |
| rakes_available | Rakes available | 12 |
| avg_transit_hours | Average transit time | 48 |

---

## 🔄 Data Collection Process

### Step 1: Export from SAP (Week 1)
```
Transaction: ZMM_VOYAGE_REPORT
Date Range: Last 3 years
Export Format: CSV
Fields: All voyage details
```

### Step 2: Port Authority Data (Week 1)
- Contact: Port Operations Manager
- Request: Daily berth occupancy reports
- Format: Excel/CSV

### Step 3: Weather API Integration (Week 2)
```python
# Example: OpenWeatherMap integration
import requests

def get_weather_history(port_lat, port_lon, start_date, end_date):
    api_key = "YOUR_API_KEY"
    url = f"https://api.openweathermap.org/data/2.5/onecall/timemachine"
    # ... implementation
```

### Step 4: AIS Data (Week 2)
- Sign up for MarineTraffic API
- Request historical data export
- Set up real-time tracking

---

## 📁 Data File Structure

```
Dataset/
├── vessel_voyage_history_real.csv      # Primary training data
├── port_berth_occupancy.csv            # Port congestion data
├── weather_history.csv                 # Weather data
├── ais_vessel_positions.csv            # AIS tracking data
├── rake_movements.csv                  # Rail logistics data
└── port_features_merged.csv            # Aggregated port features
```

---

## ✅ Data Quality Checklist

Before training, verify:

- [ ] **Completeness**: No more than 5% missing values
- [ ] **Date Range**: At least 3 years of data
- [ ] **Record Count**: Minimum 2,000 voyages
- [ ] **Port Coverage**: All 5 ports represented
- [ ] **Supplier Coverage**: All major suppliers included
- [ ] **Vessel Types**: All vessel types represented
- [ ] **Seasonal Coverage**: All months/seasons included
- [ ] **Demurrage Cases**: At least 30% with demurrage

---

## 🚀 Quick Start with Real Data

Once you have the data:

```bash
# 1. Place data files in Dataset/ folder
cp your_voyage_data.csv Dataset/vessel_voyage_history_real.csv

# 2. Run preprocessing
cd ml-models
python 01_data_preprocessing.py

# 3. Run improved training
python improved_training.py

# 4. Start API
python 05_create_prediction_api.py
```

---

## 📈 Expected Accuracy Improvements

| Data Added | Expected MAE | Improvement |
|------------|--------------|-------------|
| Current (Synthetic) | 16.7 hours | Baseline |
| + Real Voyage Data | 8-10 hours | +40% |
| + Weather Data | 5-7 hours | +20% |
| + AIS Tracking | 4-5 hours | +10% |
| + Port Queue Data | 3-4 hours | +10% |

**Final Target: 3-5 hours MAE (Production Ready)**

---

## 📞 Data Source Contacts

| Data Type | Department | Contact |
|-----------|------------|---------|
| Voyage History | Shipping/Logistics | shipping@company.com |
| Port Data | Port Operations | port.ops@company.com |
| Weather | IT/External API | it.support@company.com |
| AIS | Procurement | procurement@company.com |
| Rail Data | Rail Logistics | rail.ops@company.com |

---

## ⚠️ Important Notes

1. **Data Privacy**: Ensure compliance with data protection policies
2. **Data Freshness**: Set up automated data pipelines for continuous updates
3. **Data Validation**: Implement data quality checks before training
4. **Backup**: Keep copies of all training data
5. **Versioning**: Track data versions with model versions

---

## 🔄 Continuous Improvement

After initial deployment:

1. **Weekly**: Monitor prediction accuracy vs actuals
2. **Monthly**: Retrain with new data if accuracy drops >10%
3. **Quarterly**: Full model review and hyperparameter tuning
4. **Annually**: Architecture review and feature engineering updates
