#!/usr/bin/env node

/**
 * Health check script for E2E testing infrastructure
 * Verifies all required services are running before tests
 */

const http = require('http');

const services = [
  { name: 'Backend API', url: 'http://localhost:3000', path: '/api/v1/health' },
  { name: 'H5 Frontend', url: 'http://localhost:3001', path: '/' },
  { name: 'Admin Dashboard', url: 'http://localhost:3002', path: '/admin/' },
];

function checkService(service) {
  return new Promise((resolve) => {
    const options = {
      hostname: 'localhost',
      port: service.url.split(':')[2],
      path: service.path,
      method: 'GET',
      timeout: 5000,
    };

    const req = http.request(options, (res) => {
      // Any HTTP response means the service is up (even 404 means server is running)
      if (res.statusCode >= 200 && res.statusCode < 500) {
        console.log(`✓ ${service.name} is healthy (${res.statusCode})`);
        resolve(true);
      } else {
        console.log(`✗ ${service.name} returned status ${res.statusCode}`);
        resolve(false);
      }
    });

    req.on('error', (err) => {
      console.log(`✗ ${service.name} is not reachable: ${err.message}`);
      resolve(false);
    });

    req.on('timeout', () => {
      console.log(`✗ ${service.name} timed out`);
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

async function runHealthCheck() {
  console.log('Running health checks...\n');
  
  const results = await Promise.all(services.map(checkService));
  
  console.log('');
  
  if (results.every(r => r)) {
    console.log('✓ All services are healthy');
    process.exit(0);
  } else {
    console.log('✗ Some services are not healthy');
    console.log('\nPlease ensure all services are running:');
    console.log('  - Backend: cd backend && npm run dev');
    console.log('  - H5: cd frontend-h5 && npm run dev');
    console.log('  - Admin: cd admin-dashboard && npm run dev');
    process.exit(1);
  }
}

runHealthCheck();
