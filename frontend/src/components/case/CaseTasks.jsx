import { useState } from 'react'
import { CheckCircleIcon, ClockIcon, PlusIcon } from '@heroicons/react/24/outline'

function CaseTasks({ caseId }) {
  const [tasks, setTasks] = useState([
    {
      id: 1,
      title: 'Prepare motion to suppress evidence',
      description: 'Draft motion regarding unlawful search and seizure',
      status: 'pending',
      priority: 'high',
      dueDate: '2024-07-25',
      assignee: 'You',
      completed: false
    },
    {
      id: 2,
      title: 'Interview client about timeline',
      description: 'Gather detailed account of events leading to arrest',
      status: 'completed',
      priority: 'medium',
      dueDate: '2024-07-20',
      assignee: 'You',
      completed: true
    },
    {
      id: 3,
      title: 'Review police reports',
      description: 'Analyze arrest report and officer statements',
      status: 'in-progress',
      priority: 'high',
      dueDate: '2024-07-23',
      assignee: 'You',
      completed: false
    }
  ])

  const [showAddTask, setShowAddTask] = useState(false)
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
    assignee: 'You'
  })

  const handleToggleTask = (taskId) => {
    setTasks(tasks.map(task => 
      task.id === taskId 
        ? { ...task, completed: !task.completed, status: task.completed ? 'pending' : 'completed' }
        : task
    ))
  }

  const handleAddTask = (e) => {
    e.preventDefault()
    if (!newTask.title.trim()) return

    const task = {
      id: tasks.length + 1,
      ...newTask,
      status: 'pending',
      completed: false
    }

    setTasks([...tasks, task])
    setNewTask({
      title: '',
      description: '',
      priority: 'medium',
      dueDate: '',
      assignee: 'You'
    })
    setShowAddTask(false)
  }

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800'
      case 'medium':
        return 'bg-yellow-100 text-yellow-800'
      case 'low':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-blue-100 text-blue-800'
    }
  }

  const isOverdue = (dueDate, completed) => {
    return !completed && new Date(dueDate) < new Date()
  }

  const completedTasks = tasks.filter(task => task.completed).length
  const totalTasks = tasks.length
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  return (
    <div className="space-y-6">
      {/* Task Summary */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900">Task Progress</h3>
          <span className="text-sm text-gray-500">
            {completedTasks} of {totalTasks} completed ({completionRate}%)
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-primary-600 h-2 rounded-full transition-all duration-300" 
            style={{ width: `${completionRate}%` }}
          ></div>
        </div>
      </div>

      {/* Add Task Button */}
      {!showAddTask && (
        <div className="flex justify-end">
          <button
            onClick={() => setShowAddTask(true)}
            className="btn-primary flex items-center"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Add Task
          </button>
        </div>
      )}

      {/* Add Task Form */}
      {showAddTask && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Add New Task</h3>
          <form onSubmit={handleAddTask} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Title</label>
              <input
                type="text"
                className="form-input mt-1"
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                placeholder="Enter task title"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Description</label>
              <textarea
                className="form-input mt-1"
                rows={3}
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                placeholder="Enter task description"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Priority</label>
                <select
                  className="form-input mt-1"
                  value={newTask.priority}
                  onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Due Date</label>
                <input
                  type="date"
                  className="form-input mt-1"
                  value={newTask.dueDate}
                  onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Assignee</label>
                <select
                  className="form-input mt-1"
                  value={newTask.assignee}
                  onChange={(e) => setNewTask({ ...newTask, assignee: e.target.value })}
                >
                  <option value="You">You</option>
                  <option value="Associate">Associate</option>
                  <option value="Paralegal">Paralegal</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowAddTask(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Add Task
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tasks List */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Tasks</h3>
        </div>
        <ul className="divide-y divide-gray-200">
          {tasks.map((task) => (
            <li key={task.id} className="px-6 py-4">
              <div className="flex items-start space-x-3">
                <button
                  onClick={() => handleToggleTask(task.id)}
                  className="flex-shrink-0 mt-1"
                >
                  {task.completed ? (
                    <CheckCircleIcon className="h-5 w-5 text-green-500" />
                  ) : (
                    <div className="h-5 w-5 border-2 border-gray-300 rounded-full hover:border-primary-500" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <p className={`text-sm font-medium ${task.completed ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                      {task.title}
                    </p>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                    {isOverdue(task.dueDate, task.completed) && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                        Overdue
                      </span>
                    )}
                  </div>
                  <p className={`mt-1 text-sm ${task.completed ? 'text-gray-400' : 'text-gray-600'}`}>
                    {task.description}
                  </p>
                  <div className="mt-2 flex items-center space-x-4 text-xs text-gray-500">
                    <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
                    <span>Assigned to: {task.assignee}</span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {tasks.length === 0 && (
          <div className="text-center py-12">
            <ClockIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No tasks yet</h3>
            <p className="mt-1 text-sm text-gray-500">
              Get started by adding your first task for this case.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default CaseTasks
