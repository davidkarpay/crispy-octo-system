#!/bin/bash

# API Testing Script for Second Chair
# Tests all major API endpoints

API_URL="http://localhost:3001/api"
TOKEN=""

echo "🔐 Testing Authentication Endpoints..."

# Test Login
echo "Testing login..."
LOGIN_RESPONSE=$(curl -s -X POST "$API_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"dkarpay@pd15.org","password":"testpassword123"}')

TOKEN=$(echo $LOGIN_RESPONSE | grep -o '"token":"[^"]*' | sed 's/"token":"//')

if [ -n "$TOKEN" ]; then
  echo "✅ Login successful - Token received"
else
  echo "❌ Login failed"
  echo "Response: $LOGIN_RESPONSE"
fi

# Test Protected Route
echo "Testing protected route..."
PROTECTED_RESPONSE=$(curl -s -X GET "$API_URL/auth/test" \
  -H "Authorization: Bearer $TOKEN")

if [[ $PROTECTED_RESPONSE == *"userId"* ]]; then
  echo "✅ Protected route accessible"
else
  echo "❌ Protected route failed"
  echo "Response: $PROTECTED_RESPONSE"
fi

echo -e "\n📊 Testing Dashboard Data..."

# Test Dashboard Stats
echo "Testing dashboard stats..."
STATS_RESPONSE=$(curl -s -X GET "$API_URL/dashboard/stats" \
  -H "Authorization: Bearer $TOKEN")

echo "Dashboard stats response: $STATS_RESPONSE"

echo -e "\n👥 Testing Client Management..."

# Create Client
echo "Creating test client..."
CLIENT_RESPONSE=$(curl -s -X POST "$API_URL/clients" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Test",
    "lastName": "Client",
    "email": "test.client@example.com",
    "phone": "555-0123",
    "address": "123 Test St",
    "dateOfBirth": "1990-01-01"
  }')

CLIENT_ID=$(echo $CLIENT_RESPONSE | grep -o '"id":[0-9]*' | sed 's/"id"://')

if [ -n "$CLIENT_ID" ]; then
  echo "✅ Client created with ID: $CLIENT_ID"
else
  echo "❌ Client creation failed"
  echo "Response: $CLIENT_RESPONSE"
fi

# Get All Clients
echo "Getting all clients..."
CLIENTS_RESPONSE=$(curl -s -X GET "$API_URL/clients" \
  -H "Authorization: Bearer $TOKEN")

if [[ $CLIENTS_RESPONSE == *"["* ]]; then
  echo "✅ Retrieved clients list"
else
  echo "❌ Failed to get clients"
  echo "Response: $CLIENTS_RESPONSE"
fi

echo -e "\n📁 Testing Case Management..."

# Create Case
echo "Creating test case..."
CASE_RESPONSE=$(curl -s -X POST "$API_URL/cases" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"caseNumber\": \"TEST-$(date +%s)\",
    \"title\": \"State v. Test Client\",
    \"clientId\": $CLIENT_ID,
    \"type\": \"criminal\",
    \"status\": \"active\",
    \"court\": \"District Court\",
    \"judge\": \"Hon. Test Judge\",
    \"prosecutor\": \"Test Prosecutor\",
    \"dateOpened\": \"$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)\"
  }")

CASE_ID=$(echo $CASE_RESPONSE | grep -o '"id":[0-9]*' | sed 's/"id"://')

if [ -n "$CASE_ID" ]; then
  echo "✅ Case created with ID: $CASE_ID"
else
  echo "❌ Case creation failed"
  echo "Response: $CASE_RESPONSE"
fi

echo -e "\n📅 Testing Hearing Management..."

# Create Hearing
echo "Creating test hearing..."
HEARING_DATE=$(date -v +7d -u +%Y-%m-%dT%H:%M:%S.%3NZ 2>/dev/null || date -d "+7 days" -u +%Y-%m-%dT%H:%M:%S.%3NZ)
HEARING_RESPONSE=$(curl -s -X POST "$API_URL/hearings" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"caseId\": $CASE_ID,
    \"type\": \"pretrial\",
    \"date\": \"$HEARING_DATE\",
    \"time\": \"10:00\",
    \"location\": \"Courtroom 3A\",
    \"notes\": \"Motion to suppress hearing\"
  }")

if [[ $HEARING_RESPONSE == *"id"* ]]; then
  echo "✅ Hearing created successfully"
else
  echo "❌ Hearing creation failed"
  echo "Response: $HEARING_RESPONSE"
fi

echo -e "\n✅ Testing Tasks Management..."

# Create Task
echo "Creating test task..."
TASK_DUE_DATE=$(date -v +3d -u +%Y-%m-%dT%H:%M:%S.%3NZ 2>/dev/null || date -d "+3 days" -u +%Y-%m-%dT%H:%M:%S.%3NZ)
TASK_RESPONSE=$(curl -s -X POST "$API_URL/tasks" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"caseId\": $CASE_ID,
    \"title\": \"Test Task\",
    \"description\": \"This is a test task\",
    \"dueDate\": \"$TASK_DUE_DATE\",
    \"priority\": \"high\",
    \"status\": \"pending\"
  }")

if [[ $TASK_RESPONSE == *"id"* ]]; then
  echo "✅ Task created successfully"
else
  echo "❌ Task creation failed"
  echo "Response: $TASK_RESPONSE"
fi

echo -e "\n✨ API Testing Complete!"