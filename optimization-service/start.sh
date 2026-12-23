#!/bin/bash

echo "========================================"
echo "Steel Logistics Optimization Service"
echo "========================================"
echo ""

echo "Checking Python installation..."
python3 --version
if [ $? -ne 0 ]; then
    echo "ERROR: Python not found. Please install Python 3.8+"
    exit 1
fi

echo ""
echo "Installing dependencies..."
pip3 install -r requirements.txt
if [ $? -ne 0 ]; then
    echo "ERROR: Failed to install dependencies"
    exit 1
fi

echo ""
echo "Starting optimization service on port 5001..."
echo "Press Ctrl+C to stop"
echo ""
python3 app.py
