export class ObjectDatabase {
  constructor(storage) {
    this.storage=storage;
    this.sql=storage.sql;
  }
  transactionSync(callback) {
    return this.storage.transactionSync(callback);
  }
  exec(statement) {
    this.sql.exec(statement).toArray();
  }
  prepare(statement) {
    const sql=this.sql;
    return {
      all: (...params)=>sql.exec(statement,...params.map(bind)).toArray(),
      get: (...params)=>sql.exec(statement,...params.map(bind)).toArray()[0],
      run: (...params)=>{
        sql.exec(statement,...params.map(bind)).toArray();
        const [{changes,id}]=sql.exec('SELECT changes() AS changes,last_insert_rowid() AS id').toArray();
        return {changes,lastInsertRowid:id};
      }
    };
  }
}
function bind(value) {
  if (ArrayBuffer.isView(value)) return value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength);
  return value;
}
