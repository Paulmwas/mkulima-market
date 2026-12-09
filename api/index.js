const app = require('../server');

// Vercel's Node runtime calls the handler with plain (req, res), which an Express app accepts directly.
// Initialise the database once per instance; concurrent cold-start requests share one promise.
let ready;

function init() {
  if (!ready) {
    ready = Promise.resolve(app.start && app.start()).catch((err) => {
      ready = null; // allow a retry on the next request
      throw err;
    });
  }
  return ready;
}

module.exports = async function mkulimaHandler(req, res) {
  try {
    await init();
  } catch (err) {
    console.error('Startup failed:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'Service unavailable' }));
  }
  return app(req, res);
};
