import React, { useState, useEffect, useRef, useCallback } from "react";
import { HelpCircle, X } from "lucide-react";
import { chatAPI } from "../../services/api";

const MAX_MESSAGE_LENGTH = 500;

const DEFAULT_SUGGESTIONS = [
  "Bagaimana cara membuat laporan?",
  "Berapa lama laporan ditangani?",
  "Apa arti status laporan?",
  "Bisakah nama saya dirahasiakan?",
];

// Saran dari server diawali emoji; yang ditampilkan dan dikirim cukup teksnya
const plain = (text) => text.replace(/^[^\p{L}\d]+/u, "");

export const CitizenChatWidget = ({
  onOpenLogin = () => {},
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "welcome-1",
      role: "assistant",
      content:
        "Halo. Tanyakan cara melapor, batas waktu penanganan, atau arti status laporan. Masuk ke akun untuk menanyakan laporan Anda sendiri.",
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [suggestions, setSuggestions] = useState(DEFAULT_SUGGESTIONS);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to bottom of message list
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      inputRef.current?.focus();
    }
  }, [isOpen, messages, scrollToBottom]);

  // Handle escape key to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleSendMessage = async (textToSend) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    if (text.length > MAX_MESSAGE_LENGTH) {
      setError(`Panjang pesan melebihi batas maksimum (${MAX_MESSAGE_LENGTH} karakter).`);
      return;
    }

    setError(null);
    setInputValue("");

    const userMessage = {
      id: "msg-" + Date.now(),
      role: "user",
      content: text,
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      // Build lightweight conversation history for context (last 4 messages)
      const historyPayload = newMessages.slice(-4).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await chatAPI.sendMessage({
        message: text,
        history: historyPayload,
      });

      if (res.data?.success && res.data.data) {
        const { reply, suggestions: newSuggestions, requiresAuth } = res.data.data;

        setMessages((prev) => [
          ...prev,
          {
            id: "msg-" + Date.now() + "-reply",
            role: "assistant",
            content: reply,
            requiresAuth: Boolean(requiresAuth),
          },
        ]);

        if (Array.isArray(newSuggestions) && newSuggestions.length > 0) {
          setSuggestions(newSuggestions);
        }
      } else {
        throw new Error(res.data?.error || "Gagal mendapatkan respons dari asisten AI.");
      }
    } catch (err) {
      console.error("Chat error:", err);
      const errMsg =
        err.response?.data?.error ||
        err.message ||
        "Terjadi kendala koneksi ke asisten AI. Silakan coba kembali.";

      setError(errMsg);

      setMessages((prev) => [
        ...prev,
        {
          id: "msg-" + Date.now() + "-err",
          role: "assistant",
          isError: true,
          content:
            "Jawaban belum bisa dibuat. Coba lagi nanti. Anda tetap bisa melapor dan memeriksa status lewat menu.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectSuggestion = (suggestionText) => {
    // If suggestion is 'Masuk Akun', open login directly
    if (suggestionText === "Masuk Akun") {
      onOpenLogin();
      return;
    }
    handleSendMessage(suggestionText);
  };

  return (
    <div className="chat print:hidden">
      {isOpen && (
        <div role="dialog" aria-label="Tanya SIPW" className="chat-window">
          <div className="chat-head on-dark">
            <div>
              <h2>Tanya SIPW</h2>
              <p>Dijawab AI. Periksa lagi informasi penting.</p>
            </div>
            <button type="button" onClick={() => setIsOpen(false)} aria-label="Tutup"><X className="w-5 h-5" /></button>
          </div>

          <div className="chat-log" tabIndex={0} role="log" aria-label="Percakapan">
            {messages.map((msg) => (
              <div key={msg.id} className={`bubble ${msg.role === "user" ? "mine" : ""} ${msg.isError ? "warn" : ""}`}>
                <p>{msg.content}</p>
                {msg.requiresAuth && (
                  <button type="button" className="btn small mt-3" onClick={onOpenLogin}>Masuk ke akun</button>
                )}
              </div>
            ))}
            {isLoading && <div className="bubble"><p>Menulis jawaban...</p></div>}
            <div ref={messagesEndRef} />
          </div>

          {suggestions.length > 0 && !isLoading && (
            <ul className="chat-ideas" aria-label="Contoh pertanyaan">
              {suggestions.map(plain).map((text) => (
                <li key={text}><button type="button" onClick={() => handleSelectSuggestion(text)}>{text}</button></li>
              ))}
            </ul>
          )}

          {error && <p className="error px-4" role="alert">{error}</p>}

          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
          >
            <input
              ref={inputRef}
              className="field"
              aria-label="Pertanyaan Anda"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Tulis pertanyaan"
              maxLength={MAX_MESSAGE_LENGTH}
              disabled={isLoading}
            />
            <button className="btn" disabled={!inputValue.trim() || isLoading}>Kirim</button>
          </form>
        </div>
      )}

      {!isOpen && (
        <button type="button" className="chat-open" onClick={() => setIsOpen(true)} aria-label="Tanya SIPW">
          <HelpCircle className="w-5 h-5" />
          <span>Tanya SIPW</span>
        </button>
      )}
    </div>
  );
};

export default CitizenChatWidget;
