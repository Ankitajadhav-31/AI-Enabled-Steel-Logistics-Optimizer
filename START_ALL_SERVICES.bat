@echo off
echo ================================================================================
echo Starting Steel Logistics Application Services
echo ================================================================================
echo.

echo [1/4] Starting MongoDB...
echo Please ensure MongoDB is running manually
echo.

echo [2/4] Starting Backend Server (Port 5000)...
start "Backend Server" cmd /k "cd server && npm start"
timeout /t 5 /nobreak >nul
echo.

echo [3/4] Starting ML Prediction API (Port 5002)...
start "ML API" cmd /k "cd ml-models && python 05_create_prediction_api.py"
timeout /t 5 /nobreak >nul
echo.

echo [4/4] Starting Optimization Service (Port 5001)...
start "Optimization Service" cmd /k "cd optimization-service && python app.py"
timeout /t 5 /nobreak >nul
echo.

echo ================================================================================
echo All Services Started!
echo ================================================================================
echo.
echo Services Running:
echo   - Backend API:          http://localhost:5000
echo   - ML Prediction API:    http://localhost:5002
echo   - Optimization Service: http://localhost:5001
echo   - Frontend:             http://localhost:3000 (start manually: cd client && npm run dev)
echo.
echo Press any key to exit...
pause >nul
