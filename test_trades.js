import http from 'http';
import WebSocket from 'ws';

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const payloadString = postData ? (typeof postData === 'string' ? postData : JSON.stringify(postData)) : null;
    const finalHeaders = Object.assign({}, options.headers || {});
    if (payloadString) {
      finalHeaders['Content-Length'] = Buffer.byteLength(payloadString);
      if (!finalHeaders['Content-Type']) {
        finalHeaders['Content-Type'] = 'application/json';
      }
    }
    const finalOptions = Object.assign({}, options, { headers: finalHeaders });

    const req = http.request(finalOptions, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : null,
            rawBody: data
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: null,
            rawBody: data
          });
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.setTimeout(6000, () => {
      req.destroy();
      reject(new Error('Request timed out'));
    });

    if (payloadString) {
      req.write(payloadString);
    }
    req.end();
  });
}

async function runTradeTests() {
  console.log('--- STARTING TRADE SYSTEM & WEBSOCKET TESTS ---');
  let passed = 0;
  let total = 0;

  function assert(condition, testName, detail = '') {
    total++;
    if (condition) {
      console.log(`✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${testName} ${detail ? '- ' + detail : ''}`);
    }
  }

  try {
    // 1. Check /trade route serves HTML
    const pageRes = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/trade',
      method: 'GET'
    });
    assert(pageRes.statusCode === 200 && pageRes.rawBody.includes('Live Community Trade Floor'), 'GET /trade serves Trade Floor HTML');

    // 2. Check GET /api/trades
    const initialTradesRes = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/trades',
      method: 'GET'
    });
    assert(initialTradesRes.statusCode === 200 && Array.isArray(initialTradesRes.body.trades), 'GET /api/trades returns array of trades');

    // 3. User login to get JWT token
    const testEmail = `trader_${Date.now()}@example.com`;
    const signupRes = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/auth/signup',
      method: 'POST'
    }, {
      fullName: 'Blox Trader',
      email: testEmail,
      password: 'Password123!',
      confirmPassword: 'Password123!'
    });
    assert(signupRes.statusCode === 201 && signupRes.body && signupRes.body.token, 'Signup test trader user and receive JWT token');
    const token = signupRes.body ? signupRes.body.token : null;

    // 4. Fetch available items from catalog
    const itemsRes = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/items',
      method: 'GET'
    });
    const items = itemsRes.body && Array.isArray(itemsRes.body.items) ? itemsRes.body.items : [];
    assert(items.length >= 2, `Catalog items available for trade testing (found ${items.length} items)`);

    const giveItemId = items[0]._id;
    const wantItemId = items[1]._id;

    // 5. Connect WebSocket client
    const wsMessages = [];
    const ws = new WebSocket('ws://127.0.0.1:3000/');
    await new Promise((resolve, reject) => {
      ws.on('open', () => {
        resolve();
      });
      ws.on('error', (err) => reject(err));
      ws.on('message', (msg) => {
        try {
          const parsed = JSON.parse(msg.toString());
          wsMessages.push(parsed);
        } catch(e) {}
      });
    });
    assert(ws.readyState === WebSocket.OPEN, 'WebSocket connected successfully to ws://localhost:3000/');

    // 6. Post a new Trade
    const postTradeRes = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/trades',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    }, {
      giveItemIds: [giveItemId],
      wantItemIds: [wantItemId],
      note: 'Looking for fast trade! Send offer.'
    });

    assert(postTradeRes.statusCode === 201 && postTradeRes.body && postTradeRes.body.success, 'POST /api/trades creates a trade entry');
    const createdTrade = postTradeRes.body ? postTradeRes.body.trade : null;

    if (createdTrade) {
      assert(createdTrade.giveItems && createdTrade.giveItems.length === 1, 'Trade contains giveItems array with resolved item metadata');
      assert(createdTrade.wantItems && createdTrade.wantItems.length === 1, 'Trade contains wantItems array with resolved item metadata');
      assert(createdTrade.calculation && ['WIN', 'FAIR', 'LOSS'].includes(createdTrade.calculation.status), `Trade calculation computed status: ${createdTrade.calculation?.status} (diff: ${createdTrade.calculation?.diffValue})`);

      // 7. Verify WebSocket received NEW_TRADE broadcast
      await new Promise(r => setTimeout(r, 600));
      const hasNewTradeMsg = wsMessages.some(m => m.type === 'NEW_TRADE' && m.trade && m.trade._id === createdTrade._id);
      assert(hasNewTradeMsg, 'WebSocket received real-time NEW_TRADE broadcast message');

      // 8. Delete Trade
      const deleteRes = await makeRequest({
        host: '127.0.0.1',
        port: 3000,
        path: `/api/trades/${createdTrade._id}`,
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      assert(deleteRes.statusCode === 200 && deleteRes.body && deleteRes.body.success, 'DELETE /api/trades/:id deletes the created trade');

      // 9. Verify WebSocket received DELETE_TRADE broadcast
      await new Promise(r => setTimeout(r, 600));
      const hasDeleteTradeMsg = wsMessages.some(m => m.type === 'DELETE_TRADE' && (m.tradeId === createdTrade.tradeId || m.tradeId === createdTrade._id || m.mongoId === createdTrade._id));
      assert(hasDeleteTradeMsg, 'WebSocket received real-time DELETE_TRADE broadcast message');
    }

    ws.close();

  } catch (err) {
    console.error('Test execution error:', err);
  }

  console.log('\n========================================');
  console.log(`SUMMARY: ${passed} / ${total} trade system tests passed successfully!`);
  console.log('========================================');
}

runTradeTests();
