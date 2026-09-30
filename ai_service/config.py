from pathlib import Path
import os


BASE_DIR = Path(__file__).resolve().parent

MODEL_DIR = BASE_DIR / "models"

HOST = os.getenv(
    "AI_SERVICE_HOST",
    "0.0.0.0"
)

PORT = int(
    os.getenv(
        "AI_SERVICE_PORT",
        "8006"
    )
)

CORS_ORIGINS = [
    value.strip()
    for value in os.getenv(
        "AI_CORS_ORIGINS",
        "http://localhost:5173,http://localhost:3000"
    ).split(",")
    if value.strip()
]


MEDIUM_THRESHOLD = float(
    os.getenv(
        "MEDIUM_FAILURE_THRESHOLD",
        "0.45"
    )
)

CRITICAL_THRESHOLD = float(
    os.getenv(
        "CRITICAL_FAILURE_THRESHOLD",
        "0.75"
    )
)

CRITICAL_ANOMALY_THRESHOLD = float(
    os.getenv(
        "CRITICAL_ANOMALY_THRESHOLD",
        "0.35"
    )
)

CRITICAL_PACKET_LOSS = float(
    os.getenv(
        "CRITICAL_PACKET_LOSS",
        "35"
    )
)

CRITICAL_BATTERY = float(
    os.getenv(
        "CRITICAL_BATTERY",
        "15"
    )
)

CRITICAL_CPU = float(
    os.getenv(
        "CRITICAL_CPU",
        "95"
    )
)

MEDIUM_PACKET_LOSS = float(
    os.getenv(
        "MEDIUM_PACKET_LOSS",
        "10"
    )
)

MEDIUM_BATTERY = float(
    os.getenv(
        "MEDIUM_BATTERY",
        "35"
    )
)

MEDIUM_CPU = float(
    os.getenv(
        "MEDIUM_CPU",
        "85"
    )
)