import { useState } from 'react'
import { CalendarDaysIcon, ClockIcon, MapPinIcon, UserIcon } from '@heroicons/react/24/outline'

function HearingsPage() {
  const [selectedView, setSelectedView] = useState('upcoming')

  // Mock data
  const hearings = [
    {
      id: 1,
      title: 'Motion Hearing - Smith vs. State',
      date: '2024-07-25',
      time: '10:00 AM',
      location: 'Courtroom 3A',
      judge: 'Hon. Patricia Williams',
      caseNumber: 'CR-2024-001',
      type: 'Motion Hearing'
    },
    {
      id: 2,
      title: 'Arraignment - Johnson Case',
      date: '2024-07-26',
      time: '2:00 PM',
      location: 'Courtroom 1B',
      judge: 'Hon. Michael Chen',
      caseNumber: 'CR-2024-002',
      type: 'Arraignment'
    }
  ]

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center">
            <CalendarDaysIcon className="h-8 w-8 mr-3 text-primary-600" />
            Hearings & Court Dates
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Track upcoming court dates, hearings, and legal proceedings.
          </p>
        </div>
      </div>

      {/* View Toggle */}
      <div className="mt-6">
        <div className="sm:hidden">
          <select
            value={selectedView}
            onChange={(e) => setSelectedView(e.target.value)}
            className="form-input"
          >
            <option value="upcoming">Upcoming</option>
            <option value="past">Past</option>
            <option value="all">All</option>
          </select>
        </div>
        <div className="hidden sm:block">
          <nav className="flex space-x-8">
            {['upcoming', 'past', 'all'].map((view) => (
              <button
                key={view}
                onClick={() => setSelectedView(view)}
                className={`${
                  selectedView === view ? 'tab-active' : 'tab'
                } capitalize`}
              >
                {view}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Hearings List */}
      <div className="mt-8 bg-white shadow overflow-hidden sm:rounded-md">
        <ul className="divide-y divide-gray-200">
          {hearings.map((hearing) => (
            <li key={hearing.id}>
              <div className="px-4 py-4 sm:px-6 hover:bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {hearing.title}
                        </p>
                        <p className="text-sm text-gray-500">
                          Case: {hearing.caseNumber} • {hearing.type}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center space-x-4 text-sm text-gray-500">
                      <div className="flex items-center">
                        <CalendarDaysIcon className="h-4 w-4 mr-1" />
                        {new Date(hearing.date).toLocaleDateString()}
                      </div>
                      <div className="flex items-center">
                        <ClockIcon className="h-4 w-4 mr-1" />
                        {hearing.time}
                      </div>
                      <div className="flex items-center">
                        <MapPinIcon className="h-4 w-4 mr-1" />
                        {hearing.location}
                      </div>
                      <div className="flex items-center">
                        <UserIcon className="h-4 w-4 mr-1" />
                        {hearing.judge}
                      </div>
                    </div>
                  </div>
                  <div className="ml-4 flex-shrink-0">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {hearing.type}
                    </span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {hearings.length === 0 && (
          <div className="text-center py-12">
            <CalendarDaysIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No hearings scheduled</h3>
            <p className="mt-1 text-sm text-gray-500">
              Your upcoming court dates and hearings will appear here.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default HearingsPage
