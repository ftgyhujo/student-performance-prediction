import os
from app import create_app

app = create_app()

if __name__ == "__main__":
    # Production hosts run: gunicorn --chdir backend run:app --bind 0.0.0.0:$PORT
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")),
            debug=os.getenv("FLASK_DEBUG", "0") == "1")
