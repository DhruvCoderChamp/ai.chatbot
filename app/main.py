
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.services.ai_service import generate_response
from app.database import (
    chat_collection,
    initialize_database,
    close_database
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await initialize_database()
    yield
    await close_database()


app = FastAPI(
    title="VisionMate AI",
    description="AI chatbot with text and image understanding",
    version="2.0.0",
    lifespan=lifespan
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def home():
    return {
        "message": "VisionMate AI is running!"
    }


@app.post("/api/chat")
async def chat(
    message: str = Form(""),
    conversation_id: str = Form(""),
    image: UploadFile = File(None)
):

    image_bytes = None
    content_type = None

    # Create a conversation ID for a new chat.
    if not conversation_id.strip():
        conversation_id = str(uuid4())

    # Validate uploaded image.
    if image is not None and image.filename:

        if not image.content_type or not image.content_type.startswith("image/"):
            raise HTTPException(
                status_code=400,
                detail="Uploaded file is not a valid image."
            )

        image_bytes = await image.read()

        if not image_bytes:
            raise HTTPException(
                status_code=400,
                detail="Uploaded image is empty."
            )

        if len(image_bytes) > 10 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="Image size cannot exceed 10 MB."
            )

        content_type = image.content_type

    if not message.strip() and not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="Enter a message or upload an image."
        )

    try:
        # Retrieve the latest 10 messages from this conversation.
        previous_messages = await chat_collection.find(
            {"conversation_id": conversation_id},
            {"_id": 0, "role": 1, "content": 1}
        ).sort("created_at", -1).limit(10).to_list(length=10)

        # Reverse so messages are in chronological order.
        previous_messages.reverse()

        # Store the user's message.
        user_content = message.strip() or "Please analyze this image."

        await chat_collection.insert_one({
            "conversation_id": conversation_id,
            "role": "user",
            "content": user_content,
            "image_attached": image_bytes is not None,
            "created_at": datetime.now(timezone.utc)
        })

        # Generate AI response using conversation history.
        answer = await generate_response(
            message=message,
            history=previous_messages,
            image_bytes=image_bytes,
            content_type=content_type
        )

        # Store the assistant's response.
        await chat_collection.insert_one({
            "conversation_id": conversation_id,
            "role": "assistant",
            "content": answer,
            "created_at": datetime.now(timezone.utc)
        })

        return {
            "success": True,
            "conversation_id": conversation_id,
            "answer": answer,
            "image_received": image_bytes is not None
        }

    except HTTPException:
        raise

    except Exception as error:
        print("Chat service error:", str(error))

        raise HTTPException(
            status_code=500,
            detail="An error occurred while processing your request."
        )
