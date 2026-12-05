#!/usr/bin/env python3
"""Read MPU-6050 accelerometer X/Y/Z in g at 10 Hz (bench test)."""
import time
from smbus2 import SMBus

BUS_NUMBER = 1
MPU_ADDRESS = 0x68
PWR_MGMT_1 = 0x6B
ACCEL_XOUT_H = 0x3B
ACCEL_LSB_PER_G = 16384.0  # default +/-2 g range


def signed_word(high: int, low: int) -> int:
    value = (high << 8) | low
    return value - 65536 if value >= 32768 else value


def main() -> None:
    with SMBus(BUS_NUMBER) as bus:
        bus.write_byte_data(MPU_ADDRESS, PWR_MGMT_1, 0x00)
        time.sleep(0.1)
        print("MPU-6050 live accelerometer readings; Ctrl+C to stop")
        try:
            while True:
                raw = bus.read_i2c_block_data(MPU_ADDRESS, ACCEL_XOUT_H, 6)
                ax = signed_word(raw[0], raw[1]) / ACCEL_LSB_PER_G
                ay = signed_word(raw[2], raw[3]) / ACCEL_LSB_PER_G
                az = signed_word(raw[4], raw[5]) / ACCEL_LSB_PER_G
                print(f"X={ax:+.3f} g | Y={ay:+.3f} g | Z={az:+.3f} g")
                time.sleep(0.1)
        except KeyboardInterrupt:
            print("\nStopped.")


if __name__ == "__main__":
    main()
