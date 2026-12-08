from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
import sklearn.compose._column_transformer as _ct_module
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Compatibility shim for loading scikit-learn 1.6.x ColumnTransformer pickles on newer versions
if not hasattr(_ct_module, "_RemainderColsList"):
    class _RemainderColsList(list):
        pass

    _ct_module._RemainderColsList = _RemainderColsList

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "mental_health_model.pkl"
if not MODEL_PATH.exists():
    MODEL_PATH = BASE_DIR / "Mental_Health_Model.pkl"

model = joblib.load(MODEL_PATH)

# Exact top 10 countries extracted from MHP_Project.ipynb
TOP_COUNTRIES = [
    "Other",
    "India",
    "USA",
    "Canada",
    "Australia",
    "UK",
    "Germany",
    "Mexico",
    "Turkey",
    "France",
]
_TOP_COUNTRY_LOOKUP = {country.lower(): country for country in TOP_COUNTRIES}

# Dataset/pipeline uses uppercase "LINE" while API schema exposes "Line"
_PLATFORM_MAP = {
    "Line": "LINE",
}


class StudentData(BaseModel):
    Age: int = Field(..., ge=10, le=100)
    Gender: Literal["Male", "Female"]
    Country: str
    Academic_Level: Literal["High School", "Undergraduate", "Graduate"]
    Most_Used_Platform: Literal[
        "Instagram",
        "TikTok",
        "Facebook",
        "LinkedIn",
        "YouTube",
        "Twitter",
        "Snapchat",
        "WhatsApp",
        "Line",
        "VKontakte",
        "KakaoTalk",
        "WeChat",
    ]
    Purpose_of_Use: Literal["Networking", "Education", "Entertainment", "News"]
    Avg_Daily_Usage_Hours: float = Field(..., ge=0, le=24)
    Daily_Unlocks: int = Field(..., ge=0)
    Study_Hours: float = Field(..., ge=0, le=24)
    Physical_Activity_Hours: float = Field(..., ge=0, le=24)
    Sleep_Hours_Per_Night: float = Field(..., ge=0, le=24)
    Stress_Level: Literal["Low", "Medium", "High", "Very High"]


class PredictionResponse(BaseModel):
    predicted_mental_health_score: float


app = FastAPI(
    title="Mental Health Score Predictor API",
    description="Predicts student mental health score from lifestyle and social media habits.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def read_root():
    return {
        "status": "ok",
        "message": "Mental Health Score Predictor API is running.",
    }


@app.post("/predict", response_model=PredictionResponse)
def predict_mental_health(data: StudentData):
    country_key = data.Country.strip().lower()
    grouped_country = _TOP_COUNTRY_LOOKUP.get(country_key, "Other")
    platform = _PLATFORM_MAP.get(data.Most_Used_Platform, data.Most_Used_Platform)

    input_df = pd.DataFrame(
        [
            {
                "Study_Hours": data.Study_Hours,
                "Age": data.Age,
                "Avg_Daily_Usage_Hours": data.Avg_Daily_Usage_Hours,
                "Daily_Unlocks": data.Daily_Unlocks,
                "Physical_Activity_Hours": data.Physical_Activity_Hours,
                "Sleep_Hours_Per_Night": data.Sleep_Hours_Per_Night,
                "Stress_Level": data.Stress_Level,
                "Gender": data.Gender,
                "Academic_Level": data.Academic_Level,
                "Most_Used_Platform": platform,
                "Purpose_Of_Use": data.Purpose_of_Use,
                "Grouped_country": grouped_country,
            }
        ]
    )

    prediction = model.predict(input_df)
    return PredictionResponse(
        predicted_mental_health_score=round(float(prediction[0]), 2)
    )

