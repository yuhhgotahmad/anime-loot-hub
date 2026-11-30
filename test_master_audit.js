import http from 'http';
import WebSocket from 'ws';

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const payload = postData ? (typeof postData === 'string' ? postData : JSON.stringify(postData)) : null;
    const headers = Object.assign({}, options.headers || {});
    if (payload) {
      headers['Content-Length'] = Buffer.byteLength(payload);
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
    }
    const req = http.request(Object.assign({}, options, { headers }), res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : null,
            raw: data
          });
        } catch(e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: null,
            raw: data
          });
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(8000, () => { req.destroy(); reject(new Error('Timeout')); });
    if (payload) req.write(payload);
    req.end();
  });
}

async function runAudit() {
  console.log('\n==================================================');
  console.log('🛡️  FULL COMPREHENSIVE ENDPOINT & CREDENTIAL AUDIT');
  console.log('==================================================\n');

  let passed = 0;
  let total = 0;

  function test(condition, name, details = '') {
    total++;
    if (condition) {
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${name} ${details ? '(' + details + ')' : ''}`);
    }
  }

  // 1. Static Routes
  const rHome = await request({ host: '127.0.0.1', port: 3000, path: '/', method: 'GET' });
  test(rHome.status === 200 && rHome.raw.includes('Anime Loot Hub'), 'Web Root & SPA Route (GET /)');

  const rTrade = await request({ host: '127.0.0.1', port: 3000, path: '/trade', method: 'GET' });
  test(rTrade.status === 200 && rTrade.raw.includes('Live Community Trade Floor'), 'Trade Floor HTML (GET /trade)');

  const rLogin = await request({ host: '127.0.0.1', port: 3000, path: '/login.html', method: 'GET' });
  test(rLogin.status === 200 && rLogin.raw.includes('auth-box'), 'Login Page (GET /login.html)');

  // 2. CORS Preflight & Headers
  const rOptions = await request({ host: '127.0.0.1', port: 3000, path: '/api/items', method: 'OPTIONS' });
  test(rOptions.status === 204 && rOptions.headers['access-control-allow-origin'] === '*', 'CORS Preflight Headers (OPTIONS /api/items)');

  // 3. Auth: Signup with unique test user
  const uniqueEmail = `audit_trader_${Date.now()}@example.com`;
  const rSignup = await request({
    host: '127.0.0.1', port: 3000, path: '/api/auth/signup', method: 'POST'
  }, {
    fullName: 'Audit Trader',
    email: uniqueEmail,
    password: 'Password123!',
    confirmPassword: 'Password123!'
  });
  test(rSignup.status === 201 && rSignup.body?.success && rSignup.body?.token, 'User Signup (POST /api/auth/signup)', rSignup.body?.error);
  const userToken = rSignup.body?.token;

  // 4. Auth: Login with created user
  const rLoginUser = await request({
    host: '127.0.0.1', port: 3000, path: '/api/auth/login', method: 'POST'
  }, {
    email: uniqueEmail,
    password: 'Password123!'
  });
  test(rLoginUser.status === 200 && rLoginUser.body?.success && rLoginUser.body?.user?.email === uniqueEmail, 'User Login (POST /api/auth/login)');

  // 5. Auth: Verify Session
  const rVerify = await request({
    host: '127.0.0.1', port: 3000, path: `/api/auth/verify-session?email=${encodeURIComponent(uniqueEmail)}`, method: 'GET'
  });
  test(rVerify.status === 200 && rVerify.body?.isActive === true, 'Verify Session (GET /api/auth/verify-session)');

  // 6. Items: Fetch Public Catalog
  const rItems = await request({ host: '127.0.0.1', port: 3000, path: '/api/items', method: 'GET' });
  test(rItems.status === 200 && Array.isArray(rItems.body?.items) && rItems.body.items.length >= 2, 'Catalog Items List (GET /api/items)');
  const allItems = rItems.body?.items || [];
  const firstItemId = allItems[0]?._id;
  const secondItemId = allItems[1]?._id;

  // 7. Items: Fetch Single Item
  if (firstItemId) {
    const rItem = await request({ host: '127.0.0.1', port: 3000, path: `/api/items/${firstItemId}`, method: 'GET' });
    test(rItem.status === 200 && rItem.body?.item?._id === firstItemId, 'Single Item Lookup (GET /api/items/:id)');
  }

  // 8. Items: Add Item (Staff/Admin instant approval)
  const rAddItem = await request({
    host: '127.0.0.1', port: 3000, path: '/api/items', method: 'POST'
  }, {
    name: 'Audit Blade of Shadows',
    value: 77000,
    category: 'Weapon',
    rarity: 'Mythic',
    demand: '10/10',
    image: 'https://images.unsplash.com/photo-1595590424283-b8f17842773f?w=400',
    submittedByEmail: 'ahmii104@gmail.com',
    requesterRole: 'admin'
  });
  test(rAddItem.status === 201 && rAddItem.body?.item?.status === 'approved', 'Add Item as Staff (POST /api/items)');
  const auditItemId = rAddItem.body?.item?._id;

  // 9. Items: Delete Item (Admin)
  if (auditItemId) {
    const rDelItem = await request({
      host: '127.0.0.1', port: 3000, path: `/api/items/${auditItemId}`, method: 'DELETE'
    }, { requesterRole: 'admin' });
    test(rDelItem.status === 200 && rDelItem.body?.success, 'Delete Item as Admin (DELETE /api/items/:id)');
  }

  // 10. Trades: Guest Blocked
  const rGuestTrade = await request({
    host: '127.0.0.1', port: 3000, path: '/api/trades', method: 'POST'
  }, {
    giveItemIds: [firstItemId],
    wantItemIds: [secondItemId]
  });
  test(rGuestTrade.status === 401 && rGuestTrade.body?.success === false, 'Guest Trade Blocked (Strict 401 Security Check)');

  // 11. Trades: Authenticated User Creates Trade
  const rUserTrade = await request({
    host: '127.0.0.1', port: 3000, path: '/api/trades', method: 'POST',
    headers: { 'Authorization': `Bearer ${userToken}` }
  }, {
    userEmail: uniqueEmail,
    giveItemIds: [firstItemId],
    wantItemIds: [secondItemId],
    note: 'Audit trade test offer!'
  });
  test(rUserTrade.status === 201 && rUserTrade.body?.success && rUserTrade.body?.trade?.creatorEmail === uniqueEmail, 'Authenticated User Creates Trade (POST /api/trades)');
  const createdTradeId = rUserTrade.body?.trade?.tradeId;

  // 12. Trades: Fetch Trades Feed
  const rTradesFeed = await request({ host: '127.0.0.1', port: 3000, path: '/api/trades', method: 'GET' });
  test(rTradesFeed.status === 200 && Array.isArray(rTradesFeed.body?.trades), 'Trades Feed (GET /api/trades)');

  // 13. Trades: Delete Trade (Owner)
  if (createdTradeId) {
    const rDelTrade = await request({
      host: '127.0.0.1', port: 3000, path: `/api/trades/${createdTradeId}`, method: 'DELETE',
      headers: { 'Authorization': `Bearer ${userToken}` }
    }, { requesterEmail: uniqueEmail });
    test(rDelTrade.status === 200 && rDelTrade.body?.success, 'Cancel/Delete Trade as Owner (DELETE /api/trades/:id)');
  }

  // 14. WebSocket: Live Connection
  let wsConnected = false;
  const ws = new WebSocket('ws://127.0.0.1:3000/');
  await new Promise(res => {
    ws.on('open', () => { wsConnected = true; res(); });
    ws.on('error', () => res());
    setTimeout(res, 2000);
  });
  test(wsConnected, 'WebSocket Live Connection (ws://localhost:3000/)');
  ws.close();

  // 15. User Management: Block & Unblock (Admin)
  const rAllUsers = await request({ host: '127.0.0.1', port: 3000, path: '/api/users', method: 'GET' });
  test(rAllUsers.status === 200 && Array.isArray(rAllUsers.body?.users), 'Admin Users List (GET /api/users)');

  const createdUserDoc = (rAllUsers.body?.users || []).find(u => u.email === uniqueEmail);
  if (createdUserDoc?._id) {
    const rBlock = await request({
      host: '127.0.0.1', port: 3000, path: `/api/users/${createdUserDoc._id}/status`, method: 'PUT'
    }, { isActive: false, requesterRole: 'admin' });
    test(rBlock.status === 200 && rBlock.body?.isActive === false, 'Admin Toggle User Status (PUT /api/users/:id/status)');

    // Cleanup: Delete test user as Admin
    const rDelUser = await request({
      host: '127.0.0.1', port: 3000, path: `/api/users/${createdUserDoc._id}`, method: 'DELETE'
    }, { requesterRole: 'admin' });
    test(rDelUser.status === 200 && rDelUser.body?.success, 'Admin Delete User (DELETE /api/users/:id)');
  }

  console.log('\n==================================================');
  console.log(`AUDIT RESULT: ${passed} / ${total} Tests Passed (${Math.round(passed/total*100)}%)`);
  console.log('==================================================\n');
}

runAudit().catch(console.error);
