import { useState } from 'react'
import { CheckCircleIcon, ClockIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'

function TasksPage() {
  const [filter, setFilter] = useState('all')

  // Mock tasks data
  const tasks = [
    {
      id: 1,
      title: 'Prepare motion to suppress evidence',
      description: 'Draft motion for Smith case regarding unlawful search',
      priority: 'high',
      status: 'pending',
      dueDate: '2024-07-25',
      caseNumber: 'CR-2024-001',
      assignee: 'You'
    },
    {
      id: 2,
      title: 'Review discovery materials',
      description: 'Analyze police reports and witness statements',
      priority: 'medium',
      status: 'in-progress',
      dueDate: '2024-07-28',
      caseNumber: 'CR-2024-002',
      assignee: 'You'
    },
    {
      id: 3,
      title: 'Client meeting preparation',
      description: 'Prepare questions and case strategy discussion',
      priority: 'medium',
      status: 'completed',
      dueDate: '2024-07-22',
      caseNumber: 'CR-2024-001',
      assignee: 'You'
    }
  ]

  const filteredTasks = tasks.filter(task => {
    if (filter === 'all') return true
    return task.status === filter
  })

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircleIcon className="h-5 w-5 text-green-500" />
      case 'in-progress':
        return <ClockIcon className="h-5 w-5 text-yellow-500" />
      default:
        return <ExclamationTriangleIcon className="h-5 w-5 text-gray-400" />
    }
  }

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800'
      case 'medium':
        return 'bg-yellow-100 text-yellow-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const isOverdue = (dueDate, status) => {
    return status !== 'completed' && new Date(dueDate) < new Date()
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center">
            <CheckCircleIcon className="h-8 w-8 mr-3 text-primary-600" />
            Tasks & Deadlines
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Track your legal tasks, deadlines, and case-related activities.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="mt-6">
        <div className="sm:hidden">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="form-input"
          >
            <option value="all">All Tasks</option>
            <option value="pending">Pending</option>
            <option value="in-progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div className="hidden sm:block">
          <nav className="flex space-x-8">
            {[
              { key: 'all', label: 'All Tasks' },
              { key: 'pending', label: 'Pending' },
              { key: 'in-progress', label: 'In Progress' },
              { key: 'completed', label: 'Completed' }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`${
                  filter === tab.key ? 'tab-active' : 'tab'
                }`}
              >
                {tab.label}
                <span className="ml-2 text-xs">
                  ({tasks.filter(t => tab.key === 'all' || t.status === tab.key).length})
                </span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Tasks List */}
      <div className="mt-8 bg-white shadow overflow-hidden sm:rounded-md">
        <ul className="divide-y divide-gray-200">
          {filteredTasks.map((task) => (
            <li key={task.id}>
              <div className="px-4 py-4 sm:px-6 hover:bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-start space-x-3">
                    {getStatusIcon(task.status)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {task.title}
                        </p>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPriorityColor(task.priority)}`}>
                          {task.priority}
                        </span>
                        {isOverdue(task.dueDate, task.status) && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                            Overdue
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-gray-600">
                        {task.description}
                      </p>
                      <div className="mt-2 flex items-center space-x-4 text-xs text-gray-500">
                        <span>Case: {task.caseNumber}</span>
                        <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
                        <span>Assigned to: {task.assignee}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex-shrink-0">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      task.status === 'completed' ? 'bg-green-100 text-green-800' :
                      task.status === 'in-progress' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {task.status.replace('-', ' ')}
                    </span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {filteredTasks.length === 0 && (
          <div className="text-center py-12">
            <CheckCircleIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No tasks found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {filter === 'all' ? 'Your tasks and deadlines will appear here.' : `No ${filter.replace('-', ' ')} tasks.`}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default TasksPage
