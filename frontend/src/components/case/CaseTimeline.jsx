import { useState } from 'react'
import { ClockIcon, CalendarDaysIcon, UserIcon } from '@heroicons/react/24/outline'

function CaseTimeline({ caseId }) {
  const [timeline] = useState([
    {
      id: 1,
      type: 'case_created',
      title: 'Case Created',
      description: 'Initial case file created in system',
      date: '2024-06-15T09:00:00Z',
      user: 'System',
      icon: 'create'
    },
    {
      id: 2,
      type: 'client_contact',
      title: 'Initial Client Contact',
      description: 'First phone call with client, basic case details discussed',
      date: '2024-06-15T14:30:00Z',
      user: 'You',
      icon: 'contact'
    },
    {
      id: 3,
      type: 'document_received',
      title: 'Police Report Received',
      description: 'Initial police report obtained from prosecution',
      date: '2024-06-18T10:15:00Z',
      user: 'Paralegal',
      icon: 'document'
    },
    {
      id: 4,
      type: 'meeting',
      title: 'Client Meeting',
      description: 'In-person consultation at office, retainer agreement signed',
      date: '2024-06-22T11:00:00Z',
      user: 'You',
      icon: 'meeting'
    },
    {
      id: 5,
      type: 'court_appearance',
      title: 'Arraignment',
      description: 'Client arraigned, plea of not guilty entered',
      date: '2024-07-01T09:30:00Z',
      user: 'You',
      icon: 'court'
    },
    {
      id: 6,
      type: 'research',
      title: 'Legal Research Completed',
      description: 'Research on Fourth Amendment issues related to traffic stop',
      date: '2024-07-20T16:45:00Z',
      user: 'You',
      icon: 'research'
    },
    {
      id: 7,
      type: 'filing',
      title: 'Motion to Suppress Filed',
      description: 'Motion to suppress evidence filed with court',
      date: '2024-07-22T13:20:00Z',
      user: 'You',
      icon: 'filing'
    }
  ])

  const getTimelineIcon = (type, iconType) => {
    const baseClasses = "flex h-8 w-8 items-center justify-center rounded-full"
    
    switch (iconType) {
      case 'create':
        return (
          <div className={`${baseClasses} bg-blue-100`}>
            <ClockIcon className="h-4 w-4 text-blue-600" />
          </div>
        )
      case 'contact':
      case 'meeting':
        return (
          <div className={`${baseClasses} bg-green-100`}>
            <UserIcon className="h-4 w-4 text-green-600" />
          </div>
        )
      case 'document':
      case 'research':
      case 'filing':
        return (
          <div className={`${baseClasses} bg-purple-100`}>
            <CalendarDaysIcon className="h-4 w-4 text-purple-600" />
          </div>
        )
      case 'court':
        return (
          <div className={`${baseClasses} bg-red-100`}>
            <CalendarDaysIcon className="h-4 w-4 text-red-600" />
          </div>
        )
      default:
        return (
          <div className={`${baseClasses} bg-gray-100`}>
            <ClockIcon className="h-4 w-4 text-gray-600" />
          </div>
        )
    }
  }

  const formatDateTime = (timestamp) => {
    const date = new Date(timestamp)
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  }

  const sortedTimeline = [...timeline].sort((a, b) => new Date(b.date) - new Date(a.date))

  return (
    <div className="space-y-6">
      {/* Timeline Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium flex items-center text-gray-900">
          <ClockIcon className="h-5 w-5 mr-2 text-primary-600" />
          Case Timeline
        </h3>
        <p className="mt-1 text-sm text-gray-500">
          Chronological history of case events and activities.
        </p>
      </div>

      {/* Timeline */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flow-root">
          <ul className="-mb-8">
            {sortedTimeline.map((event, eventIdx) => (
              <li key={event.id}>
                <div className="relative pb-8">
                  {eventIdx !== sortedTimeline.length - 1 ? (
                    <span
                      className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200"
                      aria-hidden="true"
                    />
                  ) : null}
                  <div className="relative flex space-x-3">
                    <div>
                      {getTimelineIcon(event.type, event.icon)}
                    </div>
                    <div className="flex min-w-0 flex-1 justify-between space-x-4 pt-1.5">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {event.title}
                        </p>
                        <p className="text-sm text-gray-600">
                          {event.description}
                        </p>
                        <div className="mt-1 text-xs text-gray-500">
                          By {event.user}
                        </div>
                      </div>
                      <div className="whitespace-nowrap text-right text-sm text-gray-500">
                        <div>{formatDateTime(event.date).date}</div>
                        <div className="text-xs">{formatDateTime(event.date).time}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {timeline.length === 0 && (
          <div className="text-center py-12">
            <ClockIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No timeline events</h3>
            <p className="mt-1 text-sm text-gray-500">
              Case timeline events will appear here as they occur.
            </p>
          </div>
        )}
      </div>

      {/* Timeline Statistics */}
      <div className="bg-white shadow rounded-lg p-6">
        <h4 className="text-lg font-medium text-gray-900 mb-4">Timeline Summary</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-primary-600">
              {timeline.length}
            </div>
            <div className="text-sm text-gray-500">Total Events</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {timeline.filter(e => e.type === 'meeting' || e.type === 'client_contact').length}
            </div>
            <div className="text-sm text-gray-500">Client Interactions</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">
              {timeline.filter(e => e.type === 'filing' || e.type === 'court_appearance').length}
            </div>
            <div className="text-sm text-gray-500">Court Activities</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CaseTimeline
