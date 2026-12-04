<?php
// Sessions
//   GET [?id=] [?site_id= &date= &from_date= &to_date= &status= &page= &per_page=] (head: all, enumerator: only their own)
//   POST {site_id, enumerator_id, session_date, start_hour}    (head only)
//   PUT ?id= {site_id, enumerator_id, session_date, start_hour} (head)  |  PUT ?id= {status:"submitted"} (own enumerator)
//   DELETE ?id=                                                 (head only)
require __DIR__ . '/_rules.php';

$user = require_login();
$isHead = $user['role'] === 'survey_head';
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;

const SESSION_SELECT = "SELECT se.*, s.name AS site_name, u.name AS enumerator_name
                          FROM sessions se JOIN count_sites s ON s.id = se.site_id JOIN users u ON u.id = se.enumerator_id";

function session_input(): array {
    $in = json_in();
    $site = $in['site_id'] ?? null; $enum = $in['enumerator_id'] ?? null;
    $date = $in['session_date'] ?? null; $hour = $in['start_hour'] ?? null;
    if (!is_int($site) || !is_int($enum)) json_out(['error' => 'site_id and enumerator_id must be numbers'], 422);
    if (!valid_date($date)) json_out(['error' => 'session_date must be YYYY-MM-DD'], 422);
    if (!valid_hour($hour)) json_out(['error' => 'start_hour must be 0 to 23'], 422);
    $a = db()->prepare('SELECT id FROM count_sites WHERE id = ?'); $a->execute([$site]);
    if (!$a->fetch()) json_out(['error' => 'Site does not exist'], 422);
    $b = db()->prepare("SELECT id FROM users WHERE id = ? AND role = 'enumerator'"); $b->execute([$enum]);
    if (!$b->fetch()) json_out(['error' => 'enumerator_id must be an enumerator'], 422);
    return [$site, $enum, $date, $hour];
}

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        if ($id) {
            $s = db()->prepare(SESSION_SELECT . ' WHERE se.id = ?'); $s->execute([$id]);
            $row = $s->fetch() ?: json_out(['error' => 'Session not found'], 404);
            if (!$isHead && (int)$row['enumerator_id'] !== (int)$user['id']) json_out(['error' => 'This session is assigned to another enumerator'], 403);
            json_out($row);
        }
        $where = []; $args = [];
        if (!$isHead) { $where[] = 'se.enumerator_id = ?'; $args[] = $user['id']; }   // Rule 2: only their own
        if (!empty($_GET['site_id'])) { $where[] = 'se.site_id = ?'; $args[] = (int)$_GET['site_id']; }
        if (!empty($_GET['date'])) { $where[] = 'se.session_date = ?'; $args[] = (string)$_GET['date']; }
        $fromDate = $_GET['from_date'] ?? null;
        $toDate = $_GET['to_date'] ?? null;
        if ($fromDate !== null && !valid_date($fromDate)) json_out(['error' => 'from_date must be YYYY-MM-DD'], 422);
        if ($toDate !== null && !valid_date($toDate)) json_out(['error' => 'to_date must be YYYY-MM-DD'], 422);
        if ($fromDate !== null && $toDate !== null && $fromDate > $toDate)
            json_out(['error' => 'from_date must be on or before to_date'], 422);
        if ($fromDate !== null) { $where[] = 'se.session_date >= ?'; $args[] = $fromDate; }
        if ($toDate !== null) { $where[] = 'se.session_date <= ?'; $args[] = $toDate; }
        if (!empty($_GET['status'])) {
            if (!in_array($_GET['status'], ['assigned', 'submitted'], true)) json_out(['error' => 'Invalid status'], 422);
            $where[] = 'se.status = ?'; $args[] = $_GET['status'];
        }
        $w = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $per = min(50, max(1, (int)($_GET['per_page'] ?? 20)));
        $page = max(1, (int)($_GET['page'] ?? 1));
        $c = db()->prepare('SELECT COUNT(*) FROM sessions se' . $w); $c->execute($args);
        $s = db()->prepare(SESSION_SELECT . $w . " ORDER BY se.session_date DESC, se.start_hour ASC, se.id DESC LIMIT $per OFFSET " . (($page - 1) * $per));
        $s->execute($args);
        json_out(['data' => $s->fetchAll(), 'page' => $page, 'per_page' => $per, 'total' => (int)$c->fetchColumn()]);

    case 'POST':
        require_role('survey_head');
        [$site, $enum, $date, $hour] = session_input();
        db()->prepare('INSERT INTO sessions (site_id, enumerator_id, session_date, start_hour) VALUES (?, ?, ?, ?)')->execute([$site, $enum, $date, $hour]);
        json_out(['id' => (int)db()->lastInsertId(), 'status' => 'assigned'], 201);

    case 'PUT':
        if (!$id) json_out(['error' => 'Missing id'], 400);
        $session = find_session($id);
        if ($isHead) {
            [$site, $enum, $date, $hour] = session_input();
            db()->prepare('UPDATE sessions SET site_id = ?, enumerator_id = ?, session_date = ?, start_hour = ? WHERE id = ?')->execute([$site, $enum, $date, $hour, $id]);
            json_out(['ok' => true]);
        }
        // Enumerator: the only change allowed is submitting their own, still-assigned session.
        require_enumerator_can_edit($user, $session);
        if ((json_in()['status'] ?? '') !== 'submitted') json_out(['error' => 'Enumerators can only set status to "submitted"'], 422);
        db()->prepare("UPDATE sessions SET status = 'submitted' WHERE id = ?")->execute([$id]);
        json_out(['ok' => true, 'status' => 'submitted']);

    case 'DELETE':
        require_role('survey_head');
        if (!$id) json_out(['error' => 'Missing id'], 400);
        find_session($id);
        db()->prepare('DELETE FROM sessions WHERE id = ?')->execute([$id]);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
