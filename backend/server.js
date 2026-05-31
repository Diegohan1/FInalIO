const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const path = require("path");

const apiRoutes = require("./routes/api");
const staticRoutes = require("./routes/static");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(morgan("combined"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", apiRoutes);
app.use(staticRoutes);

app.get("/", (req, res) => {
  res.redirect("/user");
});

app.use((err, req, res, _next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, error: "Error interno del servidor" });
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Servidor corriendo en http://0.0.0.0:${PORT}`);
});

process.on("SIGTERM", () => {
  console.log("SIGTERM received, shutting down gracefully...");
  server.close(() => {
    process.exit(0);
  });
});

module.exports = app;