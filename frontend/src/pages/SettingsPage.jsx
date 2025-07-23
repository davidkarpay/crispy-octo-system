import { useState } from 'react'
import { CogIcon, UserIcon, BellIcon, ShieldCheckIcon } from '@heroicons/react/24/outline'

function SettingsPage() {
  const [activeTab, setActiveTab] = useState('profile')

  const tabs = [
    { id: 'profile', name: 'Profile', icon: UserIcon },
    { id: 'notifications', name: 'Notifications', icon: BellIcon },
    { id: 'security', name: 'Security', icon: ShieldCheckIcon },
  ]

  const ProfileSettings = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg leading-6 font-medium text-gray-900">Profile Information</h3>
        <p className="mt-1 text-sm text-gray-500">
          Update your personal information and contact details.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700">First Name</label>
            <input type="text" className="form-input mt-1" defaultValue="John" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Last Name</label>
            <input type="text" className="form-input mt-1" defaultValue="Attorney" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Email Address</label>
          <input type="email" className="form-input mt-1" defaultValue="test.attorney@example.com" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700">Phone Number</label>
            <input type="tel" className="form-input mt-1" defaultValue="(555) 123-4567" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Bar Number</label>
            <input type="text" className="form-input mt-1" defaultValue="FL123456" />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Law Firm</label>
          <input type="text" className="form-input mt-1" defaultValue="Second Chair Legal Services" />
        </div>
      </div>

      <div className="flex justify-end">
        <button type="button" className="btn-primary">
          Save Changes
        </button>
      </div>
    </div>
  )

  const NotificationSettings = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg leading-6 font-medium text-gray-900">Notification Preferences</h3>
        <p className="mt-1 text-sm text-gray-500">
          Choose how you want to be notified about important events.
        </p>
      </div>

      <div className="space-y-4">
        {[
          { id: 'email-deadlines', label: 'Email notifications for upcoming deadlines', defaultChecked: true },
          { id: 'email-hearings', label: 'Email notifications for court hearings', defaultChecked: true },
          { id: 'email-tasks', label: 'Email notifications for new tasks', defaultChecked: false },
          { id: 'push-deadlines', label: 'Push notifications for urgent deadlines', defaultChecked: true },
          { id: 'push-hearings', label: 'Push notifications for court reminders', defaultChecked: true },
        ].map((notification) => (
          <div key={notification.id} className="flex items-center">
            <input
              id={notification.id}
              type="checkbox"
              defaultChecked={notification.defaultChecked}
              className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
            />
            <label htmlFor={notification.id} className="ml-3 block text-sm font-medium text-gray-700">
              {notification.label}
            </label>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button type="button" className="btn-primary">
          Save Preferences
        </button>
      </div>
    </div>
  )

  const SecuritySettings = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg leading-6 font-medium text-gray-900">Security Settings</h3>
        <p className="mt-1 text-sm text-gray-500">
          Manage your account security and password settings.
        </p>
      </div>

      <div className="space-y-6">
        <div>
          <h4 className="text-md font-medium text-gray-900">Change Password</h4>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Current Password</label>
              <input type="password" className="form-input mt-1" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">New Password</label>
              <input type="password" className="form-input mt-1" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Confirm New Password</label>
              <input type="password" className="form-input mt-1" />
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <h4 className="text-md font-medium text-gray-900">Two-Factor Authentication</h4>
          <p className="mt-1 text-sm text-gray-500">
            Add an extra layer of security to your account.
          </p>
          <div className="mt-4">
            <button type="button" className="btn-secondary">
              Enable Two-Factor Authentication
            </button>
          </div>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <h4 className="text-md font-medium text-gray-900">Session Management</h4>
          <p className="mt-1 text-sm text-gray-500">
            Manage your active sessions and sign out from other devices.
          </p>
          <div className="mt-4">
            <button type="button" className="btn-danger">
              Sign Out All Other Sessions
            </button>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button type="button" className="btn-primary">
          Update Security Settings
        </button>
      </div>
    </div>
  )

  const renderTabContent = () => {
    switch (activeTab) {
      case 'profile':
        return <ProfileSettings />
      case 'notifications':
        return <NotificationSettings />
      case 'security':
        return <SecuritySettings />
      default:
        return <ProfileSettings />
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center">
            <CogIcon className="h-8 w-8 mr-3 text-primary-600" />
            Settings
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage your account settings and preferences.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <div className="sm:hidden">
          <select
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value)}
            className="form-input"
          >
            {tabs.map((tab) => (
              <option key={tab.id} value={tab.id}>
                {tab.name}
              </option>
            ))}
          </select>
        </div>
        <div className="hidden sm:block">
          <nav className="flex space-x-8">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`${
                    activeTab === tab.id ? 'tab-active' : 'tab'
                  } flex items-center`}
                >
                  <Icon className="h-5 w-5 mr-2" />
                  {tab.name}
                </button>
              )
            })}
          </nav>
        </div>
      </div>

      <div className="mt-8 bg-white shadow sm:rounded-lg">
        <div className="px-4 py-6 sm:p-6">
          {renderTabContent()}
        </div>
      </div>
    </div>
  )
}

export default SettingsPage
