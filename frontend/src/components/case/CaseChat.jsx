import { useState } from 'react'
import { ChatBubbleLeftIcon, PaperAirplaneIcon } from '@heroicons/react/24/outline'

function CaseChat({ caseId }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'You',
      message: 'Initial case assessment complete. Need to focus on the validity of the traffic stop.',
      timestamp: '2024-07-20T10:30:00Z',
      type: 'note'
    },
    {
      id: 2,
      sender: 'Paralegal',
      message: 'Police report obtained. Officer body cam footage requested.',
      timestamp: '2024-07-20T14:15:00Z',
      type: 'update'
    },
    {
      id: 3,
      sender: 'You',
      message: 'Client meeting scheduled for July 22nd to review timeline of events.',
      timestamp: '2024-07-21T09:00:00Z',
      type: 'note'
    }
  ])

  const [newMessage, setNewMessage] = useState('')
  const [messageType, setMessageType] = useState('note')

  const handleSendMessage = (e) => {
    e.preventDefault()
    if (!newMessage.trim()) return

    const message = {
      id: messages.length + 1,
      sender: 'You',
      message: newMessage,
      timestamp: new Date().toISOString(),
      type: messageType
    }

    setMessages([...messages, message])
    setNewMessage('')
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
        <h3 className="text-lg font-medium flex items-center text-gray-900">
          <ChatBubbleLeftIcon className="h-5 w-5 mr-2 text-primary-600" />
          Case Communications
        </h3>
        <p className="mt-1 text-sm text-gray-500">
          Track notes, updates, and communications for this case.
        </p>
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
            </div>
          ))}

          {messages.length === 0 && (
            <div className="text-center py-8">
              <ChatBubbleLeftIcon className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No messages yet</h3>
              <p className="mt-1 text-sm text-gray-500">
                Start a conversation about this case.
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
                <option value="note">Note</option>
                <option value="update">Update</option>
                <option value="question">Question</option>
                <option value="concern">Concern</option>
              </select>
              <div className="flex-1 relative">
                <textarea
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type your message..."
                  className="form-input resize-none pr-12"
                  rows={2}
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="absolute right-2 bottom-2 p-1 text-primary-600 hover:text-primary-700 disabled:text-gray-400"
                >
                  <PaperAirplaneIcon className="h-5 w-5" />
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
