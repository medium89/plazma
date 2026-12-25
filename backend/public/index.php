<?php
declare(strict_types=1);
require dirname(__DIR__) . '/src/OrderRepository.php';

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
function response(array $payload, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'GET' && $_SERVER['REQUEST_METHOD'] !== 'HEAD') {
    header('Allow: GET, HEAD');
    response(['error' => 'Метод не поддерживается'], 405);
}
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if ($path !== '/api/health' && !preg_match('~^/api/orders/([0-9]{1,12})(/invoice)?$~D', (string) $path, $match)) {
    response(['error' => 'Ресурс не найден'], 404);
}
try {
    $host = getenv('DB_HOST') ?: 'db';
    $name = getenv('DB_NAME') ?: 'plazma';
    $user = getenv('DB_USER') ?: 'plazma';
    $password = getenv('DB_PASSWORD') ?: '';
    $db = new PDO("mysql:host=$host;dbname=$name;charset=utf8mb4", $user, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 3,
    ]);
    if ($path === '/api/health') {
        $db->query('SELECT 1');
        response(['ok' => true]);
    }
    $order = (new OrderRepository($db))->find($match[1]);
    if ($order === null || !$order['payer']['isFictional'] || !$order['invoice']['isTraining']) {
        response(['error' => 'Заявка не найдена'], 404);
    }
    if (!empty($match[2])) {
        if ($order['processedCount'] === 0 || $order['invoice']['filename'] !== 'invoice-demo.pdf') {
            response(['error' => 'Счёт пока недоступен'], 404);
        }
        $file = dirname(__DIR__) . '/materials/invoice-demo.pdf';
        if (!is_file($file)) {
            response(['error' => 'Счёт не найден'], 404);
        }
        header('Content-Type: application/pdf');
        header('Content-Disposition: attachment; filename="invoice-demo.pdf"');
        header('Content-Length: ' . filesize($file));
        if ($_SERVER['REQUEST_METHOD'] === 'GET') readfile($file);
        exit;
    }
    response($order);
} catch (Throwable $e) {
    error_log('Plazma API: ' . get_class($e));
    response(['error' => 'Не удалось получить данные заявки'], 503);
}
