export const config = { runtime: 'edge' };

export default async function handler(req) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'ANTHROPIC_API_KEY not configured' }), { status: 500 });
  }

  const body = await req.json();
  const { aeFilter } = body;

  const aeInstruction = aeFilter
    ? `Filter results to only include opportunities owned by the AE named "${aeFilter}".`
    : '';

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'mcp-client-2025-04-04'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 4000,
      system: `You query Salesforce via MCP and return ONLY a JSON object. No prose, no markdown, no explanation. Return raw JSON only.

Run these two SOQL queries using the Salesforce MCP tool:

QUERY 1 — Get active trial opportunities:
SELECT Id, AccountId, Account.Name, Owner.Name, Trial_End__c, Trial_Start__c, StageName, Vanta_ARR__c
FROM Opportunity
WHERE Trial_End__c >= TODAY
AND IsClosed = false
ORDER BY Trial_End__c ASC
LIMIT 200

QUERY 2 — After getting the AccountIds from Query 1, fetch Vanta account health:
SELECT SFDC_Account__c, Percentage_of_Passing_Tests__c, Total_Connections__c, Connections_List__c, of_Vanta_Admins__c, of_Vendors_Added__c, of_Approved_Policies__c, of_Vanta_Users__c
FROM Vanta_account__c
WHERE SFDC_Account__c IN ('ACCOUNT_IDS_FROM_QUERY_1')

Join the two result sets on AccountId = SFDC_Account__c.

${aeInstruction}

Return a JSON object with exactly this structure:
{
  "rows": [
    {
      "company": "string",
      "ae": "string",
      "trial_start": "YYYY-MM-DD or null",
      "trial_end": "YYYY-MM-DD or null",
      "stage": "string",
      "arr": number or null,
      "pass_pct": number or null,
      "connections": number or null,
      "conn_list": "semicolon;separated;string or null",
      "admins": number or null,
      "vendors": number or null,
      "policies": number or null,
      "users": number or null
    }
  ],
  "ae_list": ["sorted array of unique AE name strings"]
}

Use null for any missing values. Return ONLY the JSON object, nothing else.`,
      messages: [{ role: 'user', content: 'Run both Salesforce queries now and return the JSON object.' }],
      mcp_servers: [{
        type: 'url',
        url: 'https://api.salesforce.com/platform/mcp/v1/platform/sobject-reads',
        name: 'salesforce'
      }]
    })
  });

  const data = await response.json();

  if (!response.ok) {
    return new Response(JSON.stringify({ error: data.error?.message || 'Anthropic API error' }), { status: response.status });
  }

  const textBlocks = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  const match = textBlocks.match(/\{[\s\S]*\}/);

  if (!match) {
    return new Response(JSON.stringify({ error: 'No JSON found in response', raw: textBlocks.slice(0, 500) }), { status: 500 });
  }

  try {
    const parsed = JSON.parse(match[0]);
    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: 'JSON parse failed', raw: match[0].slice(0, 500) }), { status: 500 });
  }
}
