const Producto = require("../models/Producto");
const Compra = require("../models/Compra");
const Log = require("../models/Log");
const { pool } = require("../config/db");

async function notifyWebhook(producto) {
  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    const response = await fetch(`${webhookUrl}/webhook/stock-event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: producto.id,
        nombre: producto.nombre,
        visualizador: producto.visualizador,
        stock: producto.stock,
        precio: producto.precio,
        timestamp: new Date().toISOString(),
      }),
    });
    if (!response.ok) {
      console.error(`Webhook notification failed: ${response.status}`);
    }
  } catch (err) {
    console.error("Webhook notification error:", err.message);
  }
}

const productoController = {
  async index(req, res) {
    try {
      const productos = await Producto.findAll();
      res.json({ success: true, data: productos });
    } catch (error) {
      console.error("Error fetching productos:", error);
      res.status(500).json({ success: false, error: "Error interno del servidor" });
    }
  },

  async stats(req, res) {
    try {
      const stats = await Producto.getStats();
      res.json({ success: true, data: stats });
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ success: false, error: "Error interno del servidor" });
    }
  },
};

const compraController = {
  async create(req, res) {
    const { producto_id, cantidad = 1 } = req.body;

    if (!producto_id) {
      return res.status(400).json({ success: false, error: "producto_id es requerido" });
    }
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      return res.status(400).json({ success: false, error: "cantidad debe ser un entero positivo" });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");

      const lockResult = await client.query(
        "SELECT stock FROM productos WHERE id = $1 FOR UPDATE",
        [producto_id]
      );

      if (!lockResult.rows[0]) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, error: "Producto no encontrado" });
      }

      if (lockResult.rows[0].stock < cantidad) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          error: `Stock insuficiente. Stock disponible: ${lockResult.rows[0].stock}`,
        });
      }

      const updatedProducto = await Producto.decrementStock(producto_id, cantidad, client);
      const compra = await Compra.create(producto_id, cantidad, client);

      await client.query("COMMIT");

      notifyWebhook(updatedProducto).catch((err) =>
        console.error("Webhook dispatch error:", err.message)
      );

      res.status(201).json({ success: true, data: { compra, producto: updatedProducto } });
    } catch (error) {
      await client.query("ROLLBACK");
      console.error("Error creating compra:", error);
      res.status(500).json({ success: false, error: "Error interno del servidor" });
    } finally {
      client.release();
    }
  },
};

const reabastecerController = {
  async update(req, res) {
    const role = req.headers["x-role"];
    if (role !== "admin") {
      return res.status(403).json({ success: false, error: "Acceso denegado. Se requiere rol admin." });
    }

    const { producto_id, cantidad = 20 } = req.body;

    if (!producto_id) {
      return res.status(400).json({ success: false, error: "producto_id es requerido" });
    }

    try {
      const producto = await Producto.findById(producto_id);
      if (!producto) {
        return res.status(404).json({ success: false, error: "Producto no encontrado" });
      }

      const updatedProducto = await Producto.incrementStock(producto_id, cantidad, null);

      notifyWebhook(updatedProducto).catch((err) =>
        console.error("Webhook dispatch error:", err.message)
      );

      res.json({ success: true, data: updatedProducto });
    } catch (error) {
      console.error("Error reabasteciendo:", error);
      res.status(500).json({ success: false, error: "Error interno del servidor" });
    }
  },
};

const logController = {
  async index(req, res) {
    const { tipo = "auditoria", limit = 50, offset = 0 } = req.query;

    try {
      let data;
      if (tipo === "errores") {
        data = await Log.findErrores(parseInt(limit, 10), parseInt(offset, 10));
      } else {
        data = await Log.findAuditoria(parseInt(limit, 10), parseInt(offset, 10));
      }

      res.json({ success: true, data });
    } catch (error) {
      console.error("Error fetching logs:", error);
      res.status(500).json({ success: false, error: "Error interno del servidor" });
    }
  },
};

const webhookController = {
  async stockUpdate(req, res) {
    try {
      const payload = req.body;

      await Log.createAuditoria({
        flujo: "webhook-stock-update",
        nodo_origen: "app-backend",
        payload: JSON.stringify(payload),
        resultado: "SUCCESS",
      });

      res.json({ success: true, message: "Evento de stock registrado" });
    } catch (error) {
      console.error("Error processing webhook:", error);
      await Log.createError({
        flujo: "webhook-stock-update",
        nodo_origen: "app-backend",
        mensaje_error: error.message,
        stack_trace: error.stack,
      }).catch(() => {});

      res.status(500).json({ success: false, error: "Error interno del servidor" });
    }
  },
};

module.exports = {
  productoController,
  compraController,
  reabastecerController,
  logController,
  webhookController,
};