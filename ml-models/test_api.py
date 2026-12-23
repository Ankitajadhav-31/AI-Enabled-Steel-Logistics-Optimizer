"""
Test Script for ML Prediction API
Run this after starting the API to verify all endpoints work
"""

import requests
import json

API_URL = "http://localhost:5002"

# Sample vessel data
sample_vessel = {
    "vessel_id": "VSL-001",
    "discharge_port_code": "INPBD",
    "vessel_type": "Bulk Carrier",
    "cargo_type": "Coking Coal",
    "cargo_qty_mt": 70000,
    "dwt": 75000,
    "supplier": "BHP",
    "median_discharge_rate_mt_day": 5000,
    "mean_berth_occupancy_pct": 78,
    "congestion_index": 0.78,
    "eta_hour": 10,
    "eta_dayofweek": 3,
    "eta_month": 7,
    "eta_quarter": 3,
    "is_weekend": 0,
    "vessel_age": 12,
    "vessel_age_category": "medium",
    "congestion_category": "high",
    "cargo_per_dwt": 0.933,
    "preberthing_delay_hours": 0,
    "total_delay_hours": 0,
    "time_buffer_days": 2,
    "laytime_allowed_days": 5,
    "demurrage_rate_usd_per_day": 25000,
    "demurrage_days": 0
}

def test_health():
    """Test health endpoint"""
    print("\n" + "="*80)
    print("TEST 1: Health Check")
    print("="*80)
    
    try:
        response = requests.get(f"{API_URL}/health")
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        
        if response.status_code == 200:
            print("✅ Health check passed")
            return True
        else:
            print("❌ Health check failed")
            return False
    except Exception as e:
        print(f"❌ Error: {e}")
        print("⚠ Make sure API is running: python 05_create_prediction_api.py")
        return False

def test_delay_prediction():
    """Test delay prediction endpoint"""
    print("\n" + "="*80)
    print("TEST 2: Delay Prediction")
    print("="*80)
    
    try:
        response = requests.post(
            f"{API_URL}/api/predict/delay",
            json=sample_vessel
        )
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                predictions = data.get('predictions', {})
                print(f"\n✅ Delay prediction successful")
                print(f"   Point Estimate: {predictions.get('point_estimate')} hours")
                print(f"   q10: {predictions.get('q10')} hours")
                print(f"   q50: {predictions.get('q50')} hours")
                print(f"   q90: {predictions.get('q90')} hours")
                print(f"   Risk Level: {predictions.get('risk_level')}")
                return True
        
        print("❌ Delay prediction failed")
        return False
    except Exception as e:
        print(f"❌ Error: {e}")
        return False

def test_demurrage_prediction():
    """Test demurrage prediction endpoint"""
    print("\n" + "="*80)
    print("TEST 3: Demurrage Risk Prediction")
    print("="*80)
    
    try:
        response = requests.post(
            f"{API_URL}/api/predict/demurrage-risk",
            json=sample_vessel
        )
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                predictions = data.get('predictions', {})
                print(f"\n✅ Demurrage prediction successful")
                print(f"   Probability: {predictions.get('probability')}")
                print(f"   Risk Score: {predictions.get('risk_score')}/100")
                print(f"   Risk Level: {predictions.get('risk_level')}")
                print(f"   Expected Amount: ${predictions.get('expected_amount_usd'):,.0f}")
                return True
        
        print("❌ Demurrage prediction failed")
        return False
    except Exception as e:
        print(f"❌ Error: {e}")
        return False

def test_cost_prediction():
    """Test cost prediction endpoint"""
    print("\n" + "="*80)
    print("TEST 4: Cost Prediction")
    print("="*80)
    
    try:
        response = requests.post(
            f"{API_URL}/api/predict/cost",
            json=sample_vessel
        )
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                predictions = data.get('predictions', {})
                breakdown = predictions.get('breakdown', {})
                print(f"\n✅ Cost prediction successful")
                print(f"   Total Cost: ₹{predictions.get('total_cost_inr'):,.0f}")
                print(f"   Port Charges: ₹{breakdown.get('port_charges_inr', 0):,.0f}")
                print(f"   Rail Freight: ₹{breakdown.get('rail_freight_inr', 0):,.0f}")
                print(f"   Demurrage: ₹{breakdown.get('demurrage_cost_inr', 0):,.0f}")
                return True
        
        print("❌ Cost prediction failed")
        return False
    except Exception as e:
        print(f"❌ Error: {e}")
        return False

def test_all_predictions():
    """Test combined predictions endpoint"""
    print("\n" + "="*80)
    print("TEST 5: All Predictions (Combined)")
    print("="*80)
    
    try:
        response = requests.post(
            f"{API_URL}/api/predict/all",
            json=sample_vessel
        )
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                print("✅ Combined predictions successful")
                print(f"Response: {json.dumps(data, indent=2)}")
                return True
        
        print("❌ Combined predictions failed")
        return False
    except Exception as e:
        print(f"❌ Error: {e}")
        return False

def main():
    print("="*80)
    print("ML PREDICTION API TEST SUITE")
    print("="*80)
    print(f"\nAPI URL: {API_URL}")
    print(f"Sample Vessel: {sample_vessel['vessel_id']}")
    print(f"Port: {sample_vessel['discharge_port_code']}")
    print(f"Cargo: {sample_vessel['cargo_qty_mt']} MT")
    
    results = []
    
    # Run tests
    results.append(("Health Check", test_health()))
    
    if results[0][1]:  # Only continue if health check passed
        results.append(("Delay Prediction", test_delay_prediction()))
        results.append(("Demurrage Prediction", test_demurrage_prediction()))
        results.append(("Cost Prediction", test_cost_prediction()))
        results.append(("All Predictions", test_all_predictions()))
    
    # Summary
    print("\n" + "="*80)
    print("TEST SUMMARY")
    print("="*80)
    
    for test_name, passed in results:
        status = "✅ PASS" if passed else "❌ FAIL"
        print(f"{test_name:30s} {status}")
    
    total_tests = len(results)
    passed_tests = sum(1 for _, passed in results if passed)
    
    print(f"\nTotal: {passed_tests}/{total_tests} tests passed")
    
    if passed_tests == total_tests:
        print("\n🎉 All tests passed! API is working correctly.")
    else:
        print("\n⚠ Some tests failed. Check the logs above for details.")
    
    print("="*80)

if __name__ == "__main__":
    main()
