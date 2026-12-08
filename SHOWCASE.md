# BilangSasakyan: Traffic Count Survey

**Developer:** Luis Juaquin Oco (BSIT-3C)
**Stack:** React (Vite) + PHP API + MySQL

## The problem

Bagong Tanaw's planning office needs to know which intersections are busiest before deciding where to put traffic lights. Today, people stand at an intersection and tally vehicles on paper sheets, then someone types everything into a computer later. Encoding takes weeks, so decisions get delayed and typing mistakes creep in.

## What it does

BilangSasakyan replaces the paper sheets. Enumerators enter counts on their phones while on site, and the system works out the results automatically.

- **Count sites:** the survey head adds, edits, searches and deletes intersections.
- **Sessions:** the survey head schedules a session (date and start hour) for a site and assigns it to an enumerator.
- **Counts:** the enumerator enters a quantity for each vehicle type (tricycle, jeepney, car, truck, motorcycle) with +/- buttons, then submits the session. After submission it is locked.
- **Overview dashboard:** sessions, completion rate, vehicles counted, a donut chart of vehicle types, busiest hours and top sites, filterable by 7, 30 or 90 days.
- **Key feature, Results:** for every site, the **peak hour** (the hour with the most vehicles) and the **percentage share of each vehicle type**, plus vehicles per hour.

### Rules enforced by the PHP API

The server checks these, so they hold even if someone bypasses the React page:

1. Only the survey head manages sites and creates or assigns sessions.
2. An enumerator can only enter counts for sessions assigned to them (403 otherwise).
3. A submitted session can no longer be edited (409).
4. Every endpoint checks the logged-in role; logged-out users get 401.
5. A count needs a valid vehicle type and a whole number of 0 or more, one count per type per session (422 / 409).
6. Peak hour and vehicle share are computed in PHP from **submitted sessions only**.

## How to use it

### Demo logins

| Role | Username | Password |
| --- | --- | --- |
| Survey head | `head` | `head@123` |
| Enumerator | `enum1`, `enum2`, `enum3` | `enum@123` |

Sample credentials for testing only.

### As the survey head

1. Log in as `head`.
2. **Sites:** click **+ New site**, enter a name and location, and save. Use the search box to find sites.
3. **Sessions:** click **+ New session**, choose a site, an enumerator, a date and a start hour. Filter the list by site, date or status.
4. **Overview:** watch progress and totals update as enumerators submit.
5. **Results:** see each site's peak hour and vehicle share.

### As an enumerator

1. Log in as `enum1`.
2. Open **My sessions** and click **Enter counts** on an assigned session.
3. For each vehicle type, set the number with the +/- buttons or by typing, then click **Save**.
4. When finished, click **Submit session**. The session is then locked.

## Run it locally

```bash
cd frontend
npm install
npm run dev        # opens at http://localhost:5173
```

The PHP API lives in `api/` and the database is created from `database.sql`. Run them on your PHP and MySQL server and set the credentials in `api/config.local.php`.

## Testing

The API was tested with a Postman collection (`.postman/`). The latest run passed all 33 tests, including the failure cases that prove the rules above: editing a submitted session returns 409, and an enumerator opening Results returns 403.

![Postman run: 33 of 33 tests passed](img/Screenshot%202026-11-28%20233309.png)

UWU
