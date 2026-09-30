from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import json
import threading
from typing import Any

import joblib
import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.utils.class_weight import compute_sample_weight

from services.random_forest_service import reload_model as reload_random_forest
from services.xgboost_service import reload_model as reload_xgboost


BASE_DIR = Path(__file__).resolve().parents[1]

RF_DATASET_PATH = (
        BASE_DIR
        / "models"
        / "random_forest"
        / "node_health_failure_dataset.csv"
)
RF_MODEL_PATH = (
        BASE_DIR
        / "models"
        / "random_forest"
        / "random_forest_failure.pkl"
)
RF_MODEL_INFO_PATH = (
        BASE_DIR
        / "models"
        / "random_forest"
        / "random_forest_model_info.pkl"
)

XGB_DATASET_PATH = (
        BASE_DIR
        / "models"
        / "xgboost"
        / "fault_classification_dataset.csv"
)
XGB_MODEL_DIR = (
        BASE_DIR
        / "models"
        / "xgboost"
        / "fault_xgboost_model"
)
XGB_MODEL_PATH = XGB_MODEL_DIR / "fault_classifier_xgboost.json"
XGB_LABEL_MAPPING_PATH = XGB_MODEL_DIR / "label_mapping.json"
XGB_LABEL_ENCODER_PATH = XGB_MODEL_DIR / "label_encoder.pkl"
XGB_FEATURE_COLUMNS_PATH = XGB_MODEL_DIR / "feature_columns.json"
XGB_METRICS_PATH = XGB_MODEL_DIR / "metrics.json"

RF_FEATURE_COLUMNS = [
    "node_id",
    "x",
    "y",
    "speed",
    "battery_level",
    "cpu_usage",
    "memory_usage",
    "signal_strength",
    "packet_loss",
    "latency",
]

XGB_BASE_FEATURE_COLUMNS = [
    "x",
    "y",
    "speed",
    "battery_level",
    "cpu_usage",
    "memory_usage",
    "signal_strength",
    "packet_loss",
    "latency",
    "active",
]

XGB_FEATURE_COLUMNS = [
    *XGB_BASE_FEATURE_COLUMNS,
    "timestamp_year",
    "timestamp_month",
    "timestamp_day",
    "timestamp_hour",
    "timestamp_minute",
]

VALID_LABELS = [
    "NORMAL",
    "LOW_BATTERY",
    "NODE_FAILURE",
    "HIGH_CPU",
    "HIGH_LATENCY",
    "HIGH_PACKET_LOSS",
    "LINK_FAILURE",
    "RADIO_INTERFERENCE",
    "CHANNEL_CONGESTION",
]

RETRAIN_LOCK = threading.RLock()


def _version() -> str:
    return datetime.now(timezone.utc).strftime(
        "auto-%Y%m%dT%H%M%S%fZ"
    )


def _to_dataframe(records: Any) -> pd.DataFrame:
    if not isinstance(records, list):
        raise ValueError("records must be a list")

    if not records:
        return pd.DataFrame()

    frame = pd.DataFrame(records)

    if frame.empty:
        return frame

    frame.columns = [
        str(column).strip().lower().replace(" ", "_")
        for column in frame.columns
    ]

    return frame


def _normalise_boolean_column(frame: pd.DataFrame, column: str) -> None:
    if column not in frame.columns:
        return

    if frame[column].dtype == "object":
        frame[column] = (
            frame[column]
            .astype(str)
            .str.strip()
            .str.lower()
            .map(
                {
                    "true": 1,
                    "false": 0,
                    "yes": 1,
                    "no": 0,
                    "1": 1,
                    "0": 0,
                }
            )
        )

    frame[column] = pd.to_numeric(
        frame[column],
        errors="coerce",
    )


def _prepare_rf_dataset(extra: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
    base = pd.read_csv(RF_DATASET_PATH)

    frames = [base]
    if not extra.empty:
        frames.append(extra)

    frame = pd.concat(
        frames,
        ignore_index=True,
    )

    frame = frame.drop(
        columns=["Unnamed: 15"],
        errors="ignore",
    )

    frame = frame.drop_duplicates()

    if "faulty" not in frame.columns:
        raise ValueError("Random Forest dataset is missing 'faulty'")

    frame["faulty"] = pd.to_numeric(
        frame["faulty"],
        errors="coerce",
    )

    frame = frame.dropna(
        subset=["faulty"],
    )

    frame["faulty"] = frame["faulty"].astype(int)

    missing = [
        column
        for column in RF_FEATURE_COLUMNS
        if column not in frame.columns
    ]

    if missing:
        raise ValueError(
            f"Random Forest dataset is missing columns: {missing}"
        )

    X = frame[RF_FEATURE_COLUMNS].copy()
    X = X.apply(
        pd.to_numeric,
        errors="coerce",
    )
    X = X.fillna(
        X.median(
            numeric_only=True
        )
    )

    y = frame["faulty"].copy()

    return X, y


def _prepare_xgb_dataset(extra: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series, LabelEncoder]:
    base = pd.read_csv(XGB_DATASET_PATH)

    frames = [base]
    if not extra.empty:
        frames.append(extra)

    frame = pd.concat(
        frames,
        ignore_index=True,
    )

    frame = frame.dropna(
        how="all"
    )

    frame = frame.drop_duplicates()

    if "fault_type" not in frame.columns:
        raise ValueError("XGBoost dataset is missing 'fault_type'")

    frame["fault_type"] = (
        frame["fault_type"]
        .astype(str)
        .str.strip()
        .str.upper()
    )

    frame = frame[
        frame["fault_type"].isin(VALID_LABELS)
    ].copy()

    if frame.empty:
        raise ValueError("No valid XGBoost fault labels are available")

    _normalise_boolean_column(
        frame,
        "active",
    )

    missing = [
        column
        for column in XGB_BASE_FEATURE_COLUMNS
        if column not in frame.columns
    ]

    if missing:
        raise ValueError(
            f"XGBoost dataset is missing columns: {missing}"
        )

    if "timestamp" not in frame.columns:
        raise ValueError("XGBoost dataset is missing 'timestamp'")

    timestamp = pd.to_datetime(
        frame["timestamp"],
        errors="coerce",
    )

    frame = frame.loc[
        ~timestamp.isna()
    ].copy()

    timestamp = timestamp.loc[
        frame.index
    ]

    frame["timestamp_year"] = timestamp.dt.year.astype(float)
    frame["timestamp_month"] = timestamp.dt.month.astype(float)
    frame["timestamp_day"] = timestamp.dt.day.astype(float)
    frame["timestamp_hour"] = timestamp.dt.hour.astype(float)
    frame["timestamp_minute"] = timestamp.dt.minute.astype(float)

    X = frame[XGB_FEATURE_COLUMNS].copy()
    X = X.apply(
        pd.to_numeric,
        errors="coerce",
    )
    X = X.fillna(
        X.median(
            numeric_only=True
        )
    )

    encoder = LabelEncoder()
    y = encoder.fit_transform(
        frame["fault_type"]
    )

    return X, pd.Series(y), encoder


def _train_random_forest(
        extra: pd.DataFrame,
        model_version: str,
) -> dict[str, Any]:
    X, y = _prepare_rf_dataset(extra)

    if y.nunique() < 2:
        raise ValueError(
            "Random Forest retraining needs both normal and faulty samples"
        )

    X_train, X_validation, y_train, y_validation = train_test_split(
        X,
        y,
        test_size=0.20,
        random_state=42,
        stratify=y,
    )

    validation_model = RandomForestClassifier(
        n_estimators=200,
        max_depth=None,
        min_samples_split=2,
        min_samples_leaf=1,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )

    validation_model.fit(
        X_train,
        y_train,
    )

    validation_prediction = validation_model.predict(
        X_validation
    )

    validation_accuracy = accuracy_score(
        y_validation,
        validation_prediction,
    )

    validation_precision = precision_score(
        y_validation,
        validation_prediction,
        zero_division=0,
    )

    validation_recall = recall_score(
        y_validation,
        validation_prediction,
        zero_division=0,
    )

    validation_f1 = f1_score(
        y_validation,
        validation_prediction,
        zero_division=0,
    )

    final_model = RandomForestClassifier(
        n_estimators=200,
        max_depth=None,
        min_samples_split=2,
        min_samples_leaf=1,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )

    final_model.fit(
        X,
        y,
    )

    joblib.dump(
        final_model,
        RF_MODEL_PATH,
    )

    joblib.dump(
        {
            "model": "Random Forest",
            "model_version": model_version,
            "feature_columns": RF_FEATURE_COLUMNS,
            "training_records": int(len(X)),
            "validation_records": int(len(X_validation)),
        },
        RF_MODEL_INFO_PATH,
    )

    reload_random_forest()

    return {
        "model": "Random Forest",
        "model_version": model_version,
        "training_records": int(len(X)),
        "validation_records": int(len(X_validation)),
        "validation_accuracy": round(float(validation_accuracy), 6),
        "validation_precision": round(float(validation_precision), 6),
        "validation_recall": round(float(validation_recall), 6),
        "validation_f1": round(float(validation_f1), 6),
    }


def _train_xgboost(
        extra: pd.DataFrame,
        model_version: str,
) -> dict[str, Any]:
    X, y, encoder = _prepare_xgb_dataset(extra)

    if y.nunique() < 2:
        raise ValueError(
            "XGBoost retraining needs at least two fault classes"
        )

    class_counts = y.value_counts()
    if int(class_counts.min()) < 2:
        raise ValueError(
            "XGBoost retraining needs at least two samples for each class"
        )

    X_train, X_validation, y_train, y_validation = train_test_split(
        X,
        y,
        test_size=0.30,
        random_state=42,
        stratify=y,
    )

    sample_weights = compute_sample_weight(
        class_weight="balanced",
        y=y_train,
    )

    validation_model = xgb.XGBClassifier(
        objective="multi:softprob",
        num_class=len(encoder.classes_),
        n_estimators=500,
        max_depth=6,
        learning_rate=0.05,
        subsample=0.85,
        colsample_bytree=0.85,
        min_child_weight=2,
        gamma=0,
        reg_alpha=0.1,
        reg_lambda=1.0,
        eval_metric="mlogloss",
        tree_method="hist",
        random_state=42,
        n_jobs=-1,
    )

    validation_model.fit(
        X_train,
        y_train,
        sample_weight=sample_weights,
        eval_set=[
            (
                X_validation,
                y_validation,
            )
        ],
        verbose=False,
    )

    validation_prediction = validation_model.predict(
        X_validation
    )

    validation_accuracy = accuracy_score(
        y_validation,
        validation_prediction,
    )

    validation_precision = precision_score(
        y_validation,
        validation_prediction,
        average="weighted",
        zero_division=0,
    )

    validation_recall = recall_score(
        y_validation,
        validation_prediction,
        average="weighted",
        zero_division=0,
    )

    validation_f1 = f1_score(
        y_validation,
        validation_prediction,
        average="weighted",
        zero_division=0,
    )

    final_sample_weights = compute_sample_weight(
        class_weight="balanced",
        y=y,
    )

    final_model = xgb.XGBClassifier(
        objective="multi:softprob",
        num_class=len(encoder.classes_),
        n_estimators=500,
        max_depth=6,
        learning_rate=0.05,
        subsample=0.85,
        colsample_bytree=0.85,
        min_child_weight=2,
        gamma=0,
        reg_alpha=0.1,
        reg_lambda=1.0,
        eval_metric="mlogloss",
        tree_method="hist",
        random_state=42,
        n_jobs=-1,
    )

    final_model.fit(
        X,
        y,
        sample_weight=final_sample_weights,
        verbose=False,
    )

    final_model.save_model(
        str(XGB_MODEL_PATH)
    )

    feature_columns = XGB_FEATURE_COLUMNS

    XGB_FEATURE_COLUMNS_PATH.write_text(
        json.dumps(
            feature_columns,
            indent=4,
        ),
        encoding="utf-8",
    )

    label_mapping = {
        str(index): str(label)
        for index, label in enumerate(
            encoder.classes_
        )
    }

    XGB_LABEL_MAPPING_PATH.write_text(
        json.dumps(
            label_mapping,
            indent=4,
        ),
        encoding="utf-8",
    )

    joblib.dump(
        encoder,
        XGB_LABEL_ENCODER_PATH,
    )

    metrics = {
        "model": "XGBoost",
        "model_version": model_version,
        "number_of_classes": int(len(encoder.classes_)),
        "training_records": int(len(X)),
        "validation_records": int(len(X_validation)),
        "validation_accuracy": round(float(validation_accuracy), 6),
        "validation_precision": round(float(validation_precision), 6),
        "validation_recall": round(float(validation_recall), 6),
        "validation_f1": round(float(validation_f1), 6),
        "features": feature_columns,
    }

    XGB_METRICS_PATH.write_text(
        json.dumps(
            metrics,
            indent=4,
        ),
        encoding="utf-8",
    )

    reload_xgboost()

    return metrics


def retrain_models(payload: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise ValueError("Retraining payload must be a JSON object")

    records = payload.get("records")

    extra = _to_dataframe(records)

    if extra.empty:
        raise ValueError("At least one simulation dataset record is required")

    model_version = _version()

    with RETRAIN_LOCK:
        results: dict[str, Any] = {
            "status": "retraining_completed",
            "model_version": model_version,
            "simulation_id": payload.get("simulation_id"),
            "feedback_records": int(len(extra)),
            "models": {},
        }

        failures: dict[str, str] = {}

        try:
            results["models"]["random_forest"] = _train_random_forest(
                extra,
                model_version,
            )
        except Exception as exception:
            failures["random_forest"] = str(exception)

        try:
            results["models"]["xgboost"] = _train_xgboost(
                extra,
                model_version,
            )
        except Exception as exception:
            failures["xgboost"] = str(exception)

        if failures:
            results["status"] = (
                "retraining_partial"
                if results["models"]
                else "retraining_failed"
            )
            results["failures"] = failures

        return results
