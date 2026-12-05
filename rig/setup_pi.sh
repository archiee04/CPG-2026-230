#!/usr/bin/env bash
# Raspberry Pi 3B+ setup for MPU-6050 + NEO-6M UART + USB webcam.
# Run only if you need to restore/configure the Pi. It does not reflash the SD card.
set -euo pipefail

sudo apt update
sudo apt install -y python3-full python3-venv i2c-tools v4l-utils minicom

# Enable I2C and UART hardware; disable the serial login console.
sudo raspi-config nonint do_i2c 0
sudo raspi-config nonint do_serial_cons 1
sudo raspi-config nonint do_serial_hw 0

# Raspberry Pi OS may use either config path depending on release.
CONFIG_FILE="/boot/firmware/config.txt"
if [[ ! -f "$CONFIG_FILE" ]]; then
  CONFIG_FILE="/boot/config.txt"
fi
if [[ ! -f "$CONFIG_FILE" ]]; then
  echo "Could not find boot config.txt. Configure I2C/UART with raspi-config instead." >&2
  exit 1
fi

for setting in "dtoverlay=disable-bt" "enable_uart=1"; do
  if ! grep -Fxq "$setting" "$CONFIG_FILE"; then
    echo "$setting" | sudo tee -a "$CONFIG_FILE" >/dev/null
  fi
done

sudo systemctl disable hciuart 2>/dev/null || true
sudo usermod -aG i2c,dialout,video "$USER"

# Use a virtual environment to avoid system-Python package conflicts.
python3 -m venv "$HOME/pothole-env"
# shellcheck disable=SC1091
source "$HOME/pothole-env/bin/activate"
python -m pip install --upgrade pip
python -m pip install smbus2 pyserial pynmea2 opencv-python-headless numpy

echo
echo "Setup commands completed. Reboot the Pi, then reconnect by SSH."
echo "After reboot run: source ~/pothole-env/bin/activate"
echo "GPS baud rate established in the recorded diagnostic: 115200 baud."
echo "Do not assume the default 9600 baud for this particular module without rechecking."
echo "A reboot is required for group and boot-config changes to take effect."
