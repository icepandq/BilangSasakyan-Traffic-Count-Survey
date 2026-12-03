<?php
// Helper (never called directly). Login session + role checks.
require_once __DIR__ . '/db.php';

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'path' => '/']);
    session_start();
}

// The logged-in user, read fresh from the database (so role changes/deletions apply at once).
function current_user(): ?array {
    if (empty($_SESSION['uid'])) return null;
    $s = db()->prepare('SELECT id, name, username, role FROM users WHERE id = ?');
    $s->execute([(int)$_SESSION['uid']]);
    return $s->fetch() ?: null;
}

// 401 if not logged in.
function require_login(): array {
    $u = current_user();
    if (!$u) json_out(['error' => 'Not logged in'], 401);
    return $u;
}

// 401 if not logged in, 403 if the role is not allowed.
function require_role(string ...$roles): array {
    $u = require_login();
    if (!in_array($u['role'], $roles, true)) json_out(['error' => 'Your role cannot do this'], 403);
    return $u;
}
