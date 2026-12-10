let sqlite3; // loaded lazily so Postgres-only deploys (Vercel) never need the native module
const { Pool, types } = require('pg');

// SQLite returns numbers for ids, COUNT(*) and AVG(); node-postgres returns strings for those types.
// Parse them, so id comparisons and sums behave the same on both databases.
types.setTypeParser(20, Number);    // BIGINT, COUNT, SUM of integers
types.setTypeParser(1700, Number);  // NUMERIC, AVG

function normalizeSql(sql) {
  let normalized = String(sql || '')
    .replace(/date\(['"]now['"],\s*['"]-13 days['"]\)/gi, '(CURRENT_DATE - INTERVAL \'13 days\')')
    .replace(/datetime\(['"]now['"],\s*['"]-7 days['"]\)/gi, '(CURRENT_TIMESTAMP - INTERVAL \'7 days\')')
    .replace(/date\(['"]now['"]\)/gi, 'CURRENT_DATE')
    .replace(/datetime\(['"]now['"]\)/gi, 'CURRENT_TIMESTAMP')
    .replace(/strftime\(['"][^)]*\)/gi, 'CURRENT_TIMESTAMP')
    .replace(/date\(([a-zA-Z_][\w]*(?:\.[a-zA-Z_][\w]*)?)\)/gi, "TO_CHAR($1, 'YYYY-MM-DD')")
    .replace(/\b(ends_at|badge_until)\s*(>=|<=|>|<)\s*CURRENT_DATE\b/gi, "$1 $2 TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD')")
    .replace(/\b(published|is_read|is_demo)\s*=\s*1\b/gi, '$1 = TRUE')
    .replace(/\b(published|is_read|is_demo)\s*=\s*0\b/gi, '$1 = FALSE')
    .replace(/(\bis_demo\b[^;]*?VALUES\s*\([^)]*?,\s*)1(\s*\))/gi, '$1TRUE$2')
    .replace(/\bINSERT\s+OR\s+IGNORE\s+INTO\b/gi, 'INSERT INTO');

  // pg uses $1, $2 placeholders instead of SQLite's ?. Preserve question marks inside SQL strings.
  let index = 0;
  let quote = null;
  let out = '';
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (quote) {
      out += ch;
      if (ch === quote) {
        if (normalized[i + 1] === quote) {
          out += normalized[++i];
        } else {
          quote = null;
        }
      }
    } else if (ch === '?' ) {
      out += '$' + (++index);
    } else {
      out += ch;
      if (ch === "'" || ch === '"') quote = ch;
    }
  }

  // Convert the simple SQLite INSERT-OR-IGNORE forms used for views and follows.
  out = out.replace(/(INSERT\s+INTO\s+[a-zA-Z_][\w]*(?:\s*\([^)]*\))\s*VALUES\s*\([^;]*\))\s*$/i,
    (statement) => {
      const tableMatch = statement.match(/INSERT\s+INTO\s+([a-zA-Z_][\w]*)/i);
      if (!tableMatch) return statement;
      const conflictColumns = tableMatch[1] === 'listing_views'
        ? '(listing_id, viewer_key)' : tableMatch[1] === 'listing_votes'
          ? '(listing_id, viewer_key)' : tableMatch[1] === 'follows'
            ? '(follower_id, followee_id)' : null;
      return conflictColumns ? `${statement} ON CONFLICT ${conflictColumns} DO NOTHING` : statement;
    });

  return out;
}

class SqliteAdapter {
  constructor(filePath) {
    sqlite3 = sqlite3 || require('sqlite3').verbose();
    this.db = new sqlite3.Database(filePath);
  }

  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function onRun(err) {
        if (err) return reject(err);
        resolve({ id: this.lastID, changes: this.changes });
      });
    });
  }

  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, function onAll(err, rows) {
        if (err) return reject(err);
        resolve(rows || []);
      });
    });
  }

  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, function onGet(err, row) {
        if (err) return reject(err);
        resolve(row || null);
      });
    });
  }

  close() {
    return new Promise((resolve, reject) => {
      this.db.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

class PostgresAdapter {
  constructor(connectionString) {
    this.pool = new Pool({
      connectionString,
      ssl: /supabase\.(co|com)/i.test(connectionString) || process.env.NODE_ENV === 'production'
        ? { rejectUnauthorized: false }
        : false
    });
  }

  async run(sql, params = []) {
    let normalized = normalizeSql(sql);
    if (/^\s*PRAGMA\b/i.test(normalized)) return { id: null, changes: 0 };
    // These tables have a composite primary key and no id column to return.
    const noId = /^\s*INSERT\s+INTO\s+(follows|listing_views|listing_votes)\b/i.test(normalized);
    if (/^\s*INSERT\b/i.test(normalized) && !noId && !/\bRETURNING\b/i.test(normalized)) {
      normalized = normalized.replace(/;\s*$/, '') + ' RETURNING id';
    }
    const result = await this.pool.query(normalized, params);
    const idValue = result.rows && result.rows[0] && 'id' in result.rows[0] ? result.rows[0].id : null;
    return { id: idValue, changes: result.rowCount || 0 };
  }

  async all(sql, params = []) {
    const normalized = normalizeSql(sql);
    if (/^\s*PRAGMA\b/i.test(normalized)) return [];
    const result = await this.pool.query(normalized, params);
    return result.rows || [];
  }

  async get(sql, params = []) {
    const normalized = normalizeSql(sql);
    if (/^\s*PRAGMA\b/i.test(normalized)) return null;
    const result = await this.pool.query(normalized, params);
    return result.rows && result.rows.length ? result.rows[0] : null;
  }

  async close() {
    await this.pool.end();
  }
}

module.exports = function createDatabase() {
  if (process.env.DATABASE_URL) {
    return new PostgresAdapter(process.env.DATABASE_URL);
  }
  return new SqliteAdapter(process.env.DB_PATH || require('path').join(__dirname, '..', 'mkulima.db'));
};
