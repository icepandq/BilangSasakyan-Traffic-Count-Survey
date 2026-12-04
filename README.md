## My system: BilangSasakyan: Traffic Count Survey

**Developer:** Luis Juaquin Oco (BSIT-3C)

### The problem in my own words
The planning office of Bagong Tanaw needs to know which intersections are busiest before it decides where to put traffic lights. Right now, people stand at the intersection and tally vehicles on paper sheets, and someone has to type all of it into a computer later, which takes weeks. My system lets enumerators enter the counts on their phones while on site, and the computer works out the totals, the busiest hour and the share of each vehicle type automatically.

### Roles
| Role | What they can do |
| --- | --- |
| Survey head | Log in, view the project overview and date-filtered traffic analytics, add, edit, view and delete count sites, create sessions (date and hour) and assign them to an enumerator, view all counts, and see the peak hour and vehicle share results for every site. |
| Enumerator | Log in, see only the sessions assigned to them, enter and update vehicle counts for those sessions, and submit a session when done. Cannot manage sites or see other enumerators' sessions. |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| users | id, name, username, password_hash, role (survey_head / enumerator), created_at |
| count_sites | id, name, location_description, created_by (user id), created_at |
| sessions | id, site_id, enumerator_id (user id), session_date, start_hour, status (assigned / submitted), created_at |
| counts | id, session_id, vehicle_type (tricycle / jeepney / car / truck / motorcycle), quantity, updated_at |

### Key feature
The system finds the peak hour of each site (the hour with the most vehicles) and the percentage share of each vehicle type (tricycles, jeepneys, cars, trucks, motorcycles). It has to be computed and enforced in PHP because React runs in the user's browser and can be changed or bypassed, so the real totals, and the rules about who may enter or edit counts, must be checked on the server against the database.

### Rules (who can do what)
1. Only the survey head can create, edit and delete count sites, and only the survey head can create sessions and assign them to an enumerator.
2. An enumerator can enter counts only for sessions assigned to them; the PHP API rejects any attempt on another enumerator's session (403).
3. Once a session is submitted, the enumerator can no longer edit it or its counts (409).
4. Every PHP endpoint checks the logged-in user's role before doing anything, and users who are not logged in are refused (401).
5. A count needs a valid vehicle type and a whole-number quantity of 0 or more, and each vehicle type can have only one count per session (422 / 409).
6. Peak hour and vehicle share are computed in PHP from submitted sessions only.

### Demo logins
| Username | Password | Role |
| --- | --- | --- |
| head | head@123 | Survey head |
| enum1, enum2, enum3 | enum@123 | Enumerator |
