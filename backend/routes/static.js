const express = require("express");
const path = require("path");

const router = express.Router();

// Serve static files from the `public` volume mounted by docker-compose
router.use("/admin", express.static(path.join(__dirname, "../public/admin")));
router.use("/user", express.static(path.join(__dirname, "../public/user")));

module.exports = router;