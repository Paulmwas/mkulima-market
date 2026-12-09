const config = require('./playwright.config.js');
config.reporter = [['list']];
config.outputDir = 'test-results-check';
config.webServer.command = "node -e \"require('fs').mkdirSync('tests/.tmp-check',{recursive:true})\" && node server.js --seed && node server.js";
config.webServer.env.DB_PATH = 'tests/.tmp-check/test.db';
module.exports = config;
