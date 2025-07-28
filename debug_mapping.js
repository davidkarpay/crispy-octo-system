const headers = ['Case number', 'Last name', 'First name', 'Highest Charge', 'Next Hearing Date', 'Next Hearing Time', 'Next Hearing Type', 'Open Since'];

const fieldMappings = {
  firstName: ['first_name', 'firstname', 'first', 'fname', 'given_name', 'givenname'],
  lastName: ['last_name', 'lastname', 'last', 'lname', 'surname', 'family_name', 'familyname'],
  caseNumber: ['case_number', 'case_no', 'case_id', 'docket', 'docket_number'],
  charges: ['charges', 'charge', 'offense', 'violations', 'counts', 'highest_charge'],
  nextHearingDate: ['next_hearing_date', 'hearing_date', 'court_date', 'next_court_date'],
  nextHearingTime: ['next_hearing_time', 'hearing_time', 'court_time'],
  nextHearingType: ['next_hearing_type', 'hearing_type', 'appearance_type'],
  openSince: ['open_since', 'opened', 'date_opened', 'case_opened']
};

const mapping = {};

// Find best matches for each field
Object.entries(fieldMappings).forEach(([field, patterns]) => {
  for (let i = 0; i < headers.length; i++) {
    const header = headers[i];
    const normalized = header.toLowerCase().replace(/[^a-z0-9]/g, '_');
    
    console.log(`Testing "${header}" (normalized: "${normalized}") for field "${field}"`);
    
    // Exact match
    if (patterns.includes(normalized)) {
      mapping[field] = header;
      console.log(`  ✓ Exact match found`);
      break;
    }
    
    // Partial match
    let matched = false;
    for (const pattern of patterns) {
      if (normalized.includes(pattern) || pattern.includes(normalized)) {
        mapping[field] = header;
        console.log(`  ✓ Partial match with pattern "${pattern}"`);
        matched = true;
        break;
      }
    }
    
    // Special case matching
    if (!matched) {
      if (normalized.includes('first') && normalized.includes('name') && !mapping.firstName) {
        mapping.firstName = header;
        console.log(`  ✓ Special case: firstName`);
      } else if (normalized.includes('last') && normalized.includes('name') && !mapping.lastName) {
        mapping.lastName = header;
        console.log(`  ✓ Special case: lastName`);
      } else if (normalized.includes('case') && normalized.includes('number') && !mapping.caseNumber) {
        mapping.caseNumber = header;
        console.log(`  ✓ Special case: caseNumber`);
      } else if (normalized.includes('hearing') && normalized.includes('type') && !mapping.nextHearingType) {
        mapping.nextHearingType = header;
        console.log(`  ✓ Special case: nextHearingType`);
      }
    }
  }
});

console.log('\nFinal mapping:', JSON.stringify(mapping, null, 2));

// Test record access
const record = {
  'Case number': '25CF005946AMB',
  'Last name': 'KERSEY',
  'First name': 'DAVID LEE SHANNON'
};

console.log('\nTesting field access:');
console.log('firstName:', record[mapping.firstName]);
console.log('lastName:', record[mapping.lastName]);
console.log('caseNumber:', record[mapping.caseNumber]);