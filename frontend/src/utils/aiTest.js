// Simple AI backend connectivity test
import aiService from '../services/aiService'

export const testAIConnectivity = async () => {
  const results = {
    health: false,
    qa: false,
    legalResearch: false,
    errors: []
  }

  try {
    // Test health endpoint
    console.log('Testing AI backend health...')
    results.health = await aiService.checkHealth()
    console.log('Health check:', results.health)

    if (results.health) {
      // Test QA endpoint
      try {
        console.log('Testing QA endpoint...')
        const qaResponse = await aiService.sendMessage(
          'What is a motion to suppress?',
          'Test context for legal question',
          'test-case-id'
        )
        results.qa = qaResponse.answer && qaResponse.answer !== 'I apologize, but I encountered an error connecting to the AI service. Please ensure the AI backend is running.'
        console.log('QA test result:', results.qa)
        console.log('QA response:', qaResponse)
      } catch (error) {
        results.errors.push(`QA test failed: ${error.message}`)
        console.error('QA test error:', error)
      }

      // Test legal research endpoint
      try {
        console.log('Testing legal research endpoint...')
        const researchResponse = await aiService.performLegalResearch(
          'Florida DUI statute',
          'FL',
          'statutes'
        )
        results.legalResearch = researchResponse && !researchResponse.error
        console.log('Legal research test result:', results.legalResearch)
        console.log('Research response:', researchResponse)
      } catch (error) {
        results.errors.push(`Legal research test failed: ${error.message}`)
        console.error('Legal research test error:', error)
      }
    } else {
      results.errors.push('AI backend health check failed - service may be offline')
    }

  } catch (error) {
    results.errors.push(`General connectivity error: ${error.message}`)
    console.error('AI connectivity test error:', error)
  }

  return results
}

export const printAIStatus = async () => {
  console.log('=== AI Backend Connectivity Test ===')
  const results = await testAIConnectivity()
  
  console.log('\n--- Results ---')
  console.log(`Health Check: ${results.health ? '✅ PASS' : '❌ FAIL'}`)
  console.log(`QA Endpoint: ${results.qa ? '✅ PASS' : '❌ FAIL'}`)
  console.log(`Legal Research: ${results.legalResearch ? '✅ PASS' : '❌ FAIL'}`)
  
  if (results.errors.length > 0) {
    console.log('\n--- Errors ---')
    results.errors.forEach((error, index) => {
      console.log(`${index + 1}. ${error}`)
    })
  }
  
  const overallStatus = results.health && results.qa && results.legalResearch
  console.log(`\n--- Overall Status ---`)
  console.log(`AI Backend: ${overallStatus ? '🟢 FULLY OPERATIONAL' : '🟡 DEGRADED/OFFLINE'}`)
  
  if (!overallStatus) {
    console.log('\n--- Troubleshooting ---')
    console.log('1. Ensure AI backend is running: cd ai-backend && python src/app.py')
    console.log('2. Check if dependencies are installed: pip install -r requirements.txt')
    console.log('3. Verify .env configuration in ai-backend directory')
    console.log('4. Check if ChromaDB and Ollama services are running')
  }
  
  return results
}