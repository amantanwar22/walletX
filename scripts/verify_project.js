const fetch = require('node-fetch'); // Needs node-fetch or Node 18+
// If Node 18+, global fetch is available. I'll assume Node 18+ or just use http.
// Actually, using built-in http might be verbose. I'll use a simple helper or just assume availability.
// To be safe, I'll use standard http or just run curl commands?
// No, I'll write a simple async function using native fetch if available, else require https.

// Let's assume the user has a modern Node.js environment.

const BASE_URL = 'http://localhost:3000';

async function runTest() {
    console.log('--- Starting WalletX Verification ---');

    // 1. Register
    const email = `testuser_${Date.now()}@example.com`;
    const password = 'password123';
    console.log(`\n1. Registering user: ${email}`);

    let res = await fetch(`${BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Test User', email, password })
    });

    let data = await res.json();
    console.log(`Status: ${res.status}`, data.success ? 'SUCCESS' : 'FAILED');

    if (!data.success) {
        console.error('Registration failed:', data);
        return;
    }

    const token = data.token;
    console.log('Token received.');

    // 2. Get Wallet
    console.log('\n2. Fetching Initial Wallet...');
    res = await fetch(`${BASE_URL}/wallet`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    data = await res.json();
    console.log('Initial Balance:', data.data.balance);

    // 3. Credit 1000
    const txnId1 = `txn_${Date.now()}_1`;
    console.log(`\n3. Crediting 1000 (TxID: ${txnId1})...`);
    res = await fetch(`${BASE_URL}/wallet/credit`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ amount: 1000, transactionId: txnId1 })
    });
    data = await res.json();
    console.log('New Balance:', data.data?.balance);

    // 4. Idempotency Check (Credit)
    console.log(`\n4. Re-sending Credit 1000 (TxID: ${txnId1}) - Idempotency Check...`);
    res = await fetch(`${BASE_URL}/wallet/credit`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ amount: 1000, transactionId: txnId1 })
    });
    data = await res.json();
    console.log('Response Message:', data.message);
    console.log('Balance (Should still be 1000):', data.data?.balance || data.data?.amount);
    // Note: My response structure for idempotent cache might differ slightly in data field

    // 5. Debit 500
    const txnId2 = `txn_${Date.now()}_2`;
    console.log(`\n5. Debiting 500 (TxID: ${txnId2})...`);
    res = await fetch(`${BASE_URL}/wallet/debit`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ amount: 500, transactionId: txnId2 })
    });
    data = await res.json();
    console.log('New Balance:', data.data?.balance);

    // 6. Insufficient Funds Check
    const txnId3 = `txn_${Date.now()}_3`;
    console.log(`\n6. Debiting 600 (TxID: ${txnId3}) - Expect Failure...`);
    res = await fetch(`${BASE_URL}/wallet/debit`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ amount: 600, transactionId: txnId3 })
    });
    data = await res.json();
    console.log('Status:', res.status);
    console.log('Error:', data.error);

    // 7. Get Transactions
    console.log('\n7. Fetching Transaction History...');
    res = await fetch(`${BASE_URL}/transactions`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    data = await res.json();
    console.log('Total Transactions:', data.count);
    console.log('Transactions:', data.data.map(t => `${t.type} ${t.amount} (${t.status})`).join(', '));

    console.log('\n--- Verification Complete ---');
}

runTest().catch(console.error);
