const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://chainiqadmin:ChainIQ2026!Secure%23@chainiq-db-server.postgres.database.azure.com:5432/chainiq?sslmode=require',
  ssl: { rejectUnauthorized: false },
});

const sql = `
CREATE TABLE IF NOT EXISTS agent_results (
  id SERIAL PRIMARY KEY,
  request_id VARCHAR(12) NOT NULL UNIQUE,
  processed_at TIMESTAMPTZ DEFAULT NOW(),
  agent_model VARCHAR(50),
  request_interpretation JSONB,
  validation JSONB,
  policy_evaluation JSONB,
  supplier_shortlist JSONB,
  suppliers_excluded JSONB,
  escalations JSONB,
  recommendation JSONB,
  audit_trail JSONB,
  status VARCHAR(30) DEFAULT 'completed',
  processing_time_ms INTEGER
);
`;

pool.query(sql)
  .then(() => { console.log('agent_results table created'); return pool.end(); })
  .catch(e => { console.error(e.message); pool.end(); });
