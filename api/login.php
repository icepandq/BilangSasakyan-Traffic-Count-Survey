<?php
// POST {username,password} -> login | GET -> who am I | DELETE -> logout
require __DIR__ . '/_auth.php';

switch ($_SERVER['REQUEST_METHOD']) {
    case 'POST':
        $in = json_in();
        $username = trim((string)($in['username'] ?? ''));
        $password = (string)($in['password'] ?? '');
        if ($username === '' || $password === '') json_out(['error' => 'Username and password are required'], 422);
        $s = db()->prepare('SELECT id, name, username, role, password_hash FROM users WHERE username = ?');
        $s->execute([$username]);
        $u = $s->fetch();
        if (!$u || !password_verify($password, $u['password_hash'])) json_out(['error' => 'Wrong username or password'], 401);
        session_regenerate_id(true);
        $_SESSION['uid'] = (int)$u['id'];
        unset($u['password_hash']);
        json_out($u);

    case 'GET':
        json_out(require_login());

    case 'DELETE':
        $_SESSION = [];
        session_destroy();
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}
