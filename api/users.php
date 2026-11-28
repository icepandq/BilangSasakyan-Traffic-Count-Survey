<?php
// GET [?role=enumerator] -> list users (survey head only; used to assign sessions)
require __DIR__ . '/_auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_out(['error' => 'Method not allowed'], 405);
require_role('survey_head');
$role = $_GET['role'] ?? '';
if ($role !== '' && !in_array($role, ['survey_head', 'enumerator'], true)) json_out(['error' => 'Invalid role'], 422);
$s = db()->prepare('SELECT id, name, username, role FROM users WHERE (? = "" OR role = ?) ORDER BY name');
$s->execute([$role, $role]);
json_out($s->fetchAll());
