const db = require("../config/db");

const Producto = {
  async findAll() {
    const result = await db.query(
      "SELECT id, nombre, visualizador, precio, stock FROM productos ORDER BY id ASC"
    );
    return result.rows;
  },

  async findById(id) {
    const result = await db.query(
      "SELECT id, nombre, visualizador, precio, stock FROM productos WHERE id = $1",
      [id]
    );
    return result.rows[0] || null;
  },

  async decrementStock(id, cantidad = 1, client) {
    const queryRunner = client || db;
    const result = await queryRunner.query(
      "UPDATE productos SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id, nombre, visualizador, precio, stock",
      [cantidad, id]
    );
    return result.rows[0] || null;
  },

  async incrementStock(id, cantidad = 20, client) {
    const result = await db.query(
      "UPDATE productos SET stock = stock + $1 WHERE id = $2 RETURNING id, nombre, visualizador, precio, stock",
      [cantidad, id]
    );
    return result.rows[0] || null;
  },

  async countLowStock() {
    const result = await db.query(
      "SELECT COUNT(*) as total FROM productos WHERE stock <= 5"
    );
    return parseInt(result.rows[0].total, 10);
  },

  async countTotal() {
    const result = await db.query("SELECT COUNT(*) as total FROM productos");
    return parseInt(result.rows[0].total, 10);
  },

  async getStats() {
    const totalResult = await db.query("SELECT COUNT(*) as total FROM productos");
    const lowStockResult = await db.query("SELECT COUNT(*) as total FROM productos WHERE stock <= 5");
    const recentCompras = await db.query(
      "SELECT COUNT(*) as total FROM compras WHERE fecha_compra > NOW() - INTERVAL '24 hours'"
    );
    return {
      totalProductos: parseInt(totalResult.rows[0].total, 10),
      alertasStockBajo: parseInt(lowStockResult.rows[0].total, 10),
      transaccionesRecientes: parseInt(recentCompras.rows[0].total, 10),
    };
  },
};

module.exports = Producto;