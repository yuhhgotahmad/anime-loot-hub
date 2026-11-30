import http from 'http';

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

async function runAllTests() {
  const results = [];
  const testEmail = `test_endpoint_${Date.now()}@example.com`;
  const testPassword = 'Password123!';
  let createdUserId = null;
  let createdItemId = null;

  async function test(name, fn) {
    try {
      const res = await fn();
      results.push({ name, status: 'PASS', details: res });
      console.log(`✅ [PASS] ${name}`);
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
      console.error(`❌ [FAIL] ${name}: ${err.message}`);
    }
  }

  console.log('--- STARTING COMPREHENSIVE ENDPOINT TESTS ---\n');

  // 1. GET /
  await test('GET / (Web Homepage)', async () => {
    const res = await makeRequest({ host: '127.0.0.1', port: 3000, path: '/', method: 'GET' });
    if (res.statusCode !== 200 || !res.rawBody.includes('Anime Loot Hub')) {
      throw new Error(`Expected 200 with HTML, got ${res.statusCode}`);
    }
    return `Status ${res.statusCode} (HTML served)`;
  });

  // 2. GET /admin
  await test('GET /admin (Admin Panel Route)', async () => {
    const res = await makeRequest({ host: '127.0.0.1', port: 3000, path: '/admin', method: 'GET' });
    if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
    return `Status ${res.statusCode}`;
  });

  // 3. GET /api/items
  await test('GET /api/items (Fetch Catalog Items)', async () => {
    const res = await makeRequest({ host: '127.0.0.1', port: 3000, path: '/api/items', method: 'GET' });
    if (res.statusCode !== 200 || !res.body.success || !Array.isArray(res.body.items)) {
      throw new Error(`Expected 200 with items array, got ${res.statusCode}`);
    }
    return `Status 200, Items Count: ${res.body.items.length}`;
  });

  // 4. GET /api/items/:idOrSlug
  await test('GET /api/items/:id (Fetch Single Item)', async () => {
    const itemsRes = await makeRequest({ host: '127.0.0.1', port: 3000, path: '/api/items', method: 'GET' });
    if (itemsRes.body.items.length === 0) throw new Error('No items to query');
    const firstItem = itemsRes.body.items[0];
    const res = await makeRequest({ host: '127.0.0.1', port: 3000, path: `/api/items/${firstItem._id}`, method: 'GET' });
    if (res.statusCode !== 200 || !res.body.success || res.body.item.name !== firstItem.name) {
      throw new Error(`Expected 200 with matching item, got ${res.statusCode}`);
    }
    return `Fetched item: "${res.body.item.name}" (${res.body.item._id})`;
  });

  // 5. POST /api/auth/signup
  await test('POST /api/auth/signup (User Registration)', async () => {
    const postData = {
      fullName: 'Endpoint Tester',
      email: testEmail,
      password: testPassword,
      confirmPassword: testPassword
    };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/auth/signup',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 201 || !res.body.success) {
      throw new Error(`Expected 201 Created, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    return `Created user: ${testEmail}`;
  });

  // 6. POST /api/auth/login
  await test('POST /api/auth/login (User Authentication)', async () => {
    const postData = {
      email: testEmail,
      password: testPassword
    };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 200 || !res.body.success || !res.body.token) {
      throw new Error(`Expected 200 OK with token, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    return `Authenticated! Role: ${res.body.user.role}`;
  });

  // 7. GET /api/auth/users
  await test('GET /api/auth/users (Users List for Auth Check)', async () => {
    const res = await makeRequest({ host: '127.0.0.1', port: 3000, path: '/api/auth/users', method: 'GET' });
    if (res.statusCode !== 200 || !res.body.success || !Array.isArray(res.body.users)) {
      throw new Error(`Expected 200, got ${res.statusCode}`);
    }
    const found = res.body.users.find(u => u.email === testEmail);
    if (found) createdUserId = found._id;
    return `Status 200, Total Users: ${res.body.count}, DB: ${res.body.database}`;
  });

  // 8. GET /api/users (User Management List)
  await test('GET /api/users (Admin User Management)', async () => {
    const res = await makeRequest({ host: '127.0.0.1', port: 3000, path: '/api/users', method: 'GET' });
    if (res.statusCode !== 200 || !res.body.success) {
      throw new Error(`Expected 200, got ${res.statusCode}`);
    }
    return `Status 200, Count: ${res.body.count}`;
  });

  // 9. POST /api/items (Create new Item)
  await test('POST /api/items (Publish New Item)', async () => {
    const postData = {
      name: 'Automated Test Blade',
      image: 'https://res.cloudinary.com/moen8kcv/image/upload/v1793863965/anime_loot_hub/items/gpyb7ujvmosoktwz9sf9.png',
      value: 77777,
      category: 'Weapon',
      rarity: 'Mythic',
      demand: '10/10',
      origin: 'Test Suite',
      trend: 'Rising',
      hatchRate: '0.01%',
      age: '1 days',
      weight: '5.0 kg',
      requesterRole: 'admin',
      createdBy: 'AutoTester'
    };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/items',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 201 || !res.body.success || !res.body.item) {
      throw new Error(`Expected 201 Created, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    createdItemId = res.body.item._id;
    return `Created Item ID: ${createdItemId}, Image: ${res.body.item.image}`;
  });

  // 10. POST /api/cart/add
  await test('POST /api/cart/add (Add Item to Cart)', async () => {
    if (!createdItemId) throw new Error('No createdItemId available');
    const postData = {
      itemId: createdItemId,
      userEmail: testEmail,
      saleValue: 62000
    };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/cart/add',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 200 || !res.body.success) {
      throw new Error(`Expected 200, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    return `Added to cart, new count: ${res.body.cartCount}`;
  });

  // 11. POST /api/items/buy
  await test('POST /api/items/buy (Purchase Item)', async () => {
    if (!createdItemId) throw new Error('No createdItemId available');
    const postData = {
      itemId: createdItemId,
      userEmail: testEmail
    };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/items/buy',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 200 || !res.body.success) {
      throw new Error(`Expected 200, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    return `Purchase confirmed, purchasedCount: ${res.body.purchasedCount}`;
  });

  // 12. PUT /api/users/:id/status
  await test('PUT /api/users/:id/status (Toggle User Status - Admin)', async () => {
    if (!createdUserId) throw new Error('No createdUserId available');
    const postData = {
      requesterRole: 'admin',
      isActive: false
    };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: `/api/users/${createdUserId}/status`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 200 || !res.body.success) {
      throw new Error(`Expected 200, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    return 'Status toggled successfully';
  });

  // 13. PUT /api/users/:id/role
  await test('PUT /api/users/:id/role (Update User Role - Admin)', async () => {
    if (!createdUserId) throw new Error('No createdUserId available');
    const postData = {
      requesterRole: 'admin',
      newRole: 'moderator'
    };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: `/api/users/${createdUserId}/role`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 200 || !res.body.success) {
      throw new Error(`Expected 200, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    return 'Role updated to moderator';
  });

  // 14. DELETE /api/items/:id (Clean up test item)
  await test('DELETE /api/items/:id (Delete Item - Admin/Mod)', async () => {
    if (!createdItemId) throw new Error('No createdItemId available');
    const postData = { requesterRole: 'admin' };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: `/api/items/${createdItemId}`,
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 200 || !res.body.success) {
      throw new Error(`Expected 200, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    return `Deleted item: ${createdItemId}`;
  });

  // 15. DELETE /api/users/:id (Clean up test user - Admin only)
  await test('DELETE /api/users/:id (Delete User - Strict Admin Only)', async () => {
    if (!createdUserId) throw new Error('No createdUserId available');
    const postData = { requesterRole: 'admin' };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: `/api/users/${createdUserId}`,
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 200 || !res.body.success) {
      throw new Error(`Expected 200, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    return `Deleted user: ${createdUserId}`;
  });

  // 16. Security check: Moderator CANNOT delete user
  await test('SECURITY: Moderator cannot delete user (403 Forbidden)', async () => {
    const postData = { requesterRole: 'moderator' };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: `/api/users/some_dummy_id`,
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 403) {
      throw new Error(`Expected 403 Forbidden, got ${res.statusCode}`);
    }
    return 'Correctly blocked non-admin with 403 Forbidden';
  });

  // 17. POST /api/auth/forgot-password
  await test('POST /api/auth/forgot-password (Password Recovery)', async () => {
    const postData = { email: 'ahmii104@gmail.com' };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/auth/forgot-password',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 200 || !res.body.success) {
      throw new Error(`Expected 200, got ${res.statusCode}`);
    }
    return 'Reset instructions dispatched successfully';
  });

  // 18. POST /api/upload (Direct Cloudinary Image Upload)
  await test('POST /api/upload (Cloudinary Direct Image API)', async () => {
    // 1x1 transparent PNG data URI
    const tinyBase64Png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const postData = { image: tinyBase64Png };
    const res = await makeRequest({
      host: '127.0.0.1',
      port: 3000,
      path: '/api/upload',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, postData);

    if (res.statusCode !== 200 || !res.body.success || !res.body.url || !res.body.url.includes('cloudinary.com')) {
      throw new Error(`Expected 200 with Cloudinary CDN URL, got ${res.statusCode}: ${JSON.stringify(res.body)}`);
    }
    return `Uploaded successfully to Cloudinary: ${res.body.url}`;
  });

  console.log('\n========================================');
  const passedCount = results.filter(r => r.status === 'PASS').length;
  console.log(`SUMMARY: ${passedCount} / ${results.length} tests passed successfully!`);
  console.log('========================================');
}

runAllTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
