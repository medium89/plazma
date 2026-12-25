CREATE TABLE payers (
    id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    inn VARCHAR(12) NOT NULL,
    kpp VARCHAR(9) NOT NULL,
    address VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    is_fictional BOOLEAN NOT NULL DEFAULT TRUE
) CHARACTER SET utf8mb4;

CREATE TABLE orders (
    id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    number VARCHAR(32) NOT NULL UNIQUE,
    payer_id BIGINT UNSIGNED NOT NULL,
    processing_stage ENUM('accepted','matching','offered','confirmed') NOT NULL,
    payment_status ENUM('unpaid','paid') NOT NULL,
    currency CHAR(3) NOT NULL,
    processing_note VARCHAR(500) NOT NULL,
    CONSTRAINT order_payer FOREIGN KEY (payer_id) REFERENCES payers(id)
) CHARACTER SET utf8mb4;

CREATE TABLE order_items (
    order_id BIGINT UNSIGNED NOT NULL,
    line_number INT UNSIGNED NOT NULL,
    client_name VARCHAR(500) NOT NULL,
    supplier_name VARCHAR(500) NULL,
    supplier_sku VARCHAR(80) NULL,
    quantity INT UNSIGNED NOT NULL,
    unit VARCHAR(30) NOT NULL,
    unit_price_kopecks BIGINT UNSIGNED NULL,
    shipping_eta VARCHAR(255) NULL,
    status ENUM('matched','pending') NOT NULL,
    PRIMARY KEY (order_id,line_number),
    CONSTRAINT item_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT positive_quantity CHECK (quantity > 0),
    CONSTRAINT consistent_offer CHECK (
        (status = 'matched' AND supplier_name IS NOT NULL AND unit_price_kopecks IS NOT NULL)
        OR (status = 'pending' AND supplier_name IS NULL AND supplier_sku IS NULL AND unit_price_kopecks IS NULL AND shipping_eta IS NULL)
    )
) CHARACTER SET utf8mb4;

CREATE TABLE invoices (
    id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    order_id BIGINT UNSIGNED NOT NULL UNIQUE,
    number VARCHAR(50) NOT NULL UNIQUE,
    filename VARCHAR(255) NOT NULL,
    is_training BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT invoice_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4;
