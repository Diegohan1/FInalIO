CREATE TABLE productos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    visualizador VARCHAR(50) NOT NULL,
    precio DECIMAL(10,2) NOT NULL CHECK (precio > 0),
    stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0)
);

CREATE TABLE compras (
    id SERIAL PRIMARY KEY,
    producto_id INT NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    cantidad INT NOT NULL DEFAULT 1 CHECK (cantidad > 0),
    fecha_compra TIMESTAMP DEFAULT NOW()
);

CREATE TABLE logs_auditoria (
    id SERIAL PRIMARY KEY,
    flujo VARCHAR(50) NOT NULL,
    nodo_origen VARCHAR(50),
    payload JSONB,
    resultado VARCHAR(20) NOT NULL,
    creado_en TIMESTAMP DEFAULT NOW()
);

CREATE TABLE logs_errores (
    id SERIAL PRIMARY KEY,
    flujo VARCHAR(50) NOT NULL,
    nodo_origen VARCHAR(50),
    mensaje_error TEXT,
    stack_trace TEXT,
    creado_en TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_compras_producto ON compras(producto_id);
CREATE INDEX idx_compras_fecha ON compras(fecha_compra);
CREATE INDEX idx_logs_auditoria_flujo ON logs_auditoria(flujo);
CREATE INDEX idx_logs_errores_flujo ON logs_errores(flujo);
CREATE INDEX idx_logs_auditoria_creado ON logs_auditoria(creado_en);
CREATE INDEX idx_logs_errores_creado ON logs_errores(creado_en);