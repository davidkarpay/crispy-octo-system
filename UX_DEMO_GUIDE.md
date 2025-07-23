# Second Chair - UX Demo & Testing Guide

## 🎯 Overview

This guide provides a structured walkthrough to demonstrate and test the user experience of the Second Chair case management system from a public defender's perspective.

## 🚀 Quick Demo Setup

### 1. Start the Application
```bash
# Option 1: Use the startup script
./start-app.sh

# Option 2: Manual start (if script doesn't work)
# Terminal 1 - Database
docker run -d --name secondchair-postgres \
  -e POSTGRES_DB=secondchair \
  -e POSTGRES_USER=secondchair \
  -e POSTGRES_PASSWORD=secondchair123 \
  -p 5432:5432 postgres:15

# Terminal 2 - Backend
cd backend
DATABASE_URL=postgresql://secondchair:secondchair123@localhost:5432/secondchair \
JWT_SECRET=second-chair-jwt-secret \
npm start

# Terminal 3 - Frontend
cd frontend
npm run dev
```

### 2. Access the Application
- Open your browser to: **http://localhost:3000**
- Backend API docs: **http://localhost:3001/api-docs** (if available)

## 📋 Demo Scenarios

### Scenario 1: First-Time Attorney Login
**Purpose**: Test authentication and onboarding experience

1. **Navigate to Login Page**
   - Open http://localhost:3000
   - Should see professional legal-themed login screen
   - Check for "Second Chair" branding

2. **Test Invalid Login**
   - Email: `wrong@email.com`
   - Password: `wrongpassword`
   - ✓ Should see error message
   - ✓ Form should not clear completely

3. **Successful Login**
   - Email: `test.attorney@example.com`
   - Password: `TestPassword123!`
   - ✓ Should redirect to dashboard
   - ✓ Should see welcome message

### Scenario 2: Dashboard Overview
**Purpose**: Test information architecture and data visualization

1. **Check Dashboard Widgets**
   - ✓ Active Cases count
   - ✓ Total Clients count
   - ✓ Upcoming Hearings count
   - ✓ Unread Alerts count

2. **Test Quick Actions**
   - ✓ "New Case" button visible
   - ✓ "New Client" button accessible
   - ✓ Search bar functional

3. **Review Recent Activity**
   - ✓ Recent cases list
   - ✓ Upcoming hearings timeline
   - ✓ Latest alerts/notifications

### Scenario 3: Create New Client
**Purpose**: Test data entry workflow

1. **Navigate to Clients**
   - Click "Clients" in navigation
   - Click "New Client" button

2. **Fill Client Form**
   ```
   First Name: Maria
   Last Name: Rodriguez
   Date of Birth: 01/15/1985
   Phone: (555) 123-4567
   Email: maria.rodriguez@email.com
   Address: 123 Main St, Tampa, FL 33601
   ```

3. **Test Validation**
   - Try submitting with missing required fields
   - Test invalid email format
   - Test invalid phone format

4. **Save Client**
   - ✓ Should see success message
   - ✓ Should redirect to client profile
   - ✓ Data should persist

### Scenario 4: Create New Case
**Purpose**: Test complex form workflow

1. **Start New Case**
   - Click "Cases" → "New Case"
   
2. **Fill Case Information**
   ```
   Case Number: CF-2024-00123
   Client: Maria Rodriguez (select from dropdown)
   Charges: Petit Theft
   Court Division: Criminal Division B
   Judge: Hon. Sarah Johnson
   Next Hearing: [Select date 2 weeks from today]
   Status: Active
   ```

3. **Add Case Notes**
   - Test rich text editor (if available)
   - Add initial case strategy notes

4. **Save and Verify**
   - ✓ Case appears in case list
   - ✓ Client profile shows new case
   - ✓ Dashboard stats update

### Scenario 5: Document Management
**Purpose**: Test file handling for legal documents

1. **Navigate to Case Files**
   - Open the case created above
   - Click "Files" or "Documents" tab

2. **Upload Test Documents**
   - Upload a PDF (police report)
   - Upload an image (evidence photo)
   - Upload a text file (witness statement)

3. **Test File Operations**
   - ✓ Preview functionality
   - ✓ Download original
   - ✓ Add description/tags
   - ✓ Security warnings for sensitive docs

### Scenario 6: Schedule Court Hearing
**Purpose**: Test calendar integration

1. **Add New Hearing**
   - From case page, click "Schedule Hearing"
   
2. **Fill Hearing Details**
   ```
   Type: Arraignment
   Date: [Next Monday]
   Time: 9:00 AM
   Courtroom: 3-A
   Judge: Hon. Sarah Johnson
   Duration: 30 minutes
   ```

3. **Set Reminders**
   - ✓ Email reminder 1 day before
   - ✓ SMS reminder 2 hours before (if available)

4. **Check Calendar View**
   - Navigate to calendar/hearings view
   - ✓ Hearing appears correctly
   - ✓ Can drag to reschedule (if supported)

### Scenario 7: Search and Filter
**Purpose**: Test information retrieval

1. **Global Search**
   - Search for "Rodriguez"
   - ✓ Should find client
   - ✓ Should find related case

2. **Advanced Filters**
   - Filter cases by:
     - Status: Active
     - Date range: Last 30 days
     - Judge: Hon. Sarah Johnson

3. **Save Search**
   - ✓ Can save filter combination
   - ✓ Can quickly re-apply saved search

### Scenario 8: Mobile Responsiveness
**Purpose**: Test responsive design

1. **Resize Browser Window**
   - Test at these breakpoints:
     - Desktop: 1920x1080
     - Tablet: 768x1024
     - Mobile: 375x667

2. **Check Key Features**
   - ✓ Navigation becomes hamburger menu
   - ✓ Tables become cards on mobile
   - ✓ Forms remain usable
   - ✓ Buttons are touch-friendly

### Scenario 9: Accessibility Testing
**Purpose**: Ensure ADA compliance

1. **Keyboard Navigation**
   - Tab through entire page
   - ✓ All interactive elements reachable
   - ✓ Focus indicators visible
   - ✓ Can submit forms with Enter key

2. **Screen Reader Test**
   - Use browser's built-in reader
   - ✓ All images have alt text
   - ✓ Form labels properly associated
   - ✓ Headings properly structured

3. **Color Contrast**
   - ✓ Text readable on all backgrounds
   - ✓ Error states not only color-based
   - ✓ Success messages clear

### Scenario 10: Error Handling
**Purpose**: Test system resilience

1. **Network Disconnection**
   - Disconnect internet/stop backend
   - Try to save a case
   - ✓ Clear error message appears
   - ✓ Data not lost when connection returns

2. **Session Timeout**
   - Wait for session to expire
   - Try to perform action
   - ✓ Redirects to login
   - ✓ Shows session expired message

## 📊 UX Testing Checklist

### Visual Design
- [ ] Professional appearance appropriate for legal work
- [ ] Consistent color scheme throughout
- [ ] Clear typography and hierarchy
- [ ] Appropriate use of whitespace
- [ ] Icons are intuitive

### Navigation
- [ ] Clear primary navigation
- [ ] Breadcrumbs on deep pages
- [ ] Back buttons where appropriate
- [ ] Search easily accessible
- [ ] User profile/logout visible

### Forms & Input
- [ ] Clear field labels
- [ ] Helpful placeholder text
- [ ] Inline validation messages
- [ ] Required fields marked
- [ ] Logical tab order
- [ ] Auto-save for long forms

### Feedback & Messaging
- [ ] Success messages clear and positive
- [ ] Error messages helpful (not technical)
- [ ] Loading states for async operations
- [ ] Confirmation dialogs for destructive actions
- [ ] Progress indicators for multi-step processes

### Performance
- [ ] Pages load in <3 seconds
- [ ] Search results appear quickly
- [ ] No lag when typing
- [ ] Smooth scrolling
- [ ] Responsive to clicks

### Legal-Specific Features
- [ ] Attorney-client privilege warnings
- [ ] Secure document handling
- [ ] Audit trail visible
- [ ] Deadline calculations accurate
- [ ] Court form integration

## 🎬 Demo Recording Tips

### Screen Recording Setup
```bash
# macOS - Use built-in screen recording
# Press Cmd+Shift+5

# Or use OBS Studio for more control
# https://obsproject.com/
```

### Demo Script
1. **Introduction** (30 seconds)
   - "This is Second Chair, a case management system for public defenders"
   - Show login screen

2. **Authentication** (1 minute)
   - Demonstrate secure login
   - Show role-based access

3. **Dashboard Tour** (2 minutes)
   - Highlight key metrics
   - Show recent activity
   - Demonstrate responsive design

4. **Client Management** (3 minutes)
   - Create new client
   - Search existing clients
   - View client history

5. **Case Workflow** (5 minutes)
   - Create new case
   - Upload documents
   - Schedule hearing
   - Add case notes

6. **Advanced Features** (3 minutes)
   - AI legal research (if available)
   - Deadline tracking
   - Report generation

7. **Conclusion** (1 minute)
   - Summarize key benefits
   - Mention security features

## 🐛 Bug Reporting Template

If you find issues during testing, document them:

```markdown
### Bug Report

**Summary**: [Brief description]

**Steps to Reproduce**:
1. [Step 1]
2. [Step 2]
3. [Step 3]

**Expected Result**: [What should happen]

**Actual Result**: [What actually happened]

**Screenshots**: [Attach if applicable]

**Environment**:
- Browser: [Chrome/Firefox/Safari]
- OS: [Windows/Mac/Linux]
- Screen Size: [Desktop/Tablet/Mobile]

**Severity**: [Critical/High/Medium/Low]
```

## 📈 Performance Testing

### Quick Performance Check
1. Open Browser Developer Tools (F12)
2. Go to Network tab
3. Refresh page
4. Check:
   - Page load time
   - Number of requests
   - Total size transferred

### Lighthouse Audit
1. Open Chrome DevTools
2. Go to Lighthouse tab
3. Run audit for:
   - Performance
   - Accessibility
   - Best Practices
   - SEO

Target Scores:
- Performance: >90
- Accessibility: >95
- Best Practices: >90

## 🎯 Success Criteria

The UX demo is successful if:

1. **Efficiency**: Attorney can create a new case in <5 minutes
2. **Clarity**: No confusion about where features are located
3. **Reliability**: No crashes or data loss during demo
4. **Professional**: Looks and feels like legal software
5. **Responsive**: Works well on different devices
6. **Accessible**: Usable with keyboard only
7. **Secure**: Clear indication of security features

## 💡 Tips for Effective Demo

1. **Prepare Test Data**: Have realistic client names and case details ready
2. **Clear Browser Cache**: Start with fresh session
3. **Close Other Apps**: Minimize system load
4. **Use Incognito Mode**: Avoid browser extension conflicts
5. **Have Backup Plan**: Know manual workarounds if features fail

## 📞 Support

If you encounter issues during the demo:

1. Check browser console for errors (F12 → Console)
2. Verify all services are running:
   ```bash
   docker ps  # Should show postgres
   ps aux | grep node  # Should show backend
   ```
3. Check logs:
   ```bash
   tail -f backend/logs/error.log
   docker logs secondchair-postgres
   ```

## 🎉 Demo Complete!

After completing the demo scenarios:
- Document any issues found
- Note UX improvements needed
- Gather feedback from test users
- Create action items for development team

Remember: The goal is to ensure Second Chair provides an intuitive, efficient experience for public defenders managing their caseloads!