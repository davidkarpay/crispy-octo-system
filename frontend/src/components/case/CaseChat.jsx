import { useState, useEffect } from 'react'
import { ChatBubbleLeftIcon, PaperAirplaneIcon, SparklesIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import aiService from '../../services/aiService'

function CaseChat({ caseId }) {
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [messageType, setMessageType] = useState('question')
  const [isLoading, setIsLoading] = useState(false)
  const [aiEnabled, setAiEnabled] = useState(false)

  useEffect(() => {
    checkAIStatus()
  }, [])

  const checkAIStatus = async () => {
    const healthy = await aiService.checkHealth()
    setAiEnabled(healthy)
  }

  const handleSendMessage = async (e) => {
    e.preventDefault()
    if (!newMessage.trim() || isLoading) return

    const userMessage = {
      id: Date.now(),
      sender: 'You',
      message: newMessage,
      timestamp: new Date().toISOString(),
      type: messageType
    }

    setMessages(prev => [...prev, userMessage])
    const currentMessage = newMessage
    setNewMessage('')

    // If it's a question and AI is enabled, get AI response
    if (messageType === 'question' && aiEnabled) {
      setIsLoading(true)
      
      try {
        // Build context from recent messages
        const context = messages
          .slice(-5)
          .map(m => `${m.sender}: ${m.message}`)
          .join('\n')

        const aiResponse = await aiService.sendMessage(
          currentMessage,
          context,
          caseId
        )

        const aiMessage = {
          id: Date.now() + 1,
          sender: 'AI Assistant',
          message: aiResponse.answer,
          timestamp: new Date().toISOString(),
          type: 'ai_response',
          confidence: aiResponse.confidence,
          sources: aiResponse.sources,
          contextUsed: aiResponse.contextUsed
        }

        setMessages(prev => [...prev, aiMessage])
      } catch (error) {
        const errorMessage = {
          id: Date.now() + 1,
          sender: 'System',
          message: 'Failed to get AI response. Please check your connection and try again.',
          timestamp: new Date().toISOString(),
          type: 'error'
        }
        setMessages(prev => [...prev, errorMessage])
      } finally {
        setIsLoading(false)
      }
    }
  }

  const getMessageTypeColor = (type) => {
    switch (type) {
      case 'note':
        return 'bg-blue-50 border-blue-200'
      case 'update':
        return 'bg-green-50 border-green-200'
      case 'question':
        return 'bg-yellow-50 border-yellow-200'
      case 'concern':
        return 'bg-red-50 border-red-200'
      case 'ai_response':
        return 'bg-purple-50 border-purple-200'
      case 'error':
        return 'bg-red-50 border-red-200'
      default:
        return 'bg-gray-50 border-gray-200'
    }
  }

  const getTypeLabel = (type) => {
    switch (type) {
      case 'note':
        return 'Note'
      case 'update':
        return 'Update'
      case 'question':
        return 'Question'
      case 'concern':
        return 'Concern'
      case 'ai_response':
        return 'AI Response'
      case 'error':
        return 'Error'
      default:
        return 'Message'
    }
  }

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp)
    return date.toLocaleDateString() + ' at ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="space-y-6">
      {/* Chat Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium flex items-center text-gray-900">
              <ChatBubbleLeftIcon className="h-5 w-5 mr-2 text-primary-600" />
              Case Communications
              {aiEnabled && <SparklesIcon className="h-4 w-4 ml-2 text-purple-500" />}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {aiEnabled 
                ? 'Ask questions and get AI-powered legal assistance for this case.'
                : 'Track notes, updates, and communications for this case.'
              }
            </p>
          </div>
          <div className="flex items-center space-x-2">
            {!aiEnabled && (
              <div className="flex items-center text-yellow-600">
                <ExclamationTriangleIcon className="h-4 w-4 mr-1" />
                <span className="text-sm">AI Offline</span>
              </div>
            )}
            {aiEnabled && (
              <div className="flex items-center text-green-600">
                <SparklesIcon className="h-4 w-4 mr-1" />
                <span className="text-sm">AI Ready</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="bg-white shadow rounded-lg">
        <div className="max-h-96 overflow-y-auto p-6 space-y-4">
          {messages.map((msg) => (
            <div 
              key={msg.id} 
              className={`border rounded-lg p-4 ${getMessageTypeColor(msg.type)}`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium text-gray-900">{msg.sender}</span>
                  <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-white bg-opacity-50">
                    {getTypeLabel(msg.type)}
                  </span>
                </div>
                <span className="text-xs text-gray-500">
                  {formatTimestamp(msg.timestamp)}
                </span>
              </div>
              <p className="text-sm text-gray-700">{msg.message}</p>
              
              {/* AI Response metadata */}
              {msg.type === 'ai_response' && (
                <div className="mt-3 pt-3 border-t border-purple-200">
                  <div className="flex items-center justify-between text-xs text-purple-600">
                    <span>Confidence: {Math.round(msg.confidence * 100)}%</span>
                    <span>Context Used: {msg.contextUsed} documents</span>
                  </div>
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs text-purple-600 mb-1">Sources:</p>
                      <div className="space-y-1">
                        {msg.sources.map((source, idx) => (
                          <div key={idx} className="text-xs text-purple-700 bg-purple-100 px-2 py-1 rounded">
                            {source}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Loading indicator */}
          {isLoading && (
            <div className="flex items-center justify-center p-4">
              <div className="flex items-center text-purple-600">
                <SparklesIcon className="h-5 w-5 mr-2 animate-pulse" />
                <span className="text-sm">AI is thinking...</span>
              </div>
            </div>
          )}

          {messages.length === 0 && !isLoading && (
            <div className="text-center py-8">
              <ChatBubbleLeftIcon className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No messages yet</h3>
              <p className="mt-1 text-sm text-gray-500">
                {aiEnabled 
                  ? 'Ask a question about this case to get started with AI assistance.'
                  : 'Start a conversation about this case.'
                }
              </p>
            </div>
          )}
        </div>

        {/* Message Input */}
        <div className="border-t border-gray-200 p-4">
          <form onSubmit={handleSendMessage} className="space-y-3">
            <div className="flex space-x-2">
              <select
                value={messageType}
                onChange={(e) => setMessageType(e.target.value)}
                className="form-input w-24 text-sm"
              >
                <option value="question">Question {aiEnabled && '(AI)'}</option>
                <option value="note">Note</option>
                <option value="update">Update</option>
                <option value="concern">Concern</option>
              </select>
              <div className="flex-1 relative">
                <textarea
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={
                    messageType === 'question' && aiEnabled 
                      ? "Ask a legal question about this case..."
                      : "Type your message..."
                  }
                  className="form-input resize-none pr-12"
                  rows={2}
                  disabled={isLoading}
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim() || isLoading}
                  className="absolute right-2 bottom-2 p-1 text-primary-600 hover:text-primary-700 disabled:text-gray-400"
                >
                  {isLoading ? (
                    <SparklesIcon className="h-5 w-5 animate-pulse" />
                  ) : (
                    <PaperAirplaneIcon className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default CaseChat
