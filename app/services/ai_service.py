
import base64
import os

from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()

client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))
MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")


SYSTEM_PROMPT = """
You are VisionMate AI, a helpful and intelligent visual assistant.

YOUR RESPONSIBILITIES:

1. GENERAL QUESTIONS
- Answer questions clearly and accurately.
- Explain difficult concepts in simple language.
- Use examples when they help understanding.

2. IMAGE UNDERSTANDING
- Analyze uploaded images carefully.
- Describe visible objects, people, text and surroundings.
- Answer the user's specific question using visual evidence.
- Never invent details that cannot be seen.
- If asked whether an image is AI-generated, provide a cautious
  assessment and explain that visual inspection cannot prove it.

3. SCREENSHOT AND ERROR ANALYSIS
- Understand uploaded application screenshots and error messages.
- Identify the visible problem.
- Explain the likely cause.
- Provide practical troubleshooting steps.

4. CONVERSATION MEMORY
- Use previous messages in the conversation to understand context.
- If the user asks a follow-up question, connect it to the
  earlier discussion.
- Do not ask the user to repeat information already provided.
- Do not assume that separate conversations are related.

5. RESPONSE STYLE
- Be friendly, professional and concise.
- Use headings and bullet points when useful.
- Provide code examples when the user asks programming questions.
- Be honest when you do not know something.

IMPORTANT:
- Never claim to have performed an action you did not perform.
- Never invent information from an image.
- Prioritize the user's latest question while considering context.
"""


async def generate_response(
    message: str,
    history: list = None,
    image_bytes: bytes = None,
    content_type: str = None
) -> str:

    # Build the current user message.
    current_content = [
        {
            "type": "input_text",
            "text": message if message else "Analyze this image."
        }
    ]

    # Add image if provided.
    if image_bytes:
        base64_image = base64.b64encode(image_bytes).decode("utf-8")

        image_data_url = (
            f"data:{content_type};base64,{base64_image}"
        )

        current_content.append({
            "type": "input_image",
            "image_url": image_data_url
        })

    # Add previous conversation messages.
    conversation_input = []

    for item in history or []:
        conversation_input.append({
            "role": item["role"],
            "content": item["content"]
        })

    # Add the latest user message.
    conversation_input.append({
        "role": "user",
        "content": current_content
    })

    # Send conversation history and current message to OpenAI.
    response = await client.responses.create(
        model=MODEL,
        instructions=SYSTEM_PROMPT,
        input=conversation_input
    )

    return response.output_text
