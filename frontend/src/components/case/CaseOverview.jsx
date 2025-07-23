import { useState } from 'react'
import { 
  UserIcon, 
  CalendarDaysIcon, 
  DocumentTextIcon,
  MapPinIcon,
  PhoneIcon,
  EnvelopeIcon
} from '@heroicons/react/24/outline'

function CaseOverview({ caseData }) {
  // Mock data if none provided
  const defaultCaseData = {
    id: 'CR-2024-001',
    title: 'State of Florida vs. John Smith',
    status: 'Active',
    priority: 'High',
    client: {
      name: 'John Smith',
      email: 'john.smith@email.com',
      phone: '(555) 123-4567',
      address: '123 Main St, Tampa, FL 33601'
    },
    charges: [
      'Driving Under the Influence',
      'Reckless Driving'
    ],
    keyDates: {
      filed: '2024-06-15',
      arraignment: '2024-07-01',
      nextHearing: '2024-07-25'
    },
    assignedJudge: 'Hon. Patricia Williams',
    courtroom: 'Courtroom 3A',
    prosecutor: 'ADA Michael Rodriguez'
  }

  const data = caseData || defaultCaseData

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'bg-green-100 text-green-800'
      case 'pending':
        return 'bg-yellow-100 text-yellow-800'
      case 'closed':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-blue-100 text-blue-800'
    }
  }

  const getPriorityColor = (priority) => {
    switch (priority?.toLowerCase()) {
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

  return (
    <div className="space-y-6">
      {/* Case Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">{data.title}</h2>
            <p className="text-sm text-gray-500">Case Number: {data.id}</p>
          </div>
          <div className="flex space-x-2">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(data.status)}`}>
              {data.status}
            </span>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPriorityColor(data.priority)}`}>
              {data.priority} Priority
            </span>
          </div>
        </div>

        {/* Charges */}
        <div className="mb-4">
          <h3 className="text-sm font-medium text-gray-900 mb-2">Charges</h3>
          <div className="flex flex-wrap gap-2">
            {data.charges.map((charge, index) => (
              <span
                key={index}
                className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800"
              >
                {charge}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Client Information */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium flex items-center text-gray-900 mb-4">
            <UserIcon className="h-5 w-5 mr-2 text-primary-600" />
            Client Information
          </h3>
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium text-gray-900">{data.client.name}</p>
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <EnvelopeIcon className="h-4 w-4 mr-2" />
              <a href={`mailto:${data.client.email}`} className="hover:text-primary-600">
                {data.client.email}
              </a>
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <PhoneIcon className="h-4 w-4 mr-2" />
              <a href={`tel:${data.client.phone}`} className="hover:text-primary-600">
                {data.client.phone}
              </a>
            </div>
            <div className="flex items-start text-sm text-gray-600">
              <MapPinIcon className="h-4 w-4 mr-2 mt-0.5" />
              <span>{data.client.address}</span>
            </div>
          </div>
        </div>

        {/* Key Dates */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium flex items-center text-gray-900 mb-4">
            <CalendarDaysIcon className="h-5 w-5 mr-2 text-primary-600" />
            Key Dates
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm font-medium text-gray-500">Filed:</span>
              <span className="text-sm text-gray-900">
                {new Date(data.keyDates.filed).toLocaleDateString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm font-medium text-gray-500">Arraignment:</span>
              <span className="text-sm text-gray-900">
                {new Date(data.keyDates.arraignment).toLocaleDateString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm font-medium text-gray-500">Next Hearing:</span>
              <span className="text-sm font-semibold text-primary-600">
                {new Date(data.keyDates.nextHearing).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        {/* Court Information */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium flex items-center text-gray-900 mb-4">
            <DocumentTextIcon className="h-5 w-5 mr-2 text-primary-600" />
            Court Information
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm font-medium text-gray-500">Judge:</span>
              <span className="text-sm text-gray-900">{data.assignedJudge}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm font-medium text-gray-500">Courtroom:</span>
              <span className="text-sm text-gray-900">{data.courtroom}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm font-medium text-gray-500">Prosecutor:</span>
              <span className="text-sm text-gray-900">{data.prosecutor}</span>
            </div>
          </div>
        </div>

        {/* Case Summary */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Case Summary</h3>
          <div className="text-sm text-gray-600 space-y-2">
            <p>
              Mr. Smith was arrested on June 15, 2024, following a traffic stop in downtown Tampa. 
              The client was charged with DUI and reckless driving after failing field sobriety tests.
            </p>
            <p>
              Key issues include the validity of the traffic stop and the reliability of the 
              breathalyzer results. We are pursuing a motion to suppress evidence based on 
              Fourth Amendment violations.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CaseOverview
