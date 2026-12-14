# Build from the project ROOT so ml_models/ and datasets/ are included:
#   docker build -f backend/Dockerfile -t student-prediction-api .
FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend ./backend
COPY ml_models ./ml_models
COPY datasets ./datasets
ENV PORT=5000
EXPOSE 5000
CMD ["sh", "-c", "gunicorn --chdir backend run:app --bind 0.0.0.0:$PORT --workers 2 --timeout 120"]
