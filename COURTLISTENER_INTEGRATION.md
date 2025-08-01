# CourtListener Integration

A comprehensive integration with the CourtListener API for accessing legal cases, opinions, and court documents.

## Overview

The CourtListener integration provides access to:
- **Opinions**: Published and unpublished court decisions
- **Dockets**: Case information and filings
- **Audio**: Oral argument recordings
- **Court Data**: Court information and judges

## Features

### 🔍 Search Capabilities
- **Comprehensive Search**: Search across opinions, dockets, and audio
- **Advanced Filtering**: Filter by court, date range, judge, precedential status
- **Real-time Results**: Get up-to-date legal information

### 📊 Data Integration
- **Import to Local Database**: Save CourtListener cases to your local system
- **AI Analysis Ready**: Export cases in AI-friendly format
- **Citation Management**: Automatic citation formatting

### 🔐 Authentication
- **Token-based Access**: Use your CourtListener API token for full access
- **Rate Limiting**: Built-in rate limiting to respect API limits
- **Fallback Support**: Limited functionality without authentication

## Setup

### 1. Get CourtListener API Token

1. Visit [CourtListener.com](https://www.courtlistener.com/)
2. Create an account or log in
3. Go to your profile settings
4. Generate an API token
5. Copy the token for configuration

### 2. Configure Environment Variables

Add your CourtListener API token to the backend environment:

```bash
# In backend/.env
COURTLISTENER_API_TOKEN=your-api-token-here
```

### 3. Restart Backend Service

```bash
cd backend
npm restart
```

## Usage

### Access the Interface

Navigate to **CourtListener** in the main application menu.

### Search for Cases

1. **Enter Search Terms**: Use keywords, case names, or legal concepts
2. **Apply Filters**: Narrow results by court, date range, or case type
3. **Select Data Types**: Choose to include opinions, dockets, and/or audio
4. **Execute Search**: Click "Search" to get results

### Import Cases

1. **Find Relevant Case**: Use search to locate the case
2. **View Details**: Click the details icon to review case information
3. **Import to Database**: Click the import button to save locally
4. **Link to Client**: Optionally associate with existing clients

### Work with Results

- **View Full Details**: Click any result to see complete case information
- **Download Documents**: Access original court documents
- **Export for AI**: Prepare cases for AI analysis
- **Save to Research**: Add to your legal research database

## API Endpoints

### Backend Routes

All routes are prefixed with `/api/courtlistener`:

#### Status and Configuration
- `GET /status` - Check API authentication status
- `GET /courts` - Get list of available courts
- `GET /judges?court=<court_id>` - Get judges for a court

#### Search Operations
- `GET /opinions/search` - Search court opinions
- `GET /dockets/search` - Search case dockets
- `GET /audio/search` - Search oral arguments
- `GET /search/comprehensive` - Search all data types

#### Data Retrieval
- `GET /opinions/<id>` - Get specific opinion
- `GET /dockets/<id>` - Get specific docket
- `POST /cases/import` - Import case to local database
- `GET /cases/imported` - List imported cases

### Search Parameters

#### Common Parameters
- `q` - Search query (required)
- `court` - Court identifier
- `dateAfter` - Start date (YYYY-MM-DD)
- `dateBefore` - End date (YYYY-MM-DD)
- `page` - Page number (default: 1)
- `pageSize` - Results per page (max: 100)

#### Opinion-Specific
- `judge` - Judge name
- `caseType` - Case type
- `precedentialStatus` - Published, unpublished, etc.

#### Docket-Specific
- `caseNumber` - Case number
- `nature` - Nature of suit

### Example API Calls

```javascript
// Search for Supreme Court cases about privacy
GET /api/courtlistener/opinions/search?q=privacy&court=scotus&precedentialStatus=published

// Get comprehensive results for criminal law
GET /api/courtlistener/search/comprehensive?q=criminal+law&includeOpinions=true&includeDockets=true&limit=20

// Import a specific opinion
POST /api/courtlistener/cases/import
{
  "type": "opinion",
  "id": "123456",
  "clientId": "uuid-client-id"
}
```

## Data Structures

### Opinion Object
```javascript
{
  id: "123456",
  title: "Case Name",
  caseNumber: "No. 20-1234",
  court: "scotus",
  dateDecision: "2023-06-15",
  judge: "Justice Smith",
  precedentialStatus: "Published",
  citation: "123 U.S. 456 (2023)",
  summary: "Case summary...",
  plainText: "Full opinion text...",
  htmlContent: "<html>...</html>",
  downloadUrl: "https://...",
  type: "010lead",
  pageCount: 45
}
```

### Docket Object
```javascript
{
  id: "789012",
  caseNumber: "1:20-cv-12345",
  caseName: "Plaintiff v. Defendant",
  court: "dcd",
  dateFiled: "2020-01-15",
  dateTerminated: "2023-06-30",
  cause: "Civil Rights",
  nature: "440",
  assignedJudge: "Judge Johnson",
  parties: [
    {
      name: "John Doe",
      type: "plaintiff",
      attorneys: [...]
    }
  ],
  docketEntries: [...]
}
```

## Rate Limits

### Free Tier (No Authentication)
- **100 requests/hour**
- Basic search functionality
- Limited result details

### Authenticated Users
- **5,000 requests/hour**
- Full API access
- Complete document text
- Download capabilities

### Built-in Rate Limiting
The integration includes automatic rate limiting:
- 1 second delay between requests (free tier)
- Request queuing system
- Automatic retry handling
- Error handling for rate limit exceeded

## Error Handling

### Common Errors

#### 401 Unauthorized
```json
{
  "error": "CourtListener API authentication failed. Check your API token."
}
```

#### 429 Rate Limited
```json
{
  "error": "CourtListener API rate limit exceeded. Please wait before making more requests."
}
```

#### 404 Not Found
```json
{
  "error": "Requested resource not found on CourtListener."
}
```

### Error Recovery
- Automatic retry for temporary failures
- Graceful degradation for missing data
- User-friendly error messages
- Fallback to cached data when available

## Integration with 2d Chair Features

### Case Management
- Import CourtListener cases as new cases
- Link to existing clients
- Track import history
- Metadata preservation

### AI Assistant
- Export cases for AI analysis
- Include in legal research queries
- Enhance case strategy development
- Support for document analysis

### Research Database
- Save relevant precedents
- Build custom case collections
- Cross-reference with local cases
- Citation tracking

## Best Practices

### Search Optimization
1. **Use Specific Terms**: More specific searches yield better results
2. **Apply Date Filters**: Narrow by relevant time periods
3. **Select Appropriate Courts**: Focus on relevant jurisdictions
4. **Check Precedential Status**: Filter by binding vs. persuasive authority

### Data Management
1. **Regular Imports**: Keep local database updated
2. **Organize by Client**: Associate cases with relevant matters
3. **Maintain Citations**: Preserve proper legal citations
4. **Review Regularly**: Check for updates to important cases

### API Usage
1. **Monitor Rate Limits**: Stay within API quotas
2. **Cache Results**: Store frequently accessed data
3. **Batch Operations**: Group related requests
4. **Handle Errors**: Implement proper error handling

## Troubleshooting

### Common Issues

#### No Search Results
- Check search terms for spelling
- Verify court filters are appropriate
- Ensure date ranges are reasonable
- Try broader search terms

#### Authentication Failures
- Verify API token is correct
- Check token hasn't expired
- Ensure token has proper permissions
- Restart backend service after token update

#### Rate Limit Issues
- Reduce request frequency
- Implement request queuing
- Consider upgrading API plan
- Use cached data when possible

### Getting Help

1. **Check API Status**: Use `/api/courtlistener/status` endpoint
2. **Review Logs**: Check backend logs for detailed errors
3. **Test Connection**: Use health check endpoint
4. **Verify Configuration**: Ensure environment variables are set

## Security Considerations

### API Token Protection
- Store tokens in environment variables only
- Never commit tokens to version control
- Rotate tokens regularly
- Use different tokens for different environments

### Data Privacy
- Respect CourtListener's terms of service
- Don't redistribute bulk data
- Maintain proper attribution
- Follow fair use guidelines

### Legal Compliance
- Verify data accuracy independently
- Don't rely solely on automated imports
- Review all imported cases
- Maintain proper legal citations

## Future Enhancements

### Planned Features
- Automatic case monitoring
- Citation analysis
- Bulk import workflows
- Advanced filtering options
- Integration with legal AI models

### Integration Opportunities
- Connect with other legal databases
- Enhanced AI analysis features
- Automated legal research
- Case law updates and alerts

---

For more information about the CourtListener API, visit the [official documentation](https://www.courtlistener.com/help/api/).

For support with this integration, check the application logs or contact your system administrator.