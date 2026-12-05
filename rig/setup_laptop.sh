#!/usr/bin/env bash
# Laptop/Mac environment for CNN-LSTM training on copied event folders.
set -euo pipefail
python3 -m venv ~/pothole-ml-env
source ~/pothole-ml-env/bin/activate
python -m pip install --upgrade pip
python -m pip install numpy pandas scikit-learn torch matplotlib

echo "Environment created at ~/pothole-ml-env"
echo "Activate it using: source ~/pothole-ml-env/bin/activate"
