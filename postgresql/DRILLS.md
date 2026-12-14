# PostgreSQL drills

60 drills across the five phases of [ROADMAP.md](ROADMAP.md). Type every query yourself.

> **The solutions below were never executed.** They are written from the schema files only.
> If a solution errors, or its result does not match the expected shape, do not assume you are
> wrong: check it, then record the mismatch in [notes.md](notes.md) under "Drill mismatches".

## How to use a drill

1. Read the question and the expected shape. Do not open the hint.
2. Write the query in `practice\phaseN\Snn-name.sql` and run it with `psql -f`.
3. Check the shape: columns, rough row count, and the invariant. The invariant is a second query
   you write yourself.
4. Stuck after 20 minutes: open the hint. Still stuck: open the solution, close it, and mark the
   drill as assisted when you press Done in the dashboard. Write it again from memory the next day.
5. From phase 3 on, run `EXPLAIN (ANALYZE, BUFFERS)` on your final query.

Difficulty: easy 10 min, medium 20 min, hard 35 min.

## Before the first drill

Look at what you really have. The schema below was read from the dump files in `database\`.

```text
psql -U postgres -d pagila       then  \dt public.*
psql -U postgres -d demo_medium  then  \dt bookings.*
```

**pagila** (schema `public`): `actor`, `film`, `film_actor`, `category`, `film_category`,
`language`, `inventory`, `rental`, `payment` (range-partitioned by `payment_date`, one partition
per month), `customer`, `staff`, `store`, `address`, `city`, `country`.
Roughly: 1,000 films, 200 actors, 16 categories, about 1,000 customers, about 4,600 inventory
rows, about 52,000 rentals and about 51,000 payments. Rental and payment dates start in 2022.
`film.original_language_id` is NULL in every row. There is no `film_embedding` table.

**demo_medium / demo_large** (schema `bookings`, the 2017-08-15 edition of the airline demo):

| Table | Key | Columns |
|---|---|---|
| `bookings` | `book_ref` | `book_date timestamptz`, `total_amount numeric` |
| `tickets` | `ticket_no` | `book_ref`, `passenger_id`, `passenger_name`, `contact_data jsonb` |
| `ticket_flights` | `(ticket_no, flight_id)` | `fare_conditions`, `amount` |
| `flights` | `flight_id`; unique `(flight_no, scheduled_departure)` | `scheduled_departure`, `scheduled_arrival`, `departure_airport`, `arrival_airport`, `status`, `aircraft_code`, `actual_departure`, `actual_arrival` |
| `boarding_passes` | `(ticket_no, flight_id)`; unique `(flight_id, boarding_no)` and `(flight_id, seat_no)` | `boarding_no`, `seat_no` |
| `seats` | `(aircraft_code, seat_no)` | `fare_conditions` |
| `aircrafts_data` | `aircraft_code` | `model jsonb`, `range` |
| `airports_data` | `airport_code` | `airport_name jsonb`, `city jsonb`, `coordinates point`, `timezone` |

Views: `aircrafts` and `airports` (the English text taken out of the JSON), `flights_v`, `routes`.
`flights.status` is one of `Scheduled`, `On Time`, `Delayed`, `Departed`, `Arrived`, `Cancelled`.
`fare_conditions` is one of `Economy`, `Comfort`, `Business`.
`bookings.now()` returns the demo's "today": 2017-08-15 18:00 Moscow time.

Row counts read from the dumps: `demo_medium` has 33,121 flights, about 263,000 bookings,
367,000 tickets, 1,046,000 ticket_flights and 580,000 boarding passes. `demo_large` has 65,664
flights (2017-05 to 2017-09), about 593,000 bookings, 829,000 tickets, 2,360,000 ticket_flights
and 1,894,000 boarding passes.

If `\dt bookings.*` shows other tables or columns (a newer edition of the demo renames things),
write the differences in `notes.md` and adapt the queries. If a view fails with
`unrecognized configuration parameter "bookings.lang"`, run `SET bookings.lang = 'en';`.

Every airline query below writes `bookings.` in front of the table name, so it works whatever
your `search_path` is. Drills that create objects use a `scratch` schema:

```sql
CREATE SCHEMA IF NOT EXISTS scratch;
```

Timestamps are `timestamptz`. `::date` and `date_trunc` use your session's `TimeZone`, so run
`SHOW TimeZone;` once and keep it fixed while you compare numbers.

## Index

| Phase | Drills | Database |
|---|---|---|
| 1 Foundations | S01–S12 | `pagila` |
| 2 Intermediate | S13–S24 | `pagila`, `demo_medium` |
| 3 Interview-hard | S25–S42 | `demo_medium` |
| 4 Internals and performance | S43–S56 | `demo_large` |
| 5 Design | S57–S60 | `demo_large`, scratch tables |

---

## Phase 1 · Foundations (`pagila`)

### S01 · Top ten customers by spend (phase 1, easy)

Who are the ten customers who have paid the most in total?

**Shape:** `customer_id, first_name, last_name, total`. 10 rows, highest total first.
**Invariant:** no customer outside the list has a larger total; the ten totals add up to less
than `SELECT sum(amount) FROM payment`.

<details><summary>Hint</summary>

Join `customer` to `payment`, group by the customer, order by the sum. Add a tie-breaker.

</details>

<details><summary>Solution</summary>

```sql
SELECT c.customer_id, c.first_name, c.last_name, sum(p.amount) AS total
FROM customer c
JOIN payment p ON p.customer_id = c.customer_id
GROUP BY c.customer_id
ORDER BY total DESC, c.customer_id
LIMIT 10;
```

Why: grouping by the primary key lets you select the other `customer` columns, and the second
sort key makes the result the same on every run.

</details>

### S02 · Films never rented (phase 1, easy)

Which films have never been rented, including films the stores do not stock at all?

**Shape:** `film_id, title`. A few dozen rows.
**Invariant:** row count = `count(*) FROM film` minus the number of distinct films that appear
in `rental` through `inventory`.

<details><summary>Hint</summary>

A film is rented through `inventory`. Ask for films where no such rental exists.

</details>

<details><summary>Solution</summary>

```sql
SELECT f.film_id, f.title
FROM film f
WHERE NOT EXISTS (
    SELECT 1
    FROM inventory i
    JOIN rental r ON r.inventory_id = i.inventory_id
    WHERE i.film_id = f.film_id
)
ORDER BY f.film_id;
```

Why: `NOT EXISTS` is an anti-join; it keeps films with no inventory as well as films whose
copies were never rented, and it is safe when NULLs are around.

</details>

### S03 · Revenue per store per month (phase 1, medium)

How much revenue did each store make in each calendar month? A payment belongs to the store
that owns the rented copy.

**Shape:** `store_id, month, revenue`. One row per store and month that had payments.
**Invariant:** `sum(revenue)` over the whole result equals `SELECT sum(amount) FROM payment`.

<details><summary>Hint</summary>

`payment` → `rental` → `inventory` gives the store. `date_trunc('month', ...)` gives the bucket.

</details>

<details><summary>Solution</summary>

```sql
SELECT i.store_id,
       date_trunc('month', p.payment_date) AS month,
       sum(p.amount) AS revenue
FROM payment p
JOIN rental r ON r.rental_id = p.rental_id
JOIN inventory i ON i.inventory_id = r.inventory_id
GROUP BY i.store_id, date_trunc('month', p.payment_date)
ORDER BY i.store_id, month;
```

Why: both joins are many-to-one, so no payment is counted twice and the grand total survives.

</details>

### S04 · Rentals still out (phase 1, easy)

How many rentals have not been returned? Then run the same count with `return_date = NULL` and
explain the result.

**Shape:** one row: `total, returned, still_out`.
**Invariant:** `returned + still_out = total`. The `= NULL` version returns 0.

<details><summary>Hint</summary>

`count(column)` skips NULLs. `count(*)` does not.

</details>

<details><summary>Solution</summary>

```sql
SELECT count(*) AS total,
       count(return_date) AS returned,
       count(*) - count(return_date) AS still_out
FROM rental;

SELECT count(*) FROM rental WHERE return_date = NULL;
SELECT count(*) FROM rental WHERE return_date IS NULL;
```

Why: `x = NULL` is never true, it is unknown, and `WHERE` keeps only rows where the condition
is true.

</details>

### S05 · The NOT IN trap (phase 1, medium)

List the languages that are not the original language of any film. Write it with `NOT IN`
first, look at the result, then fix it.

**Shape:** `language_id, name`. The correct answer has one row per language (6).
**Invariant:** the `NOT IN` version returns 0 rows because `film.original_language_id` holds
NULLs; the fixed version returns every row of `language`.

<details><summary>Hint</summary>

`x NOT IN (1, NULL)` is `x <> 1 AND x <> NULL`. What is the value of the second part?

</details>

<details><summary>Solution</summary>

```sql
SELECT l.language_id, l.name
FROM language l
WHERE l.language_id NOT IN (SELECT f.original_language_id FROM film f);

SELECT l.language_id, l.name
FROM language l
WHERE NOT EXISTS (
    SELECT 1 FROM film f WHERE f.original_language_id = l.language_id
)
ORDER BY l.language_id;
```

Why: one NULL in the list makes `NOT IN` unknown for every row that is not in the list, so
nothing passes; `NOT EXISTS` only asks whether a matching row exists.

</details>

### S06 · Busy actors (phase 1, easy)

Which actors appear in more than 35 films?

**Shape:** `actor_id, first_name, last_name, films`. A handful to a few dozen rows.
**Invariant:** every `films` value is above 35; the largest equals
`max(count)` from `film_actor` grouped by actor.

<details><summary>Hint</summary>

`WHERE` filters rows before grouping. A condition on a count goes somewhere else.

</details>

<details><summary>Solution</summary>

```sql
SELECT a.actor_id, a.first_name, a.last_name, count(*) AS films
FROM actor a
JOIN film_actor fa ON fa.actor_id = a.actor_id
GROUP BY a.actor_id
HAVING count(*) > 35
ORDER BY films DESC, a.actor_id;
```

Why: `HAVING` runs after the groups are built, so it is the only place an aggregate condition
can live.

</details>

### S07 · Categories with long films (phase 1, medium)

Which categories have an average film length above the average length of all films?

**Shape:** `category, films, avg_length`. Fewer than 16 rows.
**Invariant:** every `avg_length` is above `SELECT avg(length) FROM film`.

<details><summary>Hint</summary>

A scalar subquery is allowed inside `HAVING`.

</details>

<details><summary>Solution</summary>

```sql
SELECT c.name AS category,
       count(*) AS films,
       round(avg(f.length), 1) AS avg_length
FROM category c
JOIN film_category fc ON fc.category_id = c.category_id
JOIN film f ON f.film_id = fc.film_id
GROUP BY c.name
HAVING avg(f.length) > (SELECT avg(length) FROM film)
ORDER BY avg_length DESC, category;
```

Why: the subquery is computed once and compared with each group's average.

</details>

### S08 · Open rentals per customer, zeros included (phase 1, medium)

For every customer, how many rentals are still out? Customers with none must appear with 0.

**Shape:** `customer_id, open_rentals`. One row per customer.
**Invariant:** row count = `count(*) FROM customer`; `sum(open_rentals)` = `still_out` from S04.

<details><summary>Hint</summary>

Where does the "not returned" condition go: `ON` or `WHERE`? Try both and count the rows.

</details>

<details><summary>Solution</summary>

```sql
SELECT c.customer_id, count(r.rental_id) AS open_rentals
FROM customer c
LEFT JOIN rental r
       ON r.customer_id = c.customer_id
      AND r.return_date IS NULL
GROUP BY c.customer_id
ORDER BY open_rentals DESC, c.customer_id;
```

Why: a filter on the right table in `WHERE` throws away the NULL-extended rows and turns the
`LEFT JOIN` into an inner join; in `ON` it only decides what matches. `count(r.rental_id)`
gives 0 for the unmatched customers, `count(*)` would give 1.

</details>

### S09 · Actor pairs (phase 1, medium)

Which ten pairs of actors have appeared together in the most films?

**Shape:** `actor_a, actor_b, films_together`. 10 rows; `actor_a < actor_b` on every row.
**Invariant:** no pair is listed twice in either order, and no actor is paired with themselves.

<details><summary>Hint</summary>

Join `film_actor` to itself on the film. One inequality removes both self-pairs and mirrored pairs.

</details>

<details><summary>Solution</summary>

```sql
SELECT fa1.actor_id AS actor_a,
       fa2.actor_id AS actor_b,
       count(*) AS films_together
FROM film_actor fa1
JOIN film_actor fa2
  ON fa2.film_id = fa1.film_id
 AND fa2.actor_id > fa1.actor_id
GROUP BY fa1.actor_id, fa2.actor_id
ORDER BY films_together DESC, actor_a, actor_b
LIMIT 10;
```

Why: `>` keeps each unordered pair exactly once.

</details>

### S10 · Stable paging (phase 1, easy)

Show page 3 of the film list, 20 films per page, longest films first.

**Shape:** `film_id, title, length`. 20 rows.
**Invariant:** pages 1 to 50 together contain every film exactly once. Test that by removing
the tie-breaker and finding a film that shows up on two pages or on none.

<details><summary>Hint</summary>

Many films share a length. What decides their order? And where do NULL lengths sort in `DESC`?

</details>

<details><summary>Solution</summary>

```sql
SELECT film_id, title, length
FROM film
ORDER BY length DESC NULLS LAST, film_id
LIMIT 20 OFFSET 40;
```

Why: without a unique tie-breaker the order of equal rows is not defined, so pages can overlap;
`DESC` puts NULLs first unless you say `NULLS LAST`.

</details>

### S11 · Revenue per category (phase 1, medium)

What are the five film categories with the highest revenue?

**Shape:** `category, revenue`. 5 rows.
**Invariant:** without the `LIMIT`, the revenues add up to `sum(amount) FROM payment`, as long
as every film has exactly one category. Check that assumption with a `GROUP BY film_id HAVING
count(*) > 1` on `film_category`.

<details><summary>Hint</summary>

Five tables: `category`, `film_category`, `inventory`, `rental`, `payment`. `film` is not needed.

</details>

<details><summary>Solution</summary>

```sql
SELECT c.name AS category, sum(p.amount) AS revenue
FROM payment p
JOIN rental r ON r.rental_id = p.rental_id
JOIN inventory i ON i.inventory_id = r.inventory_id
JOIN film_category fc ON fc.film_id = i.film_id
JOIN category c ON c.category_id = fc.category_id
GROUP BY c.name
ORDER BY revenue DESC, category
LIMIT 5;
```

Why: `film_category.film_id` joins straight to `inventory.film_id`; if a film had two
categories its payments would be counted twice, which is why the invariant matters.

</details>

### S12 · Counting with NULLs and empty strings (phase 1, easy)

In `address`: how many rows, how many have a non-NULL `address2`, how many have a non-empty
`address2`, how many distinct districts, and how many rows lack a usable postal code?

**Shape:** one row with five numbers.
**Invariant:** `address2_filled <= address2_not_null <= addresses`.

<details><summary>Hint</summary>

`NULLIF(x, '')` turns an empty string into NULL, and `count(x)` skips NULLs.

</details>

<details><summary>Solution</summary>

```sql
SELECT count(*) AS addresses,
       count(address2) AS address2_not_null,
       count(NULLIF(address2, '')) AS address2_filled,
       count(DISTINCT district) AS districts,
       count(*) - count(NULLIF(postal_code, '')) AS postal_missing
FROM address;
```

Why: NULL and `''` are different values in PostgreSQL, and real data usually has both.

</details>

---

## Phase 2 · Intermediate (`pagila`, then `demo_medium`)

### S13 · Longer than its rating's average (phase 2, medium)

Which films are longer than the average film of the same rating?

**Shape:** `film_id, title, rating, length`. Roughly half of the films.
**Invariant:** for any rating, every listed length is above that rating's average.

<details><summary>Hint</summary>

A correlated subquery sees the outer row. Then rewrite it with a derived table of averages and
compare the plans.

</details>

<details><summary>Solution</summary>

```sql
SELECT f.film_id, f.title, f.rating, f.length
FROM film f
WHERE f.length > (
    SELECT avg(f2.length) FROM film f2 WHERE f2.rating = f.rating
)
ORDER BY f.rating, f.length DESC, f.film_id;
```

Why: the inner query is logically evaluated once per outer row; films with a NULL rating or
length drop out because the comparison is unknown.

</details>

### S14 · Customers who rented a horror film (phase 2, medium)

Which customers have rented at least one film in the `Horror` category?

**Shape:** `customer_id, first_name, last_name`. One row per customer, no duplicates.
**Invariant:** same row count as `count(DISTINCT r.customer_id)` over the plain join version.

<details><summary>Hint</summary>

A join would repeat a customer once per horror rental. `EXISTS` stops at the first match.

</details>

<details><summary>Solution</summary>

```sql
SELECT c.customer_id, c.first_name, c.last_name
FROM customer c
WHERE EXISTS (
    SELECT 1
    FROM rental r
    JOIN inventory i ON i.inventory_id = r.inventory_id
    JOIN film_category fc ON fc.film_id = i.film_id
    JOIN category cat ON cat.category_id = fc.category_id
    WHERE r.customer_id = c.customer_id
      AND cat.name = 'Horror'
)
ORDER BY c.customer_id;
```

Why: `EXISTS` is a semi-join, so each customer comes out once without `DISTINCT`.

</details>

### S15 · Above-average spenders (phase 2, medium)

Which customers have spent more than the average customer?

**Shape:** `customer_id, total, avg_total`. Less than half of the paying customers, usually.
**Invariant:** `avg_total` is the same on every row and equals the average of the per-customer
totals, not `avg(amount)` of single payments.

<details><summary>Hint</summary>

Two steps: totals per customer, then the average of those totals. Name each step in a `WITH`.

</details>

<details><summary>Solution</summary>

```sql
WITH totals AS (
    SELECT customer_id, sum(amount) AS total
    FROM payment
    GROUP BY customer_id
),
overall AS (
    SELECT avg(total) AS avg_total FROM totals
)
SELECT t.customer_id, t.total, round(o.avg_total, 2) AS avg_total
FROM totals t
CROSS JOIN overall o
WHERE t.total > o.avg_total
ORDER BY t.total DESC, t.customer_id;
```

Why: a CTE lets the second aggregate read the result of the first; an aggregate of an aggregate
cannot be written in one `SELECT`.

</details>

### S16 · Shared last names (phase 2, easy)

Which last names belong to both an actor and a customer? Which customer last names belong to
no actor?

**Shape:** two results, each a single column `last_name`.
**Invariant:** rows of the first + rows of the second = `count(DISTINCT last_name) FROM customer`.

<details><summary>Hint</summary>

`INTERSECT` and `EXCEPT`. Both remove duplicates unless you add `ALL`.

</details>

<details><summary>Solution</summary>

```sql
SELECT last_name FROM actor
INTERSECT
SELECT last_name FROM customer
ORDER BY last_name;

SELECT last_name FROM customer
EXCEPT
SELECT last_name FROM actor
ORDER BY last_name;
```

Why: set operations compare whole rows and treat two NULLs as the same, which a join on `=`
does not.

</details>

### S17 · Rentals by weekday (phase 2, easy)

How many rentals start on each day of the week (1 = Monday to 7 = Sunday)?

**Shape:** `isodow, rentals`. 7 rows.
**Invariant:** `sum(rentals)` = `count(*) FROM rental`.

<details><summary>Hint</summary>

`extract(isodow FROM ...)`. Plain `dow` starts at 0 = Sunday.

</details>

<details><summary>Solution</summary>

```sql
SELECT extract(isodow FROM rental_date)::int AS isodow,
       count(*) AS rentals
FROM rental
GROUP BY 1
ORDER BY 1;
```

Why: `extract` on a `timestamptz` uses the session time zone, so a rental near midnight can
move to another weekday when `TimeZone` changes.

</details>

### S18 · Average rental length per category (phase 2, medium)

For returned rentals, what is the average number of days a film is kept, per category?

**Shape:** `category, returned_rentals, avg_days`. 16 rows.
**Invariant:** `sum(returned_rentals)` = `count(return_date) FROM rental`, if every film has one
category.

<details><summary>Hint</summary>

Subtracting two timestamps gives an `interval`. `extract(epoch FROM ...)` turns it into seconds.

</details>

<details><summary>Solution</summary>

```sql
SELECT cat.name AS category,
       count(*) AS returned_rentals,
       round(avg(extract(epoch FROM r.return_date - r.rental_date)) / 86400, 2) AS avg_days
FROM rental r
JOIN inventory i ON i.inventory_id = r.inventory_id
JOIN film_category fc ON fc.film_id = i.film_id
JOIN category cat ON cat.category_id = fc.category_id
WHERE r.return_date IS NOT NULL
GROUP BY cat.name
ORDER BY avg_days DESC, category;
```

Why: averaging seconds gives one number to round; averaging the interval directly works too but
prints as days and hours.

</details>

### S19 · Ratings pivot (phase 2, medium)

Show one row per category with the number of films of each rating as columns.

**Shape:** `category, g, pg, pg_13, r, nc_17, total`. 16 rows.
**Invariant:** `g + pg + pg_13 + r + nc_17 = total` on every row, unless a film has a NULL rating.

<details><summary>Hint</summary>

One `count(*) FILTER (WHERE ...)` per output column.

</details>

<details><summary>Solution</summary>

```sql
SELECT c.name AS category,
       count(*) FILTER (WHERE f.rating = 'G') AS g,
       count(*) FILTER (WHERE f.rating = 'PG') AS pg,
       count(*) FILTER (WHERE f.rating = 'PG-13') AS pg_13,
       count(*) FILTER (WHERE f.rating = 'R') AS r,
       count(*) FILTER (WHERE f.rating = 'NC-17') AS nc_17,
       count(*) AS total
FROM category c
JOIN film_category fc ON fc.category_id = c.category_id
JOIN film f ON f.film_id = fc.film_id
GROUP BY c.name
ORDER BY c.name;
```

Why: `FILTER` restricts the rows one aggregate sees, so a single pass over the data fills every
column of the pivot.

</details>

### S20 · Email domains (phase 2, easy)

How many customers use each email domain, and how many have no email?

**Shape:** `domain, customers`. A few rows; the missing emails are one row with `domain` NULL.
**Invariant:** `sum(customers)` = `count(*) FROM customer`.

<details><summary>Hint</summary>

`split_part(email, '@', 2)`.

</details>

<details><summary>Solution</summary>

```sql
SELECT split_part(email, '@', 2) AS domain,
       count(*) AS customers
FROM customer
GROUP BY 1
ORDER BY customers DESC, domain;
```

Why: `split_part` of NULL is NULL, and `GROUP BY` puts all NULLs in one group, so the missing
emails are counted without extra code.

</details>

### S21 · Cast lists (phase 2, medium)

For the five films with the largest cast, show the cast as one comma-separated string, ordered
by last name.

**Shape:** `film_id, title, actors, cast_list`. 5 rows.
**Invariant:** the number of commas in `cast_list` is `actors - 1`.

<details><summary>Hint</summary>

`string_agg(expr, ', ' ORDER BY ...)`: the `ORDER BY` goes inside the aggregate.

</details>

<details><summary>Solution</summary>

```sql
SELECT f.film_id,
       f.title,
       count(*) AS actors,
       string_agg(a.first_name || ' ' || a.last_name, ', '
                  ORDER BY a.last_name, a.first_name) AS cast_list
FROM film f
JOIN film_actor fa ON fa.film_id = f.film_id
JOIN actor a ON a.actor_id = fa.actor_id
GROUP BY f.film_id
ORDER BY actors DESC, f.film_id
LIMIT 5;
```

Why: without the inner `ORDER BY` the order of the aggregated values is whatever order the rows
happen to arrive in.

</details>

### S22 · Local days at a far-east airport (phase 2, medium) · `demo_medium`

How many flights depart from Vladivostok (`VVO`) on each local calendar day? Compare with the
same count bucketed by UTC day.

**Shape:** `local_day, departures`. About one row per day of data.
**Invariant:** both versions sum to `count(*) FROM bookings.flights WHERE departure_airport = 'VVO'`,
but individual days differ.

<details><summary>Hint</summary>

`timestamptz AT TIME ZONE zone` gives the wall-clock `timestamp` in that zone. The zone name is
in `airports_data.timezone`.

</details>

<details><summary>Solution</summary>

```sql
SELECT (f.scheduled_departure AT TIME ZONE a.timezone)::date AS local_day,
       count(*) AS departures
FROM bookings.flights f
JOIN bookings.airports_data a ON a.airport_code = f.departure_airport
WHERE f.departure_airport = 'VVO'
GROUP BY 1
ORDER BY 1;

SELECT (f.scheduled_departure AT TIME ZONE 'UTC')::date AS utc_day,
       count(*) AS departures
FROM bookings.flights f
WHERE f.departure_airport = 'VVO'
GROUP BY 1
ORDER BY 1;
```

Why: a `timestamptz` is one instant; which calendar day it falls on depends on the zone you
view it in, and Vladivostok is ten hours ahead of UTC.

</details>

### S23 · Booking size bands (phase 2, easy) · `demo_medium`

Split bookings into four bands by `total_amount`: under 20,000; 20,000 to under 50,000; 50,000
to under 100,000; 100,000 and above. Count the bookings and sum the money in each.

**Shape:** `band, bookings, amount`. 4 rows.
**Invariant:** `sum(bookings)` = `count(*) FROM bookings.bookings` and `sum(amount)` = its total.

<details><summary>Hint</summary>

`CASE` stops at the first true branch, so order the branches from small to large.

</details>

<details><summary>Solution</summary>

```sql
SELECT CASE
           WHEN total_amount < 20000 THEN '1 under 20k'
           WHEN total_amount < 50000 THEN '2 20k-50k'
           WHEN total_amount < 100000 THEN '3 50k-100k'
           ELSE '4 100k and up'
       END AS band,
       count(*) AS bookings,
       sum(total_amount) AS amount
FROM bookings.bookings
GROUP BY 1
ORDER BY 1;
```

Why: each row lands in exactly one branch, so the bands cannot overlap or lose rows.

</details>

### S24 · Bookings per day, empty days included (phase 2, medium) · `demo_medium`

How many bookings were made on each day between the first and the last booking? Days without
bookings must show 0.

**Shape:** `day, bookings`. One row per calendar day in the range, no holes.
**Invariant:** `sum(bookings)` = `count(*) FROM bookings.bookings`; row count =
`max(day) - min(day) + 1`.

<details><summary>Hint</summary>

Build the calendar with `generate_series`, then `LEFT JOIN` the per-day counts onto it.

</details>

<details><summary>Solution</summary>

```sql
WITH bounds AS (
    SELECT min(book_date)::date AS d0, max(book_date)::date AS d1
    FROM bookings.bookings
),
days AS (
    SELECT generate_series(d0::timestamp, d1::timestamp, interval '1 day')::date AS day
    FROM bounds
),
per_day AS (
    SELECT book_date::date AS day, count(*) AS n
    FROM bookings.bookings
    GROUP BY 1
)
SELECT d.day, COALESCE(p.n, 0) AS bookings
FROM days d
LEFT JOIN per_day p ON p.day = d.day
ORDER BY d.day;
```

Why: `GROUP BY` can only produce groups that have rows; a day with nothing needs a row from
somewhere else, and the calendar provides it.

</details>

---

## Phase 3 · Interview-hard SQL (`demo_medium`)

### S25 · Three ways to rank (phase 3, easy)

Rank the aircraft models by the number of flights, showing `row_number`, `rank` and
`dense_rank` side by side.

**Shape:** `aircraft_code, model, flights, rn, rnk, drnk`. Up to 9 rows.
**Invariant:** `rn` is 1..n with no repeats; `sum(flights)` = `count(*) FROM bookings.flights`.

<details><summary>Hint</summary>

Window functions run after `GROUP BY`, so `ORDER BY count(*)` is legal inside `OVER`.

</details>

<details><summary>Solution</summary>

```sql
SELECT a.aircraft_code,
       a.model,
       count(*) AS flights,
       row_number() OVER w AS rn,
       rank() OVER w AS rnk,
       dense_rank() OVER w AS drnk
FROM bookings.flights f
JOIN bookings.aircrafts a ON a.aircraft_code = f.aircraft_code
GROUP BY a.aircraft_code, a.model
WINDOW w AS (ORDER BY count(*) DESC)
ORDER BY flights DESC, a.aircraft_code;
```

Why: on a tie `row_number` picks an arbitrary order, `rank` leaves a gap after the tie and
`dense_rank` does not.

</details>

### S26 · Top three destinations per airport (phase 3, medium)

For each departure airport, which three destinations have the most flights?

**Shape:** `departure_airport, arrival_airport, flights, rn`. At most 3 rows per airport, about
300 at most.
**Invariant:** no airport has more than three rows; within an airport `flights` never increases.

<details><summary>Hint</summary>

Aggregate first, number the rows inside each airport, then filter on the number in an outer query.

</details>

<details><summary>Solution</summary>

```sql
WITH pairs AS (
    SELECT departure_airport, arrival_airport, count(*) AS flights
    FROM bookings.flights
    GROUP BY departure_airport, arrival_airport
),
ranked AS (
    SELECT p.*,
           row_number() OVER (
               PARTITION BY departure_airport
               ORDER BY flights DESC, arrival_airport
           ) AS rn
    FROM pairs p
)
SELECT departure_airport, arrival_airport, flights, rn
FROM ranked
WHERE rn <= 3
ORDER BY departure_airport, rn;
```

Why: a window function cannot be used in `WHERE` of the same query level, because `WHERE` runs
before windows are computed.

</details>

### S27 · Running revenue (phase 3, easy)

Show booking revenue per day and the running total.

**Shape:** `day, revenue, running`. One row per day with bookings.
**Invariant:** `running` on the last row = `sum(total_amount) FROM bookings.bookings`.

<details><summary>Hint</summary>

`sum(x) OVER (ORDER BY day)` over the daily aggregate.

</details>

<details><summary>Solution</summary>

```sql
WITH daily AS (
    SELECT book_date::date AS day, sum(total_amount) AS revenue
    FROM bookings.bookings
    GROUP BY 1
)
SELECT day,
       revenue,
       sum(revenue) OVER (ORDER BY day) AS running
FROM daily
ORDER BY day;
```

Why: with `ORDER BY` and no frame clause, the frame runs from the start of the partition to the
current row and its peers; `day` is unique here, so that is a plain running total.

</details>

### S28 · Seven-day moving average (phase 3, medium)

Show the number of bookings per day and the average over that day and the six before it.

**Shape:** `day, bookings, avg_7d, days_in_window`. One row per day with bookings.
**Invariant:** `days_in_window` climbs from 1 to 7 and stays at 7; on the first row
`avg_7d = bookings`.

<details><summary>Hint</summary>

`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`. Think about what happens when a day is missing.

</details>

<details><summary>Solution</summary>

```sql
WITH daily AS (
    SELECT book_date::date AS day, count(*) AS bookings
    FROM bookings.bookings
    GROUP BY 1
)
SELECT day,
       bookings,
       round(avg(bookings) OVER w, 1) AS avg_7d,
       count(*) OVER w AS days_in_window
FROM daily
WINDOW w AS (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)
ORDER BY day;
```

Why: `ROWS` counts rows, not days, so a missing day silently widens the window; use the calendar
from S24, or `RANGE BETWEEN interval '6 days' PRECEDING AND CURRENT ROW`, when holes are possible.

</details>

### S29 · Irregular flight numbers (phase 3, medium)

For each flight number, find the shortest and the longest time between two consecutive
scheduled departures. List the flight numbers where the two differ.

**Shape:** `flight_no, departures, min_gap, max_gap`. A subset of the flight numbers.
**Invariant:** a flight number with only daily departures (`min_gap = max_gap = 1 day`) is not
listed; `departures` matches `count(*)` for that flight number.

<details><summary>Hint</summary>

`lag(scheduled_departure) OVER (PARTITION BY flight_no ORDER BY scheduled_departure)`.

</details>

<details><summary>Solution</summary>

```sql
WITH gaps AS (
    SELECT flight_no,
           scheduled_departure
             - lag(scheduled_departure) OVER (
                   PARTITION BY flight_no ORDER BY scheduled_departure
               ) AS gap
    FROM bookings.flights
)
SELECT flight_no,
       count(*) AS departures,
       min(gap) AS min_gap,
       max(gap) AS max_gap
FROM gaps
GROUP BY flight_no
HAVING min(gap) <> max(gap)
ORDER BY flight_no;
```

Why: `lag` returns NULL for the first row of each partition, and `min`, `max` skip that NULL.

</details>

### S30 · Day-over-day change (phase 3, medium)

Show daily booking revenue, the previous day's revenue and the percentage change.

**Shape:** `day, revenue, prev_revenue, pct_change`. One row per day with bookings.
**Invariant:** the first row has NULL in the last two columns; nowhere is there a division error.

<details><summary>Hint</summary>

`lag` once in a CTE, then do the arithmetic. `NULLIF(prev, 0)` guards the division.

</details>

<details><summary>Solution</summary>

```sql
WITH daily AS (
    SELECT book_date::date AS day, sum(total_amount) AS revenue
    FROM bookings.bookings
    GROUP BY 1
),
with_prev AS (
    SELECT day, revenue, lag(revenue) OVER (ORDER BY day) AS prev_revenue
    FROM daily
)
SELECT day,
       revenue,
       prev_revenue,
       round(100.0 * (revenue - prev_revenue) / NULLIF(prev_revenue, 0), 1) AS pct_change
FROM with_prev
ORDER BY day;
```

Why: dividing by NULL gives NULL, dividing by zero raises an error; `NULLIF` turns the second
case into the first.

</details>

### S31 · RANGE versus ROWS (phase 3, hard)

For flights leaving Domodedovo (`DME`) on the demo's "today", show a running count of
departures in time order, once with the default frame and once with a `ROWS` frame.

**Shape:** `flight_id, scheduled_departure, range_default, rows_frame`. A few dozen rows.
**Invariant:** `range_default >= rows_frame` on every row, they differ only where two flights
share a departure time, and both end at the row count.

<details><summary>Hint</summary>

The default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, and with `RANGE` the
"current row" includes every row that ties with it in the `ORDER BY`.

</details>

<details><summary>Solution</summary>

```sql
SELECT flight_id,
       scheduled_departure,
       count(*) OVER (ORDER BY scheduled_departure) AS range_default,
       count(*) OVER (
           ORDER BY scheduled_departure, flight_id
           ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS rows_frame
FROM bookings.flights
WHERE departure_airport = 'DME'
  AND scheduled_departure >= bookings.now()::date
  AND scheduled_departure < bookings.now()::date + 1
ORDER BY scheduled_departure, flight_id;
```

Why: peers are added to a `RANGE` frame all at once, so tied rows get the same, larger value;
`ROWS` moves one physical row at a time.

</details>

### S32 · First and last flight of the day (phase 3, medium)

For each departure airport, what are the first and the last flight numbers scheduled on the
demo's "today"?

**Shape:** `departure_airport, first_flight, last_flight`. One row per airport with departures
that day.
**Invariant:** an airport with a single departure has `first_flight = last_flight`; with the
default frame, `last_value` would return each row's own flight.

<details><summary>Hint</summary>

`last_value` needs a frame that reaches the end of the partition.

</details>

<details><summary>Solution</summary>

```sql
SELECT DISTINCT
       departure_airport,
       first_value(flight_no) OVER w AS first_flight,
       last_value(flight_no) OVER w AS last_flight
FROM bookings.flights
WHERE scheduled_departure >= bookings.now()::date
  AND scheduled_departure < bookings.now()::date + 1
WINDOW w AS (
    PARTITION BY departure_airport
    ORDER BY scheduled_departure, flight_no
    ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
)
ORDER BY departure_airport;
```

Why: the default frame ends at the current row, so the "last" value in it is the current row.

</details>

### S33 · Longest run of consecutive days (phase 3, hard)

For each flight number, find its longest streak of consecutive UTC days with a scheduled
departure.

**Shape:** `flight_no, first_day, last_day, days`. One row per flight number.
**Invariant:** `last_day - first_day + 1 = days`; a flight that runs every day has one streak
covering the whole data period.

<details><summary>Hint</summary>

Gaps and islands: inside one streak, `day - row_number()` is a constant.

</details>

<details><summary>Solution</summary>

```sql
WITH days AS (
    SELECT DISTINCT
           flight_no,
           (scheduled_departure AT TIME ZONE 'UTC')::date AS day
    FROM bookings.flights
),
grouped AS (
    SELECT flight_no,
           day,
           day - (row_number() OVER (PARTITION BY flight_no ORDER BY day))::int AS island
    FROM days
),
islands AS (
    SELECT flight_no,
           min(day) AS first_day,
           max(day) AS last_day,
           count(*) AS days
    FROM grouped
    GROUP BY flight_no, island
)
SELECT DISTINCT ON (flight_no)
       flight_no, first_day, last_day, days
FROM islands
ORDER BY flight_no, days DESC, first_day;
```

Why: consecutive days and consecutive row numbers rise together, so their difference stays
fixed until a day is skipped; that difference names the island.

</details>

### S34 · Quietest moments (phase 3, medium)

What are the ten longest gaps between one booking and the next?

**Shape:** `gap_start, gap_end, gap`. 10 rows, longest gap first.
**Invariant:** no booking has a `book_date` strictly between `gap_start` and `gap_end`.

<details><summary>Hint</summary>

`lead(book_date) OVER (ORDER BY book_date)` gives the next booking's time on the same row.

</details>

<details><summary>Solution</summary>

```sql
SELECT book_date AS gap_start,
       next_date AS gap_end,
       next_date - book_date AS gap
FROM (
    SELECT book_date,
           lead(book_date) OVER (ORDER BY book_date) AS next_date
    FROM bookings.bookings
) s
WHERE next_date IS NOT NULL
ORDER BY gap DESC, gap_start
LIMIT 10;
```

Why: `lead` compares each row with its successor in one sorted pass; the self-join version
needs a far more expensive plan.

</details>

### S35 · Split tickets into trips (phase 3, hard)

A ticket can hold several flights. Group each ticket's flights into trips: a new trip starts
when the passenger waits more than 24 hours after the previous scheduled arrival.

**Shape:** `ticket_no, trip_no, legs, starts, ends`. More rows than tickets. Add `LIMIT 50`
while you develop it.
**Invariant:** `sum(legs)` = `count(*) FROM bookings.ticket_flights`; every ticket has a trip
number 1.

<details><summary>Hint</summary>

Sessionization in three steps: `lag` the previous arrival, flag the rows that start a trip with
1, then take a running sum of the flags.

</details>

<details><summary>Solution</summary>

```sql
WITH legs AS (
    SELECT tf.ticket_no,
           f.scheduled_departure,
           f.scheduled_arrival,
           lag(f.scheduled_arrival) OVER (
               PARTITION BY tf.ticket_no ORDER BY f.scheduled_departure
           ) AS prev_arrival
    FROM bookings.ticket_flights tf
    JOIN bookings.flights f ON f.flight_id = tf.flight_id
),
flagged AS (
    SELECT l.*,
           CASE
               WHEN prev_arrival IS NULL
                 OR scheduled_departure - prev_arrival > interval '24 hours'
               THEN 1 ELSE 0
           END AS new_trip
    FROM legs l
),
numbered AS (
    SELECT f.*,
           sum(new_trip) OVER (
               PARTITION BY ticket_no ORDER BY scheduled_departure
           ) AS trip_no
    FROM flagged f
)
SELECT ticket_no,
       trip_no,
       count(*) AS legs,
       min(scheduled_departure) AS starts,
       max(scheduled_arrival) AS ends
FROM numbered
GROUP BY ticket_no, trip_no
ORDER BY ticket_no, trip_no;
```

Why: the running sum of "a new group starts here" flags gives every row its group number; the
same pattern solves web sessions and streaks.

</details>

### S36 · Latest arrived flight per airport (phase 3, medium)

For each departure airport, show the most recent flight that has status `Arrived`.

**Shape:** `departure_airport, flight_id, flight_no, actual_departure`. At most one row per
airport (about 100).
**Invariant:** for any airport, no `Arrived` flight has a later `actual_departure`.

<details><summary>Hint</summary>

`DISTINCT ON (key)` keeps the first row of each key in `ORDER BY` order. Write it a second time
with `row_number()`.

</details>

<details><summary>Solution</summary>

```sql
SELECT DISTINCT ON (departure_airport)
       departure_airport, flight_id, flight_no, actual_departure
FROM bookings.flights
WHERE status = 'Arrived'
ORDER BY departure_airport, actual_departure DESC, flight_id;
```

Why: `DISTINCT ON` is the short PostgreSQL form of "latest row per key"; the `ORDER BY` must
start with the same expressions as the `DISTINCT ON` list.

</details>

### S37 · Delete duplicates, keep one (phase 3, hard)

Build a scratch table with duplicates, then delete the extra copies so that each
`(passenger_name, phone)` remains once.

**Shape:** after the delete, `scratch.contacts` has no duplicate pairs.
**Invariant:** `count(*)` = `count(DISTINCT (passenger_name, phone))` after the delete, and the
`DELETE` reports at least 100 rows.

<details><summary>Hint</summary>

The table has no key, so identify physical rows by `ctid`. Number the rows inside each
duplicate group and delete those numbered above 1.

</details>

<details><summary>Solution</summary>

```sql
CREATE SCHEMA IF NOT EXISTS scratch;

CREATE TABLE scratch.contacts AS
SELECT passenger_name, contact_data ->> 'phone' AS phone
FROM bookings.tickets
ORDER BY ticket_no
LIMIT 1000;

INSERT INTO scratch.contacts
SELECT passenger_name, phone
FROM scratch.contacts
LIMIT 100;

DELETE FROM scratch.contacts c
USING (
    SELECT ctid,
           row_number() OVER (
               PARTITION BY passenger_name, phone ORDER BY ctid
           ) AS rn
    FROM scratch.contacts
) d
WHERE c.ctid = d.ctid
  AND d.rn > 1;

SELECT count(*) AS total_rows,
       count(DISTINCT (passenger_name, phone)) AS distinct_pairs
FROM scratch.contacts;

DROP TABLE scratch.contacts;
```

Why: `PARTITION BY` treats NULL phones as equal, so those duplicates are removed too; a join on
`phone = phone` would miss them.

</details>

### S38 · Median fare per class (phase 3, medium)

For each fare class, what are the median and the 90th percentile of the amount paid per flight
segment?

**Shape:** `fare_conditions, segments, median, p90, median_disc`. 3 rows.
**Invariant:** `sum(segments)` = `count(*) FROM bookings.ticket_flights`; `median <= p90`;
`median_disc` is an amount that really occurs in the table.

<details><summary>Hint</summary>

Ordered-set aggregates: `percentile_cont(0.5) WITHIN GROUP (ORDER BY amount)`.

</details>

<details><summary>Solution</summary>

```sql
SELECT fare_conditions,
       count(*) AS segments,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY amount) AS median,
       percentile_cont(0.9) WITHIN GROUP (ORDER BY amount) AS p90,
       percentile_disc(0.5) WITHIN GROUP (ORDER BY amount) AS median_disc
FROM bookings.ticket_flights
GROUP BY fare_conditions
ORDER BY median;
```

Why: `percentile_cont` interpolates between two neighbouring values, `percentile_disc` returns
an existing value.

</details>

### S39 · Fewest flights from Moscow (phase 3, hard)

Starting at Sheremetyevo (`SVO`), what is the smallest number of flights needed to reach each
airport, looking at most three flights deep?

**Shape:** `airport, hops`. Up to about 100 rows; `SVO` itself with 0.
**Invariant:** exactly one row has `hops = 0`; every airport with `hops = 1` is an
`arrival_airport` of some flight from `SVO`.

<details><summary>Hint</summary>

A recursive CTE over distinct (from, to) pairs. Carry the path as an array and refuse to revisit
an airport, or the recursion never ends.

</details>

<details><summary>Solution</summary>

```sql
WITH RECURSIVE edges AS (
    SELECT DISTINCT
           departure_airport::text AS src,
           arrival_airport::text AS dst
    FROM bookings.flights
),
reach AS (
    SELECT 'SVO'::text AS airport, 0 AS hops, ARRAY['SVO'::text] AS path
    UNION ALL
    SELECT e.dst, r.hops + 1, r.path || e.dst
    FROM reach r
    JOIN edges e ON e.src = r.airport
    WHERE r.hops < 3
      AND e.dst <> ALL (r.path)
)
SELECT airport, min(hops) AS hops
FROM reach
GROUP BY airport
ORDER BY hops, airport;
```

Why: the non-recursive term seeds the working table, the recursive term extends it one flight
at a time, and the path check plus the depth limit guarantee that it stops.

</details>

### S40 · Seats, tickets, boarding passes (phase 3, hard)

For each `Arrived` flight show the number of seats on the aircraft, tickets sold and boarding
passes issued. List the ten emptiest flights by share of seats boarded.

**Shape:** `flight_id, flight_no, seats, sold, boarded, load_pct`. 10 rows.
**Invariant:** `boarded <= sold` on every row. If you join all three tables first and then
count, the numbers explode: check one flight by hand.

<details><summary>Hint</summary>

Aggregate each child table to one row per key before joining. Joining two one-to-many children
to the same parent multiplies their rows.

</details>

<details><summary>Solution</summary>

```sql
WITH capacity AS (
    SELECT aircraft_code, count(*) AS seats
    FROM bookings.seats
    GROUP BY aircraft_code
),
sold AS (
    SELECT flight_id, count(*) AS sold
    FROM bookings.ticket_flights
    GROUP BY flight_id
),
boarded AS (
    SELECT flight_id, count(*) AS boarded
    FROM bookings.boarding_passes
    GROUP BY flight_id
)
SELECT f.flight_id,
       f.flight_no,
       c.seats,
       COALESCE(s.sold, 0) AS sold,
       COALESCE(b.boarded, 0) AS boarded,
       round(100.0 * COALESCE(b.boarded, 0) / c.seats, 1) AS load_pct
FROM bookings.flights f
JOIN capacity c ON c.aircraft_code = f.aircraft_code
LEFT JOIN sold s ON s.flight_id = f.flight_id
LEFT JOIN boarded b ON b.flight_id = f.flight_id
WHERE f.status = 'Arrived'
ORDER BY load_pct, f.flight_id
LIMIT 10;
```

Why: after pre-aggregation every join is one-to-one, so nothing fans out.

</details>

### S41 · Next three departures per airport (phase 3, medium)

For every airport, list its next three scheduled departures after the demo's "now".

**Shape:** `airport_code, flight_no, scheduled_departure, arrival_airport`. At most 3 rows per
airport.
**Invariant:** every `scheduled_departure` is after `bookings.now()`; no airport has more than
three rows.

<details><summary>Hint</summary>

`CROSS JOIN LATERAL (subquery with ORDER BY ... LIMIT 3)`: the subquery may use columns of the
table on its left.

</details>

<details><summary>Solution</summary>

```sql
SELECT a.airport_code,
       n.flight_no,
       n.scheduled_departure,
       n.arrival_airport
FROM bookings.airports_data a
CROSS JOIN LATERAL (
    SELECT f.flight_no, f.scheduled_departure, f.arrival_airport
    FROM bookings.flights f
    WHERE f.departure_airport = a.airport_code
      AND f.scheduled_departure > bookings.now()
    ORDER BY f.scheduled_departure
    LIMIT 3
) n
ORDER BY a.airport_code, n.scheduled_departure;
```

Why: `LATERAL` runs the subquery once per airport, so each run can stop after three rows; with
an index on `(departure_airport, scheduled_departure)` this beats ranking every flight.

</details>

### S42 · Contact data in JSONB (phase 3, medium)

How many tickets have an email, a phone, both, or no contact data at all?

**Shape:** one row: `tickets, with_email, with_phone, with_both, no_contact`.
**Invariant:** `with_both <= with_email` and `with_both <= with_phone`;
`with_email + with_phone - with_both <= tickets`.

<details><summary>Hint</summary>

`jsonb ? 'key'` tests for a top-level key. `?&` tests for all keys of an array.

</details>

<details><summary>Solution</summary>

```sql
SELECT count(*) AS tickets,
       count(*) FILTER (WHERE contact_data ? 'email') AS with_email,
       count(*) FILTER (WHERE contact_data ? 'phone') AS with_phone,
       count(*) FILTER (WHERE contact_data ?& ARRAY['email', 'phone']) AS with_both,
       count(*) FILTER (WHERE contact_data IS NULL) AS no_contact
FROM bookings.tickets;
```

Why: `->` returns `jsonb`, `->>` returns `text`, and `?` only asks whether the key is present;
choose by what you need back.

</details>

---

## Phase 4 · Internals and performance (`demo_large`)

These drills are experiments. The "solution" is the list of commands and what to look for.
Write what you saw in `notes.md`. Drop every index you create, so the next drill starts clean.

### S43 · Read your first plan (phase 4, easy)

Find all tickets of one passenger name. Read the plan: scan type, estimated rows against actual
rows, rows removed by the filter, buffers, and time.

**Shape:** a plan, not a result. Expect a sequential scan, possibly under `Gather`.
**Invariant:** `Buffers: shared hit + read` at the scan is about the number of pages in
`pg_class.relpages` for `tickets`: the whole table was read.

<details><summary>Hint</summary>

Pick a real name first with `SELECT passenger_name FROM bookings.tickets LIMIT 1;`. Under a
`Gather`, `actual rows` and `loops` are per worker: multiply them.

</details>

<details><summary>Solution</summary>

```sql
SELECT relpages, reltuples
FROM pg_class
WHERE oid = 'bookings.tickets'::regclass;

EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM bookings.tickets
WHERE passenger_name = 'RUSLAN GRIGOREV';
```

Why: no index covers `passenger_name`, so every page must be visited; the plan tells you that
through the scan node, `Rows Removed by Filter` and the buffer count.

</details>

### S44 · The wrong column leads the index (phase 4, medium)

Count the tickets and sum the amounts for one flight in `ticket_flights`. The primary key is
`(ticket_no, flight_id)`. Why does it not help, and which index does?

**Shape:** plan before: sequential scan. Plan after: index or bitmap scan on the new index.
**Invariant:** buffers and time fall by orders of magnitude; the query result is unchanged.

<details><summary>Hint</summary>

A B-tree is sorted by its first column, then the second. Rows of one `flight_id` are scattered
across every `ticket_no`.

</details>

<details><summary>Solution</summary>

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*), sum(amount)
FROM bookings.ticket_flights
WHERE flight_id = 1185;

CREATE INDEX ticket_flights_flight_id_idx
    ON bookings.ticket_flights (flight_id);

EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*), sum(amount)
FROM bookings.ticket_flights
WHERE flight_id = 1185;
```

Why: an equality on the leading column jumps to one stretch of the index; a condition on a
later column alone cannot, and skipping through an index with a nearly unique first column is
no better than reading it all.

</details>

### S45 · Index-only scan (phase 4, medium)

Make the query from S44 answerable from an index alone.

**Shape:** plan shows `Index Only Scan` with `Heap Fetches: 0` after a `VACUUM`.
**Invariant:** before the `VACUUM`, `Heap Fetches` may be above 0; buffers drop again compared
with S44.

<details><summary>Hint</summary>

The index must contain every column the query reads. `INCLUDE` adds payload columns that are
not part of the sort key. The visibility map decides whether the heap can be skipped.

</details>

<details><summary>Solution</summary>

```sql
CREATE INDEX ticket_flights_flight_id_amount_idx
    ON bookings.ticket_flights (flight_id) INCLUDE (amount);

VACUUM bookings.ticket_flights;

EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*), sum(amount)
FROM bookings.ticket_flights
WHERE flight_id = 1185;

DROP INDEX bookings.ticket_flights_flight_id_idx;
DROP INDEX bookings.ticket_flights_flight_id_amount_idx;
```

Why: index entries carry no visibility information, so the heap is skipped only for pages the
visibility map marks all-visible, and `VACUUM` is what sets those bits.

</details>

### S46 · Partial index (phase 4, medium)

Cancelled flights are rare and queried often. Index only them, then compare the size with a
full index on the same column.

**Shape:** plan uses the partial index for `status = 'Cancelled'` queries, and cannot use it for
`status = 'Arrived'`.
**Invariant:** the partial index is far smaller than the full one.

<details><summary>Hint</summary>

`CREATE INDEX ... WHERE condition`. The query's `WHERE` must imply the index condition.

</details>

<details><summary>Solution</summary>

```sql
CREATE INDEX flights_cancelled_idx
    ON bookings.flights (scheduled_departure)
    WHERE status = 'Cancelled';

CREATE INDEX flights_departure_idx
    ON bookings.flights (scheduled_departure);

SELECT pg_size_pretty(pg_relation_size('bookings.flights_cancelled_idx')) AS partial_size,
       pg_size_pretty(pg_relation_size('bookings.flights_departure_idx')) AS full_size;

EXPLAIN (ANALYZE, BUFFERS)
SELECT flight_id, flight_no, scheduled_departure
FROM bookings.flights
WHERE status = 'Cancelled'
  AND scheduled_departure >= '2017-08-01';

DROP INDEX bookings.flights_cancelled_idx;
DROP INDEX bookings.flights_departure_idx;
```

Why: a partial index stores entries only for rows that satisfy its predicate, so it is small,
cheap to maintain and exactly as selective as the rare condition.

</details>

### S47 · Expression index (phase 4, medium)

Find a ticket by the email inside `contact_data`. Index the expression and show that the query
must use the same expression.

**Shape:** plan before: sequential scan. After: index scan on the expression index.
**Invariant:** rewriting the condition as `contact_data @> '{"email": "..."}'` does not use this
index.

<details><summary>Hint</summary>

`CREATE INDEX ... ((expression))` with double parentheses. Run `ANALYZE` afterwards: statistics
are gathered for the indexed expression.

</details>

<details><summary>Solution</summary>

```sql
SELECT contact_data ->> 'email' AS email
FROM bookings.tickets
WHERE contact_data ? 'email'
LIMIT 1;

CREATE INDEX tickets_email_idx
    ON bookings.tickets ((contact_data ->> 'email'));

ANALYZE bookings.tickets;

EXPLAIN (ANALYZE, BUFFERS)
SELECT ticket_no, passenger_name
FROM bookings.tickets
WHERE contact_data ->> 'email' = 'ruslangrigorev-08121976@postgrespro.ru';

DROP INDEX bookings.tickets_email_idx;
```

Why: the planner matches the indexed expression against the query text structurally; a
different but equivalent expression is a different thing to it.

</details>

### S48 · GIN on JSONB (phase 4, medium)

Find tickets whose `contact_data` contains a given phone number, using containment.

**Shape:** plan: `Bitmap Index Scan` on the GIN index under a `Bitmap Heap Scan` with a
`Recheck Cond`.
**Invariant:** the same rows as the sequential-scan version; `contact_data ? 'phone'` cannot use
a `jsonb_path_ops` index.

<details><summary>Hint</summary>

`USING gin (contact_data jsonb_path_ops)` supports `@>`. The default `jsonb_ops` class is larger
and also supports the key-exists operators.

</details>

<details><summary>Solution</summary>

```sql
SELECT contact_data ->> 'phone' AS phone
FROM bookings.tickets
LIMIT 1;

CREATE INDEX tickets_contact_gin_idx
    ON bookings.tickets USING gin (contact_data jsonb_path_ops);

EXPLAIN (ANALYZE, BUFFERS)
SELECT ticket_no, passenger_name
FROM bookings.tickets
WHERE contact_data @> '{"phone": "+70372923007"}';

SELECT pg_size_pretty(pg_relation_size('bookings.tickets_contact_gin_idx'));

DROP INDEX bookings.tickets_contact_gin_idx;
```

Why: a GIN index maps each component of a value to the rows that contain it, which is what
containment needs; a B-tree can only compare whole values.

</details>

### S49 · BRIN and physical order (phase 4, hard)

Build a BRIN index on `book_date`. First on the table as loaded, then on a copy sorted by
`book_date`. Compare sizes and plans with a B-tree.

**Shape:** the BRIN index is a few pages; the B-tree is megabytes.
**Invariant:** on the sorted copy, a one-day range reads few heap pages (`Heap Blocks: lossy`
is small); when `pg_stats.correlation` is near 0, BRIN reads most of the table or is ignored.

<details><summary>Hint</summary>

BRIN keeps the minimum and maximum per block range. That only narrows the search when
neighbouring rows hold neighbouring values.

</details>

<details><summary>Solution</summary>

```sql
SELECT attname, correlation
FROM pg_stats
WHERE schemaname = 'bookings' AND tablename = 'bookings' AND attname = 'book_date';

CREATE SCHEMA IF NOT EXISTS scratch;

CREATE TABLE scratch.bookings_sorted AS
SELECT * FROM bookings.bookings ORDER BY book_date;

CREATE INDEX bookings_sorted_brin ON scratch.bookings_sorted USING brin (book_date);
CREATE INDEX bookings_sorted_btree ON scratch.bookings_sorted (book_date);
ANALYZE scratch.bookings_sorted;

SELECT pg_size_pretty(pg_relation_size('scratch.bookings_sorted_brin')) AS brin_size,
       pg_size_pretty(pg_relation_size('scratch.bookings_sorted_btree')) AS btree_size;

DROP INDEX scratch.bookings_sorted_btree;

EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*)
FROM scratch.bookings_sorted
WHERE book_date >= '2017-07-01' AND book_date < '2017-07-02';

DROP TABLE scratch.bookings_sorted;
```

Why: BRIN is lossy by design; it returns whole block ranges that might match and the executor
rechecks every row in them, so it pays off only on large, naturally ordered tables.

</details>

### S50 · Statistics and a bad estimate (phase 4, hard)

Look at the statistics the planner holds for `flights`. Then find a query whose row estimate is
badly wrong because two columns are related, and fix it.

**Shape:** before: estimated rows near 1, actual rows in the tens or hundreds. After: the
estimate is close to the actual number.
**Invariant:** the query result does not change; only `rows=` in the plan does.

<details><summary>Hint</summary>

A flight number always leaves from the same airport. The planner multiplies the two
selectivities as if they were independent. `CREATE STATISTICS ... (dependencies)`.

</details>

<details><summary>Solution</summary>

```sql
SELECT attname, null_frac, n_distinct, most_common_vals, most_common_freqs, correlation
FROM pg_stats
WHERE schemaname = 'bookings'
  AND tablename = 'flights'
  AND attname IN ('status', 'flight_no', 'departure_airport');

EXPLAIN ANALYZE
SELECT *
FROM bookings.flights
WHERE flight_no = 'PG0134' AND departure_airport = 'DME';

CREATE STATISTICS bookings.flights_no_airport_stats (dependencies)
    ON flight_no, departure_airport
    FROM bookings.flights;

ANALYZE bookings.flights;

EXPLAIN ANALYZE
SELECT *
FROM bookings.flights
WHERE flight_no = 'PG0134' AND departure_airport = 'DME';

DROP STATISTICS bookings.flights_no_airport_stats;
```

Why: extended statistics record that one column determines the other, so the planner stops
multiplying two selectivities that describe the same rows.

</details>

### S51 · Three join algorithms (phase 4, medium)

Run one join three times and make the planner use a hash join, a merge join and a nested loop.
Compare time and buffers.

**Shape:** three plans for the same query, with the same count.
**Invariant:** the planner's own first choice is the fastest of the three, or close to it.

<details><summary>Hint</summary>

`SET enable_hashjoin = off;` and friends do not forbid a method, they make it look very
expensive. `RESET ALL;` when you are done.

</details>

<details><summary>Solution</summary>

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*)
FROM bookings.tickets t
JOIN bookings.bookings b ON b.book_ref = t.book_ref
WHERE b.total_amount > 300000;

SET enable_hashjoin = off;

EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*)
FROM bookings.tickets t
JOIN bookings.bookings b ON b.book_ref = t.book_ref
WHERE b.total_amount > 300000;

SET enable_mergejoin = off;

EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*)
FROM bookings.tickets t
JOIN bookings.bookings b ON b.book_ref = t.book_ref
WHERE b.total_amount > 300000;

RESET ALL;
```

Why: hash join suits large unsorted inputs joined on equality, merge join suits inputs that are
already sorted or cheap to sort, and nested loop suits a small outer side with an index on the
inner side.

</details>

### S52 · Sorts that spill to disk (phase 4, medium)

Sort all of `ticket_flights` by `amount` and find out whether the sort fit in memory. Change
one setting to make it fit.

**Shape:** before: `Sort Method: external merge  Disk: ...`. After: `quicksort  Memory: ...`.
**Invariant:** the plan shape is the same; time and `temp` buffers fall.

<details><summary>Hint</summary>

`work_mem` is the limit per sort or hash node, per process, not per query.

</details>

<details><summary>Solution</summary>

```sql
SHOW work_mem;

EXPLAIN (ANALYZE, BUFFERS)
SELECT ticket_no, flight_id, amount
FROM bookings.ticket_flights
ORDER BY amount;

SET work_mem = '512MB';

EXPLAIN (ANALYZE, BUFFERS)
SELECT ticket_no, flight_id, amount
FROM bookings.ticket_flights
ORDER BY amount;

RESET work_mem;
```

Why: a sort that exceeds `work_mem` writes sorted runs to temporary files and merges them; one
query can hold several such nodes at once, which is why the default is small.

</details>

### S53 · Watch MVCC work (phase 4, medium)

Update one row and watch its physical versions with the hidden columns `ctid`, `xmin`, `xmax`,
from two psql windows.

**Shape:** session A sees a new `ctid` and a new `xmin` after its `UPDATE`; session B still sees
the old row, now with `xmax` set to A's transaction id.
**Invariant:** A's `pg_current_xact_id()` equals the new row's `xmin` and the old row's `xmax`.

<details><summary>Hint</summary>

An `UPDATE` never changes a row in place. It marks the old version as ended and writes a new one.

</details>

<details><summary>Solution</summary>

Session A:

```sql
CREATE SCHEMA IF NOT EXISTS scratch;
CREATE TABLE scratch.mvcc (id int PRIMARY KEY, v int);
INSERT INTO scratch.mvcc VALUES (1, 10);
SELECT ctid, xmin, xmax, id, v FROM scratch.mvcc;

BEGIN;
SELECT pg_current_xact_id();
UPDATE scratch.mvcc SET v = 11 WHERE id = 1;
SELECT ctid, xmin, xmax, id, v FROM scratch.mvcc;
```

Session B, while A is still open:

```sql
SELECT ctid, xmin, xmax, id, v FROM scratch.mvcc;
```

Session A:

```sql
COMMIT;
DROP TABLE scratch.mvcc;
```

Why: readers never wait for writers because the old version stays in the page until no snapshot
can see it; removing it later is the job of `VACUUM`.

</details>

### S54 · Make bloat, then remove it (phase 4, hard)

Copy `bookings` to a scratch table, update every row, and follow the table size and the dead
tuple counter through `VACUUM` and `VACUUM FULL`.

**Shape:** size roughly doubles after the first full-table `UPDATE`; plain `VACUUM` does not
shrink it; a second `UPDATE` after the `VACUUM` barely grows it; `VACUUM FULL` brings it back.
**Invariant:** `n_dead_tup` is near the row count after the update and near 0 after `VACUUM`.
The counters are reported with a short delay, and autovacuum may get there before you do.

<details><summary>Hint</summary>

`pg_relation_size`, `pg_stat_user_tables`, `VACUUM (VERBOSE)`.

</details>

<details><summary>Solution</summary>

```sql
CREATE SCHEMA IF NOT EXISTS scratch;
CREATE TABLE scratch.bloat AS SELECT * FROM bookings.bookings;

SELECT pg_size_pretty(pg_relation_size('scratch.bloat'));

UPDATE scratch.bloat SET total_amount = total_amount + 1;

SELECT pg_size_pretty(pg_relation_size('scratch.bloat'));

SELECT n_live_tup, n_dead_tup, last_vacuum, last_autovacuum
FROM pg_stat_user_tables
WHERE schemaname = 'scratch' AND relname = 'bloat';

VACUUM (VERBOSE) scratch.bloat;

SELECT pg_size_pretty(pg_relation_size('scratch.bloat'));

UPDATE scratch.bloat SET total_amount = total_amount + 1;

SELECT pg_size_pretty(pg_relation_size('scratch.bloat'));

VACUUM FULL scratch.bloat;

SELECT pg_size_pretty(pg_relation_size('scratch.bloat'));

DROP TABLE scratch.bloat;
```

Why: plain `VACUUM` marks dead space as reusable inside the file but does not give it back to
the operating system; `VACUUM FULL` rewrites the table under an `ACCESS EXCLUSIVE` lock.

</details>

### S55 · Isolation levels with two windows (phase 4, hard)

Show a non-repeatable read under `READ COMMITTED`, show that `REPEATABLE READ` prevents it, and
make a `REPEATABLE READ` transaction fail with a serialization error.

**Shape:** three small experiments on a two-row table.
**Invariant:** under `REPEATABLE READ` the second `SELECT` returns the same value as the first;
the conflicting `UPDATE` ends with `could not serialize access due to concurrent update`.

<details><summary>Hint</summary>

`READ COMMITTED` takes a new snapshot for every statement. `REPEATABLE READ` takes one at the
first statement of the transaction and keeps it.

</details>

<details><summary>Solution</summary>

Setup, once:

```sql
CREATE SCHEMA IF NOT EXISTS scratch;
CREATE TABLE scratch.accounts (id int PRIMARY KEY, balance int NOT NULL);
INSERT INTO scratch.accounts VALUES (1, 100), (2, 100);
```

Experiment 1. Session A:

```sql
BEGIN ISOLATION LEVEL READ COMMITTED;
SELECT balance FROM scratch.accounts WHERE id = 1;
```

Session B:

```sql
UPDATE scratch.accounts SET balance = balance - 30 WHERE id = 1;
```

Session A:

```sql
SELECT balance FROM scratch.accounts WHERE id = 1;
COMMIT;
```

Experiment 2: repeat experiment 1 with `BEGIN ISOLATION LEVEL REPEATABLE READ;` in session A.

Experiment 3. Session A:

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM scratch.accounts WHERE id = 2;
```

Session B:

```sql
UPDATE scratch.accounts SET balance = balance - 10 WHERE id = 2;
```

Session A:

```sql
UPDATE scratch.accounts SET balance = balance + 10 WHERE id = 2;
ROLLBACK;
DROP TABLE scratch.accounts;
```

Why: a `REPEATABLE READ` transaction may not modify a row that another transaction changed and
committed after its snapshot; the application must retry the whole transaction.

</details>

### S56 · Deadlock and SKIP LOCKED (phase 4, hard)

Create a deadlock with two sessions and read the error. Then let two sessions each take a
different row from a queue without waiting for each other.

**Shape:** one session gets `ERROR: deadlock detected` after about a second; the other continues.
With `SKIP LOCKED`, the two sessions return different `id`s.
**Invariant:** while the sessions wait, `pg_locks` shows a row with `granted = false`.

<details><summary>Hint</summary>

Lock the same two rows in opposite order. The fix is to always lock in the same order.

</details>

<details><summary>Solution</summary>

Setup, once:

```sql
CREATE SCHEMA IF NOT EXISTS scratch;
CREATE TABLE scratch.jobs (id int PRIMARY KEY, done boolean NOT NULL DEFAULT false);
INSERT INTO scratch.jobs (id) SELECT generate_series(1, 10);
```

Deadlock. Session A, then session B:

```sql
BEGIN;
UPDATE scratch.jobs SET done = true WHERE id = 1;
```

```sql
BEGIN;
UPDATE scratch.jobs SET done = true WHERE id = 2;
```

Session A, then session B:

```sql
UPDATE scratch.jobs SET done = true WHERE id = 2;
```

```sql
UPDATE scratch.jobs SET done = true WHERE id = 1;
```

Roll back both. Queue. Run this in both sessions inside `BEGIN`:

```sql
SELECT id
FROM scratch.jobs
WHERE NOT done
ORDER BY id
LIMIT 1
FOR UPDATE SKIP LOCKED;
```

While one session waits in the deadlock part, from a third window:

```sql
SELECT pid, locktype, mode, granted
FROM pg_locks
WHERE NOT granted;
```

Clean up with `ROLLBACK;` in both sessions and `DROP TABLE scratch.jobs;`.

Why: each session holds one row lock and waits for the other's; after `deadlock_timeout` the
server checks for a cycle and aborts one transaction. `SKIP LOCKED` steps over locked rows
instead of waiting, which is how a job queue hands out work.

</details>

---

## Phase 5 · Design (`demo_large` and scratch tables)

### S57 · Idempotent daily summary (phase 5, medium)

Keep a table with one row per day: number of bookings and revenue. Write one statement that
fills it and can be run again at any time without errors or duplicates.

**Shape:** `scratch.daily_bookings(day, bookings, revenue, refreshed_at)`, one row per day.
**Invariant:** running the statement twice leaves the row count unchanged;
`sum(bookings)` = `count(*) FROM bookings.bookings`; `refreshed_at` moves forward on the second run.

<details><summary>Hint</summary>

`INSERT ... ON CONFLICT (day) DO UPDATE SET col = EXCLUDED.col`. The conflict target needs a
unique index or constraint.

</details>

<details><summary>Solution</summary>

```sql
CREATE SCHEMA IF NOT EXISTS scratch;

CREATE TABLE scratch.daily_bookings (
    day date PRIMARY KEY,
    bookings integer NOT NULL,
    revenue numeric(14, 2) NOT NULL,
    refreshed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

INSERT INTO scratch.daily_bookings (day, bookings, revenue)
SELECT book_date::date, count(*), sum(total_amount)
FROM bookings.bookings
GROUP BY 1
ON CONFLICT (day) DO UPDATE
SET bookings = EXCLUDED.bookings,
    revenue = EXCLUDED.revenue,
    refreshed_at = clock_timestamp();

SELECT count(*) AS days, sum(bookings) AS bookings, sum(revenue) AS revenue
FROM scratch.daily_bookings;
```

Why: `EXCLUDED` is the row that was proposed for insertion; the upsert is atomic, so two
concurrent runs cannot both insert the same day.

</details>

### S58 · Partition flights by month (phase 5, hard)

Create a range-partitioned copy of `flights` with one partition per month of
`scheduled_departure`, load it, and prove that a one-day query touches one partition.

**Shape:** `EXPLAIN` of a one-day query lists a single partition.
**Invariant:** `count(*)` of the partitioned table = `count(*) FROM bookings.flights`; the
default partition is empty if your monthly partitions cover the data.

<details><summary>Hint</summary>

Check `min` and `max` of `scheduled_departure` first. A primary key on a partitioned table must
contain the partition key. `tableoid::regclass` shows which partition a row lives in.

</details>

<details><summary>Solution</summary>

```sql
SELECT min(scheduled_departure), max(scheduled_departure) FROM bookings.flights;

CREATE SCHEMA IF NOT EXISTS scratch;

CREATE TABLE scratch.flights_part (
    LIKE bookings.flights
) PARTITION BY RANGE (scheduled_departure);

CREATE TABLE scratch.flights_2017_05 PARTITION OF scratch.flights_part
    FOR VALUES FROM ('2017-05-01') TO ('2017-06-01');
CREATE TABLE scratch.flights_2017_06 PARTITION OF scratch.flights_part
    FOR VALUES FROM ('2017-06-01') TO ('2017-07-01');
CREATE TABLE scratch.flights_2017_07 PARTITION OF scratch.flights_part
    FOR VALUES FROM ('2017-07-01') TO ('2017-08-01');
CREATE TABLE scratch.flights_2017_08 PARTITION OF scratch.flights_part
    FOR VALUES FROM ('2017-08-01') TO ('2017-09-01');
CREATE TABLE scratch.flights_2017_09 PARTITION OF scratch.flights_part
    FOR VALUES FROM ('2017-09-01') TO ('2017-10-01');
CREATE TABLE scratch.flights_other PARTITION OF scratch.flights_part DEFAULT;

INSERT INTO scratch.flights_part SELECT * FROM bookings.flights;

ALTER TABLE scratch.flights_part
    ADD PRIMARY KEY (flight_id, scheduled_departure);

ANALYZE scratch.flights_part;

SELECT tableoid::regclass AS partition, count(*)
FROM scratch.flights_part
GROUP BY 1
ORDER BY 1;

EXPLAIN
SELECT count(*)
FROM scratch.flights_part
WHERE scheduled_departure >= '2017-08-10'
  AND scheduled_departure < '2017-08-11';

DROP TABLE scratch.flights_part;
```

Why: the planner compares the `WHERE` clause with each partition's bounds and removes the
partitions that cannot hold matching rows; that is partition pruning.

</details>

### S59 · Design a URL shortener (phase 5, medium)

Design tables for a URL shortener: short codes, target URLs, an optional expiry and a click
log. Then write: resolve a code; clicks per day for one code over the last 30 days; the ten
most-clicked codes this week.

**Shape:** two tables and three queries.
**Invariant:** a duplicate code is rejected by the database, not by application code; a click
cannot point to a link that does not exist.

<details><summary>Hint</summary>

The code is looked up by equality on every request: it needs a unique index. The click log is
append-only and queried by time: think about its index and about partitioning it by month.

</details>

<details><summary>Solution</summary>

```sql
CREATE SCHEMA IF NOT EXISTS scratch;

CREATE TABLE scratch.links (
    link_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code text NOT NULL UNIQUE,
    target_url text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz,
    CHECK (char_length(code) BETWEEN 4 AND 16),
    CHECK (expires_at IS NULL OR expires_at > created_at)
);

CREATE TABLE scratch.clicks (
    click_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    link_id bigint NOT NULL REFERENCES scratch.links (link_id),
    clicked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX clicks_link_time_idx ON scratch.clicks (link_id, clicked_at);

SELECT target_url
FROM scratch.links
WHERE code = 'abc123'
  AND (expires_at IS NULL OR expires_at > now());

SELECT c.clicked_at::date AS day, count(*) AS clicks
FROM scratch.clicks c
JOIN scratch.links l ON l.link_id = c.link_id
WHERE l.code = 'abc123'
  AND c.clicked_at >= now() - interval '30 days'
GROUP BY 1
ORDER BY 1;

SELECT l.code, count(*) AS clicks
FROM scratch.clicks c
JOIN scratch.links l ON l.link_id = c.link_id
WHERE c.clicked_at >= date_trunc('week', now())
GROUP BY l.code
ORDER BY clicks DESC, l.code
LIMIT 10;
```

Why: `UNIQUE` on `code` gives both the rule and the index for the hottest query, and the
composite index on `(link_id, clicked_at)` serves the per-link time range. The weekly top ten
still scans a week of clicks: at scale that calls for a time index or a summary table like S57.

</details>

### S60 · No seat sold twice (phase 5, hard)

Two agents assign seat `1A` on the same flight at the same moment. Build a one-row-per-seat
table, show what stops the second agent, then write a transaction that picks any free seat for
a ticket without two sessions choosing the same seat.

**Shape:** experiment 1: the second `UPDATE` waits, then changes 0 rows when the first commits.
Experiment 2: two sessions get different seats without waiting.
**Invariant:** `SELECT flight_id, seat_no, count(*) ... HAVING count(*) > 1` returns no rows,
whatever the sessions do.

<details><summary>Hint</summary>

`boarding_passes` already has the rule as `UNIQUE (flight_id, seat_no)`. For the free-seat
picker, lock a candidate row with `FOR UPDATE SKIP LOCKED` in a table that has one row per seat
of the flight. If seat `1A` or flight 1185 is missing in your copy, pick ones that exist.

</details>

<details><summary>Solution</summary>

```sql
CREATE SCHEMA IF NOT EXISTS scratch;

CREATE TABLE scratch.flight_seats (
    flight_id integer NOT NULL,
    seat_no varchar(4) NOT NULL,
    ticket_no char(13),
    PRIMARY KEY (flight_id, seat_no)
);

CREATE UNIQUE INDEX flight_seats_ticket_idx
    ON scratch.flight_seats (flight_id, ticket_no)
    WHERE ticket_no IS NOT NULL;

INSERT INTO scratch.flight_seats (flight_id, seat_no)
SELECT f.flight_id, s.seat_no
FROM bookings.flights f
JOIN bookings.seats s ON s.aircraft_code = f.aircraft_code
WHERE f.flight_id = 1185;
```

Experiment 1, in two sessions, each inside `BEGIN`, with a different ticket number in the second:

```sql
UPDATE scratch.flight_seats
SET ticket_no = '0000000000001'
WHERE flight_id = 1185 AND seat_no = '1A' AND ticket_no IS NULL;
```

The second session waits for the first. After the first commits, the second re-checks its
`WHERE`, finds the seat taken and updates 0 rows.

Experiment 2, in two sessions, each inside `BEGIN`, with different ticket numbers:

```sql
WITH pick AS (
    SELECT seat_no
    FROM scratch.flight_seats
    WHERE flight_id = 1185 AND ticket_no IS NULL
    ORDER BY seat_no
    LIMIT 1
    FOR UPDATE SKIP LOCKED
)
UPDATE scratch.flight_seats fs
SET ticket_no = '0000000000002'
FROM pick
WHERE fs.flight_id = 1185 AND fs.seat_no = pick.seat_no
RETURNING fs.seat_no;
```

Clean up with `DROP TABLE scratch.flight_seats;`.

Why: a constraint is the only check that cannot be raced, because the index entry is the lock.
`ticket_no IS NULL` in the `UPDATE` makes the write conditional, `READ COMMITTED` re-evaluates
it after the wait, and `SKIP LOCKED` keeps sessions from queueing behind one seat. The same
unique-index race is what you would see with two `INSERT`s into `bookings.boarding_passes`:
the second waits, then gets a unique violation when the first commits.

</details>
