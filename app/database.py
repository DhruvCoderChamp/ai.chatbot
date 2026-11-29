
import os
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv
from pymongo import AsyncMongoClient

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env", override=True)

USERNAME = os.getenv("MONGODB_USERNAME")
PASSWORD = os.getenv("MONGODB_PASSWORD")
CLUSTER = os.getenv("MONGODB_CLUSTER")

DATABASE_NAME = os.getenv("MONGODB_DATABASE", "visionmate")

if not USERNAME or not PASSWORD or not CLUSTER:
    raise ValueError("MongoDB username, password or cluster is missing")

# Encode credentials safely
encoded_username = quote_plus(USERNAME)
encoded_password = quote_plus(PASSWORD)

MONGODB_URI = (
    f"mongodb+srv://{encoded_username}:{encoded_password}"
    f"@{CLUSTER}/?retryWrites=true&w=majority&authSource=admin"
)

client = AsyncMongoClient(
    MONGODB_URI,
    serverSelectionTimeoutMS=10000
)

database = client[DATABASE_NAME]
chat_collection = database["chat_messages"]


async def initialize_database():
    await client.admin.command("ping")

    await chat_collection.create_index([
        ("conversation_id", 1),
        ("created_at", 1)
    ])

    print("MongoDB connected successfully!")


async def close_database():
    await client.close()
