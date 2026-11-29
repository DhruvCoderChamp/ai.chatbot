
"use client";

import { useRef, useState } from "react";

type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  text: string;
  image?: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState("");
  const [message, setMessage] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle image selection
  const handleImage = (file?: File) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("Image must be smaller than 10 MB.");
      return;
    }

    // Release the previous preview URL
    if (preview) {
      URL.revokeObjectURL(preview);
    }

    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  // Send message to FastAPI backend
  const sendMessage = async () => {
    if ((!message.trim() && !image) || loading) return;

    if (!API_URL) {
      alert("API URL is missing. Check your .env.local file.");
      return;
    }

    const currentMessage = message.trim();
    const currentImage = image;
    const imagePreview = preview;

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      text: currentMessage || "Please analyze this image.",
      image: imagePreview || undefined,
    };

    setMessages((previous) => [...previous, userMessage]);

    setMessage("");
    setImage(null);
    setPreview(null);
    setLoading(true);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    try {
      const formData = new FormData();

      formData.append("message", currentMessage);
      formData.append("conversation_id", conversationId);

      if (currentImage) {
        formData.append("image", currentImage);
      }

      const response = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.detail || "Something went wrong."
        );
      }

      // Save conversation ID returned by backend
      if (result.conversation_id) {
        setConversationId(result.conversation_id);
      }

      // Add AI response to chat
      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: result.answer,
        },
      ]);

    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unable to connect to AI.";

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: `Error: ${errorMessage}`,
        },
      ]);

    } finally {
      setLoading(false);
    }
  };

  // Start a completely new conversation
  const newChat = () => {
    if (preview) {
      URL.revokeObjectURL(preview);
    }

    setMessages([]);
    setMessage("");
    setImage(null);
    setPreview(null);
    setConversationId("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <main className="flex h-screen bg-[#0b0d12] text-white">

      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-white/10 bg-[#10131a] p-5 md:flex">

        <h1 className="text-2xl font-bold text-violet-400">
          VisionMate AI
        </h1>

        <button
          onClick={newChat}
          className="mt-8 rounded-xl bg-violet-600 px-4 py-3 text-sm font-medium hover:bg-violet-500"
        >
          + New Chat
        </button>

        <p className="mt-8 text-xs text-gray-500">
          YOUR ASSISTANT
        </p>

        <p className="mt-3 text-sm text-gray-300">
          Text and Image AI
        </p>

        <div className="mt-auto text-xs text-gray-500">
          Powered by OpenAI
        </div>

      </aside>

      {/* Main Chat Section */}
      <section className="flex min-w-0 flex-1 flex-col">

        {/* Header */}
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">

          <div>
            <h2 className="font-semibold">
              AI Assistant
            </h2>

            <p className="text-xs text-gray-500">
              Ask questions or upload an image
            </p>
          </div>

          <button
            onClick={newChat}
            className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/10 md:hidden"
          >
            New Chat
          </button>

        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6">

          {messages.length === 0 ? (

            <div className="mx-auto mt-20 max-w-xl text-center">

              <div className="text-5xl">✦</div>

              <h2 className="mt-5 text-3xl font-bold">
                How can I help you?
              </h2>

              <p className="mt-3 text-gray-400">
                Ask anything, upload an image, or get help
                understanding a screenshot.
              </p>

              <div className="mt-8 grid gap-3 text-left sm:grid-cols-2">

                {[
                  "Explain a technical concept",
                  "Analyze an uploaded image",
                  "Help me debug an error",
                  "Summarize a document image",
                ].map((item) => (

                  <button
                    key={item}
                    onClick={() => setMessage(item)}
                    className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-gray-300 hover:bg-white/10"
                  >
                    {item} →
                  </button>

                ))}

              </div>
            </div>

          ) : (

            <div className="mx-auto max-w-3xl space-y-6">

              {messages.map((item) => (

                <div
                  key={item.id}
                  className={`flex ${
                    item.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >

                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl p-4 text-sm leading-7 ${
                      item.role === "user"
                        ? "bg-violet-600"
                        : "border border-white/10 bg-[#171b25]"
                    }`}
                  >

                    {item.image && (
                      <img
                        src={item.image}
                        alt="Uploaded image"
                        className="mb-3 max-h-64 rounded-lg"
                      />
                    )}

                    {item.text}

                  </div>

                </div>

              ))}

              {loading && (

                <div className="rounded-xl border border-white/10 bg-[#171b25] p-4 text-sm text-gray-400">
                  VisionMate AI is thinking...
                </div>

              )}

            </div>

          )}

        </div>

        {/* Message Input */}
        <div className="border-t border-white/10 bg-[#10131a] p-4">

          <div className="mx-auto max-w-3xl">

            {/* Image Preview */}
            {preview && (

              <div className="mb-3 flex items-center gap-3">

                <img
                  src={preview}
                  alt="Preview"
                  className="h-16 w-16 rounded-lg object-cover"
                />

                <span className="text-sm text-gray-400">
                  Image attached
                </span>

                <button
                  onClick={() => {
                    if (preview) {
                      URL.revokeObjectURL(preview);
                    }

                    setImage(null);
                    setPreview(null);

                    if (fileInputRef.current) {
                      fileInputRef.current.value = "";
                    }
                  }}
                  className="text-sm text-red-400"
                >
                  Remove
                </button>

              </div>

            )}

            <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-[#171b25] p-3">

              {/* Image Upload */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) =>
                  handleImage(event.target.files?.[0])
                }
              />

              <button
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg p-2 text-xl text-gray-400 hover:bg-white/10"
                title="Upload image"
                disabled={loading}
              >
                +
              </button>

              {/* Text Input */}
              <textarea
                value={message}
                onChange={(event) =>
                  setMessage(event.target.value)
                }
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey
                  ) {
                    event.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Message VisionMate AI..."
                rows={1}
                className="max-h-32 min-h-10 flex-1 resize-y bg-transparent p-2 text-sm outline-none placeholder:text-gray-500"
              />

              {/* Send Button */}
              <button
                onClick={sendMessage}
                disabled={
                  loading || (!message.trim() && !image)
                }
                className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? "..." : "Send"}
              </button>

            </div>

            <p className="mt-2 text-center text-xs text-gray-600">
              AI can make mistakes. Verify important information.
            </p>

          </div>

        </div>

      </section>

    </main>
  );
}
