<?php
// KEY FEATURE (survey head only): GET [?site_id= &from_date= &to_date=] -> peak hour and vehicle share per site
require __DIR__ . '/_rules.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_out(['error' => 'Method not allowed'], 405);
require_role('survey_head');

$sid = isset($_GET['site_id']) ? (int)$_GET['site_id'] : null;
$fromDate = $_GET['from_date'] ?? null;
$toDate = $_GET['to_date'] ?? null;
if ($fromDate !== null && !valid_date($fromDate)) json_out(['error' => 'from_date must be YYYY-MM-DD'], 422);
if ($toDate !== null && !valid_date($toDate)) json_out(['error' => 'to_date must be YYYY-MM-DD'], 422);
if ($fromDate !== null && $toDate !== null && $fromDate > $toDate)
    json_out(['error' => 'from_date must be on or before to_date'], 422);
$s = db()->prepare('SELECT id, name FROM count_sites WHERE (? IS NULL OR id = ?) ORDER BY id');
$s->execute([$sid, $sid]);
$sites = $s->fetchAll();
if ($sid && !$sites) json_out(['error' => 'Site not found'], 404);
foreach ($sites as &$site) $site += site_results((int)$site['id'], $fromDate, $toDate);
json_out($sid ? $sites[0] : $sites);
