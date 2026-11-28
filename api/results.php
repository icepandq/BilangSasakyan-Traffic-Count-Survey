<?php
// KEY FEATURE (survey head only): GET [?site_id=] -> peak hour and vehicle share per site
require __DIR__ . '/_rules.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_out(['error' => 'Method not allowed'], 405);
require_role('survey_head');

$sid = isset($_GET['site_id']) ? (int)$_GET['site_id'] : null;
$s = db()->prepare('SELECT id, name FROM count_sites WHERE (? IS NULL OR id = ?) ORDER BY id');
$s->execute([$sid, $sid]);
$sites = $s->fetchAll();
if ($sid && !$sites) json_out(['error' => 'Site not found'], 404);
foreach ($sites as &$site) $site += site_results((int)$site['id']);
json_out($sid ? $sites[0] : $sites);
