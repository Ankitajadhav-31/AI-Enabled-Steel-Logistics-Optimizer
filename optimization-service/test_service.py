"""
Test script for optimization microservice
"""

import requests
import json
from datetime import datetime

BASE_URL = "http://localhost:5001"

def test_health():
    """Test health check endpoint"""
    print("\n" + "="*60)
    print("TEST 1: Health Check")
    print("="*60)
    
    try:
        response = requests.get(f"{BASE_URL}/health", timeout=5)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        return response.status_code == 200
    except Exception as e:
        print(f"❌ FAILED: {str(e)}")
        return False

def test_validation():
    """Test data validation endpoint"""
    print("\n" + "="*60)
    print("TEST 2: Data Validation")
    print("="*60)
    
    test_data = {
        "vessels": {
            "v1": {
                "name": "Test Vessel",
                "cargoQuantity": 50000,
                "cargoType": "Coking Coal",
                "maxPorts": 2,
                "allowedPorts": ["p1", "p2"]
            }
        },
        "ports": {
            "p1": {
                "name": "Paradip",
                "code": "PARADIP",
                "capacity": {"coal": 100000, "limestone": 50000},
                "charges": {"portCharges": 50, "demurrageRate": 15000},
                "dischargingRate": {"coal": 5000},
                "currentStatus": {"avgWaitTime": 24}
            },
            "p2": {
                "name": "Vizag",
                "code": "VIZAG",
                "capacity": {"coal": 80000, "limestone": 40000},
                "charges": {"portCharges": 45, "demurrageRate": 14000},
                "dischargingRate": {"coal": 4500},
                "currentStatus": {"avgWaitTime": 12}
            }
        },
        "plants": {
            "k1": {
                "name": "Rourkela Steel Plant",
                "code": "RSP",
                "demand": 50000,
                "minStock": 40000,
                "maxStock": 100000,
                "distanceFromPorts": {"p1": 350, "p2": 600}
            }
        }
    }
    
    try:
        response = requests.post(
            f"{BASE_URL}/api/validate",
            json=test_data,
            timeout=10
        )
        print(f"Status Code: {response.status_code}")
        result = response.json()
        print(f"Valid: {result.get('valid')}")
        print(f"Errors: {result.get('errors', [])}")
        print(f"Warnings: {result.get('warnings', [])}")
        return response.status_code == 200
    except Exception as e:
        print(f"❌ FAILED: {str(e)}")
        return False

def test_optimization():
    """Test optimization endpoint"""
    print("\n" + "="*60)
    print("TEST 3: Run Optimization")
    print("="*60)
    
    test_data = {
        "vessels": {
            "v1": {
                "name": "MV Test Carrier",
                "vesselId": "TEST001",
                "cargoQuantity": 50000,
                "cargoType": "Coking Coal",
                "maxPorts": 2,
                "allowedPorts": ["p1", "p2"],
                "quality": {"gcv": 6800, "ash": 12, "sulfur": 0.7},
                "oceanFreight": 0
            },
            "v2": {
                "name": "MV Test Bulk",
                "vesselId": "TEST002",
                "cargoQuantity": 60000,
                "cargoType": "Coking Coal",
                "maxPorts": 2,
                "allowedPorts": ["p1", "p2"],
                "quality": {"gcv": 7000, "ash": 10, "sulfur": 0.6},
                "oceanFreight": 0
            }
        },
        "ports": {
            "p1": {
                "name": "Paradip",
                "code": "PARADIP",
                "capacity": {"coal": 100000, "limestone": 50000},
                "berths": 3,
                "dischargingRate": {"coal": 5000, "limestone": 3000},
                "charges": {
                    "portCharges": 50,
                    "demurrageRate": 15000,
                    "storageCharges": 5
                },
                "currentStatus": {
                    "occupancy": 60,
                    "congestion": 30,
                    "avgWaitTime": 24,
                    "vesselsAtPort": 2,
                    "railRakesAvailable": 10
                }
            },
            "p2": {
                "name": "Vizag",
                "code": "VIZAG",
                "capacity": {"coal": 80000, "limestone": 40000},
                "berths": 2,
                "dischargingRate": {"coal": 4500, "limestone": 2500},
                "charges": {
                    "portCharges": 45,
                    "demurrageRate": 14000,
                    "storageCharges": 4
                },
                "currentStatus": {
                    "occupancy": 40,
                    "congestion": 20,
                    "avgWaitTime": 12,
                    "vesselsAtPort": 1,
                    "railRakesAvailable": 12
                }
            }
        },
        "plants": {
            "k1": {
                "name": "Rourkela Steel Plant",
                "code": "RSP",
                "demand": 60000,
                "minStock": 50000,
                "maxStock": 120000,
                "currentStock": 40000,
                "dailyConsumption": 3000,
                "qualityRequirements": {
                    "minGCV": 6500,
                    "maxAsh": 18,
                    "maxSulfur": 0.8
                },
                "distanceFromPorts": {"p1": 350, "p2": 600}
            },
            "k2": {
                "name": "Bhilai Steel Plant",
                "code": "BSP",
                "demand": 50000,
                "minStock": 40000,
                "maxStock": 100000,
                "currentStock": 35000,
                "dailyConsumption": 2500,
                "qualityRequirements": {
                    "minGCV": 6500,
                    "maxAsh": 18,
                    "maxSulfur": 0.8
                },
                "distanceFromPorts": {"p1": 800, "p2": 450}
            }
        },
        "rakeCapacity": {
            "p1,k1": 40000,
            "p1,k2": 40000,
            "p2,k1": 40000,
            "p2,k2": 40000
        },
        "options": {
            "timeLimit": 30,
            "requireOptimal": False
        }
    }
    
    try:
        print("Sending optimization request...")
        start_time = datetime.now()
        
        response = requests.post(
            f"{BASE_URL}/api/optimize",
            json=test_data,
            timeout=60
        )
        
        end_time = datetime.now()
        duration = (end_time - start_time).total_seconds()
        
        print(f"Status Code: {response.status_code}")
        print(f"Request Duration: {duration:.2f}s")
        
        if response.status_code == 200:
            result = response.json()
            if result.get('success'):
                solution = result.get('data', {})
                print(f"\n✅ Optimization Successful!")
                print(f"Status: {solution.get('status')}")
                print(f"Total Cost: ₹{solution.get('objectiveCost', 0):,.2f}")
                print(f"Solve Time: {solution.get('solveTime', 0):.2f}s")
                print(f"\nFlows: {len(solution.get('flows', []))}")
                
                for flow in solution.get('flows', [])[:3]:  # Show first 3
                    print(f"  {flow['vesselName']} → {flow['portName']} → {flow['plantName']}: {flow['tonnes']:,} MT")
                
                return True
            else:
                print(f"❌ Optimization Failed: {result.get('error')}")
                return False
        else:
            print(f"❌ HTTP Error: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ FAILED: {str(e)}")
        return False

def main():
    """Run all tests"""
    print("\n" + "="*60)
    print("STEEL LOGISTICS OPTIMIZATION SERVICE - TEST SUITE")
    print("="*60)
    print(f"Testing service at: {BASE_URL}")
    print(f"Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    results = []
    
    # Run tests
    results.append(("Health Check", test_health()))
    results.append(("Data Validation", test_validation()))
    results.append(("Optimization", test_optimization()))
    
    # Summary
    print("\n" + "="*60)
    print("TEST SUMMARY")
    print("="*60)
    
    for test_name, passed in results:
        status = "✅ PASSED" if passed else "❌ FAILED"
        print(f"{test_name}: {status}")
    
    total = len(results)
    passed = sum(1 for _, p in results if p)
    
    print(f"\nTotal: {passed}/{total} tests passed")
    
    if passed == total:
        print("\n🎉 All tests passed! Service is working correctly.")
    else:
        print(f"\n⚠️  {total - passed} test(s) failed. Please check the service.")

if __name__ == "__main__":
    main()
