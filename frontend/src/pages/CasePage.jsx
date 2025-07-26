import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from 'react-query'
import { Tab } from '@headlessui/react'
import { 
  DocumentTextIcon, 
  ChatBubbleLeftIcon,
  ClockIcon,
  FolderIcon,
  MagnifyingGlassIcon,
  ListBulletIcon
} from '@heroicons/react/24/outline'
import { caseService } from '../services/api'
import CaseOverview from '../components/case/CaseOverview'
import CaseTasks from '../components/case/CaseTasks'
import CaseChat from '../components/case/CaseChat'
import CaseFiles from '../components/case/CaseFiles'
import CaseResearch from '../components/case/CaseResearch'
import CaseTimeline from '../components/case/CaseTimeline'

const tabs = [
  { name: 'Overview', icon: DocumentTextIcon, component: CaseOverview },
  { name: 'Tasks', icon: ListBulletIcon, component: CaseTasks },
  { name: 'Chat', icon: ChatBubbleLeftIcon, component: CaseChat },
  { name: 'Files', icon: FolderIcon, component: CaseFiles },
  { name: 'Research', icon: MagnifyingGlassIcon, component: CaseResearch },
  { name: 'Timeline', icon: ClockIcon, component: CaseTimeline },
]

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

export default function CasePage() {
  const { id } = useParams()
  const [selectedIndex, setSelectedIndex] = useState(0)

  const { data: caseData, isLoading, error } = useQuery(
    ['case', id],
    () => caseService.getById(id),
    {
      enabled: !!id,
      refetchOnWindowFocus: false
    }
  )

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">Error loading case: {error.message}</p>
      </div>
    )
  }

  const caseInfo = caseData?.data

  return (
    <div className="space-y-6">
      {/* Case Header */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:px-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Case #{caseInfo?.caseNumber}
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                {caseInfo?.client?.firstName} {caseInfo?.client?.lastName}
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                caseInfo?.status === 'active' 
                  ? 'bg-green-100 text-green-800'
                  : caseInfo?.status === 'closed'
                  ? 'bg-gray-100 text-gray-800'
                  : 'bg-yellow-100 text-yellow-800'
              }`}>
                {caseInfo?.status}
              </span>
              <button className="btn-primary">
                Edit Case
              </button>
            </div>
          </div>
          
          {/* Quick Info */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Charges</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {caseInfo?.charges?.join(', ') || 'No charges listed'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Court Division</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {caseInfo?.courtDivision || 'Not specified'}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Next Hearing</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {caseInfo?.hearings?.[0]?.scheduledDate 
                  ? new Date(caseInfo.hearings[0].scheduledDate).toLocaleDateString()
                  : 'No scheduled hearings'
                }
              </dd>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white shadow rounded-lg">
        <Tab.Group selectedIndex={selectedIndex} onChange={setSelectedIndex}>
          <Tab.List className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8 px-6" aria-label="Tabs">
              {tabs.map((tab, index) => (
                <Tab
                  key={tab.name}
                  className={({ selected }) =>
                    classNames(
                      selected
                        ? 'border-primary-500 text-primary-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300',
                      'whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center focus:outline-none'
                    )
                  }
                >
                  <tab.icon className="w-5 h-5 mr-2" />
                  {tab.name}
                </Tab>
              ))}
            </nav>
          </Tab.List>

          <Tab.Panels>
            {tabs.map((tab, index) => (
              <Tab.Panel key={tab.name} className="p-6">
                <tab.component caseId={id} caseData={caseInfo} />
              </Tab.Panel>
            ))}
          </Tab.Panels>
        </Tab.Group>
      </div>
    </div>
  )
}