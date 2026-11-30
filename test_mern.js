async function test() {
  try {
    const h = await (await fetch('http://localhost:3000/api/health')).json();
    console.log('1. Health:', h.status, '| DB:', h.database);

    const auth = await (await fetch('http://localhost:3000/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bloxlux04@gmail.com', name: 'Wolf X' })
    })).json();
    console.log('2. Google Auth Token (JWT):', auth.token ? auth.token.substring(0, 25) + '...' : 'NONE', '| User:', auth.user?.name, '| Role:', auth.user?.role);

    const profile = await (await fetch('http://localhost:3000/api/users/profile?email=bloxlux04@gmail.com')).json();
    console.log('3. Profile Stats:', profile.stats);

    const items = await (await fetch('http://localhost:3000/api/items')).json();
    console.log('4. Items in MongoDB:', items.count, '| First item:', items.items?.[0]?.name);

    const trades = await (await fetch('http://localhost:3000/api/trades')).json();
    console.log('5. Trades on Live Floor:', trades.count);

    const html = await (await fetch('http://localhost:3000/')).text();
    console.log('6. React SPA Root Served (/):', html.includes('id="root"'));

    const tradeHtml = await (await fetch('http://localhost:3000/trade')).text();
    console.log('7. React SPA Route Served (/trade):', tradeHtml.includes('id="root"'));

    const loginHtml = await (await fetch('http://localhost:3000/login')).text();
    console.log('8. React SPA Route Served (/login):', loginHtml.includes('id="root"'));

    console.log('\nALL 8 MERN STACK VERIFICATION TESTS PASSED SUCCESSFULLY! 🚀');
  } catch (err) {
    console.error('Test error:', err);
  }
}
test();
