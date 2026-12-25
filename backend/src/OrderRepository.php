<?php
declare(strict_types=1);

final class OrderRepository
{
    public function __construct(private readonly PDO $db) {}

    public function find(string $number): ?array
    {
        $statement = $this->db->prepare('
            SELECT o.*, p.name AS payer_name, p.inn, p.kpp, p.address, p.email, p.is_fictional,
                   i.number AS invoice_number, i.filename AS invoice_filename, i.is_training
            FROM orders o
            JOIN payers p ON p.id = o.payer_id
            LEFT JOIN invoices i ON i.order_id = o.id
            WHERE o.number = :number
        ');
        $statement->execute(['number' => $number]);
        $row = $statement->fetch();
        if (!$row) {
            return null;
        }
        $itemsQuery = $this->db->prepare('SELECT * FROM order_items WHERE order_id = :id ORDER BY line_number');
        $itemsQuery->execute(['id' => $row['id']]);
        $items = [];
        $total = 0;
        $matched = 0;
        foreach ($itemsQuery as $item) {
            $quantity = (int) $item['quantity'];
            $price = $item['unit_price_kopecks'] === null ? null : (int) $item['unit_price_kopecks'];
            $lineTotal = $price === null ? null : $price * $quantity;
            if ($item['status'] === 'matched') {
                $matched++;
                $total += $lineTotal;
            }
            $items[] = [
                'id' => (int) $item['line_number'], 'clientName' => $item['client_name'],
                'supplierName' => $item['supplier_name'], 'supplierSku' => $item['supplier_sku'],
                'quantity' => $quantity, 'unit' => $item['unit'], 'unitPriceKopecks' => $price,
                'lineTotalKopecks' => $lineTotal, 'shippingEta' => $item['shipping_eta'], 'status' => $item['status'],
            ];
        }
        return [
            'number' => $row['number'], 'paymentStatus' => $row['payment_status'],
            'processingStage' => $row['processing_stage'],
            'processedCount' => $matched, 'totalCount' => count($items),
            'currency' => $row['currency'], 'totalKopecks' => $total,
            'payer' => [
                'name' => $row['payer_name'], 'inn' => $row['inn'], 'kpp' => $row['kpp'],
                'address' => $row['address'], 'email' => $row['email'], 'isFictional' => (bool) $row['is_fictional'],
                'note' => 'Вымышленные учебные реквизиты. Не для реальных платежей.',
            ],
            'invoice' => [
                'number' => $row['invoice_number'], 'filename' => $row['invoice_filename'],
                'url' => '/api/orders/' . rawurlencode($row['number']) . '/invoice',
                'isTraining' => (bool) $row['is_training'], 'note' => 'Учебный счёт. Не для реальных платежей.',
            ],
            'items' => $items, 'processingNote' => $row['processing_note'],
        ];
    }
}
