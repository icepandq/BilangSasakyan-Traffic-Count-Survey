<?php
// Helper (never called directly). Business rules from README.md.
require_once __DIR__ . '/_auth.php';

const VEHICLE_TYPES = ['tricycle', 'jeepney', 'car', 'truck', 'motorcycle'];

function find_session(int $id): array {
    $s = db()->prepare('SELECT * FROM sessions WHERE id = ?');
    $s->execute([$id]);
    return $s->fetch() ?: json_out(['error' => 'Session not found'], 404);
}

// Rules 2 and 3: an enumerator may change counts only on THEIR OWN session, and only while it is still 'assigned'.
function require_enumerator_can_edit(array $user, array $session): void {
    if ($user['role'] !== 'enumerator') json_out(['error' => 'Only the enumerator enters counts'], 403);
    if ((int)$session['enumerator_id'] !== (int)$user['id']) json_out(['error' => 'This session is assigned to another enumerator'], 403);
    if ($session['status'] === 'submitted') json_out(['error' => 'Session already submitted; it can no longer be edited'], 409);
}

// Rule 5: valid input.
function valid_quantity($q): bool { return is_int($q) && $q >= 0 && $q <= 100000; }
function valid_hour($h): bool { return is_int($h) && $h >= 0 && $h <= 23; }
function valid_date($d): bool {
    $x = is_string($d) ? DateTime::createFromFormat('Y-m-d', $d) : false;
    return $x && $x->format('Y-m-d') === $d;
}

// Key feature (rule 6): peak hour + share per vehicle type, computed here from SUBMITTED sessions only.
function site_results(int $siteId, ?string $fromDate = null, ?string $toDate = null): array {
    $sql = "SELECT se.start_hour, c.vehicle_type, SUM(c.quantity) AS qty
              FROM sessions se JOIN counts c ON c.session_id = se.id
             WHERE se.site_id = ? AND se.status = 'submitted'";
    $args = [$siteId];
    if ($fromDate !== null) { $sql .= ' AND se.session_date >= ?'; $args[] = $fromDate; }
    if ($toDate !== null) { $sql .= ' AND se.session_date <= ?'; $args[] = $toDate; }
    $s = db()->prepare($sql . ' GROUP BY se.start_hour, c.vehicle_type');
    $s->execute($args);
    $byHour = []; $byType = array_fill_keys(VEHICLE_TYPES, 0); $total = 0;
    foreach ($s->fetchAll() as $r) {
        $q = (int)$r['qty'];
        $byHour[(int)$r['start_hour']] = ($byHour[(int)$r['start_hour']] ?? 0) + $q;
        $byType[$r['vehicle_type']] += $q;
        $total += $q;
    }
    ksort($byHour);
    $peak = null;
    foreach ($byHour as $h => $q) if ($peak === null || $q > $byHour[$peak]) $peak = $h;   // ties -> earliest hour
    $share = [];
    foreach ($byType as $t => $q) $share[$t] = $total > 0 ? round($q / $total * 100, 1) : 0.0;
    return [
        'total_vehicles' => $total,
        'peak_hour' => $peak,
        'peak_hour_total' => $peak === null ? 0 : $byHour[$peak],
        'hour_totals' => $byHour,
        'vehicle_totals' => $byType,
        'vehicle_share_percent' => $share,
    ];
}
