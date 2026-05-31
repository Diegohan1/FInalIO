const db = require("../config/db");

const Log = {
  async createAuditoria({ flujo, nodo_origen, payload, resultado }) {
    const result = await db.query(
      "INSERT INTO logs_auditoria (flujo, nodo_origen, payload, resultado) VALUES ($1, $2, $3, $4) RETURNING *",
      [flujo, nodo_origen, payload, resultado]
    );
    return result.rows[0];
  },

  async createError({ flujo, nodo_origen, mensaje_error, stack_trace }) {
    const result = await db.query(
      "INSERT INTO logs_errores (flujo, nodo_origen, mensaje_error, stack_trace) VALUES ($1, $2, $3, $4) RETURNING *",
      [flujo, nodo_origen, mensaje_error, stack_trace]
    );
    return result.rows[0];
  },

  async findAuditoria(limit = 50, offset = 0) {
    const result = await db.query(
      "SELECT * FROM logs_auditoria ORDER BY creado_en DESC LIMIT $1 OFFSET $2",
      [limit, offset]
    );
    return result.rows;
  },

  async findErrores(limit = 50, offset = 0) {
    const result = await db.query(
      "SELECT * FROM logs_errores ORDER BY creado_en DESC LIMIT $1 OFFSET $2",
      [limit, offset]
    );
    return result.rows;
  },
};

module.exports = Log;