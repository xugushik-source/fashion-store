export function withTransaction(db, callback) {
  if (db.transactionSync) return db.transactionSync(callback);
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = callback();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
