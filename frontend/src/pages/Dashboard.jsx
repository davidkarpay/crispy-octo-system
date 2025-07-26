import { useQuery } from 'react-query'
import { Link } from 'react-router-dom'
import { 
  UserGroupIcon,
  CalendarIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  ClockIcon
} from '@heroicons/react/24/outline'
import { caseService, clientService, hearingService, alertService } from '../services/api'

export default function Dashboard() {
  const { data: casesData, isLoading: casesLoading } = useQuery('cases', caseService.getAll)
  const { data: clientsData, isLoading: clientsLoading } = useQuery('clients', clientService.getAll)
  const { data: hearingsData, isLoading: hearingsLoading } = useQuery(
    'upcomingHearings',
    () => hearingService.getAll({ 
      startDate: new Date().toISOString().split('T')[0],
      limit: 5 
    })
  )
  const { data: alertsData, isLoading: alertsLoading } = useQuery('alertStats', alertService.getStats)

  const cases = casesData?.data || []
  const clients = clientsData?.data || []
  const upcomingHearings = hearingsData?.data || []
  const alertStats = alertsData?.data || {}

  const stats = [
    {
      name: 'Active Cases',
      value: cases.filter(c => c.status === 'active').length,
      total: cases.length,
      icon: DocumentTextIcon,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
      href: '/cases'
    },
    {
      name: 'Total Clients',
      value: clients.length,
      total: clients.length,
      icon: UserGroupIcon,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
      href: '/clients'
    },
    {
      name: 'Upcoming Hearings',
      value: upcomingHearings.length,
      total: upcomingHearings.length,
      icon: CalendarIcon,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
      href: '/hearings'
    },
    {
      name: 'Unread Alerts',
      value: alertStats.unread || 0,
      total: alertStats.total || 0,
      icon: ExclamationTriangleIcon,
      color: 'text-red-600',
      bgColor: 'bg-red-100',
      href: '/alerts'
    }
  ]

  const recentCases = cases
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    .slice(0, 5)

  const urgentTasks = [
    { id: 1, case: 'State v. Johnson', task: 'File motion to suppress', due: '2024-01-15', priority: 'high' },
    { id: 2, case: 'State v. Williams', task: 'Prepare for trial', due: '2024-01-18', priority: 'high' },
    { id: 3, case: 'State v. Brown', task: 'Client interview', due: '2024-01-20', priority: 'medium' }
  ]

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-2 text-gray-600">
          Overview of your caseload and recent activity
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.name}
            to={stat.href}
            className="relative overflow-hidden rounded-lg bg-white px-4 py-5 shadow hover:shadow-md transition-shadow"
          >
            <div className="flex items-center">
              <div className={`rounded-md p-3 ${stat.bgColor}`}>
                <stat.icon className={`h-6 w-6 ${stat.color}`} />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="truncate text-sm font-medium text-gray-500">
                    {stat.name}
                  </dt>
                  <dd className="text-3xl font-semibold text-gray-900">
                    {stat.value}
                  </dd>
                </dl>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Recent Cases */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
            <h3 className="text-lg leading-6 font-medium text-gray-900">
              Recent Cases
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-gray-500">
              Recently updated cases in your caseload
            </p>
          </div>
          <div className="px-4 py-5 sm:p-6">
            {casesLoading ? (
              <div className="animate-pulse space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-4 bg-gray-200 rounded"></div>
                ))}
              </div>
            ) : recentCases.length > 0 ? (
              <div className="space-y-4">
                {recentCases.map((case_) => (
                  <div key={case_.id} className="flex items-center justify-between">
                    <div>
                      <Link
                        to={`/cases/${case_.id}`}
                        className="text-sm font-medium text-primary-600 hover:text-primary-900"
                      >
                        Case #{case_.caseNumber}
                      </Link>
                      <p className="text-sm text-gray-500">
                        {case_.client?.firstName} {case_.client?.lastName}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-900">
                        {case_.charges?.[0] || 'No charges'}
                      </p>
                      <p className="text-xs text-gray-500">
                        Updated {new Date(case_.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">No cases found</p>
            )}
            <div className="mt-6">
              <Link
                to="/cases"
                className="w-full flex justify-center items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                View all cases
              </Link>
            </div>
          </div>
        </div>

        {/* Upcoming Hearings */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
            <h3 className="text-lg leading-6 font-medium text-gray-900">
              Upcoming Hearings
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-gray-500">
              Court dates scheduled for the next 30 days
            </p>
          </div>
          <div className="px-4 py-5 sm:p-6">
            {hearingsLoading ? (
              <div className="animate-pulse space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-4 bg-gray-200 rounded"></div>
                ))}
              </div>
            ) : upcomingHearings.length > 0 ? (
              <div className="space-y-4">
                {upcomingHearings.map((hearing) => (
                  <div key={hearing.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {hearing.hearingType}
                      </p>
                      <p className="text-sm text-gray-500">
                        Case #{hearing.case?.caseNumber}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-900 flex items-center">
                        <ClockIcon className="h-4 w-4 mr-1" />
                        {new Date(hearing.scheduledDate).toLocaleDateString()}
                      </p>
                      <p className="text-xs text-gray-500">
                        {hearing.courtroom || 'TBD'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">No upcoming hearings</p>
            )}
            <div className="mt-6">
              <Link
                to="/hearings"
                className="w-full flex justify-center items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                View all hearings
              </Link>
            </div>
          </div>
        </div>

        {/* Urgent Tasks */}
        <div className="bg-white shadow rounded-lg lg:col-span-2">
          <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
            <h3 className="text-lg leading-6 font-medium text-gray-900">
              Urgent Tasks
            </h3>
            <p className="mt-1 max-w-2xl text-sm text-gray-500">
              High-priority items requiring immediate attention
            </p>
          </div>
          <div className="px-4 py-5 sm:p-6">
            <div className="space-y-4">
              {urgentTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
                >
                  <div className="flex items-center space-x-4">
                    <div className={`w-3 h-3 rounded-full ${
                      task.priority === 'high' ? 'bg-red-400' : 'bg-yellow-400'
                    }`} />
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {task.task}
                      </p>
                      <p className="text-sm text-gray-500">{task.case}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      Due {new Date(task.due).toLocaleDateString()}
                    </p>
                    <p className={`text-xs font-medium ${
                      task.priority === 'high' ? 'text-red-600' : 'text-yellow-600'
                    }`}>
                      {task.priority.toUpperCase()} PRIORITY
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <Link
                to="/tasks"
                className="w-full flex justify-center items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                View all tasks
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}