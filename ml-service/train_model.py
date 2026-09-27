"""
TravelGuard AI - XGBoost Delay Prediction Model Training
Trains an XGBoost Regressor on 5,000+ synthetic records with realistic multimodal transport correlations.
"""

import os
import json
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score
from xgboost import XGBRegressor
import joblib

np.random.seed(42)

NUM_RECORDS = 6000

TRANSPORT_TYPES = ["FLIGHT", "TRAIN", "BUS"]
OPERATORS = [
    "TravelGuard Airways", "Air India Demo", "IndiGo Demo",
    "TravelGuard Rail", "Indian Rail Demo", "Vande Bharat Demo",
    "TravelGuard Coach", "Intercity Demo Coach"
]
AIRPORTS = ["BOM", "DEL", "BLR", "HYD", "MAA", "CCU", "GOI"]
STATIONS = ["DEL", "JP", "BOM", "BLR", "UDR", "AGR", "LKO"]
ALL_NODES = list(set(AIRPORTS + STATIONS))

def generate_synthetic_dataset(n=NUM_RECORDS):
    rows = []
    
    for _ in range(n):
        t_type = np.random.choice(TRANSPORT_TYPES, p=[0.45, 0.40, 0.15])
        
        if t_type == "FLIGHT":
            op = np.random.choice(["TravelGuard Airways", "Air India Demo", "IndiGo Demo"])
            orig = np.random.choice(AIRPORTS)
            dest = np.random.choice([x for x in AIRPORTS if x != orig])
            dist = np.random.uniform(500, 2200)
            base_delay = np.random.exponential(12.0)
        elif t_type == "TRAIN":
            op = np.random.choice(["TravelGuard Rail", "Indian Rail Demo", "Vande Bharat Demo"])
            orig = np.random.choice(STATIONS)
            dest = np.random.choice([x for x in STATIONS if x != orig])
            dist = np.random.uniform(200, 1400)
            base_delay = np.random.exponential(18.0)
        else: # BUS
            op = np.random.choice(["TravelGuard Coach", "Intercity Demo Coach"])
            orig = np.random.choice(["DEL", "JP", "AGR", "UDR"])
            dest = np.random.choice([x for x in ["DEL", "JP", "AGR", "UDR"] if x != orig])
            dist = np.random.uniform(100, 450)
            base_delay = np.random.exponential(15.0)

        scheduled_hour = int(np.random.choice(range(24)))
        day_of_week = int(np.random.choice(range(7)))
        month = int(np.random.choice(range(1, 13)))
        is_weekend = 1 if day_of_week in [5, 6] else 0
        peak_hour = 1 if (7 <= scheduled_hour <= 10 or 16 <= scheduled_hour <= 20) else 0
        holiday_flag = 1 if (np.random.rand() < 0.08) else 0
        
        hist_avg_delay = max(0.0, float(np.random.normal(14.0, 6.0)))
        hist_cancel_rate = max(0.001, min(0.12, float(np.random.exponential(0.018))))
        route_avg_delay = max(0.0, float(np.random.normal(16.0, 7.0)))
        
        weather_severity = int(np.random.choice([1, 2, 3, 4, 5], p=[0.50, 0.25, 0.15, 0.07, 0.03]))
        congestion_level = int(np.random.choice([1, 2, 3, 4, 5], p=[0.20, 0.35, 0.25, 0.15, 0.05]))
        station_congestion = int(np.random.choice([1, 2, 3, 4, 5], p=[0.25, 0.35, 0.25, 0.10, 0.05]))
        
        # Upstream cascading delay: 35% chance of previous leg having some delay
        has_prev_leg = np.random.rand() < 0.40
        prev_leg_delay = float(np.random.exponential(20.0)) if has_prev_leg else 0.0
        
        days_ahead = int(np.random.choice(range(0, 31)))
        num_prev_delays = int(np.random.poisson(2))
        recent_delay_trend = float(np.random.normal(hist_avg_delay, 5.0))
        
        # Physics-based synthetic target calculation with realistic interactions
        delay = (
            base_delay * 0.3 +
            hist_avg_delay * 0.4 +
            route_avg_delay * 0.3 +
            (weather_severity - 1) * 8.5 +
            (congestion_level - 1) * 6.0 +
            (station_congestion - 1) * 4.5 +
            peak_hour * 12.0 +
            is_weekend * 4.0 +
            holiday_flag * 8.0 +
            prev_leg_delay * 0.55 + # Upstream delay cascades directly
            (recent_delay_trend - hist_avg_delay) * 0.4 +
            np.random.normal(0, 4.0) # Gaussian residual noise
        )
        
        final_delay = max(0.0, round(float(delay), 1))
        
        rows.append({
            "transportType": t_type,
            "operator": op,
            "originCode": orig,
            "destinationCode": dest,
            "distanceKm": round(dist, 1),
            "scheduledHour": scheduled_hour,
            "dayOfWeek": day_of_week,
            "month": month,
            "isWeekend": is_weekend,
            "historicalAverageDelay": round(hist_avg_delay, 1),
            "historicalCancellationRate": round(hist_cancel_rate, 4),
            "routeAverageDelay": round(route_avg_delay, 1),
            "weatherSeverity": weather_severity,
            "congestionLevel": congestion_level,
            "stationCongestion": station_congestion,
            "previousLegDelay": round(prev_leg_delay, 1),
            "daysAhead": days_ahead,
            "peakHour": peak_hour,
            "holidayFlag": holiday_flag,
            "numberOfPreviousDelays": num_prev_delays,
            "recentDelayTrend": round(recent_delay_trend, 1),
            "delayMinutes": final_delay
        })
        
    return pd.DataFrame(rows)

def train_and_export():
    print(f"Generating {NUM_RECORDS} synthetic multimodal transport training records...")
    df = generate_synthetic_dataset(NUM_RECORDS)
    
    categorical_features = ["transportType", "operator", "originCode", "destinationCode"]
    numeric_features = [
        "distanceKm", "scheduledHour", "dayOfWeek", "month", "isWeekend",
        "historicalAverageDelay", "historicalCancellationRate", "routeAverageDelay",
        "weatherSeverity", "congestionLevel", "stationCongestion",
        "previousLegDelay", "daysAhead", "peakHour", "holidayFlag",
        "numberOfPreviousDelays", "recentDelayTrend"
    ]
    
    X = df[categorical_features + numeric_features]
    y = df["delayMinutes"]
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42)
    
    preprocessor = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features),
            ("num", StandardScaler(), numeric_features)
        ]
    )
    
    model = XGBRegressor(
        n_estimators=180,
        max_depth=5,
        learning_rate=0.08,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
        objective="reg:squarederror"
    )
    
    pipeline = Pipeline(steps=[
        ("preprocessor", preprocessor),
        ("regressor", model)
    ])
    
    print("Fitting XGBoost Delay Regressor pipeline...")
    pipeline.fit(X_train, y_train)
    
    preds = pipeline.predict(X_test)
    preds = np.clip(preds, 0, None)
    
    mae = float(mean_absolute_error(y_test, preds))
    rmse = float(root_mean_squared_error(y_test, preds))
    r2 = float(r2_score(y_test, preds))
    
    print("\n--- Model Evaluation Results ---")
    print(f"MAE:  {mae:.2f} minutes")
    print(f"RMSE: {rmse:.2f} minutes")
    print(f"R²:   {r2:.4f}")
    
    model_dir = os.path.join(os.path.dirname(__file__), "model")
    os.makedirs(model_dir, exist_ok=True)
    
    model_path = os.path.join(model_dir, "xgboost_delay_model.joblib")
    joblib.dump(pipeline, model_path)
    print(f"Saved pipeline to: {model_path}")
    
    metadata = {
        "model_name": "xgboost-delay-v1",
        "algorithm": "XGBoost Regressor (XGBRegressor)",
        "framework": "scikit-learn + xgboost",
        "training_records": len(df),
        "test_size": 0.2,
        "metrics": {
            "mae_minutes": round(mae, 2),
            "rmse_minutes": round(rmse, 2),
            "r2_score": round(r2, 4)
        },
        "categorical_features": categorical_features,
        "numeric_features": numeric_features,
        "disclaimer": "Predictions are generated by an XGBoost model trained on synthetic demonstration data."
    }
    
    meta_path = os.path.join(model_dir, "model_metadata.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    print(f"Saved metadata to: {meta_path}")

if __name__ == "__main__":
    train_and_export()
