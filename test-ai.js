const http = require('http');

const data = JSON.stringify({
  messages: [{ role: 'user', content: 'Hello' }],
  lang: 'en'
});

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/ai',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'text/event-stream',
    'Content-Length': data.length
  }
};

const req = http.request(options, (res) => {
  console.log('Status:', res.statusCode);
  res.on('data', (chunk) => {
    console.log('Response:', chunk.toString());
  });
});

req.on('error', (e) => {
  console.error('Error:', e.message);
});

req.write(data);
req.end();
