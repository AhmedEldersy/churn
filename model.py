from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
import joblib
import uvicorn

app = FastAPI()
model = joblib.load("model.pkl")
app.mount("/static", StaticFiles(directory="front"), name="static")

@app.get("/")
def read_root():
    return {"message": "Welcome to the Churn Prediction API!"}


app.get("/predict")
def predict(data: dict):
    input_data = [data['Tenure Months'], data['Contract'], data['Monthly Charges'], data['Total Charges'], data['Internet Service'], data['Tech Support'], data['Online Security'], data['Payment Method']]
    prediction = model.predict([input_data])
    return {"prediction": int(prediction[0])}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)