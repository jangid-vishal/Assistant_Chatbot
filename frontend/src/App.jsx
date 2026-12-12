
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp, Bot, User, RotateCcw } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const suggestions = [
  'Tell me about Vishal.',
  'What are his technical skills?',
  'Show me his projects.',
  'Tell me about his education.',
]

// Clean unwanted characters without destroying Markdown formatting.
function cleanAIResponse(text = '') {
  return text
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\$([^$\n]+)\$/g, '$1')
    .replace(/\$/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n/g, '\n')
    .trim()
}

export default function App() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const chatRef = useRef(null)
  const inputRef = useRef(null)
  const abortRef = useRef(null)

  const hasMessages = messages.length > 0

  // Automatically scroll only the conversation window.
  useEffect(() => {
    const chat = chatRef.current

    if (chat) {
      chat.scrollTo({
        top: chat.scrollHeight,
        behavior: 'smooth',
      })
    }
  }, [messages, loading])

  // Abort pending requests when the component unmounts.
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  // Send a message to FastAPI.
  const sendMessage = useCallback(async (text = input) => {
    const question = text.trim()

    if (!question || loading) return

    setInput('')
    setError('')

    setMessages(previous => [
      ...previous,
      {
        id: crypto.randomUUID(),
        role: 'user',
        content: question,
      },
    ])

    setLoading(true)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question }),
        signal: controller.signal,
      })

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`)
      }

      const data = await response.json()

      if (typeof data.answer !== 'string') {
        throw new Error('Invalid response from server')
      }

      setMessages(previous => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: data.answer,
        },
      ])
    } catch (err) {
      if (err.name === 'AbortError') return

      setError('Unable to connect to the assistant. Please try again.')
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setLoading(false)
      }
    }
  }, [input, loading])

  // Handle form submission.
  function handleSubmit(event) {
    event.preventDefault()
    sendMessage()
  }

  // Enter sends, Shift + Enter creates a new line.
  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  // Reset the current conversation.
  function resetChat() {
    abortRef.current?.abort()
    abortRef.current = null

    setMessages([])
    setInput('')
    setLoading(false)
    setError('')
  }

  // Retry the last unanswered question.
  function retryMessage() {
    const lastUserMessage = [...messages]
      .reverse()
      .find(message => message.role === 'user')

    if (lastUserMessage) {
      sendMessage(lastUserMessage.content)
    }
  }

  return (
    <main className="app-shell">

      {/* Animated background */}
      <div className="ambient-background" aria-hidden="true">
        <div className="ambient-orb orb-one" />
        <div className="ambient-orb orb-two" />
        <div className="ambient-grid" />
      </div>

      <div className="app-layout">

        {/* Header */}
        <header className="site-header">

          <a
            href="https://vishal-jangid.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="brand-mark"
            aria-label="Vishal's portfolio"
          >
            VJ<span>.</span>
          </a>

          <div className="header-status">
            <span className="status-dot" />
            <span>ONLINE</span>
          </div>

          {hasMessages ? (
            <button
              type="button"
              onClick={resetChat}
              className="reset-button"
              disabled={loading}
            >
              <RotateCcw size={14} />
              <span>NEW CHAT</span>
            </button>
          ) : (
            <a
              href="https://vishal-jangid.vercel.app/"
              target="_blank"
              rel="noreferrer"
              className="portfolio-link"
            >
              PORTFOLIO ↗
            </a>
          )}

        </header>

        {/* Main area */}
        <section className="main-content">

          {!hasMessages ? (

            /* Homepage */
            <div className="hero-section">

              <h1 className="hero-title">
                <span className="hero-line">
                  I'M{' '}
                  <span className="hero-vishal">Vishal</span>
                  'S
                </span>

                <span className="hero-line">
                  AI ASSISTANT<span className="hero-dot">.</span>
                </span>
              </h1>

              <div className="hero-bottom">

                <p>
                  Tell me what you want to know
                  <br />
                  about him.
                </p>

                <span className="scroll-indicator">
                  <span />
                  ASK ME ANYTHING
                </span>

              </div>

              {/* Suggested questions */}
              <div className="suggestion-list">

                {suggestions.map((question, index) => (
                  <button
                    type="button"
                    key={question}
                    className="suggestion-item"
                    onClick={() => sendMessage(question)}
                    disabled={loading}
                  >
                    <span className="suggestion-number">
                      0{index + 1}
                    </span>

                    <span className="suggestion-text">
                      {question}
                    </span>

                    <ArrowUp
                      size={16}
                      className="suggestion-arrow"
                    />
                  </button>
                ))}

              </div>

            </div>

          ) : (

            /* Conversation window */
            <div className="chat-section" ref={chatRef}>

              <div className="chat-heading">
                <span>VISHAL'S AI ASSISTANT</span>
                <h2>
                  LET'S TALK<span>.</span>
                </h2>
              </div>

              <div className="message-list">

                {messages.map(message => (
                  <div
                    key={message.id}
                    className={`message-row ${
                      message.role === 'user'
                        ? 'user-message'
                        : 'assistant-message'
                    }`}
                  >

                    <div className="message-avatar">
                      {message.role === 'assistant' ? (
                        <Bot size={18} />
                      ) : (
                        <User size={18} />
                      )}
                    </div>

                    <div className="message-content">

                      <span className="message-author">
                        {message.role === 'assistant'
                          ? "VISHAL'S ASSISTANT"
                          : 'YOU'}
                      </span>

                      {message.role === 'assistant' ? (
                        <div className="response-markdown">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              a: ({ node, ...props }) => (
                                <a
                                  {...props}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                />
                              ),
                            }}
                          >
                            {cleanAIResponse(message.content)}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <p className="user-message-text">
                          {message.content}
                        </p>
                      )}

                    </div>
                  </div>
                ))}

                {/* Loading indicator */}
                {loading && (
                  <div className="message-row assistant-message">

                    <div className="message-avatar">
                      <Bot size={18} />
                    </div>

                    <div className="message-content">
                      <span className="message-author">
                        VISHAL'S ASSISTANT
                      </span>

                      <div
                        className="typing-indicator"
                        aria-label="Assistant is thinking"
                      >
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>

                  </div>
                )}

              </div>

              {/* Error message */}
              {error && (
                <div className="error-message">
                  <span>{error}</span>

                  <button
                    type="button"
                    onClick={retryMessage}
                  >
                    Retry ↗
                  </button>
                </div>
              )}

            </div>

          )}

        </section>

        {/* Fixed bottom input */}
        <footer className="input-footer">

          <form
            onSubmit={handleSubmit}
            className="chat-form"
          >

            <textarea
              ref={inputRef}
              value={input}
              onChange={event => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me anything about Vishal..."
              rows={1}
              disabled={loading}
              aria-label="Ask a question about Vishal"
              className="chat-input"
            />

            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="send-button"
              aria-label="Send message"
            >
              <ArrowUp size={19} />
            </button>

          </form>

          <div className="input-caption">
      
            <span>ENTER ↵ TO SEND</span>
          </div>

        </footer>

      </div>
    </main>
  )
}
