-- Ampliaciones aditivas. No se eliminan usuarios, productos ni pedidos existentes.
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_email_normalizado_key
    ON usuarios (LOWER(BTRIM(email)));

CREATE TABLE IF NOT EXISTS sesiones (
    token_hash CHAR(64) PRIMARY KEY,
    id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    vence_en TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sesiones_usuario_idx ON sesiones(id_usuario);
CREATE INDEX IF NOT EXISTS sesiones_vencimiento_idx ON sesiones(vence_en);

ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS vence_en TIMESTAMPTZ;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS confirma_mayoria_edad BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE pedidos SET vence_en = fecha + INTERVAL '30 minutes' WHERE vence_en IS NULL AND estado = 'pendiente_pago';
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS chk_pedidos_estado;
ALTER TABLE pedidos ADD CONSTRAINT chk_pedidos_estado CHECK (
    estado IN ('pendiente_pago', 'confirmado', 'en_preparacion', 'enviado', 'entregado', 'cancelado', 'vencido')
);
CREATE UNIQUE INDEX IF NOT EXISTS pedidos_idempotencia_key ON pedidos(id_usuario, idempotency_key);
CREATE INDEX IF NOT EXISTS pedidos_usuario_fecha_idx ON pedidos(id_usuario, fecha DESC);
CREATE INDEX IF NOT EXISTS pedidos_vencimiento_idx ON pedidos(vence_en) WHERE estado = 'pendiente_pago';
CREATE INDEX IF NOT EXISTS reservas_disponibles_idx ON reservas_stock(id_producto, vence_en) WHERE estado = 'activa';
ALTER TABLE detalles_pedido ADD COLUMN IF NOT EXISTS producto_nombre VARCHAR(150);
ALTER TABLE detalles_pedido ADD COLUMN IF NOT EXISTS presentacion_ml INTEGER;
UPDATE detalles_pedido d SET producto_nombre = p.nombre, presentacion_ml = p.presentacion_ml
FROM productos p WHERE p.id_producto = d.id_producto AND d.producto_nombre IS NULL;
ALTER TABLE detalles_pedido ALTER COLUMN producto_nombre SET NOT NULL;
ALTER TABLE detalles_pedido ALTER COLUMN presentacion_ml SET NOT NULL;
