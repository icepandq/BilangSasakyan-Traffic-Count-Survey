<?php
// Count sites (survey head only)
//   GET [?id=] [?q=search&page=1&per_page=10]   POST {name, location_description}
//   PUT ?id= {name, location_description}       DELETE ?id=
require __DIR__ . '/_rules.php';

$user = require_role('survey_head');   // Rule 1 + 4
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;

function site_input(): array {
    $in = json_in();
    $name = trim((string)($in['name'] ?? ''));
    $loc = trim((string)($in['location_description'] ?? ''));
    if ($name === '' || mb_strlen($name) > 120) json_out(['error' => 'Name is required (max 120 characters)'], 422);
    if (mb_strlen($loc) > 255) json_out(['error' => 'Location description is too long (max 255)'], 422);
    return [$name, $loc];
}

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        if ($id) {
            $s = db()->prepare('SELECT * FROM count_sites WHERE id = ?');
            $s->execute([$id]);
            json_out($s->fetch() ?: json_out(['error' => 'Site not found'], 404));
        }
        $q = '%' . trim((string)($_GET['q'] ?? '')) . '%';
        $per = min(50, max(1, (int)($_GET['per_page'] ?? 20)));
        $page = max(1, (int)($_GET['page'] ?? 1));
        $c = db()->prepare('SELECT COUNT(*) FROM count_sites WHERE name LIKE ? OR location_description LIKE ?');
        $c->execute([$q, $q]);
        $s = db()->prepare("SELECT * FROM count_sites WHERE name LIKE ? OR location_description LIKE ? ORDER BY id LIMIT $per OFFSET " . (($page - 1) * $per));
        $s->execute([$q, $q]);
        json_out(['data' => $s->fetchAll(), 'page' => $page, 'per_page' => $per, 'total' => (int)$c->fetchColumn()]);

    case 'POST':
        [$name, $loc] = site_input();
        db()->prepare('INSERT INTO count_sites (name, location_description, created_by) VALUES (?, ?, ?)')->execute([$name, $loc, $user['id']]);
        json_out(['id' => (int)db()->lastInsertId(), 'name' => $name, 'location_description' => $loc], 201);

    case 'PUT':
        if (!$id) json_out(['error' => 'Missing id'], 400);
        [$name, $loc] = site_input();
        $s = db()->prepare('UPDATE count_sites SET name = ?, location_description = ? WHERE id = ?');
        $s->execute([$name, $loc, $id]);
        $e = db()->prepare('SELECT id FROM count_sites WHERE id = ?'); $e->execute([$id]);
        if (!$e->fetch()) json_out(['error' => 'Site not found'], 404);
        json_out(['ok' => true]);

    case 'DELETE':
        if (!$id) json_out(['error' => 'Missing id'], 400);
        $s = db()->prepare('DELETE FROM count_sites WHERE id = ?');
        $s->execute([$id]);
        if ($s->rowCount() === 0) json_out(['error' => 'Site not found'], 404);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
