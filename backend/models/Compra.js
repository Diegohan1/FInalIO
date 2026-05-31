const db = require("../config/db");

const Compra = {
  async create(productoId, cantidad = 1, client) {
    const queryRunner = client || db;
    const result = await queryRunner.query(
      "INSERT INTO compras (producto_id, cantidad) VALUES ($1, $2) RETURNING id, producto_id, cantidad, fecha_compra",
      [productoId, cantidad]
    );
    return result.rows[0];
  },

  async findRecent(limit = 10) {
    const result = await db.query(
      "SELECT c.*, p.nombre, p.visualizador FROM compras c JOIN productos p ON c.producto_id = p.id ORDER BY c.fecha_compra DESC LIMIT $1",
      [limit]
    );
    return result.rows;
  },
};

module.exports = Compra;