<?php
// Counts per vehicle type
//   GET ?session_id=                            (head: any session, enumerator: own only)
//   POST {session_id, vehicle_type, quantity}   (own enumerator, session still 'assigned')
//   PUT ?id= {quantity}  |  DELETE ?id=         (same)
require __DIR__ . '/_rules.php';

$user = require_login();
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;

function find_count(int $id): array {
    $s = db()->prepare('SELECT * FROM counts WHERE id = ?'); $s->execute([$id]);
    return $s->fetch() ?: json_out(['error' => 'Count not found'], 404);
}

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        $sid = (int)($_GET['session_id'] ?? 0);
        if (!$sid) json_out(['error' => 'session_id is required'], 400);
        $session = find_session($sid);
        if ($user['role'] === 'enumerator' && (int)$session['enumerator_id'] !== (int)$user['id'])
            json_out(['error' => 'This session is assigned to another enumerator'], 403);
        $s = db()->prepare('SELECT id, session_id, vehicle_type, quantity, updated_at FROM counts WHERE session_id = ? ORDER BY id');
        $s->execute([$sid]);
        json_out($s->fetchAll());

    case 'POST':
        $in = json_in();
        $sid = $in['session_id'] ?? null;
        if (!is_int($sid)) json_out(['error' => 'session_id must be a number'], 422);
        $session = find_session($sid);
        require_enumerator_can_edit($user, $session);
        if (!in_array($in['vehicle_type'] ?? '', VEHICLE_TYPES, true)) json_out(['error' => 'vehicle_type must be one of: ' . implode(', ', VEHICLE_TYPES)], 422);
        if (!valid_quantity($in['quantity'] ?? null)) json_out(['error' => 'quantity must be a whole number, 0 or more'], 422);
        $d = db()->prepare('SELECT id FROM counts WHERE session_id = ? AND vehicle_type = ?'); $d->execute([$sid, $in['vehicle_type']]);
        if ($d->fetch()) json_out(['error' => 'This vehicle type already has a count in this session; update it instead'], 409);
        db()->prepare('INSERT INTO counts (session_id, vehicle_type, quantity) VALUES (?, ?, ?)')->execute([$sid, $in['vehicle_type'], $in['quantity']]);
        json_out(['id' => (int)db()->lastInsertId()], 201);

    case 'PUT':
        if (!$id) json_out(['error' => 'Missing id'], 400);
        $count = find_count($id);
        require_enumerator_can_edit($user, find_session((int)$count['session_id']));
        $q = json_in()['quantity'] ?? null;
        if (!valid_quantity($q)) json_out(['error' => 'quantity must be a whole number, 0 or more'], 422);
        db()->prepare('UPDATE counts SET quantity = ? WHERE id = ?')->execute([$q, $id]);
        json_out(['ok' => true]);

    case 'DELETE':
        if (!$id) json_out(['error' => 'Missing id'], 400);
        $count = find_count($id);
        require_enumerator_can_edit($user, find_session((int)$count['session_id']));
        db()->prepare('DELETE FROM counts WHERE id = ?')->execute([$id]);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
