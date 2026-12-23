-- 009_import_suburban_lines.sql
-- Suburban ("prigradski") bus lines from Zrenjanin to the villages of the city, by Net bus.
-- Requires 008_suburban_categories.sql. Data: timetable from netbus.rs (prigradski saobraćaj,
-- fetched 2026-12-23); stops © OpenStreetMap contributors, ODbL 1.0; routes from
-- the OSRM road router over OpenStreetMap data, snapped to the stop positions.
--
-- What it does
--   * 18 villages get one line each, split A (Zrenjanin -> village) / B (village -> Zrenjanin),
--     category 'suburban', operator Net bus. Lines start/end at the bus station stop (Autobuska Stanica).
--   * Stops: OSM bus stops on the way (outside the city of Zrenjanin), reused when the stop already
--     exists (same coordinates, e.g. Ečka/Stajićevo stops of city line 12), otherwise added.
--     Villages without any bus stop on OSM get one stop on the road at the village centre.
--   * locations.city is set to the village for every stop outside Zrenjanin (also the city line 10/12
--     stops in Klek, Ečka, Stajićevo and Lukićevo), so a village page can list every line serving it.
--   * Departures: netbus.rs only publishes the departure time at the start of the trip, so times sit on
--     the first stop of each direction. "Radni dan i subota" etc. become one row per day type;
--     school-year / holiday-only trips use the new period column, remarks go to note, Banat Trans
--     trips carry operator. Lines 10 and 12 keep their existing city timetable (not touched).
--
-- Safety: aborts (changing nothing) if 008 was not applied, if suburban lines already exist, or if
-- the bus station stop is missing. Runs in one transaction. Take a backup first anyway.
-- An abort shows up as ERROR 1231, Variable sql_mode can not be set to the value of ABORT_...

SET @has_cat := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lines' AND COLUMN_NAME = 'category' AND COLUMN_TYPE LIKE '%suburban%');
SET @has_period := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lines_locations_departures' AND COLUMN_NAME = 'period');
SET SESSION sql_mode = IF(@has_cat = 1 AND @has_period = 1, @@SESSION.sql_mode, 'ABORT_RUN_008_SUBURBAN_CATEGORIES_FIRST');
SET @existing := (SELECT COUNT(*) FROM `lines` WHERE category = 'suburban');
SET SESSION sql_mode = IF(@existing = 0, @@SESSION.sql_mode, 'ABORT_SUBURBAN_LINES_ALREADY_IMPORTED');
SET @as_stop := (SELECT id FROM locations WHERE lat_name = 'Autobuska Stanica' AND ABS(lat - 45.3733875) < 0.0005 AND ABS(lng - 20.4134118) < 0.0007 ORDER BY id LIMIT 1);
SET SESSION sql_mode = IF(@as_stop IS NOT NULL, @@SESSION.sql_mode, 'ABORT_BUS_STATION_STOP_NOT_FOUND');

START TRANSACTION;

-- ===================== 1. Village of each stop outside Zrenjanin =====================
-- A stop named after a village ("Ečka IV") within 3 km of it belongs to that village; any other stop to the nearest
-- village centre, unless the city of Zrenjanin (centre, Mužlja, Bagljaš; counted 1.5 km bigger) is nearer.
UPDATE locations l SET l.city = COALESCE(
    (SELECT p.name FROM (SELECT 'Aradac' AS name, 45.3797095 AS lat, 20.3014261 AS lng, 0 AS bias UNION ALL SELECT 'Banatski Despotovac' AS name, 45.3644542 AS lat, 20.6628611 AS lng, 0 AS bias UNION ALL SELECT 'Belo Blato' AS name, 45.2722617 AS lat, 20.3737176 AS lng, 0 AS bias UNION ALL SELECT 'Botoš' AS name, 45.3095611 AS lat, 20.6382744 AS lng, 0 AS bias UNION ALL SELECT 'Elemir' AS name, 45.4427544 AS lat, 20.2984035 AS lng, 0 AS bias UNION ALL SELECT 'Ečka' AS name, 45.317619 AS lat, 20.439439 AS lng, 0 AS bias UNION ALL SELECT 'Farkaždin' AS name, 45.189364 AS lat, 20.4735842 AS lng, 0 AS bias UNION ALL SELECT 'Jankov Most' AS name, 45.4744243 AS lat, 20.4340321 AS lng, 0 AS bias UNION ALL SELECT 'Klek' AS name, 45.4213594 AS lat, 20.4797385 AS lng, 0 AS bias UNION ALL SELECT 'Knićanin' AS name, 45.186264 AS lat, 20.3168168 AS lng, 0 AS bias UNION ALL SELECT 'Lazarevo' AS name, 45.3871277 AS lat, 20.5364856 AS lng, 0 AS bias UNION ALL SELECT 'Lukino Selo' AS name, 45.306946 AS lat, 20.4265634 AS lng, 0 AS bias UNION ALL SELECT 'Lukićevo' AS name, 45.3370141 AS lat, 20.4966807 AS lng, 0 AS bias UNION ALL SELECT 'Melenci' AS name, 45.5166819 AS lat, 20.316299 AS lng, 0 AS bias UNION ALL SELECT 'Mihajlovo' AS name, 45.4718698 AS lat, 20.4164002 AS lng, 0 AS bias UNION ALL SELECT 'Orlovat' AS name, 45.2403041 AS lat, 20.5829961 AS lng, 0 AS bias UNION ALL SELECT 'Perlez' AS name, 45.2095752 AS lat, 20.375811 AS lng, 0 AS bias UNION ALL SELECT 'Stajićevo' AS name, 45.2943516 AS lat, 20.4568867 AS lng, 0 AS bias UNION ALL SELECT 'Taraš' AS name, 45.4670383 AS lat, 20.1950154 AS lng, 0 AS bias UNION ALL SELECT 'Tomaševac' AS name, 45.2676162 AS lat, 20.6204011 AS lng, 0 AS bias UNION ALL SELECT 'Zlatica' AS name, 45.3874371 AS lat, 20.5789208 AS lng, 0 AS bias UNION ALL SELECT 'Čenta' AS name, 45.1073687 AS lat, 20.3852794 AS lng, 0 AS bias) p
      WHERE (l.lat_name = p.name OR l.lat_name LIKE CONCAT(p.name, ' %'))
        AND SQRT(POW((l.lat - p.lat) * 111320, 2) + POW((l.lng - p.lng) * 78300, 2)) < 3000
      ORDER BY CHAR_LENGTH(p.name) DESC LIMIT 1),
    (SELECT p.name FROM (SELECT 'Aradac' AS name, 45.3797095 AS lat, 20.3014261 AS lng, 0 AS bias UNION ALL SELECT 'Banatski Despotovac' AS name, 45.3644542 AS lat, 20.6628611 AS lng, 0 AS bias UNION ALL SELECT 'Belo Blato' AS name, 45.2722617 AS lat, 20.3737176 AS lng, 0 AS bias UNION ALL SELECT 'Botoš' AS name, 45.3095611 AS lat, 20.6382744 AS lng, 0 AS bias UNION ALL SELECT 'Elemir' AS name, 45.4427544 AS lat, 20.2984035 AS lng, 0 AS bias UNION ALL SELECT 'Ečka' AS name, 45.317619 AS lat, 20.439439 AS lng, 0 AS bias UNION ALL SELECT 'Farkaždin' AS name, 45.189364 AS lat, 20.4735842 AS lng, 0 AS bias UNION ALL SELECT 'Jankov Most' AS name, 45.4744243 AS lat, 20.4340321 AS lng, 0 AS bias UNION ALL SELECT 'Klek' AS name, 45.4213594 AS lat, 20.4797385 AS lng, 0 AS bias UNION ALL SELECT 'Knićanin' AS name, 45.186264 AS lat, 20.3168168 AS lng, 0 AS bias UNION ALL SELECT 'Lazarevo' AS name, 45.3871277 AS lat, 20.5364856 AS lng, 0 AS bias UNION ALL SELECT 'Lukino Selo' AS name, 45.306946 AS lat, 20.4265634 AS lng, 0 AS bias UNION ALL SELECT 'Lukićevo' AS name, 45.3370141 AS lat, 20.4966807 AS lng, 0 AS bias UNION ALL SELECT 'Melenci' AS name, 45.5166819 AS lat, 20.316299 AS lng, 0 AS bias UNION ALL SELECT 'Mihajlovo' AS name, 45.4718698 AS lat, 20.4164002 AS lng, 0 AS bias UNION ALL SELECT 'Orlovat' AS name, 45.2403041 AS lat, 20.5829961 AS lng, 0 AS bias UNION ALL SELECT 'Perlez' AS name, 45.2095752 AS lat, 20.375811 AS lng, 0 AS bias UNION ALL SELECT 'Stajićevo' AS name, 45.2943516 AS lat, 20.4568867 AS lng, 0 AS bias UNION ALL SELECT 'Taraš' AS name, 45.4670383 AS lat, 20.1950154 AS lng, 0 AS bias UNION ALL SELECT 'Tomaševac' AS name, 45.2676162 AS lat, 20.6204011 AS lng, 0 AS bias UNION ALL SELECT 'Zlatica' AS name, 45.3874371 AS lat, 20.5789208 AS lng, 0 AS bias UNION ALL SELECT 'Čenta' AS name, 45.1073687 AS lat, 20.3852794 AS lng, 0 AS bias UNION ALL SELECT 'Zrenjanin', 45.3802683, 20.3907614, 1500 UNION ALL SELECT 'Zrenjanin', 45.3484038, 20.4040736, 1500 UNION ALL SELECT 'Zrenjanin', 45.3812534, 20.3686449, 1500) p
      ORDER BY SQRT(POW((l.lat - p.lat) * 111320, 2) + POW((l.lng - p.lng) * 78300, 2)) - p.bias LIMIT 1))
WHERE l.city = 'Zrenjanin' AND l.lat IS NOT NULL AND l.lng IS NOT NULL
  AND l.lat BETWEEN 45.05 AND 45.65 AND l.lng BETWEEN 20.10 AND 20.80;

-- ===================== 2. Stops (reused when a stop already sits on the same point) =====================
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Aradac 1', 'Арадац 1', 'Aradac', 45.3766096, 20.3115601 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3766096) < 0.000001 AND ABS(lng - 20.3115601) < 0.000001);  -- OSM node 10309290706
SET @st1 := (SELECT id FROM locations WHERE ABS(lat - 45.3766096) < 0.000001 AND ABS(lng - 20.3115601) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Aradac 1', 'Арадац 1', 'Aradac', 45.3764343, 20.3115782 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3764343) < 0.000001 AND ABS(lng - 20.3115782) < 0.000001);  -- OSM node 10309290705
SET @st2 := (SELECT id FROM locations WHERE ABS(lat - 45.3764343) < 0.000001 AND ABS(lng - 20.3115782) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Aradac 2', 'Арадац 2', 'Aradac', 45.3765627, 20.3060891 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3765627) < 0.000001 AND ABS(lng - 20.3060891) < 0.000001);  -- OSM node 5620576731
SET @st3 := (SELECT id FROM locations WHERE ABS(lat - 45.3765627) < 0.000001 AND ABS(lng - 20.3060891) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Banatski Despotovac', 'Банатски Деспотовац', 'Banatski Despotovac', 45.3649530, 20.6624550 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3649530) < 0.000001 AND ABS(lng - 20.6624550) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st4 := (SELECT id FROM locations WHERE ABS(lat - 45.3649530) < 0.000001 AND ABS(lng - 20.6624550) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Belo Blato', 'Бело Блато', 'Belo Blato', 45.2738181, 20.3724316 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.2738181) < 0.000001 AND ABS(lng - 20.3724316) < 0.000001);  -- OSM node 13991116704
SET @st5 := (SELECT id FROM locations WHERE ABS(lat - 45.2738181) < 0.000001 AND ABS(lng - 20.3724316) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Botoš', 'Ботош', 'Botoš', 45.3097380, 20.6374360 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3097380) < 0.000001 AND ABS(lng - 20.6374360) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st6 := (SELECT id FROM locations WHERE ABS(lat - 45.3097380) < 0.000001 AND ABS(lng - 20.6374360) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Elemir', 'Елемир', 'Elemir', 45.4428480, 20.2983670 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.4428480) < 0.000001 AND ABS(lng - 20.2983670) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st7 := (SELECT id FROM locations WHERE ABS(lat - 45.4428480) < 0.000001 AND ABS(lng - 20.2983670) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Ečka glavni put', 'Ечка главни пут', 'Ečka', 45.3244460, 20.4495743 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3244460) < 0.000001 AND ABS(lng - 20.4495743) < 0.000001);  -- OSM node 10572546789
SET @st8 := (SELECT id FROM locations WHERE ABS(lat - 45.3244460) < 0.000001 AND ABS(lng - 20.4495743) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Ečka glavni put', 'Ечка главни пут', 'Ečka', 45.3250439, 20.4490047 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3250439) < 0.000001 AND ABS(lng - 20.4490047) < 0.000001);  -- OSM node 10572546788
SET @st9 := (SELECT id FROM locations WHERE ABS(lat - 45.3250439) < 0.000001 AND ABS(lng - 20.4490047) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Farkaždin', 'Фаркаждин', 'Farkaždin', 45.1893310, 20.4743060 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.1893310) < 0.000001 AND ABS(lng - 20.4743060) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st10 := (SELECT id FROM locations WHERE ABS(lat - 45.1893310) < 0.000001 AND ABS(lng - 20.4743060) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Jankov Most', 'Јанков Мост', 'Jankov Most', 45.4743149, 20.4333861 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.4743149) < 0.000001 AND ABS(lng - 20.4333861) < 0.000001);  -- OSM node 9948042036
SET @st11 := (SELECT id FROM locations WHERE ABS(lat - 45.4743149) < 0.000001 AND ABS(lng - 20.4333861) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Knićanin', 'Книћанин', 'Knićanin', 45.1861333, 20.3169002 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.1861333) < 0.000001 AND ABS(lng - 20.3169002) < 0.000001);  -- OSM node 14329366340
SET @st12 := (SELECT id FROM locations WHERE ABS(lat - 45.1861333) < 0.000001 AND ABS(lng - 20.3169002) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Lazarevo 1', 'Лазарево 1', 'Lazarevo', 45.3863991, 20.5309145 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3863991) < 0.000001 AND ABS(lng - 20.5309145) < 0.000001);  -- OSM node 1410634627
SET @st13 := (SELECT id FROM locations WHERE ABS(lat - 45.3863991) < 0.000001 AND ABS(lng - 20.5309145) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Lazarevo 1', 'Лазарево 1', 'Lazarevo', 45.3865491, 20.5308148 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3865491) < 0.000001 AND ABS(lng - 20.5308148) < 0.000001);  -- OSM node 1410634629
SET @st14 := (SELECT id FROM locations WHERE ABS(lat - 45.3865491) < 0.000001 AND ABS(lng - 20.5308148) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Lazarevo 2', 'Лазарево 2', 'Lazarevo', 45.3880085, 20.5386017 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3880085) < 0.000001 AND ABS(lng - 20.5386017) < 0.000001);  -- OSM node 1410634633
SET @st15 := (SELECT id FROM locations WHERE ABS(lat - 45.3880085) < 0.000001 AND ABS(lng - 20.5386017) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Lazarevo 2', 'Лазарево 2', 'Lazarevo', 45.3878883, 20.5386606 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3878883) < 0.000001 AND ABS(lng - 20.5386606) < 0.000001);  -- OSM node 1410634632
SET @st16 := (SELECT id FROM locations WHERE ABS(lat - 45.3878883) < 0.000001 AND ABS(lng - 20.5386606) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Lazarevo 3', 'Лазарево 3', 'Lazarevo', 45.3892958, 20.5453374 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3892958) < 0.000001 AND ABS(lng - 20.5453374) < 0.000001);  -- OSM node 10693203238
SET @st17 := (SELECT id FROM locations WHERE ABS(lat - 45.3892958) < 0.000001 AND ABS(lng - 20.5453374) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Lukino Selo', 'Лукино Село', 'Lukino Selo', 45.3071550, 20.4268880 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3071550) < 0.000001 AND ABS(lng - 20.4268880) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st18 := (SELECT id FROM locations WHERE ABS(lat - 45.3071550) < 0.000001 AND ABS(lng - 20.4268880) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Melenci 1', 'Меленци 1', 'Melenci', 45.5091627, 20.3187953 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.5091627) < 0.000001 AND ABS(lng - 20.3187953) < 0.000001);  -- OSM node 4555929472
SET @st19 := (SELECT id FROM locations WHERE ABS(lat - 45.5091627) < 0.000001 AND ABS(lng - 20.3187953) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Melenci 1', 'Меленци 1', 'Melenci', 45.5096173, 20.3183811 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.5096173) < 0.000001 AND ABS(lng - 20.3183811) < 0.000001);  -- OSM node 4555929405
SET @st20 := (SELECT id FROM locations WHERE ABS(lat - 45.5096173) < 0.000001 AND ABS(lng - 20.3183811) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Melenci 2', 'Меленци 2', 'Melenci', 45.5137132, 20.3173899 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.5137132) < 0.000001 AND ABS(lng - 20.3173899) < 0.000001);  -- OSM node 4555928100
SET @st21 := (SELECT id FROM locations WHERE ABS(lat - 45.5137132) < 0.000001 AND ABS(lng - 20.3173899) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Melenci 2', 'Меленци 2', 'Melenci', 45.5143335, 20.3169366 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.5143335) < 0.000001 AND ABS(lng - 20.3169366) < 0.000001);  -- OSM node 4555927087
SET @st22 := (SELECT id FROM locations WHERE ABS(lat - 45.5143335) < 0.000001 AND ABS(lng - 20.3169366) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Melenci 3', 'Меленци 3', 'Melenci', 45.5169985, 20.3161131 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.5169985) < 0.000001 AND ABS(lng - 20.3161131) < 0.000001);  -- OSM node 4555916824
SET @st23 := (SELECT id FROM locations WHERE ABS(lat - 45.5169985) < 0.000001 AND ABS(lng - 20.3161131) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Mihajlovo', 'Михајлово', 'Mihajlovo', 45.4716900, 20.4157880 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.4716900) < 0.000001 AND ABS(lng - 20.4157880) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st24 := (SELECT id FROM locations WHERE ABS(lat - 45.4716900) < 0.000001 AND ABS(lng - 20.4157880) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Orlovat', 'Орловат', 'Orlovat', 45.2402700, 20.5829920 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.2402700) < 0.000001 AND ABS(lng - 20.5829920) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st25 := (SELECT id FROM locations WHERE ABS(lat - 45.2402700) < 0.000001 AND ABS(lng - 20.5829920) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Perlez 1', 'Перлез 1', 'Perlez', 45.2117970, 20.3787071 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.2117970) < 0.000001 AND ABS(lng - 20.3787071) < 0.000001);  -- OSM node 11181064713
SET @st26 := (SELECT id FROM locations WHERE ABS(lat - 45.2117970) < 0.000001 AND ABS(lng - 20.3787071) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Perlez 2', 'Перлез 2', 'Perlez', 45.2105989, 20.3743628 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.2105989) < 0.000001 AND ABS(lng - 20.3743628) < 0.000001);  -- OSM node 11181064710
SET @st27 := (SELECT id FROM locations WHERE ABS(lat - 45.2105989) < 0.000001 AND ABS(lng - 20.3743628) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Perlez 2', 'Перлез 2', 'Perlez', 45.2105747, 20.3748310 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.2105747) < 0.000001 AND ABS(lng - 20.3748310) < 0.000001);  -- OSM node 11181064709
SET @st28 := (SELECT id FROM locations WHERE ABS(lat - 45.2105747) < 0.000001 AND ABS(lng - 20.3748310) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Stajićevo', 'Стајићево', 'Stajićevo', 45.2946273, 20.4504057 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.2946273) < 0.000001 AND ABS(lng - 20.4504057) < 0.000001);  -- OSM node 10179012469
SET @st29 := (SELECT id FROM locations WHERE ABS(lat - 45.2946273) < 0.000001 AND ABS(lng - 20.4504057) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Stajićevo', 'Стајићево', 'Stajićevo', 45.2954821, 20.4506014 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.2954821) < 0.000001 AND ABS(lng - 20.4506014) < 0.000001);  -- OSM node 10572546787
SET @st30 := (SELECT id FROM locations WHERE ABS(lat - 45.2954821) < 0.000001 AND ABS(lng - 20.4506014) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Taraš', 'Тараш', 'Taraš', 45.4670420, 20.1949610 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.4670420) < 0.000001 AND ABS(lng - 20.1949610) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st31 := (SELECT id FROM locations WHERE ABS(lat - 45.4670420) < 0.000001 AND ABS(lng - 20.1949610) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Tomaševac', 'Томашевац', 'Tomaševac', 45.2676250, 20.6203580 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.2676250) < 0.000001 AND ABS(lng - 20.6203580) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st32 := (SELECT id FROM locations WHERE ABS(lat - 45.2676250) < 0.000001 AND ABS(lng - 20.6203580) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Zlatica', 'Златица', 'Zlatica', 45.3874120, 20.5787260 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.3874120) < 0.000001 AND ABS(lng - 20.5787260) < 0.000001);  -- village centre on the road (no stop on OSM)
SET @st33 := (SELECT id FROM locations WHERE ABS(lat - 45.3874120) < 0.000001 AND ABS(lng - 20.5787260) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'PKB Jedinstvo', 'ПКБ Јединство', 'Čenta', 45.1179387, 20.3877538 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.1179387) < 0.000001 AND ABS(lng - 20.3877538) < 0.000001);  -- OSM node 4694348620
SET @st34 := (SELECT id FROM locations WHERE ABS(lat - 45.1179387) < 0.000001 AND ABS(lng - 20.3877538) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'PKB Magacin', 'ПКБ Магацин', 'Čenta', 45.1124681, 20.3894432 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.1124681) < 0.000001 AND ABS(lng - 20.3894432) < 0.000001);  -- OSM node 4694348621
SET @st35 := (SELECT id FROM locations WHERE ABS(lat - 45.1124681) < 0.000001 AND ABS(lng - 20.3894432) < 0.000001 ORDER BY id LIMIT 1);
INSERT INTO locations (lat_name, cyr_name, city, lat, lng) SELECT 'Čenta', 'Чента', 'Čenta', 45.1071592, 20.3850623 FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM locations WHERE ABS(lat - 45.1071592) < 0.000001 AND ABS(lng - 20.3850623) < 0.000001);  -- OSM node 4694348622
SET @st36 := (SELECT id FROM locations WHERE ABS(lat - 45.1071592) < 0.000001 AND ABS(lng - 20.3850623) < 0.000001 ORDER BY id LIMIT 1);

-- ===================== 3. Lines, stop order, routes, departures =====================

-- Aradac: A 9.1 km, B 9.1 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Aradac', 'Зрењанин – Арадац', '#0F766E', 'A', 'suburban', 'Net bus');
SET @l1a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l1a, @as_stop), (2, @l1a, @st1), (3, @l1a, @st3);
--   Autobuska Stanica > Aradac 1 > Aradac 2
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l1a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l1a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4139110 45.3735920, 20.4139560 45.3736650, 20.4139060 45.3737640, 20.4132660 45.3739460, 20.4092190 45.3762530, 20.4080700 45.3768550, 20.4075960 45.3769800, 20.4021500 45.3779480, 20.4006730 45.3780660, 20.4005280 45.3781170, 20.3988380 45.3793580, 20.3968210 45.3809190, 20.3963580 45.3814130, 20.3955760 45.3824330, 20.3952070 45.3827490, 20.3947830 45.3830130, 20.3943050 45.3832020, 20.3934160 45.3834210, 20.3928190 45.3834700, 20.3912900 45.3834530, 20.3889680 45.3833260, 20.3855590 45.3832460, 20.3837460 45.3829890, 20.3834320 45.3830140, 20.3832180 45.3829000, 20.3828290 45.3827970, 20.3813010 45.3826630, 20.3742130 45.3818990, 20.3615370 45.3804140, 20.3609380 45.3803970, 20.3606290 45.3804550, 20.3603620 45.3803410, 20.3596930 45.3802140, 20.3563850 45.3798520, 20.3540300 45.3796550, 20.3523680 45.3795710, 20.3516550 45.3796150, 20.3512180 45.3797160, 20.3508990 45.3796190, 20.3500000 45.3795750, 20.3480660 45.3796020, 20.3464340 45.3796920, 20.3444350 45.3798840, 20.3421400 45.3801900, 20.3409280 45.3803920, 20.3393550 45.3807050, 20.3368620 45.3813290, 20.3364960 45.3811790, 20.3356760 45.3811320, 20.3334480 45.3808620, 20.3321960 45.3806740, 20.3117390 45.3765820, 20.3078400 45.3754610, 20.3075400 45.3754450, 20.3060020 45.3765000)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('12:45:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('13:45:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('15:15:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('15:15:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'all_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Aradac – Zrenjanin', 'Арадац – Зрењанин', '#0F766E', 'B', 'suburban', 'Net bus');
SET @l1b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l1b, @st3), (2, @l1b, @st2), (3, @l1b, @as_stop);
--   Aradac 2 > Aradac 1 > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l1b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l1b, ST_GeomFromText('LINESTRING(20.3060020 45.3765000, 20.3075400 45.3754450, 20.3078400 45.3754610, 20.3115880 45.3765470, 20.3125620 45.3767470, 20.3321960 45.3806740, 20.3334480 45.3808620, 20.3356760 45.3811320, 20.3366070 45.3811250, 20.3369730 45.3813010, 20.3387940 45.3808370, 20.3402140 45.3805300, 20.3421400 45.3801900, 20.3433930 45.3800110, 20.3464340 45.3796920, 20.3480660 45.3796020, 20.3500000 45.3795750, 20.3508980 45.3795130, 20.3512460 45.3794090, 20.3516520 45.3795300, 20.3534470 45.3796180, 20.3554330 45.3797650, 20.3596930 45.3802140, 20.3604540 45.3802460, 20.3606830 45.3801980, 20.3608680 45.3802770, 20.3615370 45.3804140, 20.3742130 45.3818990, 20.3813010 45.3826630, 20.3828290 45.3827970, 20.3834710 45.3827530, 20.3837520 45.3828950, 20.3844580 45.3830740, 20.3855590 45.3832460, 20.3889680 45.3833260, 20.3912900 45.3834530, 20.3928190 45.3834700, 20.3934160 45.3834210, 20.3943050 45.3832020, 20.3947830 45.3830130, 20.3952070 45.3827490, 20.3955760 45.3824330, 20.3963580 45.3814130, 20.3968210 45.3809190, 20.3988380 45.3793580, 20.4005280 45.3781170, 20.4006730 45.3780660, 20.4021500 45.3779480, 20.4075960 45.3769800, 20.4080700 45.3768550, 20.4092190 45.3762530, 20.4132660 45.3739460, 20.4135940 45.3736850, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('05:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('13:20:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Banatski Despotovac: A 22.2 km, B 21.5 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Banatski Despotovac', 'Зрењанин – Банатски Деспотовац', '#B45309', 'A', 'suburban', 'Net bus');
SET @l2a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l2a, @as_stop), (2, @l2a, @st13), (3, @l2a, @st15), (4, @l2a, @st17), (5, @l2a, @st4);
--   Autobuska Stanica > Lazarevo 1 > Lazarevo 2 > Lazarevo 3 > Banatski Despotovac
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l2a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l2a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4155780 45.3726220, 20.4154270 45.3724780, 20.4183450 45.3707770, 20.4185870 45.3706670, 20.4188530 45.3706300, 20.4196810 45.3707260, 20.4205540 45.3708770, 20.4246860 45.3716520, 20.4268530 45.3716170, 20.4302210 45.3719310, 20.4308130 45.3721080, 20.4320840 45.3726040, 20.4325960 45.3727250, 20.4382800 45.3731680, 20.4383590 45.3732530, 20.4383300 45.3735600, 20.4371210 45.3830230, 20.4791620 45.3861870, 20.4974590 45.3874850, 20.5143540 45.3887320, 20.5187820 45.3890000, 20.5195640 45.3890050, 20.5201690 45.3889060, 20.5293170 45.3864080, 20.5297080 45.3863220, 20.5299810 45.3863160, 20.5461570 45.3894160, 20.5562330 45.3911460, 20.5569090 45.3911960, 20.5649580 45.3906840, 20.6077370 45.3881380, 20.6153480 45.3876510, 20.6234110 45.3871000, 20.6308620 45.3862840, 20.6313200 45.3862580, 20.6322860 45.3863410, 20.6325340 45.3863120, 20.6327790 45.3862200, 20.6336360 45.3857520, 20.6340970 45.3855950, 20.6344990 45.3855090, 20.6344730 45.3853280, 20.6345680 45.3851620, 20.6564370 45.3673090, 20.6567550 45.3669920, 20.6577130 45.3656740, 20.6578440 45.3656090, 20.6586620 45.3654180, 20.6620910 45.3646730, 20.6622630 45.3648530, 20.6624550 45.3649530)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:05:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('09:30:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('11:00:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('14:10:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('14:30:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('15:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('22:30:00', 'workday', 'all_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Banatski Despotovac – Zrenjanin', 'Банатски Деспотовац – Зрењанин', '#B45309', 'B', 'suburban', 'Net bus');
SET @l2b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l2b, @st4), (2, @l2b, @st17), (3, @l2b, @st15), (4, @l2b, @st14), (5, @l2b, @as_stop);
--   Banatski Despotovac > Lazarevo 3 > Lazarevo 2 > Lazarevo 1 > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l2b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l2b, ST_GeomFromText('LINESTRING(20.6624550 45.3649530, 20.6622630 45.3648530, 20.6620910 45.3646730, 20.6586620 45.3654180, 20.6578440 45.3656090, 20.6577130 45.3656740, 20.6567550 45.3669920, 20.6564370 45.3673090, 20.6345680 45.3851620, 20.6344730 45.3853280, 20.6344990 45.3855090, 20.6340970 45.3855950, 20.6336360 45.3857520, 20.6327790 45.3862200, 20.6325340 45.3863120, 20.6322860 45.3863410, 20.6313200 45.3862580, 20.6308620 45.3862840, 20.6234110 45.3871000, 20.6153480 45.3876510, 20.6077370 45.3881380, 20.5649580 45.3906840, 20.5569090 45.3911960, 20.5562330 45.3911460, 20.5461570 45.3894160, 20.5299810 45.3863160, 20.5297080 45.3863220, 20.5293170 45.3864080, 20.5201690 45.3889060, 20.5197160 45.3889900, 20.5192840 45.3890140, 20.5143540 45.3887320, 20.4974590 45.3874850, 20.4791620 45.3861870, 20.4328830 45.3827020, 20.4320380 45.3827040, 20.4314250 45.3827670, 20.4306140 45.3829990, 20.4296910 45.3834480, 20.4269900 45.3849420, 20.4146500 45.3742960, 20.4141630 45.3739210, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('04:59:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('06:00:00', 'saturday', 'all_year', NULL, 'Banat Trans', @ll),
  ('06:00:00', 'sunday', 'all_year', NULL, 'Banat Trans', @ll),
  ('06:00:00', 'workday', 'all_year', NULL, 'Banat Trans', @ll),
  ('06:59:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('09:30:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('11:50:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('11:50:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('13:10:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('16:09:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('21:09:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Belo Blato: A 18.8 km, B 18.9 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Belo Blato', 'Зрењанин – Бело Блато', '#7C3AED', 'A', 'suburban', 'Net bus');
SET @l3a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l3a, @as_stop), (2, @l3a, @st8), (3, @l3a, @st29), (4, @l3a, @st5);
--   Autobuska Stanica > Ečka glavni put > Stajićevo > Belo Blato
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l3a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l3a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4205830 45.3697120, 20.4212340 45.3692090, 20.4217830 45.3686280, 20.4221880 45.3680190, 20.4224610 45.3673650, 20.4226130 45.3663830, 20.4228210 45.3632080, 20.4228000 45.3620560, 20.4226590 45.3611720, 20.4224030 45.3602830, 20.4220050 45.3594070, 20.4193840 45.3553540, 20.4190640 45.3546990, 20.4188900 45.3539270, 20.4189120 45.3530780, 20.4191040 45.3524590, 20.4196190 45.3515690, 20.4204250 45.3507480, 20.4214410 45.3499540, 20.4246210 45.3476980, 20.4253510 45.3470970, 20.4259580 45.3464980, 20.4274050 45.3449090, 20.4275000 45.3445870, 20.4277540 45.3444910, 20.4278650 45.3444070, 20.4284630 45.3437860, 20.4303500 45.3417200, 20.4315210 45.3403630, 20.4370820 45.3327570, 20.4374160 45.3323630, 20.4378830 45.3319150, 20.4383950 45.3315250, 20.4479530 45.3255070, 20.4535900 45.3220610, 20.4544220 45.3214300, 20.4548070 45.3209610, 20.4549400 45.3207070, 20.4550830 45.3200780, 20.4550660 45.3195820, 20.4532820 45.3078240, 20.4525590 45.3034550, 20.4521730 45.3021710, 20.4507740 45.2992420, 20.4504110 45.2979650, 20.4503900 45.2972280, 20.4507210 45.2922170, 20.4506880 45.2917640, 20.4504890 45.2912190, 20.4503070 45.2908570, 20.4500150 45.2904700, 20.4421470 45.2818170, 20.4415390 45.2819910, 20.4406030 45.2821870, 20.4392690 45.2824070, 20.4387990 45.2824070, 20.4383040 45.2823490, 20.4372260 45.2820330, 20.4370820 45.2820190, 20.4368700 45.2820550, 20.4366330 45.2822900, 20.4359860 45.2833230, 20.4357470 45.2835280, 20.4355620 45.2835900, 20.4340550 45.2835690, 20.4324150 45.2836200, 20.4295190 45.2840900, 20.4266930 45.2844380, 20.4212950 45.2845080, 20.4188660 45.2845010, 20.4185840 45.2844780, 20.4181980 45.2843590, 20.4169460 45.2837690, 20.4166520 45.2835820, 20.4143790 45.2817400, 20.4141690 45.2816340, 20.4127320 45.2813190, 20.4113880 45.2810880, 20.4109670 45.2811220, 20.4105240 45.2812730, 20.4078480 45.2829340, 20.4041490 45.2848500, 20.4032450 45.2852690, 20.4029040 45.2853740, 20.4012630 45.2854780, 20.3965610 45.2852910, 20.3922400 45.2852210, 20.3876050 45.2850380, 20.3806610 45.2846160, 20.3803280 45.2845380, 20.3800520 45.2843920, 20.3787510 45.2832690, 20.3760270 45.2814840, 20.3758890 45.2813590, 20.3755970 45.2808870, 20.3755940 45.2807750, 20.3772510 45.2796530, 20.3789890 45.2784110, 20.3726580 45.2737850, 20.3725210 45.2738810)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('11:30:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'school_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Belo Blato – Zrenjanin', 'Бело Блато – Зрењанин', '#7C3AED', 'B', 'suburban', 'Net bus');
SET @l3b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l3b, @st5), (2, @l3b, @st30), (3, @l3b, @st9), (4, @l3b, @as_stop);
--   Belo Blato > Stajićevo > Ečka glavni put > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l3b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l3b, ST_GeomFromText('LINESTRING(20.3725210 45.2738810, 20.3726580 45.2737850, 20.3789890 45.2784110, 20.3772510 45.2796530, 20.3755940 45.2807750, 20.3755970 45.2808870, 20.3758890 45.2813590, 20.3760270 45.2814840, 20.3787510 45.2832690, 20.3800520 45.2843920, 20.3803280 45.2845380, 20.3806610 45.2846160, 20.3876050 45.2850380, 20.3922400 45.2852210, 20.3965610 45.2852910, 20.4012630 45.2854780, 20.4029040 45.2853740, 20.4032450 45.2852690, 20.4041490 45.2848500, 20.4078480 45.2829340, 20.4105240 45.2812730, 20.4109670 45.2811220, 20.4113880 45.2810880, 20.4127320 45.2813190, 20.4141690 45.2816340, 20.4143790 45.2817400, 20.4166520 45.2835820, 20.4169460 45.2837690, 20.4181980 45.2843590, 20.4185840 45.2844780, 20.4188660 45.2845010, 20.4212950 45.2845080, 20.4266930 45.2844380, 20.4295190 45.2840900, 20.4324150 45.2836200, 20.4340550 45.2835690, 20.4355620 45.2835900, 20.4357470 45.2835280, 20.4359860 45.2833230, 20.4366330 45.2822900, 20.4368700 45.2820550, 20.4370820 45.2820190, 20.4372260 45.2820330, 20.4383040 45.2823490, 20.4387990 45.2824070, 20.4392690 45.2824070, 20.4406030 45.2821870, 20.4415390 45.2819910, 20.4421470 45.2818170, 20.4500150 45.2904700, 20.4503070 45.2908570, 20.4504890 45.2912190, 20.4506880 45.2917640, 20.4507210 45.2922170, 20.4503900 45.2972280, 20.4504110 45.2979650, 20.4507740 45.2992420, 20.4521730 45.3021710, 20.4525590 45.3034550, 20.4532820 45.3078240, 20.4550660 45.3195820, 20.4550830 45.3200780, 20.4549400 45.3207070, 20.4548070 45.3209610, 20.4544220 45.3214300, 20.4535900 45.3220610, 20.4479530 45.3255070, 20.4383950 45.3315250, 20.4378830 45.3319150, 20.4374160 45.3323630, 20.4370820 45.3327570, 20.4316920 45.3401470, 20.4303500 45.3417200, 20.4284630 45.3437860, 20.4279650 45.3444560, 20.4278760 45.3447460, 20.4276010 45.3448890, 20.4272030 45.3452800, 20.4268970 45.3454740, 20.4258220 45.3466420, 20.4249580 45.3474300, 20.4214410 45.3499540, 20.4202930 45.3508580, 20.4196190 45.3515690, 20.4191040 45.3524590, 20.4189120 45.3530780, 20.4188900 45.3539270, 20.4190640 45.3546990, 20.4193840 45.3553540, 20.4220050 45.3594070, 20.4224030 45.3602830, 20.4226590 45.3611720, 20.4228000 45.3620560, 20.4228210 45.3632080, 20.4226130 45.3663830, 20.4224610 45.3673650, 20.4221880 45.3680190, 20.4217830 45.3686280, 20.4212340 45.3692090, 20.4205830 45.3697120, 20.4141400 45.3734540, 20.4139410 45.3736260, 20.4139500 45.3737070, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('07:00:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:15:00', 'workday', 'school_year', NULL, NULL, @ll);

-- Botoš (preko Orlovat, Tomaševac): A 38.8 km, B 38.9 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Botoš', 'Зрењанин – Ботош', '#BE123C', 'A', 'suburban', 'Net bus');
SET @l4a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l4a, @as_stop), (2, @l4a, @st8), (3, @l4a, @st25), (4, @l4a, @st32), (5, @l4a, @st6);
--   Autobuska Stanica > Ečka glavni put > Orlovat > Tomaševac > Botoš
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l4a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l4a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4205830 45.3697120, 20.4212340 45.3692090, 20.4217830 45.3686280, 20.4221880 45.3680190, 20.4224610 45.3673650, 20.4226130 45.3663830, 20.4228210 45.3632080, 20.4228000 45.3620560, 20.4226590 45.3611720, 20.4224030 45.3602830, 20.4220050 45.3594070, 20.4193840 45.3553540, 20.4190640 45.3546990, 20.4188900 45.3539270, 20.4188800 45.3533310, 20.4190100 45.3527130, 20.4192790 45.3521190, 20.4196190 45.3515690, 20.4204250 45.3507480, 20.4214410 45.3499540, 20.4246210 45.3476980, 20.4253510 45.3470970, 20.4259580 45.3464980, 20.4274050 45.3449090, 20.4275000 45.3445870, 20.4277540 45.3444910, 20.4278650 45.3444070, 20.4287550 45.3434730, 20.4315210 45.3403630, 20.4370820 45.3327570, 20.4375790 45.3321940, 20.4380420 45.3317840, 20.4383950 45.3315250, 20.4423590 45.3290170, 20.4492370 45.3247020, 20.4535900 45.3220610, 20.4543240 45.3215200, 20.4545590 45.3212870, 20.4548070 45.3209610, 20.4550190 45.3204620, 20.4552070 45.3204740, 20.4553950 45.3205340, 20.4563440 45.3211560, 20.4568270 45.3213820, 20.4573970 45.3215850, 20.4576690 45.3216110, 20.4580820 45.3215810, 20.4583520 45.3215040, 20.4586920 45.3213340, 20.4725260 45.3125780, 20.4727560 45.3124160, 20.4731710 45.3120120, 20.4735430 45.3114940, 20.4737650 45.3112610, 20.4745500 45.3106750, 20.5142110 45.2854590, 20.5251440 45.2783860, 20.5499250 45.2624810, 20.5677760 45.2509070, 20.5687560 45.2504020, 20.5694940 45.2502020, 20.5699880 45.2501320, 20.5703850 45.2501140, 20.5748780 45.2502670, 20.5754590 45.2502430, 20.5763260 45.2500540, 20.5810590 45.2487190, 20.5798200 45.2464910, 20.5797360 45.2458820, 20.5797780 45.2457160, 20.5762370 45.2426040, 20.5762770 45.2425110, 20.5771240 45.2419530, 20.5790660 45.2407920, 20.5795290 45.2406200, 20.5800560 45.2404860, 20.5804400 45.2404290, 20.5830410 45.2402670, 20.5804400 45.2404290, 20.5800560 45.2404860, 20.5795290 45.2406200, 20.5790660 45.2407920, 20.5835560 45.2436150, 20.5837930 45.2438570, 20.5859820 45.2497840, 20.5861650 45.2501660, 20.5862550 45.2502410, 20.5862860 45.2504410, 20.5869430 45.2519860, 20.5884510 45.2551350, 20.5906520 45.2594530, 20.5930690 45.2624190, 20.6008930 45.2714440, 20.6016440 45.2723690, 20.6021130 45.2728030, 20.6043590 45.2742330, 20.6049860 45.2745550, 20.6085050 45.2758240, 20.6091510 45.2761030, 20.6097150 45.2765390, 20.6125390 45.2790200, 20.6214570 45.2873680, 20.6254130 45.2908630, 20.6344290 45.2849970, 20.6352070 45.2844660, 20.6355020 45.2840550, 20.6355730 45.2837620, 20.6354450 45.2833840, 20.6319670 45.2789150, 20.6318940 45.2787550, 20.6318650 45.2785090, 20.6319950 45.2780080, 20.6320090 45.2776890, 20.6319490 45.2774790, 20.6317960 45.2772480, 20.6211110 45.2691210, 20.6208710 45.2687820, 20.6200050 45.2668280, 20.6176240 45.2673820, 20.6192360 45.2709820, 20.6207030 45.2707080, 20.6209570 45.2707780, 20.6212970 45.2710900, 20.6227270 45.2730010, 20.6236540 45.2728480, 20.6238520 45.2727750, 20.6249970 45.2720600, 20.6317960 45.2772480, 20.6319490 45.2774790, 20.6320090 45.2776890, 20.6319950 45.2780080, 20.6318650 45.2785090, 20.6318940 45.2787550, 20.6319670 45.2789150, 20.6350540 45.2828400, 20.6355150 45.2835170, 20.6355730 45.2837620, 20.6355280 45.2839900, 20.6353990 45.2842450, 20.6352070 45.2844660, 20.6337360 45.2854590, 20.6254130 45.2908630, 20.6311250 45.2961740, 20.6336890 45.2986010, 20.6350050 45.2998800, 20.6351240 45.3000410, 20.6356700 45.3011920, 20.6366000 45.3034030, 20.6349160 45.3038570, 20.6374360 45.3097380)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:05:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('11:00:00', 'workday', 'all_year', 'Saobraća preko Orlovata', NULL, @ll),
  ('14:10:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('14:30:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('15:20:00', 'workday', 'all_year', 'Saobraća preko Orlovata', NULL, @ll),
  ('20:15:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('22:30:00', 'workday', 'all_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Botoš – Zrenjanin', 'Ботош – Зрењанин', '#BE123C', 'B', 'suburban', 'Net bus');
SET @l4b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l4b, @st6), (2, @l4b, @st32), (3, @l4b, @st25), (4, @l4b, @st9), (5, @l4b, @as_stop);
--   Botoš > Tomaševac > Orlovat > Ečka glavni put > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l4b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l4b, ST_GeomFromText('LINESTRING(20.6374360 45.3097380, 20.6349160 45.3038570, 20.6366000 45.3034030, 20.6356700 45.3011920, 20.6351240 45.3000410, 20.6350050 45.2998800, 20.6336890 45.2986010, 20.6311250 45.2961740, 20.6254130 45.2908630, 20.6344290 45.2849970, 20.6352070 45.2844660, 20.6355020 45.2840550, 20.6355730 45.2837620, 20.6354450 45.2833840, 20.6319670 45.2789150, 20.6318940 45.2787550, 20.6318650 45.2785090, 20.6319950 45.2780080, 20.6320090 45.2776890, 20.6319490 45.2774790, 20.6317960 45.2772480, 20.6211110 45.2691210, 20.6208710 45.2687820, 20.6200050 45.2668280, 20.6176240 45.2673820, 20.6192360 45.2709820, 20.6207030 45.2707080, 20.6209570 45.2707780, 20.6212970 45.2710900, 20.6227270 45.2730010, 20.6236540 45.2728480, 20.6238520 45.2727750, 20.6249970 45.2720600, 20.6317960 45.2772480, 20.6319490 45.2774790, 20.6320090 45.2776890, 20.6319950 45.2780080, 20.6318650 45.2785090, 20.6318940 45.2787550, 20.6319670 45.2789150, 20.6350540 45.2828400, 20.6354450 45.2833840, 20.6355440 45.2835910, 20.6355730 45.2837620, 20.6355280 45.2839900, 20.6353990 45.2842450, 20.6352070 45.2844660, 20.6337360 45.2854590, 20.6254130 45.2908630, 20.6214570 45.2873680, 20.6125390 45.2790200, 20.6097150 45.2765390, 20.6091510 45.2761030, 20.6085050 45.2758240, 20.6049860 45.2745550, 20.6043590 45.2742330, 20.6021130 45.2728030, 20.6016440 45.2723690, 20.6008930 45.2714440, 20.5930690 45.2624190, 20.5906520 45.2594530, 20.5884510 45.2551350, 20.5869430 45.2519860, 20.5862860 45.2504410, 20.5862550 45.2502410, 20.5861650 45.2501660, 20.5859820 45.2497840, 20.5837930 45.2438570, 20.5835560 45.2436150, 20.5790660 45.2407920, 20.5795290 45.2406200, 20.5800560 45.2404860, 20.5804400 45.2404290, 20.5830410 45.2402670, 20.5804400 45.2404290, 20.5800560 45.2404860, 20.5795290 45.2406200, 20.5790660 45.2407920, 20.5771240 45.2419530, 20.5762770 45.2425110, 20.5762370 45.2426040, 20.5797780 45.2457160, 20.5797360 45.2458820, 20.5798200 45.2464910, 20.5810590 45.2487190, 20.5763260 45.2500540, 20.5754590 45.2502430, 20.5748780 45.2502670, 20.5703850 45.2501140, 20.5699880 45.2501320, 20.5694940 45.2502020, 20.5687560 45.2504020, 20.5677760 45.2509070, 20.5499250 45.2624810, 20.5251440 45.2783860, 20.5142110 45.2854590, 20.4745500 45.3106750, 20.4737650 45.3112610, 20.4735430 45.3114940, 20.4731710 45.3120120, 20.4727560 45.3124160, 20.4725260 45.3125780, 20.4586920 45.3213340, 20.4583520 45.3215040, 20.4580820 45.3215810, 20.4576690 45.3216110, 20.4573970 45.3215850, 20.4565050 45.3212380, 20.4556390 45.3207110, 20.4553940 45.3206060, 20.4552720 45.3205640, 20.4550750 45.3206320, 20.4549400 45.3207070, 20.4548070 45.3209610, 20.4544220 45.3214300, 20.4535900 45.3220610, 20.4492370 45.3247020, 20.4423590 45.3290170, 20.4383950 45.3315250, 20.4380420 45.3317840, 20.4375790 45.3321940, 20.4370820 45.3327570, 20.4316920 45.3401470, 20.4303500 45.3417200, 20.4284630 45.3437860, 20.4279650 45.3444560, 20.4278760 45.3447460, 20.4276010 45.3448890, 20.4272030 45.3452800, 20.4268970 45.3454740, 20.4256860 45.3467790, 20.4247720 45.3475800, 20.4214410 45.3499540, 20.4202930 45.3508580, 20.4196190 45.3515690, 20.4192790 45.3521190, 20.4190100 45.3527130, 20.4188800 45.3533310, 20.4188900 45.3539270, 20.4190640 45.3546990, 20.4193840 45.3553540, 20.4220050 45.3594070, 20.4224030 45.3602830, 20.4226590 45.3611720, 20.4228000 45.3620560, 20.4228210 45.3632080, 20.4226130 45.3663830, 20.4224610 45.3673650, 20.4221880 45.3680190, 20.4217830 45.3686280, 20.4212340 45.3692090, 20.4205830 45.3697120, 20.4141400 45.3734540, 20.4139410 45.3736260, 20.4139500 45.3737070, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('04:50:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('06:50:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:30:00', 'workday', 'all_year', 'Saobraća preko Orlovata', NULL, @ll),
  ('16:00:00', 'workday', 'all_year', 'Saobraća preko Lazareva', NULL, @ll),
  ('21:00:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Elemir: A 13.0 km, B 13.0 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Elemir', 'Зрењанин – Елемир', '#0369A1', 'A', 'suburban', 'Net bus');
SET @l5a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l5a, @as_stop), (2, @l5a, @st7);
--   Autobuska Stanica > Elemir
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l5a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l5a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4139110 45.3735920, 20.4139560 45.3736650, 20.4139060 45.3737640, 20.4132660 45.3739460, 20.4092190 45.3762530, 20.4080700 45.3768550, 20.4075960 45.3769800, 20.4021500 45.3779480, 20.4006730 45.3780660, 20.4005280 45.3781170, 20.3988380 45.3793580, 20.3968210 45.3809190, 20.3963580 45.3814130, 20.3955760 45.3824330, 20.3951080 45.3828170, 20.3945440 45.3831180, 20.3934160 45.3834210, 20.3928190 45.3834700, 20.3908700 45.3834400, 20.3886410 45.3833180, 20.3883660 45.3837740, 20.3869790 45.3856890, 20.3854830 45.3874790, 20.3852210 45.3875520, 20.3834730 45.3876940, 20.3809400 45.3881010, 20.3805360 45.3880510, 20.3804610 45.3881060, 20.3803440 45.3883110, 20.3799250 45.3905640, 20.3793780 45.3925640, 20.3725340 45.3922800, 20.3724730 45.3923670, 20.3724170 45.3927860, 20.3723180 45.3930820, 20.3721030 45.3933340, 20.3713760 45.3939220, 20.3645630 45.3991720, 20.3643460 45.3994340, 20.3643100 45.3995890, 20.3641300 45.3996420, 20.3636600 45.3999030, 20.3585370 45.4038760, 20.3545800 45.4070400, 20.3534680 45.4078300, 20.3524220 45.4086760, 20.3487110 45.4115210, 20.3484100 45.4117010, 20.3437830 45.4139010, 20.3367000 45.4171780, 20.3337160 45.4186210, 20.3229150 45.4236430, 20.3224590 45.4239230, 20.3221060 45.4242360, 20.3215640 45.4245890, 20.3209910 45.4247520, 20.3206880 45.4247890, 20.3198680 45.4248020, 20.3193020 45.4249620, 20.3191710 45.4250250, 20.3184030 45.4257010, 20.3181850 45.4258410, 20.3143490 45.4276210, 20.3136200 45.4277960, 20.3109930 45.4280560, 20.3105720 45.4281730, 20.3099400 45.4284670, 20.3066610 45.4305560, 20.3064390 45.4307120, 20.3062290 45.4309860, 20.3014700 45.4434360, 20.2983670 45.4428480)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('11:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('13:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('14:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('15:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('18:20:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'all_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Elemir – Zrenjanin', 'Елемир – Зрењанин', '#0369A1', 'B', 'suburban', 'Net bus');
SET @l5b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l5b, @st7), (2, @l5b, @as_stop);
--   Elemir > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l5b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l5b, ST_GeomFromText('LINESTRING(20.2983670 45.4428480, 20.2981600 45.4428080, 20.3006350 45.4362970, 20.3018070 45.4365120, 20.3020730 45.4364900, 20.3022220 45.4363730, 20.3024460 45.4357600, 20.3025960 45.4356570, 20.3043040 45.4359620, 20.3055280 45.4328950, 20.3060250 45.4314780, 20.3063230 45.4308450, 20.3066610 45.4305560, 20.3099400 45.4284670, 20.3105720 45.4281730, 20.3109930 45.4280560, 20.3136200 45.4277960, 20.3143490 45.4276210, 20.3181850 45.4258410, 20.3184030 45.4257010, 20.3191710 45.4250250, 20.3193020 45.4249620, 20.3198680 45.4248020, 20.3206880 45.4247890, 20.3209910 45.4247520, 20.3215640 45.4245890, 20.3221060 45.4242360, 20.3224590 45.4239230, 20.3229150 45.4236430, 20.3337160 45.4186210, 20.3367000 45.4171780, 20.3437830 45.4139010, 20.3484100 45.4117010, 20.3487110 45.4115210, 20.3524220 45.4086760, 20.3534680 45.4078300, 20.3545800 45.4070400, 20.3585370 45.4038760, 20.3636600 45.3999030, 20.3639590 45.3995670, 20.3639300 45.3994860, 20.3639770 45.3993960, 20.3643130 45.3993020, 20.3645630 45.3991720, 20.3651360 45.3987610, 20.3713760 45.3939220, 20.3721030 45.3933340, 20.3723180 45.3930820, 20.3724170 45.3927860, 20.3724730 45.3923670, 20.3725340 45.3922800, 20.3793780 45.3925640, 20.3799250 45.3905640, 20.3803440 45.3883110, 20.3803340 45.3879690, 20.3803900 45.3879040, 20.3805070 45.3878950, 20.3807600 45.3880420, 20.3811120 45.3880720, 20.3834730 45.3876940, 20.3852210 45.3875520, 20.3854400 45.3875000, 20.3855970 45.3873790, 20.3869790 45.3856890, 20.3883660 45.3837740, 20.3886410 45.3833180, 20.3908700 45.3834400, 20.3928190 45.3834700, 20.3934160 45.3834210, 20.3945440 45.3831180, 20.3951080 45.3828170, 20.3955760 45.3824330, 20.3963580 45.3814130, 20.3968210 45.3809190, 20.3988380 45.3793580, 20.4005280 45.3781170, 20.4006730 45.3780660, 20.4021500 45.3779480, 20.4075960 45.3769800, 20.4080700 45.3768550, 20.4092190 45.3762530, 20.4132660 45.3739460, 20.4135940 45.3736850, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('05:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('06:10:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:10:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:40:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('21:00:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Farkaždin: A 29.1 km, B 29.1 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Farkaždin', 'Зрењанин – Фаркаждин', '#4D7C0F', 'A', 'suburban', 'Net bus');
SET @l6a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l6a, @as_stop), (2, @l6a, @st8), (3, @l6a, @st29), (4, @l6a, @st10);
--   Autobuska Stanica > Ečka glavni put > Stajićevo > Farkaždin
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l6a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l6a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4205830 45.3697120, 20.4212340 45.3692090, 20.4217830 45.3686280, 20.4221880 45.3680190, 20.4224610 45.3673650, 20.4226130 45.3663830, 20.4228210 45.3632080, 20.4228000 45.3620560, 20.4226590 45.3611720, 20.4224030 45.3602830, 20.4220050 45.3594070, 20.4193840 45.3553540, 20.4190640 45.3546990, 20.4188900 45.3539270, 20.4189120 45.3530780, 20.4191040 45.3524590, 20.4196190 45.3515690, 20.4204250 45.3507480, 20.4214410 45.3499540, 20.4246210 45.3476980, 20.4253510 45.3470970, 20.4259580 45.3464980, 20.4274050 45.3449090, 20.4275000 45.3445870, 20.4277540 45.3444910, 20.4278650 45.3444070, 20.4284630 45.3437860, 20.4303500 45.3417200, 20.4315210 45.3403630, 20.4370820 45.3327570, 20.4377190 45.3320600, 20.4383950 45.3315250, 20.4423590 45.3290170, 20.4492370 45.3247020, 20.4537110 45.3219800, 20.4544220 45.3214300, 20.4548070 45.3209610, 20.4549400 45.3207070, 20.4550440 45.3203370, 20.4550660 45.3195820, 20.4532820 45.3078240, 20.4525590 45.3034550, 20.4521730 45.3021710, 20.4507740 45.2992420, 20.4504110 45.2979650, 20.4503900 45.2972280, 20.4507210 45.2922170, 20.4506880 45.2917640, 20.4504890 45.2912190, 20.4501730 45.2906600, 20.4496280 45.2900360, 20.4389750 45.2783550, 20.4387180 45.2779360, 20.4366100 45.2736770, 20.4343140 45.2689220, 20.4335650 45.2675510, 20.4331320 45.2671040, 20.4324390 45.2666980, 20.4089430 45.2559320, 20.4085840 45.2557470, 20.4080340 45.2553640, 20.4077620 45.2550910, 20.4074900 45.2546860, 20.4072860 45.2540600, 20.4046780 45.2437650, 20.4044890 45.2428010, 20.4047450 45.2235280, 20.4047230 45.2215770, 20.4045510 45.2202600, 20.4043550 45.2196100, 20.4038100 45.2182200, 20.3976670 45.2035570, 20.3970630 45.2022870, 20.3962620 45.2010410, 20.3963260 45.2009420, 20.3965230 45.2008590, 20.3969600 45.2008280, 20.3974320 45.2010260, 20.3977790 45.2012540, 20.3981070 45.2015530, 20.3982860 45.2018260, 20.3987690 45.2030850, 20.3990480 45.2035010, 20.3995450 45.2038440, 20.4000100 45.2040200, 20.4002840 45.2040590, 20.4006550 45.2040630, 20.4013090 45.2039640, 20.4101990 45.2013500, 20.4108500 45.2012000, 20.4114950 45.2010990, 20.4121780 45.2010720, 20.4127830 45.2010860, 20.4133690 45.2011670, 20.4239340 45.2031840, 20.4248880 45.2032910, 20.4258820 45.2033280, 20.4269830 45.2032890, 20.4279020 45.2031920, 20.4289310 45.2030060, 20.4298160 45.2027820, 20.4669780 45.1910590, 20.4679770 45.1906950, 20.4704120 45.1896850, 20.4714860 45.1893150, 20.4738480 45.1886430, 20.4740390 45.1886710, 20.4742550 45.1887780, 20.4743060 45.1893310)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('14:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'school_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Farkaždin – Zrenjanin', 'Фаркаждин – Зрењанин', '#4D7C0F', 'B', 'suburban', 'Net bus');
SET @l6b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l6b, @st10), (2, @l6b, @st30), (3, @l6b, @st9), (4, @l6b, @as_stop);
--   Farkaždin > Stajićevo > Ečka glavni put > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l6b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l6b, ST_GeomFromText('LINESTRING(20.4743060 45.1893310, 20.4742550 45.1887780, 20.4740390 45.1886710, 20.4738480 45.1886430, 20.4714860 45.1893150, 20.4704120 45.1896850, 20.4679770 45.1906950, 20.4669780 45.1910590, 20.4298160 45.2027820, 20.4289310 45.2030060, 20.4279020 45.2031920, 20.4269830 45.2032890, 20.4258820 45.2033280, 20.4248880 45.2032910, 20.4239340 45.2031840, 20.4133690 45.2011670, 20.4127830 45.2010860, 20.4121780 45.2010720, 20.4114950 45.2010990, 20.4108500 45.2012000, 20.4101990 45.2013500, 20.4013090 45.2039640, 20.4006550 45.2040630, 20.4002840 45.2040590, 20.4000100 45.2040200, 20.3995450 45.2038440, 20.3990480 45.2035010, 20.3987690 45.2030850, 20.3982860 45.2018260, 20.3981070 45.2015530, 20.3977790 45.2012540, 20.3974320 45.2010260, 20.3969600 45.2008280, 20.3965230 45.2008590, 20.3963260 45.2009420, 20.3962620 45.2010410, 20.3970630 45.2022870, 20.3976670 45.2035570, 20.4038100 45.2182200, 20.4043550 45.2196100, 20.4045510 45.2202600, 20.4047230 45.2215770, 20.4047450 45.2235280, 20.4044890 45.2428010, 20.4046780 45.2437650, 20.4072860 45.2540600, 20.4074900 45.2546860, 20.4077620 45.2550910, 20.4080340 45.2553640, 20.4085840 45.2557470, 20.4089430 45.2559320, 20.4324390 45.2666980, 20.4331320 45.2671040, 20.4335650 45.2675510, 20.4343140 45.2689220, 20.4366100 45.2736770, 20.4387180 45.2779360, 20.4389750 45.2783550, 20.4496280 45.2900360, 20.4501730 45.2906600, 20.4504890 45.2912190, 20.4506880 45.2917640, 20.4507210 45.2922170, 20.4503900 45.2972280, 20.4504110 45.2979650, 20.4507740 45.2992420, 20.4521730 45.3021710, 20.4525590 45.3034550, 20.4532820 45.3078240, 20.4550660 45.3195820, 20.4550440 45.3203370, 20.4549400 45.3207070, 20.4548070 45.3209610, 20.4544220 45.3214300, 20.4537110 45.3219800, 20.4492370 45.3247020, 20.4423590 45.3290170, 20.4383950 45.3315250, 20.4377190 45.3320600, 20.4370820 45.3327570, 20.4316920 45.3401470, 20.4303500 45.3417200, 20.4284630 45.3437860, 20.4279650 45.3444560, 20.4278760 45.3447460, 20.4276010 45.3448890, 20.4272030 45.3452800, 20.4268970 45.3454740, 20.4258220 45.3466420, 20.4249580 45.3474300, 20.4214410 45.3499540, 20.4202930 45.3508580, 20.4196190 45.3515690, 20.4191040 45.3524590, 20.4189120 45.3530780, 20.4188900 45.3539270, 20.4190640 45.3546990, 20.4193840 45.3553540, 20.4220050 45.3594070, 20.4224030 45.3602830, 20.4226590 45.3611720, 20.4228000 45.3620560, 20.4228210 45.3632080, 20.4226130 45.3663830, 20.4224610 45.3673650, 20.4221880 45.3680190, 20.4217830 45.3686280, 20.4212340 45.3692090, 20.4205830 45.3697120, 20.4141400 45.3734540, 20.4139410 45.3736260, 20.4139500 45.3737070, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:50:00', 'workday', 'school_year', NULL, NULL, @ll);

-- Jankov Most (preko Mihajlovo): A 16.3 km, B 16.3 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Jankov Most', 'Зрењанин – Јанков Мост', '#A21CAF', 'A', 'suburban', 'Net bus');
SET @l7a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l7a, @as_stop), (2, @l7a, @st24), (3, @l7a, @st11);
--   Autobuska Stanica > Mihajlovo > Jankov Most
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l7a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l7a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4139110 45.3735920, 20.4139560 45.3736650, 20.4139060 45.3737640, 20.4132660 45.3739460, 20.4092190 45.3762530, 20.4080700 45.3768550, 20.4075960 45.3769800, 20.4021500 45.3779480, 20.4006730 45.3780660, 20.4005280 45.3781170, 20.3988380 45.3793580, 20.3968210 45.3809190, 20.3963580 45.3814130, 20.3955760 45.3824330, 20.3952070 45.3827490, 20.3946530 45.3830710, 20.3940210 45.3832790, 20.3932010 45.3834450, 20.3923090 45.3834750, 20.3906090 45.3834240, 20.3918210 45.3907390, 20.3930940 45.3989660, 20.3931360 45.3997340, 20.3930790 45.4013550, 20.3931300 45.4016580, 20.3932720 45.4019500, 20.3931300 45.4021380, 20.3930390 45.4024720, 20.3926310 45.4132950, 20.3917300 45.4308910, 20.3910780 45.4463500, 20.3911980 45.4466740, 20.3914000 45.4469560, 20.3917310 45.4471680, 20.3923000 45.4473740, 20.3956200 45.4480150, 20.4048150 45.4499660, 20.4086710 45.4507320, 20.4180880 45.4528270, 20.4232290 45.4539120, 20.4238500 45.4541740, 20.4241650 45.4544620, 20.4242710 45.4546230, 20.4243420 45.4549110, 20.4243490 45.4550920, 20.4242110 45.4555060, 20.4219780 45.4607350, 20.4182800 45.4674020, 20.4162630 45.4708940, 20.4137500 45.4750970, 20.4168360 45.4763230, 20.4175730 45.4765800, 20.4188120 45.4768340, 20.4193410 45.4768780, 20.4204320 45.4767290, 20.4209800 45.4766010, 20.4214890 45.4764320, 20.4235360 45.4756420, 20.4254320 45.4747600, 20.4263630 45.4741850, 20.4267370 45.4739030, 20.4274240 45.4730850, 20.4276420 45.4729440, 20.4279860 45.4729350, 20.4284680 45.4729970, 20.4305150 45.4733410, 20.4320250 45.4737690, 20.4334360 45.4742400)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('11:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('13:45:00', 'workday', 'school_holidays', NULL, NULL, @ll),
  ('14:10:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'all_year', 'Jankov Most-Mihajlovo-Zrenjanin', NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Jankov Most – Zrenjanin', 'Јанков Мост – Зрењанин', '#A21CAF', 'B', 'suburban', 'Net bus');
SET @l7b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l7b, @st11), (2, @l7b, @st24), (3, @l7b, @as_stop);
--   Jankov Most > Mihajlovo > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l7b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l7b, ST_GeomFromText('LINESTRING(20.4334360 45.4742400, 20.4320250 45.4737690, 20.4305150 45.4733410, 20.4284680 45.4729970, 20.4279860 45.4729350, 20.4276420 45.4729440, 20.4274240 45.4730850, 20.4267370 45.4739030, 20.4263630 45.4741850, 20.4254320 45.4747600, 20.4235360 45.4756420, 20.4214890 45.4764320, 20.4209800 45.4766010, 20.4204320 45.4767290, 20.4193410 45.4768780, 20.4188120 45.4768340, 20.4175730 45.4765800, 20.4168360 45.4763230, 20.4137500 45.4750970, 20.4162630 45.4708940, 20.4182800 45.4674020, 20.4219780 45.4607350, 20.4242110 45.4555060, 20.4243490 45.4550920, 20.4243420 45.4549110, 20.4242710 45.4546230, 20.4241650 45.4544620, 20.4238500 45.4541740, 20.4232290 45.4539120, 20.4180880 45.4528270, 20.4086710 45.4507320, 20.4048150 45.4499660, 20.3956200 45.4480150, 20.3923000 45.4473740, 20.3917310 45.4471680, 20.3914000 45.4469560, 20.3911980 45.4466740, 20.3910780 45.4463500, 20.3917300 45.4308910, 20.3927690 45.4100000, 20.3930380 45.4027450, 20.3930020 45.4021980, 20.3928430 45.4019450, 20.3930190 45.4016540, 20.3930790 45.4013550, 20.3931360 45.3994810, 20.3930940 45.3989660, 20.3918210 45.3907390, 20.3906090 45.3834240, 20.3923090 45.3834750, 20.3932010 45.3834450, 20.3940210 45.3832790, 20.3946530 45.3830710, 20.3952070 45.3827490, 20.3955760 45.3824330, 20.3963580 45.3814130, 20.3968210 45.3809190, 20.3988380 45.3793580, 20.4005280 45.3781170, 20.4006730 45.3780660, 20.4021500 45.3779480, 20.4075960 45.3769800, 20.4080700 45.3768550, 20.4092190 45.3762530, 20.4132660 45.3739460, 20.4135940 45.3736850, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('05:10:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('13:10:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Knićanin: A 30.0 km, B 30.1 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Knićanin', 'Зрењанин – Книћанин', '#C2410C', 'A', 'suburban', 'Net bus');
SET @l8a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l8a, @as_stop), (2, @l8a, @st8), (3, @l8a, @st29), (4, @l8a, @st26), (5, @l8a, @st27), (6, @l8a, @st12);
--   Autobuska Stanica > Ečka glavni put > Stajićevo > Perlez 1 > Perlez 2 > Knićanin
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l8a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l8a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4205830 45.3697120, 20.4212340 45.3692090, 20.4217830 45.3686280, 20.4221880 45.3680190, 20.4224610 45.3673650, 20.4226130 45.3663830, 20.4228210 45.3632080, 20.4228000 45.3620560, 20.4226590 45.3611720, 20.4224030 45.3602830, 20.4220050 45.3594070, 20.4193840 45.3553540, 20.4190640 45.3546990, 20.4188900 45.3539270, 20.4189120 45.3530780, 20.4191040 45.3524590, 20.4196190 45.3515690, 20.4204250 45.3507480, 20.4214410 45.3499540, 20.4246210 45.3476980, 20.4253510 45.3470970, 20.4259580 45.3464980, 20.4274050 45.3449090, 20.4275000 45.3445870, 20.4277540 45.3444910, 20.4278650 45.3444070, 20.4284630 45.3437860, 20.4303500 45.3417200, 20.4315210 45.3403630, 20.4370820 45.3327570, 20.4374160 45.3323630, 20.4378830 45.3319150, 20.4383950 45.3315250, 20.4479530 45.3255070, 20.4535900 45.3220610, 20.4544220 45.3214300, 20.4548070 45.3209610, 20.4549400 45.3207070, 20.4550830 45.3200780, 20.4550660 45.3195820, 20.4532820 45.3078240, 20.4525590 45.3034550, 20.4521730 45.3021710, 20.4507740 45.2992420, 20.4504110 45.2979650, 20.4503900 45.2972280, 20.4507210 45.2922170, 20.4506880 45.2917640, 20.4503770 45.2909780, 20.4501060 45.2905750, 20.4496280 45.2900360, 20.4389750 45.2783550, 20.4387180 45.2779360, 20.4339510 45.2682070, 20.4335650 45.2675510, 20.4331320 45.2671040, 20.4326700 45.2668120, 20.4309090 45.2659880, 20.4089430 45.2559320, 20.4085840 45.2557470, 20.4081320 45.2554440, 20.4078470 45.2551860, 20.4076100 45.2548890, 20.4073950 45.2544680, 20.4072860 45.2540600, 20.4046780 45.2437650, 20.4044890 45.2428010, 20.4047450 45.2235280, 20.4047410 45.2228720, 20.4044880 45.2225770, 20.4022720 45.2216240, 20.3852390 45.2145930, 20.3848900 45.2143730, 20.3836740 45.2132760, 20.3833990 45.2131140, 20.3732890 45.2102410, 20.3731050 45.2102700, 20.3730360 45.2103350, 20.3725980 45.2110640, 20.3721660 45.2114530, 20.3708520 45.2123560, 20.3695060 45.2131120, 20.3690290 45.2133040, 20.3685690 45.2134120, 20.3677420 45.2135540, 20.3670790 45.2135870, 20.3607350 45.2126740, 20.3592180 45.2124220, 20.3589150 45.2123160, 20.3586630 45.2121740, 20.3558980 45.2102630, 20.3552530 45.2098700, 20.3548920 45.2097240, 20.3544680 45.2096190, 20.3521810 45.2092080, 20.3497790 45.2090530, 20.3489580 45.2090450, 20.3401230 45.2096150, 20.3393000 45.2096250, 20.3387270 45.2095890, 20.3378600 45.2094590, 20.3322490 45.2081710, 20.3309980 45.2080020, 20.3302370 45.2079840, 20.3294390 45.2080270, 20.3221270 45.2087840, 20.3211450 45.2088430, 20.3200130 45.2087480, 20.3188680 45.2084230, 20.3179000 45.2079890, 20.3174870 45.2077540, 20.3169340 45.2073080, 20.3166700 45.2069830, 20.3164280 45.2065780, 20.3163210 45.2061530, 20.3162820 45.2056620, 20.3164780 45.2033100, 20.3156220 45.1997330, 20.3156530 45.1996280, 20.3158240 45.1995110, 20.3166660 45.1993480, 20.3169060 45.1991780, 20.3170200 45.1992350, 20.3172600 45.1992610, 20.3174590 45.1992200, 20.3175470 45.1991450, 20.3175550 45.1990170, 20.3171240 45.1977190, 20.3171080 45.1975250, 20.3171730 45.1974430, 20.3195570 45.1970690, 20.3197130 45.1969500, 20.3197930 45.1967970, 20.3197800 45.1965840, 20.3167520 45.1861310, 20.3168810 45.1861530)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('11:50:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'school_year', NULL, NULL, @ll);
--   20:15 workday: Na sajtu piše "Zrenjanin - Zrenjanin", ali je u listi za Knićanin; verovatno greška u kucanju
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Knićanin – Zrenjanin', 'Книћанин – Зрењанин', '#C2410C', 'B', 'suburban', 'Net bus');
SET @l8b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l8b, @st12), (2, @l8b, @st28), (3, @l8b, @st26), (4, @l8b, @st30), (5, @l8b, @st9), (6, @l8b, @as_stop);
--   Knićanin > Perlez 2 > Perlez 1 > Stajićevo > Ečka glavni put > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l8b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l8b, ST_GeomFromText('LINESTRING(20.3168810 45.1861530, 20.3167520 45.1861310, 20.3197800 45.1965840, 20.3197930 45.1967970, 20.3197130 45.1969500, 20.3195570 45.1970690, 20.3171730 45.1974430, 20.3171080 45.1975250, 20.3171240 45.1977190, 20.3175550 45.1990170, 20.3175470 45.1991450, 20.3174590 45.1992200, 20.3172600 45.1992610, 20.3170200 45.1992350, 20.3169060 45.1991780, 20.3166660 45.1993480, 20.3158240 45.1995110, 20.3156530 45.1996280, 20.3156220 45.1997330, 20.3164780 45.2033100, 20.3162820 45.2056620, 20.3163210 45.2061530, 20.3164280 45.2065780, 20.3166700 45.2069830, 20.3169340 45.2073080, 20.3174870 45.2077540, 20.3179000 45.2079890, 20.3188680 45.2084230, 20.3200130 45.2087480, 20.3211450 45.2088430, 20.3221270 45.2087840, 20.3294390 45.2080270, 20.3302370 45.2079840, 20.3309980 45.2080020, 20.3322490 45.2081710, 20.3378600 45.2094590, 20.3387270 45.2095890, 20.3393000 45.2096250, 20.3401230 45.2096150, 20.3489580 45.2090450, 20.3497790 45.2090530, 20.3521810 45.2092080, 20.3544680 45.2096190, 20.3548920 45.2097240, 20.3552530 45.2098700, 20.3558980 45.2102630, 20.3586630 45.2121740, 20.3589150 45.2123160, 20.3592180 45.2124220, 20.3607350 45.2126740, 20.3670790 45.2135870, 20.3677420 45.2135540, 20.3685690 45.2134120, 20.3690290 45.2133040, 20.3695060 45.2131120, 20.3708520 45.2123560, 20.3721660 45.2114530, 20.3725980 45.2110640, 20.3730360 45.2103350, 20.3731050 45.2102700, 20.3732890 45.2102410, 20.3833990 45.2131140, 20.3836740 45.2132760, 20.3848900 45.2143730, 20.3852390 45.2145930, 20.4036980 45.2222270, 20.4041590 45.2223560, 20.4046660 45.2224170, 20.4047400 45.2224580, 20.4046800 45.2303340, 20.4044890 45.2428010, 20.4046780 45.2437650, 20.4072860 45.2540600, 20.4073950 45.2544680, 20.4076100 45.2548890, 20.4078470 45.2551860, 20.4081320 45.2554440, 20.4085840 45.2557470, 20.4089430 45.2559320, 20.4309090 45.2659880, 20.4326700 45.2668120, 20.4331320 45.2671040, 20.4335650 45.2675510, 20.4339510 45.2682070, 20.4387180 45.2779360, 20.4389750 45.2783550, 20.4496280 45.2900360, 20.4501060 45.2905750, 20.4503770 45.2909780, 20.4506880 45.2917640, 20.4507210 45.2922170, 20.4503900 45.2972280, 20.4504110 45.2979650, 20.4507740 45.2992420, 20.4521730 45.3021710, 20.4525590 45.3034550, 20.4532820 45.3078240, 20.4550660 45.3195820, 20.4550830 45.3200780, 20.4549400 45.3207070, 20.4548070 45.3209610, 20.4544220 45.3214300, 20.4535900 45.3220610, 20.4479530 45.3255070, 20.4383950 45.3315250, 20.4378830 45.3319150, 20.4374160 45.3323630, 20.4370820 45.3327570, 20.4316920 45.3401470, 20.4303500 45.3417200, 20.4284630 45.3437860, 20.4279650 45.3444560, 20.4278760 45.3447460, 20.4276010 45.3448890, 20.4272030 45.3452800, 20.4268970 45.3454740, 20.4258220 45.3466420, 20.4249580 45.3474300, 20.4214410 45.3499540, 20.4202930 45.3508580, 20.4196190 45.3515690, 20.4191040 45.3524590, 20.4189120 45.3530780, 20.4188900 45.3539270, 20.4190640 45.3546990, 20.4193840 45.3553540, 20.4220050 45.3594070, 20.4224030 45.3602830, 20.4226590 45.3611720, 20.4228000 45.3620560, 20.4228210 45.3632080, 20.4226130 45.3663830, 20.4224610 45.3673650, 20.4221880 45.3680190, 20.4217830 45.3686280, 20.4212340 45.3692090, 20.4205830 45.3697120, 20.4141400 45.3734540, 20.4139410 45.3736260, 20.4139500 45.3737070, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:30:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('06:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:40:00', 'workday', 'school_year', NULL, NULL, @ll);

-- Lazarevo: A 11.3 km, B 10.6 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Lazarevo', 'Зрењанин – Лазарево', '#1D4ED8', 'A', 'suburban', 'Net bus');
SET @l9a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l9a, @as_stop), (2, @l9a, @st13), (3, @l9a, @st16);
--   Autobuska Stanica > Lazarevo 1 > Lazarevo 2
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l9a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l9a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4155780 45.3726220, 20.4154270 45.3724780, 20.4183450 45.3707770, 20.4185870 45.3706670, 20.4188530 45.3706300, 20.4196810 45.3707260, 20.4205540 45.3708770, 20.4246860 45.3716520, 20.4268530 45.3716170, 20.4302210 45.3719310, 20.4308130 45.3721080, 20.4320840 45.3726040, 20.4325960 45.3727250, 20.4382800 45.3731680, 20.4383590 45.3732530, 20.4383300 45.3735600, 20.4371210 45.3830230, 20.4791620 45.3861870, 20.4974590 45.3874850, 20.5143540 45.3887320, 20.5181650 45.3889710, 20.5194330 45.3890120, 20.5199960 45.3889460, 20.5293170 45.3864080, 20.5297990 45.3863140, 20.5302500 45.3863480, 20.5386260 45.3879820)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:05:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('09:30:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('11:00:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('14:10:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('15:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('22:30:00', 'workday', 'all_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Lazarevo – Zrenjanin', 'Лазарево – Зрењанин', '#1D4ED8', 'B', 'suburban', 'Net bus');
SET @l9b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l9b, @st16), (2, @l9b, @st14), (3, @l9b, @as_stop);
--   Lazarevo 2 > Lazarevo 1 > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l9b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l9b, ST_GeomFromText('LINESTRING(20.5386260 45.3879820, 20.5302500 45.3863480, 20.5297990 45.3863140, 20.5293170 45.3864080, 20.5199960 45.3889460, 20.5194330 45.3890120, 20.5181650 45.3889710, 20.5143540 45.3887320, 20.4974590 45.3874850, 20.4791620 45.3861870, 20.4431450 45.3834560, 20.4327180 45.3826950, 20.4320380 45.3827040, 20.4314250 45.3827670, 20.4306140 45.3829990, 20.4296910 45.3834480, 20.4269900 45.3849420, 20.4146500 45.3742960, 20.4141630 45.3739210, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('05:18:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('05:55:00', 'saturday', 'all_year', NULL, 'Banat Trans', @ll),
  ('05:55:00', 'sunday', 'all_year', NULL, 'Banat Trans', @ll),
  ('05:55:00', 'workday', 'all_year', NULL, 'Banat Trans', @ll),
  ('07:18:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('09:40:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:05:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('12:05:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('16:18:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('21:18:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Lukino Selo: A 9.4 km, B 9.3 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Lukino Selo', 'Зрењанин – Лукино Село', '#15803D', 'A', 'suburban', 'Net bus');
SET @l10a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l10a, @as_stop), (2, @l10a, @st18);
--   Autobuska Stanica > Lukino Selo
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l10a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l10a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4079490 45.3684720, 20.4084020 45.3682120, 20.4074870 45.3680030, 20.4047880 45.3657820, 20.4045190 45.3656840, 20.4068300 45.3630120, 20.4032130 45.3612560, 20.4007430 45.3599730, 20.4005310 45.3597310, 20.4000580 45.3589400, 20.3998500 45.3586840, 20.3968510 45.3563950, 20.3965070 45.3560260, 20.3993350 45.3541400, 20.4021280 45.3517970, 20.4044240 45.3501940, 20.4041330 45.3486280, 20.4041460 45.3485000, 20.4041690 45.3484220, 20.4049330 45.3475620, 20.4028650 45.3466770, 20.4028010 45.3466050, 20.4028280 45.3464480, 20.4143260 45.3335760, 20.4116870 45.3323980, 20.4114300 45.3322150, 20.4113200 45.3320790, 20.4112620 45.3318950, 20.4117190 45.3180300, 20.4118020 45.3174530, 20.4119700 45.3171030, 20.4122520 45.3167710, 20.4125970 45.3165200, 20.4134240 45.3161380, 20.4180480 45.3147560, 20.4186160 45.3145130, 20.4189780 45.3142680, 20.4195490 45.3137380, 20.4236690 45.3097100, 20.4268880 45.3071550)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('11:30:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'school_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Lukino Selo – Zrenjanin', 'Лукино Село – Зрењанин', '#15803D', 'B', 'suburban', 'Net bus');
SET @l10b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l10b, @st18), (2, @l10b, @as_stop);
--   Lukino Selo > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l10b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l10b, ST_GeomFromText('LINESTRING(20.4268880 45.3071550, 20.4236690 45.3097100, 20.4195490 45.3137380, 20.4189780 45.3142680, 20.4186160 45.3145130, 20.4180480 45.3147560, 20.4134240 45.3161380, 20.4125970 45.3165200, 20.4122520 45.3167710, 20.4119700 45.3171030, 20.4118020 45.3174530, 20.4117190 45.3180300, 20.4112620 45.3318950, 20.4113200 45.3320790, 20.4114300 45.3322150, 20.4116870 45.3323980, 20.4143260 45.3335760, 20.4028280 45.3464480, 20.4028010 45.3466050, 20.4028650 45.3466770, 20.4031400 45.3467970, 20.4030960 45.3468860, 20.4031270 45.3469910, 20.4035270 45.3476500, 20.4038620 45.3483270, 20.4041330 45.3486280, 20.4044240 45.3501940, 20.4021280 45.3517970, 20.3993350 45.3541400, 20.3965070 45.3560260, 20.3968510 45.3563950, 20.3998500 45.3586840, 20.4000580 45.3589400, 20.4005310 45.3597310, 20.4007430 45.3599730, 20.4032130 45.3612560, 20.4068300 45.3630120, 20.4045190 45.3656840, 20.4047880 45.3657820, 20.4074870 45.3680030, 20.4084020 45.3682120, 20.4079490 45.3684720, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('07:10:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:25:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Melenci: A 18.7 km, B 18.7 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Melenci', 'Зрењанин – Меленци', '#9F1239', 'A', 'suburban', 'Net bus');
SET @l11a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l11a, @as_stop), (2, @l11a, @st19), (3, @l11a, @st21), (4, @l11a, @st23);
--   Autobuska Stanica > Melenci 1 > Melenci 2 > Melenci 3
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l11a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l11a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4139110 45.3735920, 20.4139560 45.3736650, 20.4139060 45.3737640, 20.4132660 45.3739460, 20.4092190 45.3762530, 20.4080700 45.3768550, 20.4075960 45.3769800, 20.4021500 45.3779480, 20.4006730 45.3780660, 20.4005280 45.3781170, 20.3988380 45.3793580, 20.3968210 45.3809190, 20.3963580 45.3814130, 20.3955760 45.3824330, 20.3951080 45.3828170, 20.3945440 45.3831180, 20.3934160 45.3834210, 20.3928190 45.3834700, 20.3908700 45.3834400, 20.3886410 45.3833180, 20.3883660 45.3837740, 20.3869790 45.3856890, 20.3855970 45.3873790, 20.3854400 45.3875000, 20.3852210 45.3875520, 20.3834730 45.3876940, 20.3809400 45.3881010, 20.3805360 45.3880510, 20.3804610 45.3881060, 20.3803440 45.3883110, 20.3799250 45.3905640, 20.3794190 45.3924340, 20.3781790 45.3967230, 20.3769840 45.4006140, 20.3769370 45.4011090, 20.3769690 45.4012770, 20.3771220 45.4015140, 20.3771130 45.4016030, 20.3767740 45.4018330, 20.3765730 45.4020420, 20.3764920 45.4022160, 20.3754070 45.4058630, 20.3728100 45.4129310, 20.3726670 45.4134390, 20.3702400 45.4268030, 20.3698580 45.4277930, 20.3659680 45.4355620, 20.3651280 45.4370970, 20.3629190 45.4406130, 20.3554460 45.4521440, 20.3497170 45.4595540, 20.3489810 45.4603160, 20.3443690 45.4646460, 20.3438060 45.4653750, 20.3419630 45.4681090, 20.3417210 45.4685790, 20.3415330 45.4691080, 20.3399530 45.4746740, 20.3396820 45.4753060, 20.3355000 45.4818950, 20.3352450 45.4822330, 20.3341290 45.4834570, 20.3336460 45.4841230, 20.3311380 45.4886870, 20.3225400 45.5040080, 20.3222720 45.5043640, 20.3217780 45.5048580, 20.3196150 45.5068220, 20.3192440 45.5073200, 20.3190930 45.5076590, 20.3161790 45.5170090)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('10:45:00', 'saturday', 'all_year', 'Do Banje Rusande', NULL, @ll),
  ('10:45:00', 'sunday', 'all_year', 'Do Banje Rusande', NULL, @ll),
  ('10:45:00', 'workday', 'all_year', 'Do Banje Rusande', NULL, @ll),
  ('11:55:00', 'workday', 'school_year', 'Do Banje Rusande', NULL, @ll),
  ('13:50:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('14:50:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('18:20:00', 'saturday', 'all_year', 'Do Banje Rusande', NULL, @ll),
  ('18:20:00', 'sunday', 'all_year', 'Do Banje Rusande', NULL, @ll),
  ('18:20:00', 'workday', 'all_year', 'Do Banje Rusande', NULL, @ll),
  ('20:15:00', 'workday', 'all_year', 'Do Banje Rusande', NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Melenci – Zrenjanin', 'Меленци – Зрењанин', '#9F1239', 'B', 'suburban', 'Net bus');
SET @l11b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l11b, @st23), (2, @l11b, @st22), (3, @l11b, @st20), (4, @l11b, @as_stop);
--   Melenci 3 > Melenci 2 > Melenci 1 > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l11b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l11b, ST_GeomFromText('LINESTRING(20.3161790 45.5170090, 20.3190930 45.5076590, 20.3192440 45.5073200, 20.3196150 45.5068220, 20.3217780 45.5048580, 20.3222720 45.5043640, 20.3225400 45.5040080, 20.3311380 45.4886870, 20.3336460 45.4841230, 20.3341290 45.4834570, 20.3352450 45.4822330, 20.3355000 45.4818950, 20.3396820 45.4753060, 20.3399530 45.4746740, 20.3415330 45.4691080, 20.3417210 45.4685790, 20.3419630 45.4681090, 20.3438060 45.4653750, 20.3443690 45.4646460, 20.3489810 45.4603160, 20.3497170 45.4595540, 20.3554460 45.4521440, 20.3629190 45.4406130, 20.3651280 45.4370970, 20.3659680 45.4355620, 20.3698580 45.4277930, 20.3702400 45.4268030, 20.3726670 45.4134390, 20.3728100 45.4129310, 20.3754070 45.4058630, 20.3764520 45.4023260, 20.3766620 45.4018070, 20.3766380 45.4015180, 20.3767940 45.4013360, 20.3769250 45.4010020, 20.3769840 45.4006140, 20.3789490 45.3940930, 20.3799250 45.3905640, 20.3803440 45.3883110, 20.3803430 45.3879440, 20.3804740 45.3878890, 20.3807220 45.3880320, 20.3811120 45.3880720, 20.3834730 45.3876940, 20.3852210 45.3875520, 20.3854400 45.3875000, 20.3855970 45.3873790, 20.3869790 45.3856890, 20.3883660 45.3837740, 20.3886410 45.3833180, 20.3908700 45.3834400, 20.3928190 45.3834700, 20.3934160 45.3834210, 20.3945440 45.3831180, 20.3951080 45.3828170, 20.3955760 45.3824330, 20.3963580 45.3814130, 20.3968210 45.3809190, 20.3988380 45.3793580, 20.4005280 45.3781170, 20.4006730 45.3780660, 20.4021500 45.3779480, 20.4075960 45.3769800, 20.4080700 45.3768550, 20.4092190 45.3762530, 20.4132660 45.3739460, 20.4135940 45.3736850, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('05:10:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('05:10:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('06:53:00', 'workday', 'all_year', 'Polazak Melenci Rusanda u 6.50', NULL, @ll),
  ('07:13:00', 'saturday', 'all_year', 'Polazak Melenci Rusanda u 7.10', NULL, @ll),
  ('07:13:00', 'sunday', 'all_year', 'Polazak Melenci Rusanda u 7.10', NULL, @ll),
  ('07:13:00', 'workday', 'all_year', 'Polazak Melenci Rusanda u 7.10', NULL, @ll),
  ('12:58:00', 'workday', 'all_year', 'Polazak Melenci Rusanda u 12.55', NULL, @ll),
  ('19:13:00', 'saturday', 'all_year', 'Polazak Melenci Rusanda u 19.10', NULL, @ll),
  ('19:13:00', 'sunday', 'all_year', 'Polazak Melenci Rusanda u 19.10', NULL, @ll),
  ('19:13:00', 'workday', 'all_year', 'Polazak Melenci Rusanda u 19.10', NULL, @ll);

-- Mihajlovo: A 14.1 km, B 14.1 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Mihajlovo', 'Зрењанин – Михајлово', '#6D28D9', 'A', 'suburban', 'Net bus');
SET @l12a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l12a, @as_stop), (2, @l12a, @st24);
--   Autobuska Stanica > Mihajlovo
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l12a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l12a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4139110 45.3735920, 20.4139560 45.3736650, 20.4139060 45.3737640, 20.4132660 45.3739460, 20.4092190 45.3762530, 20.4080700 45.3768550, 20.4075960 45.3769800, 20.4021500 45.3779480, 20.4006730 45.3780660, 20.4005280 45.3781170, 20.3988380 45.3793580, 20.3968210 45.3809190, 20.3963580 45.3814130, 20.3955760 45.3824330, 20.3952070 45.3827490, 20.3946530 45.3830710, 20.3940210 45.3832790, 20.3932010 45.3834450, 20.3923090 45.3834750, 20.3906090 45.3834240, 20.3918210 45.3907390, 20.3930940 45.3989660, 20.3931360 45.3997340, 20.3930790 45.4013550, 20.3931300 45.4016580, 20.3932720 45.4019500, 20.3931300 45.4021380, 20.3930390 45.4024720, 20.3926310 45.4132950, 20.3918340 45.4287010, 20.3910620 45.4461820, 20.3911250 45.4465080, 20.3912860 45.4468280, 20.3914000 45.4469560, 20.3917310 45.4471680, 20.3923000 45.4473740, 20.3956200 45.4480150, 20.4048150 45.4499660, 20.4086710 45.4507320, 20.4180880 45.4528270, 20.4232290 45.4539120, 20.4236530 45.4540650, 20.4240140 45.4543040, 20.4242710 45.4546230, 20.4243490 45.4550920, 20.4232050 45.4579200, 20.4219780 45.4607350, 20.4182800 45.4674020, 20.4157880 45.4716900)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('11:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('13:45:00', 'workday', 'school_holidays', NULL, NULL, @ll),
  ('14:10:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'all_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Mihajlovo – Zrenjanin', 'Михајлово – Зрењанин', '#6D28D9', 'B', 'suburban', 'Net bus');
SET @l12b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l12b, @st24), (2, @l12b, @as_stop);
--   Mihajlovo > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l12b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l12b, ST_GeomFromText('LINESTRING(20.4157880 45.4716900, 20.4182800 45.4674020, 20.4219780 45.4607350, 20.4232050 45.4579200, 20.4243490 45.4550920, 20.4242710 45.4546230, 20.4240140 45.4543040, 20.4236530 45.4540650, 20.4232290 45.4539120, 20.4180880 45.4528270, 20.4086710 45.4507320, 20.4048150 45.4499660, 20.3956200 45.4480150, 20.3923000 45.4473740, 20.3917310 45.4471680, 20.3914000 45.4469560, 20.3912860 45.4468280, 20.3911250 45.4465080, 20.3910620 45.4461820, 20.3917300 45.4308910, 20.3927690 45.4100000, 20.3930380 45.4027450, 20.3930020 45.4021980, 20.3928430 45.4019450, 20.3930190 45.4016540, 20.3930790 45.4013550, 20.3931360 45.3994810, 20.3930940 45.3989660, 20.3918210 45.3907390, 20.3906090 45.3834240, 20.3923090 45.3834750, 20.3932010 45.3834450, 20.3940210 45.3832790, 20.3946530 45.3830710, 20.3952070 45.3827490, 20.3955760 45.3824330, 20.3963580 45.3814130, 20.3968210 45.3809190, 20.3988380 45.3793580, 20.4005280 45.3781170, 20.4006730 45.3780660, 20.4021500 45.3779480, 20.4075960 45.3769800, 20.4080700 45.3768550, 20.4092190 45.3762530, 20.4132660 45.3739460, 20.4135940 45.3736850, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('05:12:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:22:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('13:12:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Orlovat: A 21.8 km, B 21.8 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Orlovat', 'Зрењанин – Орловат', '#0E7490', 'A', 'suburban', 'Net bus');
SET @l13a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l13a, @as_stop), (2, @l13a, @st8), (3, @l13a, @st25);
--   Autobuska Stanica > Ečka glavni put > Orlovat
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l13a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l13a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4205830 45.3697120, 20.4212340 45.3692090, 20.4217830 45.3686280, 20.4221880 45.3680190, 20.4224610 45.3673650, 20.4226130 45.3663830, 20.4228210 45.3632080, 20.4228000 45.3620560, 20.4226590 45.3611720, 20.4224030 45.3602830, 20.4220050 45.3594070, 20.4193840 45.3553540, 20.4190640 45.3546990, 20.4188900 45.3539270, 20.4188800 45.3533310, 20.4190100 45.3527130, 20.4192790 45.3521190, 20.4196190 45.3515690, 20.4204250 45.3507480, 20.4214410 45.3499540, 20.4246210 45.3476980, 20.4253510 45.3470970, 20.4259580 45.3464980, 20.4274050 45.3449090, 20.4275000 45.3445870, 20.4277540 45.3444910, 20.4278650 45.3444070, 20.4287550 45.3434730, 20.4315210 45.3403630, 20.4370820 45.3327570, 20.4375790 45.3321940, 20.4380420 45.3317840, 20.4383950 45.3315250, 20.4423590 45.3290170, 20.4492370 45.3247020, 20.4535900 45.3220610, 20.4543240 45.3215200, 20.4545590 45.3212870, 20.4548070 45.3209610, 20.4550190 45.3204620, 20.4552070 45.3204740, 20.4553950 45.3205340, 20.4563440 45.3211560, 20.4568270 45.3213820, 20.4573970 45.3215850, 20.4576690 45.3216110, 20.4580820 45.3215810, 20.4583520 45.3215040, 20.4586920 45.3213340, 20.4725260 45.3125780, 20.4727560 45.3124160, 20.4731710 45.3120120, 20.4735430 45.3114940, 20.4737650 45.3112610, 20.4745500 45.3106750, 20.5142110 45.2854590, 20.5251440 45.2783860, 20.5499250 45.2624810, 20.5677760 45.2509070, 20.5687560 45.2504020, 20.5694940 45.2502020, 20.5699880 45.2501320, 20.5703850 45.2501140, 20.5748780 45.2502670, 20.5754590 45.2502430, 20.5763260 45.2500540, 20.5810590 45.2487190, 20.5798200 45.2464910, 20.5797360 45.2458820, 20.5797780 45.2457160, 20.5762790 45.2426620, 20.5762400 45.2425610, 20.5771240 45.2419530, 20.5790660 45.2407920, 20.5795290 45.2406200, 20.5800560 45.2404860, 20.5804400 45.2404290, 20.5829920 45.2402700)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:05:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('11:00:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('14:30:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('15:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('22:30:00', 'workday', 'all_year', NULL, NULL, @ll);
--   20:15 workday: Na sajtu piše "Orlovat - Zrenjanin", ali je u listi za smer Zrenjanin - Orlovat; verovatno greška u kucanju
--   22:30 workday: Na sajtu piše "Orlovat - Zrenjanin", ali je u listi za smer Zrenjanin - Orlovat; verovatno greška u kucanju
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Orlovat – Zrenjanin', 'Орловат – Зрењанин', '#0E7490', 'B', 'suburban', 'Net bus');
SET @l13b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l13b, @st25), (2, @l13b, @st9), (3, @l13b, @as_stop);
--   Orlovat > Ečka glavni put > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l13b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l13b, ST_GeomFromText('LINESTRING(20.5829920 45.2402700, 20.5804400 45.2404290, 20.5800560 45.2404860, 20.5795290 45.2406200, 20.5790660 45.2407920, 20.5771240 45.2419530, 20.5762400 45.2425610, 20.5762790 45.2426620, 20.5797780 45.2457160, 20.5797360 45.2458820, 20.5798200 45.2464910, 20.5810590 45.2487190, 20.5763260 45.2500540, 20.5754590 45.2502430, 20.5748780 45.2502670, 20.5703850 45.2501140, 20.5699880 45.2501320, 20.5694940 45.2502020, 20.5687560 45.2504020, 20.5677760 45.2509070, 20.5499250 45.2624810, 20.5251440 45.2783860, 20.5142110 45.2854590, 20.4745500 45.3106750, 20.4737650 45.3112610, 20.4735430 45.3114940, 20.4731710 45.3120120, 20.4727560 45.3124160, 20.4725260 45.3125780, 20.4586920 45.3213340, 20.4583520 45.3215040, 20.4580820 45.3215810, 20.4576690 45.3216110, 20.4573970 45.3215850, 20.4565050 45.3212380, 20.4556390 45.3207110, 20.4553940 45.3206060, 20.4552720 45.3205640, 20.4550750 45.3206320, 20.4549400 45.3207070, 20.4548070 45.3209610, 20.4544220 45.3214300, 20.4535900 45.3220610, 20.4492370 45.3247020, 20.4423590 45.3290170, 20.4383950 45.3315250, 20.4380420 45.3317840, 20.4375790 45.3321940, 20.4370820 45.3327570, 20.4316920 45.3401470, 20.4303500 45.3417200, 20.4284630 45.3437860, 20.4279650 45.3444560, 20.4278760 45.3447460, 20.4276010 45.3448890, 20.4272030 45.3452800, 20.4268970 45.3454740, 20.4256860 45.3467790, 20.4247720 45.3475800, 20.4214410 45.3499540, 20.4202930 45.3508580, 20.4196190 45.3515690, 20.4192790 45.3521190, 20.4190100 45.3527130, 20.4188800 45.3533310, 20.4188900 45.3539270, 20.4190640 45.3546990, 20.4193840 45.3553540, 20.4220050 45.3594070, 20.4224030 45.3602830, 20.4226590 45.3611720, 20.4228000 45.3620560, 20.4228210 45.3632080, 20.4226130 45.3663830, 20.4224610 45.3673650, 20.4221880 45.3680190, 20.4217830 45.3686280, 20.4212340 45.3692090, 20.4205830 45.3697120, 20.4141400 45.3734540, 20.4139410 45.3736260, 20.4139500 45.3737070, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('04:49:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('04:49:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:09:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:49:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Perlez: A 22.4 km, B 22.5 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Perlez', 'Зрењанин – Перлез', '#A16207', 'A', 'suburban', 'Net bus');
SET @l14a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l14a, @as_stop), (2, @l14a, @st8), (3, @l14a, @st29), (4, @l14a, @st26), (5, @l14a, @st28);
--   Autobuska Stanica > Ečka glavni put > Stajićevo > Perlez 1 > Perlez 2
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l14a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l14a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4205830 45.3697120, 20.4212340 45.3692090, 20.4217830 45.3686280, 20.4221880 45.3680190, 20.4224610 45.3673650, 20.4226130 45.3663830, 20.4228210 45.3632080, 20.4228000 45.3620560, 20.4226590 45.3611720, 20.4224030 45.3602830, 20.4220050 45.3594070, 20.4193840 45.3553540, 20.4190640 45.3546990, 20.4188900 45.3539270, 20.4189120 45.3530780, 20.4191040 45.3524590, 20.4196190 45.3515690, 20.4204250 45.3507480, 20.4214410 45.3499540, 20.4246210 45.3476980, 20.4253510 45.3470970, 20.4259580 45.3464980, 20.4274050 45.3449090, 20.4275000 45.3445870, 20.4277540 45.3444910, 20.4278650 45.3444070, 20.4284630 45.3437860, 20.4303500 45.3417200, 20.4315210 45.3403630, 20.4370820 45.3327570, 20.4374160 45.3323630, 20.4378830 45.3319150, 20.4383950 45.3315250, 20.4479530 45.3255070, 20.4535900 45.3220610, 20.4544220 45.3214300, 20.4548070 45.3209610, 20.4549400 45.3207070, 20.4550830 45.3200780, 20.4550660 45.3195820, 20.4532820 45.3078240, 20.4525590 45.3034550, 20.4521730 45.3021710, 20.4507740 45.2992420, 20.4504110 45.2979650, 20.4503900 45.2972280, 20.4507210 45.2922170, 20.4506880 45.2917640, 20.4503770 45.2909780, 20.4500150 45.2904700, 20.4432180 45.2829880, 20.4394560 45.2789180, 20.4389280 45.2782890, 20.4366100 45.2736770, 20.4339510 45.2682070, 20.4335650 45.2675510, 20.4332880 45.2672370, 20.4328440 45.2669070, 20.4316310 45.2663220, 20.4089430 45.2559320, 20.4085840 45.2557470, 20.4081320 45.2554440, 20.4078470 45.2551860, 20.4076100 45.2548890, 20.4073950 45.2544680, 20.4072860 45.2540600, 20.4046780 45.2437650, 20.4044890 45.2428010, 20.4047450 45.2235280, 20.4047410 45.2228720, 20.4046190 45.2227000, 20.4044880 45.2225770, 20.4022720 45.2216240, 20.3852390 45.2145930, 20.3848900 45.2143730, 20.3836740 45.2132760, 20.3833990 45.2131140, 20.3747860 45.2106550)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:40:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('06:40:00', 'sunday', 'all_year', NULL, NULL, @ll),
  ('06:40:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('08:55:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('08:55:00', 'sunday', 'all_year', NULL, NULL, @ll),
  ('08:55:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('10:45:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('11:50:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('11:50:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:30:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('12:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('16:55:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('16:55:00', 'sunday', 'all_year', NULL, NULL, @ll),
  ('16:55:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'school_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Perlez – Zrenjanin', 'Перлез – Зрењанин', '#A16207', 'B', 'suburban', 'Net bus');
SET @l14b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l14b, @st28), (2, @l14b, @st26), (3, @l14b, @st30), (4, @l14b, @st9), (5, @l14b, @as_stop);
--   Perlez 2 > Perlez 1 > Stajićevo > Ečka glavni put > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l14b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l14b, ST_GeomFromText('LINESTRING(20.3747860 45.2106550, 20.3833990 45.2131140, 20.3836740 45.2132760, 20.3848900 45.2143730, 20.3852390 45.2145930, 20.4036980 45.2222270, 20.4041590 45.2223560, 20.4046660 45.2224170, 20.4047400 45.2224580, 20.4046800 45.2303340, 20.4044890 45.2428010, 20.4046780 45.2437650, 20.4072860 45.2540600, 20.4073950 45.2544680, 20.4076100 45.2548890, 20.4078470 45.2551860, 20.4081320 45.2554440, 20.4085840 45.2557470, 20.4089430 45.2559320, 20.4316310 45.2663220, 20.4328440 45.2669070, 20.4332880 45.2672370, 20.4335650 45.2675510, 20.4339510 45.2682070, 20.4366100 45.2736770, 20.4389280 45.2782890, 20.4394560 45.2789180, 20.4432180 45.2829880, 20.4500150 45.2904700, 20.4503770 45.2909780, 20.4506880 45.2917640, 20.4507210 45.2922170, 20.4503900 45.2972280, 20.4504110 45.2979650, 20.4507740 45.2992420, 20.4521730 45.3021710, 20.4525590 45.3034550, 20.4532820 45.3078240, 20.4550660 45.3195820, 20.4550830 45.3200780, 20.4549400 45.3207070, 20.4548070 45.3209610, 20.4544220 45.3214300, 20.4535900 45.3220610, 20.4479530 45.3255070, 20.4383950 45.3315250, 20.4378830 45.3319150, 20.4374160 45.3323630, 20.4370820 45.3327570, 20.4316920 45.3401470, 20.4303500 45.3417200, 20.4284630 45.3437860, 20.4279650 45.3444560, 20.4278760 45.3447460, 20.4276010 45.3448890, 20.4272030 45.3452800, 20.4268970 45.3454740, 20.4258220 45.3466420, 20.4249580 45.3474300, 20.4214410 45.3499540, 20.4202930 45.3508580, 20.4196190 45.3515690, 20.4191040 45.3524590, 20.4189120 45.3530780, 20.4188900 45.3539270, 20.4190640 45.3546990, 20.4193840 45.3553540, 20.4220050 45.3594070, 20.4224030 45.3602830, 20.4226590 45.3611720, 20.4228000 45.3620560, 20.4228210 45.3632080, 20.4226130 45.3663830, 20.4224610 45.3673650, 20.4221880 45.3680190, 20.4217830 45.3686280, 20.4212340 45.3692090, 20.4205830 45.3697120, 20.4141400 45.3734540, 20.4139410 45.3736260, 20.4139500 45.3737070, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:48:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('12:48:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('13:30:00', 'saturday', 'all_year', NULL, 'Banat Trans', @ll),
  ('13:30:00', 'sunday', 'all_year', NULL, 'Banat Trans', @ll),
  ('13:30:00', 'workday', 'all_year', NULL, 'Banat Trans', @ll),
  ('14:10:00', 'saturday', 'all_year', NULL, 'Banat Trans', @ll),
  ('14:10:00', 'sunday', 'all_year', NULL, 'Banat Trans', @ll),
  ('14:10:00', 'workday', 'all_year', NULL, 'Banat Trans', @ll),
  ('15:10:00', 'saturday', 'all_year', NULL, 'Banat Trans', @ll),
  ('15:10:00', 'sunday', 'all_year', NULL, 'Banat Trans', @ll),
  ('15:10:00', 'workday', 'all_year', NULL, 'Banat Trans', @ll),
  ('16:10:00', 'saturday', 'all_year', NULL, 'Banat Trans', @ll),
  ('16:10:00', 'sunday', 'all_year', NULL, 'Banat Trans', @ll),
  ('16:10:00', 'workday', 'all_year', NULL, 'Banat Trans', @ll),
  ('19:55:00', 'saturday', 'all_year', NULL, 'Banat Trans', @ll),
  ('19:55:00', 'sunday', 'all_year', NULL, 'Banat Trans', @ll),
  ('19:55:00', 'workday', 'all_year', NULL, 'Banat Trans', @ll);

-- Taraš: A 24.1 km, B 24.1 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Taraš', 'Зрењанин – Тараш', '#047857', 'A', 'suburban', 'Net bus');
SET @l15a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l15a, @as_stop), (2, @l15a, @st31);
--   Autobuska Stanica > Taraš
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l15a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l15a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4139110 45.3735920, 20.4139560 45.3736650, 20.4139060 45.3737640, 20.4132660 45.3739460, 20.4092190 45.3762530, 20.4080700 45.3768550, 20.4075960 45.3769800, 20.4021500 45.3779480, 20.4006730 45.3780660, 20.4005280 45.3781170, 20.3988380 45.3793580, 20.3968210 45.3809190, 20.3963580 45.3814130, 20.3955760 45.3824330, 20.3951080 45.3828170, 20.3945440 45.3831180, 20.3934160 45.3834210, 20.3928190 45.3834700, 20.3908700 45.3834400, 20.3886410 45.3833180, 20.3883660 45.3837740, 20.3869790 45.3856890, 20.3854830 45.3874790, 20.3852210 45.3875520, 20.3834730 45.3876940, 20.3809400 45.3881010, 20.3805360 45.3880510, 20.3804610 45.3881060, 20.3803440 45.3883110, 20.3799250 45.3905640, 20.3793780 45.3925640, 20.3725340 45.3922800, 20.3724730 45.3923670, 20.3724170 45.3927860, 20.3723180 45.3930820, 20.3721030 45.3933340, 20.3713760 45.3939220, 20.3645630 45.3991720, 20.3643460 45.3994340, 20.3643100 45.3995890, 20.3641300 45.3996420, 20.3636600 45.3999030, 20.3585370 45.4038760, 20.3545800 45.4070400, 20.3534680 45.4078300, 20.3524220 45.4086760, 20.3487110 45.4115210, 20.3484100 45.4117010, 20.3437830 45.4139010, 20.3367000 45.4171780, 20.3337160 45.4186210, 20.3229150 45.4236430, 20.3224590 45.4239230, 20.3221060 45.4242360, 20.3215640 45.4245890, 20.3209910 45.4247520, 20.3206880 45.4247890, 20.3198680 45.4248020, 20.3193020 45.4249620, 20.3191710 45.4250250, 20.3184030 45.4257010, 20.3181850 45.4258410, 20.3161580 45.4268070, 20.3141810 45.4276770, 20.3136200 45.4277960, 20.3109930 45.4280560, 20.3105720 45.4281730, 20.3099400 45.4284670, 20.3066610 45.4305560, 20.3063230 45.4308450, 20.3060250 45.4314780, 20.3055280 45.4328950, 20.3043040 45.4359620, 20.2988170 45.4504200, 20.2774100 45.4464050, 20.2770700 45.4463020, 20.2721100 45.4443360, 20.2717290 45.4442000, 20.2713280 45.4441080, 20.2707910 45.4440440, 20.2656940 45.4439920, 20.2595880 45.4435930, 20.2543980 45.4431780, 20.2533350 45.4430290, 20.2518940 45.4427160, 20.2465150 45.4412480, 20.2445910 45.4406820, 20.2436450 45.4404680, 20.2423020 45.4402630, 20.2318090 45.4389070, 20.2312030 45.4388780, 20.2306590 45.4389290, 20.2297770 45.4391370, 20.2271370 45.4398620, 20.2252410 45.4404450, 20.2232390 45.4411750, 20.2228920 45.4413710, 20.2223990 45.4419980, 20.2222910 45.4422270, 20.2220840 45.4430840, 20.2227080 45.4461860, 20.2226860 45.4464750, 20.2205390 45.4495870, 20.2189360 45.4506030, 20.2188860 45.4506720, 20.2194170 45.4515550, 20.2202580 45.4521650, 20.2205780 45.4525100, 20.2207620 45.4529750, 20.2207480 45.4533880, 20.2205800 45.4537960, 20.2181010 45.4583100, 20.2177090 45.4589970, 20.2175110 45.4591990, 20.2172660 45.4593420, 20.2161100 45.4598200, 20.2084100 45.4629330, 20.2070650 45.4635570, 20.2066590 45.4638670, 20.2065040 45.4641980, 20.2065090 45.4644500, 20.2067670 45.4654380, 20.2067250 45.4655470, 20.2066490 45.4655880, 20.2001060 45.4663860, 20.1949490 45.4669710, 20.1949610 45.4670420)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('11:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('14:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('15:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'all_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Taraš – Zrenjanin', 'Тараш – Зрењанин', '#047857', 'B', 'suburban', 'Net bus');
SET @l15b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l15b, @st31), (2, @l15b, @as_stop);
--   Taraš > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l15b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l15b, ST_GeomFromText('LINESTRING(20.1949610 45.4670420, 20.1949490 45.4669710, 20.2001060 45.4663860, 20.2066490 45.4655880, 20.2067250 45.4655470, 20.2067670 45.4654380, 20.2065090 45.4644500, 20.2065040 45.4641980, 20.2066590 45.4638670, 20.2070650 45.4635570, 20.2084100 45.4629330, 20.2161100 45.4598200, 20.2172660 45.4593420, 20.2175110 45.4591990, 20.2177090 45.4589970, 20.2181010 45.4583100, 20.2205800 45.4537960, 20.2207480 45.4533880, 20.2207620 45.4529750, 20.2205780 45.4525100, 20.2202580 45.4521650, 20.2194170 45.4515550, 20.2188860 45.4506720, 20.2189360 45.4506030, 20.2205390 45.4495870, 20.2226860 45.4464750, 20.2227080 45.4461860, 20.2220840 45.4430840, 20.2222910 45.4422270, 20.2223990 45.4419980, 20.2228920 45.4413710, 20.2232390 45.4411750, 20.2252410 45.4404450, 20.2271370 45.4398620, 20.2297770 45.4391370, 20.2306590 45.4389290, 20.2312030 45.4388780, 20.2318090 45.4389070, 20.2423020 45.4402630, 20.2436450 45.4404680, 20.2445910 45.4406820, 20.2465150 45.4412480, 20.2518940 45.4427160, 20.2533350 45.4430290, 20.2543980 45.4431780, 20.2595880 45.4435930, 20.2656940 45.4439920, 20.2707910 45.4440440, 20.2713280 45.4441080, 20.2717290 45.4442000, 20.2721100 45.4443360, 20.2770700 45.4463020, 20.2774100 45.4464050, 20.2988170 45.4504200, 20.3043040 45.4359620, 20.3055280 45.4328950, 20.3060250 45.4314780, 20.3063230 45.4308450, 20.3066610 45.4305560, 20.3099400 45.4284670, 20.3105720 45.4281730, 20.3109930 45.4280560, 20.3136200 45.4277960, 20.3141810 45.4276770, 20.3161580 45.4268070, 20.3181850 45.4258410, 20.3184030 45.4257010, 20.3191710 45.4250250, 20.3193020 45.4249620, 20.3198680 45.4248020, 20.3206880 45.4247890, 20.3209910 45.4247520, 20.3215640 45.4245890, 20.3221060 45.4242360, 20.3224590 45.4239230, 20.3229150 45.4236430, 20.3337160 45.4186210, 20.3367000 45.4171780, 20.3437830 45.4139010, 20.3484100 45.4117010, 20.3487110 45.4115210, 20.3524220 45.4086760, 20.3534680 45.4078300, 20.3545800 45.4070400, 20.3585370 45.4038760, 20.3636600 45.3999030, 20.3639590 45.3995670, 20.3639300 45.3994860, 20.3639770 45.3993960, 20.3643130 45.3993020, 20.3645630 45.3991720, 20.3651360 45.3987610, 20.3713760 45.3939220, 20.3721030 45.3933340, 20.3723180 45.3930820, 20.3724170 45.3927860, 20.3724730 45.3923670, 20.3725340 45.3922800, 20.3793780 45.3925640, 20.3799250 45.3905640, 20.3803440 45.3883110, 20.3803340 45.3879690, 20.3803900 45.3879040, 20.3805070 45.3878950, 20.3807600 45.3880420, 20.3811120 45.3880720, 20.3834730 45.3876940, 20.3852210 45.3875520, 20.3854400 45.3875000, 20.3855970 45.3873790, 20.3869790 45.3856890, 20.3883660 45.3837740, 20.3886410 45.3833180, 20.3908700 45.3834400, 20.3928190 45.3834700, 20.3934160 45.3834210, 20.3945440 45.3831180, 20.3951080 45.3828170, 20.3955760 45.3824330, 20.3963580 45.3814130, 20.3968210 45.3809190, 20.3988380 45.3793580, 20.4005280 45.3781170, 20.4006730 45.3780660, 20.4021500 45.3779480, 20.4075960 45.3769800, 20.4080700 45.3768550, 20.4092190 45.3762530, 20.4132660 45.3739460, 20.4135940 45.3736850, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:00:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:00:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('21:00:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Tomaševac (preko Orlovat): A 32.3 km, B 32.3 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Tomaševac', 'Зрењанин – Томашевац', '#B91C1C', 'A', 'suburban', 'Net bus');
SET @l16a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l16a, @as_stop), (2, @l16a, @st8), (3, @l16a, @st25), (4, @l16a, @st32);
--   Autobuska Stanica > Ečka glavni put > Orlovat > Tomaševac
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l16a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l16a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4205830 45.3697120, 20.4212340 45.3692090, 20.4217830 45.3686280, 20.4221880 45.3680190, 20.4224610 45.3673650, 20.4226130 45.3663830, 20.4228210 45.3632080, 20.4228000 45.3620560, 20.4226590 45.3611720, 20.4224030 45.3602830, 20.4220050 45.3594070, 20.4193840 45.3553540, 20.4190640 45.3546990, 20.4188900 45.3539270, 20.4188800 45.3533310, 20.4190100 45.3527130, 20.4192790 45.3521190, 20.4196190 45.3515690, 20.4204250 45.3507480, 20.4214410 45.3499540, 20.4246210 45.3476980, 20.4253510 45.3470970, 20.4259580 45.3464980, 20.4274050 45.3449090, 20.4275000 45.3445870, 20.4277540 45.3444910, 20.4278650 45.3444070, 20.4287550 45.3434730, 20.4315210 45.3403630, 20.4370820 45.3327570, 20.4375790 45.3321940, 20.4380420 45.3317840, 20.4383950 45.3315250, 20.4423590 45.3290170, 20.4492370 45.3247020, 20.4535900 45.3220610, 20.4543240 45.3215200, 20.4545590 45.3212870, 20.4548070 45.3209610, 20.4550190 45.3204620, 20.4552070 45.3204740, 20.4553950 45.3205340, 20.4563440 45.3211560, 20.4568270 45.3213820, 20.4573970 45.3215850, 20.4576690 45.3216110, 20.4580820 45.3215810, 20.4583520 45.3215040, 20.4586920 45.3213340, 20.4725260 45.3125780, 20.4727560 45.3124160, 20.4731710 45.3120120, 20.4735430 45.3114940, 20.4737650 45.3112610, 20.4745500 45.3106750, 20.5142110 45.2854590, 20.5251440 45.2783860, 20.5499250 45.2624810, 20.5677760 45.2509070, 20.5687560 45.2504020, 20.5694940 45.2502020, 20.5699880 45.2501320, 20.5703850 45.2501140, 20.5748780 45.2502670, 20.5754590 45.2502430, 20.5763260 45.2500540, 20.5810590 45.2487190, 20.5798200 45.2464910, 20.5797360 45.2458820, 20.5797780 45.2457160, 20.5762370 45.2426040, 20.5762770 45.2425110, 20.5771240 45.2419530, 20.5790660 45.2407920, 20.5795290 45.2406200, 20.5800560 45.2404860, 20.5804400 45.2404290, 20.5830410 45.2402670, 20.5804400 45.2404290, 20.5800560 45.2404860, 20.5795290 45.2406200, 20.5790660 45.2407920, 20.5835560 45.2436150, 20.5837930 45.2438570, 20.5859820 45.2497840, 20.5861650 45.2501660, 20.5862550 45.2502410, 20.5862860 45.2504410, 20.5869430 45.2519860, 20.5884510 45.2551350, 20.5906520 45.2594530, 20.5930690 45.2624190, 20.6008930 45.2714440, 20.6016440 45.2723690, 20.6021130 45.2728030, 20.6043590 45.2742330, 20.6049860 45.2745550, 20.6085050 45.2758240, 20.6091510 45.2761030, 20.6097150 45.2765390, 20.6125390 45.2790200, 20.6214570 45.2873680, 20.6254130 45.2908630, 20.6337360 45.2854590, 20.6352070 45.2844660, 20.6355020 45.2840550, 20.6355650 45.2836730, 20.6354450 45.2833840, 20.6350540 45.2828400, 20.6319670 45.2789150, 20.6318940 45.2787550, 20.6318650 45.2785090, 20.6319950 45.2780080, 20.6320090 45.2776890, 20.6319490 45.2774790, 20.6317960 45.2772480, 20.6211110 45.2691210, 20.6208710 45.2687820, 20.6203580 45.2676250)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:05:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('11:00:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('14:30:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('15:20:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('22:30:00', 'workday', 'all_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Tomaševac – Zrenjanin', 'Томашевац – Зрењанин', '#B91C1C', 'B', 'suburban', 'Net bus');
SET @l16b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l16b, @st32), (2, @l16b, @st25), (3, @l16b, @st9), (4, @l16b, @as_stop);
--   Tomaševac > Orlovat > Ečka glavni put > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l16b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l16b, ST_GeomFromText('LINESTRING(20.6203580 45.2676250, 20.6208710 45.2687820, 20.6211110 45.2691210, 20.6317960 45.2772480, 20.6319490 45.2774790, 20.6320090 45.2776890, 20.6319950 45.2780080, 20.6318650 45.2785090, 20.6318940 45.2787550, 20.6319670 45.2789150, 20.6350540 45.2828400, 20.6354450 45.2833840, 20.6355650 45.2836730, 20.6355020 45.2840550, 20.6352070 45.2844660, 20.6337360 45.2854590, 20.6254130 45.2908630, 20.6214570 45.2873680, 20.6125390 45.2790200, 20.6097150 45.2765390, 20.6091510 45.2761030, 20.6085050 45.2758240, 20.6049860 45.2745550, 20.6043590 45.2742330, 20.6021130 45.2728030, 20.6016440 45.2723690, 20.6008930 45.2714440, 20.5930690 45.2624190, 20.5906520 45.2594530, 20.5884510 45.2551350, 20.5869430 45.2519860, 20.5862860 45.2504410, 20.5862550 45.2502410, 20.5861650 45.2501660, 20.5859820 45.2497840, 20.5837930 45.2438570, 20.5835560 45.2436150, 20.5790660 45.2407920, 20.5795290 45.2406200, 20.5800560 45.2404860, 20.5804400 45.2404290, 20.5830410 45.2402670, 20.5804400 45.2404290, 20.5800560 45.2404860, 20.5795290 45.2406200, 20.5790660 45.2407920, 20.5771240 45.2419530, 20.5762400 45.2425610, 20.5762790 45.2426620, 20.5797780 45.2457160, 20.5797360 45.2458820, 20.5798200 45.2464910, 20.5810590 45.2487190, 20.5763260 45.2500540, 20.5754590 45.2502430, 20.5748780 45.2502670, 20.5703850 45.2501140, 20.5699880 45.2501320, 20.5694940 45.2502020, 20.5687560 45.2504020, 20.5677760 45.2509070, 20.5499250 45.2624810, 20.5251440 45.2783860, 20.5142110 45.2854590, 20.4745500 45.3106750, 20.4737650 45.3112610, 20.4735430 45.3114940, 20.4731710 45.3120120, 20.4727560 45.3124160, 20.4725260 45.3125780, 20.4586920 45.3213340, 20.4583520 45.3215040, 20.4580820 45.3215810, 20.4576690 45.3216110, 20.4573970 45.3215850, 20.4565050 45.3212380, 20.4556390 45.3207110, 20.4553940 45.3206060, 20.4552720 45.3205640, 20.4550750 45.3206320, 20.4549400 45.3207070, 20.4548070 45.3209610, 20.4544220 45.3214300, 20.4535900 45.3220610, 20.4492370 45.3247020, 20.4423590 45.3290170, 20.4383950 45.3315250, 20.4380420 45.3317840, 20.4375790 45.3321940, 20.4370820 45.3327570, 20.4316920 45.3401470, 20.4303500 45.3417200, 20.4284630 45.3437860, 20.4279650 45.3444560, 20.4278760 45.3447460, 20.4276010 45.3448890, 20.4272030 45.3452800, 20.4268970 45.3454740, 20.4256860 45.3467790, 20.4247720 45.3475800, 20.4214410 45.3499540, 20.4202930 45.3508580, 20.4196190 45.3515690, 20.4192790 45.3521190, 20.4190100 45.3527130, 20.4188800 45.3533310, 20.4188900 45.3539270, 20.4190640 45.3546990, 20.4193840 45.3553540, 20.4220050 45.3594070, 20.4224030 45.3602830, 20.4226590 45.3611720, 20.4228000 45.3620560, 20.4228210 45.3632080, 20.4226130 45.3663830, 20.4224610 45.3673650, 20.4221880 45.3680190, 20.4217830 45.3686280, 20.4212340 45.3692090, 20.4205830 45.3697120, 20.4141400 45.3734540, 20.4139410 45.3736260, 20.4139500 45.3737070, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('04:30:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('04:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('06:40:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:01:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('07:01:00', 'sunday', 'all_year', NULL, NULL, @ll),
  ('07:01:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:15:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('12:15:00', 'sunday', 'all_year', NULL, NULL, @ll),
  ('12:15:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Zlatica (preko Lazarevo): A 14.7 km, B 14.0 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Zlatica', 'Зрењанин – Златица', '#4338CA', 'A', 'suburban', 'Net bus');
SET @l17a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l17a, @as_stop), (2, @l17a, @st13), (3, @l17a, @st15), (4, @l17a, @st17), (5, @l17a, @st33);
--   Autobuska Stanica > Lazarevo 1 > Lazarevo 2 > Lazarevo 3 > Zlatica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l17a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l17a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4155780 45.3726220, 20.4154270 45.3724780, 20.4183450 45.3707770, 20.4185870 45.3706670, 20.4188530 45.3706300, 20.4196810 45.3707260, 20.4205540 45.3708770, 20.4246860 45.3716520, 20.4268530 45.3716170, 20.4302210 45.3719310, 20.4308130 45.3721080, 20.4320840 45.3726040, 20.4325960 45.3727250, 20.4382800 45.3731680, 20.4383590 45.3732530, 20.4383300 45.3735600, 20.4371210 45.3830230, 20.4791620 45.3861870, 20.4974590 45.3874850, 20.5143540 45.3887320, 20.5187820 45.3890000, 20.5195640 45.3890050, 20.5201690 45.3889060, 20.5293170 45.3864080, 20.5297080 45.3863220, 20.5299810 45.3863160, 20.5461570 45.3894160, 20.5566360 45.3911920, 20.5780770 45.3899170, 20.5787260 45.3874120)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:05:00', 'workday', 'all_year', 'Botoš-Lazarevo-Zrenjanin', NULL, @ll),
  ('09:30:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('14:10:00', 'workday', 'school_year', 'Botoš-Lazarevo-Zrenjanin', NULL, @ll),
  ('15:20:00', 'workday', 'all_year', 'Botoš-Lazarevo-Zrenjanin', NULL, @ll),
  ('20:15:00', 'workday', 'all_year', 'Botoš-Lazarevo-Zrenjanin', NULL, @ll),
  ('22:30:00', 'workday', 'all_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zlatica – Zrenjanin', 'Златица – Зрењанин', '#4338CA', 'B', 'suburban', 'Net bus');
SET @l17b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l17b, @st33), (2, @l17b, @st17), (3, @l17b, @st15), (4, @l17b, @st14), (5, @l17b, @as_stop);
--   Zlatica > Lazarevo 3 > Lazarevo 2 > Lazarevo 1 > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l17b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l17b, ST_GeomFromText('LINESTRING(20.5787260 45.3874120, 20.5780770 45.3899170, 20.5567660 45.3911960, 20.5562330 45.3911460, 20.5461570 45.3894160, 20.5299810 45.3863160, 20.5297080 45.3863220, 20.5293170 45.3864080, 20.5201690 45.3889060, 20.5197160 45.3889900, 20.5192840 45.3890140, 20.5143540 45.3887320, 20.4974590 45.3874850, 20.4791620 45.3861870, 20.4328830 45.3827020, 20.4320380 45.3827040, 20.4314250 45.3827670, 20.4306140 45.3829990, 20.4296910 45.3834480, 20.4269900 45.3849420, 20.4146500 45.3742960, 20.4141630 45.3739210, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('05:12:00', 'workday', 'all_year', 'Botoš-Lazarevo-Zrenjanin', NULL, @ll),
  ('06:08:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('06:08:00', 'sunday', 'all_year', NULL, NULL, @ll),
  ('06:08:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:12:00', 'workday', 'all_year', 'Botoš-Lazarevo-Zrenjanin', NULL, @ll),
  ('09:45:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('12:05:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('12:05:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('16:12:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('21:12:00', 'workday', 'all_year', NULL, NULL, @ll);

-- Čenta: A 33.5 km, B 33.6 km
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Zrenjanin – Čenta', 'Зрењанин – Чента', '#86198F', 'A', 'suburban', 'Net bus');
SET @l18a := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l18a, @as_stop), (2, @l18a, @st8), (3, @l18a, @st29), (4, @l18a, @st34), (5, @l18a, @st35), (6, @l18a, @st36);
--   Autobuska Stanica > Ečka glavni put > Stajićevo > PKB Jedinstvo > PKB Magacin > Čenta
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l18a AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l18a, ST_GeomFromText('LINESTRING(20.4135000 45.3733440, 20.4137550 45.3735500, 20.4138660 45.3735660, 20.4141400 45.3734540, 20.4205830 45.3697120, 20.4212340 45.3692090, 20.4217830 45.3686280, 20.4221880 45.3680190, 20.4224610 45.3673650, 20.4226130 45.3663830, 20.4228210 45.3632080, 20.4228000 45.3620560, 20.4226590 45.3611720, 20.4224030 45.3602830, 20.4220050 45.3594070, 20.4193840 45.3553540, 20.4190640 45.3546990, 20.4188900 45.3539270, 20.4189120 45.3530780, 20.4191040 45.3524590, 20.4196190 45.3515690, 20.4204250 45.3507480, 20.4214410 45.3499540, 20.4246210 45.3476980, 20.4253510 45.3470970, 20.4259580 45.3464980, 20.4274050 45.3449090, 20.4275000 45.3445870, 20.4277540 45.3444910, 20.4278650 45.3444070, 20.4284630 45.3437860, 20.4303500 45.3417200, 20.4315210 45.3403630, 20.4370820 45.3327570, 20.4377190 45.3320600, 20.4383950 45.3315250, 20.4423590 45.3290170, 20.4492370 45.3247020, 20.4537110 45.3219800, 20.4544220 45.3214300, 20.4548070 45.3209610, 20.4549400 45.3207070, 20.4550440 45.3203370, 20.4550660 45.3195820, 20.4532820 45.3078240, 20.4525590 45.3034550, 20.4521730 45.3021710, 20.4507740 45.2992420, 20.4504110 45.2979650, 20.4503900 45.2972280, 20.4507210 45.2922170, 20.4506880 45.2917640, 20.4503770 45.2909780, 20.4501060 45.2905750, 20.4496280 45.2900360, 20.4389750 45.2783550, 20.4387180 45.2779360, 20.4339510 45.2682070, 20.4335650 45.2675510, 20.4331320 45.2671040, 20.4326700 45.2668120, 20.4309090 45.2659880, 20.4089430 45.2559320, 20.4085840 45.2557470, 20.4081320 45.2554440, 20.4078470 45.2551860, 20.4076100 45.2548890, 20.4073950 45.2544680, 20.4072860 45.2540600, 20.4046780 45.2437650, 20.4044890 45.2428010, 20.4046800 45.2303340, 20.4047360 45.2218650, 20.4046690 45.2209510, 20.4045130 45.2201060, 20.4038100 45.2182200, 20.3975490 45.2032850, 20.3968880 45.2019830, 20.3962580 45.2010820, 20.3955590 45.2003040, 20.3948960 45.1996960, 20.3904510 45.1963400, 20.3880550 45.1946660, 20.3836910 45.1918480, 20.3829050 45.1912490, 20.3823380 45.1906740, 20.3792970 45.1866060, 20.3790200 45.1861700, 20.3787260 45.1855590, 20.3784760 45.1844910, 20.3784650 45.1838500, 20.3785980 45.1831120, 20.3788640 45.1824290, 20.3795580 45.1813330, 20.3853860 45.1732280, 20.3863000 45.1718960, 20.3913060 45.1606760, 20.3914690 45.1600920, 20.3914160 45.1579880, 20.3909860 45.1494750, 20.3899460 45.1263450, 20.3898640 45.1260130, 20.3896980 45.1256870, 20.3875460 45.1226270, 20.3872800 45.1219900, 20.3868510 45.1204230, 20.3871960 45.1194650, 20.3880820 45.1173250, 20.3892290 45.1149840, 20.3900450 45.1131870, 20.3863530 45.1085290, 20.3851320 45.1071300)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:40:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('06:40:00', 'sunday', 'all_year', NULL, NULL, @ll),
  ('06:40:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('07:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('08:55:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('08:55:00', 'sunday', 'all_year', NULL, NULL, @ll),
  ('08:55:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('12:30:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('12:30:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('14:30:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('16:55:00', 'saturday', 'all_year', NULL, NULL, @ll),
  ('16:55:00', 'sunday', 'all_year', NULL, NULL, @ll),
  ('16:55:00', 'workday', 'all_year', NULL, NULL, @ll),
  ('20:15:00', 'workday', 'school_year', NULL, NULL, @ll);
INSERT INTO `lines` (number, lat_name, cyr_name, hex_color, direction, category, operator) VALUES ('', 'Čenta – Zrenjanin', 'Чента – Зрењанин', '#86198F', 'B', 'suburban', 'Net bus');
SET @l18b := LAST_INSERT_ID();
INSERT INTO lines_locations (stop_number, line_id, location_id) VALUES (1, @l18b, @st36), (2, @l18b, @st35), (3, @l18b, @st34), (4, @l18b, @st30), (5, @l18b, @st9), (6, @l18b, @as_stop);
--   Čenta > PKB Magacin > PKB Jedinstvo > Stajićevo > Ečka glavni put > Autobuska Stanica
SET @ll := (SELECT id FROM lines_locations WHERE line_id = @l18b AND stop_number = 1);
INSERT INTO lines_routes (line_id, route) VALUES (@l18b, ST_GeomFromText('LINESTRING(20.3851320 45.1071300, 20.3863530 45.1085290, 20.3900450 45.1131870, 20.3892290 45.1149840, 20.3880820 45.1173250, 20.3871960 45.1194650, 20.3868510 45.1204230, 20.3872800 45.1219900, 20.3875460 45.1226270, 20.3896980 45.1256870, 20.3898640 45.1260130, 20.3899460 45.1263450, 20.3909860 45.1494750, 20.3914160 45.1579880, 20.3914690 45.1600920, 20.3913060 45.1606760, 20.3863000 45.1718960, 20.3853860 45.1732280, 20.3795580 45.1813330, 20.3788640 45.1824290, 20.3785980 45.1831120, 20.3784650 45.1838500, 20.3784760 45.1844910, 20.3787260 45.1855590, 20.3790200 45.1861700, 20.3792970 45.1866060, 20.3823380 45.1906740, 20.3829050 45.1912490, 20.3836910 45.1918480, 20.3880550 45.1946660, 20.3904510 45.1963400, 20.3948960 45.1996960, 20.3955590 45.2003040, 20.3962580 45.2010820, 20.3968880 45.2019830, 20.3975490 45.2032850, 20.4038100 45.2182200, 20.4045130 45.2201060, 20.4046690 45.2209510, 20.4047360 45.2218650, 20.4046800 45.2303340, 20.4044890 45.2428010, 20.4046780 45.2437650, 20.4072860 45.2540600, 20.4073950 45.2544680, 20.4076100 45.2548890, 20.4078470 45.2551860, 20.4081320 45.2554440, 20.4085840 45.2557470, 20.4089430 45.2559320, 20.4309090 45.2659880, 20.4326700 45.2668120, 20.4331320 45.2671040, 20.4335650 45.2675510, 20.4339510 45.2682070, 20.4387180 45.2779360, 20.4389750 45.2783550, 20.4496280 45.2900360, 20.4501060 45.2905750, 20.4503770 45.2909780, 20.4506880 45.2917640, 20.4507210 45.2922170, 20.4503900 45.2972280, 20.4504110 45.2979650, 20.4507740 45.2992420, 20.4521730 45.3021710, 20.4525590 45.3034550, 20.4532820 45.3078240, 20.4550660 45.3195820, 20.4550440 45.3203370, 20.4549400 45.3207070, 20.4548070 45.3209610, 20.4544220 45.3214300, 20.4537110 45.3219800, 20.4492370 45.3247020, 20.4423590 45.3290170, 20.4383950 45.3315250, 20.4377190 45.3320600, 20.4370820 45.3327570, 20.4316920 45.3401470, 20.4303500 45.3417200, 20.4284630 45.3437860, 20.4279650 45.3444560, 20.4278760 45.3447460, 20.4276010 45.3448890, 20.4272030 45.3452800, 20.4268970 45.3454740, 20.4258220 45.3466420, 20.4249580 45.3474300, 20.4214410 45.3499540, 20.4202930 45.3508580, 20.4196190 45.3515690, 20.4191040 45.3524590, 20.4189120 45.3530780, 20.4188900 45.3539270, 20.4190640 45.3546990, 20.4193840 45.3553540, 20.4220050 45.3594070, 20.4224030 45.3602830, 20.4226590 45.3611720, 20.4228000 45.3620560, 20.4228210 45.3632080, 20.4226130 45.3663830, 20.4224610 45.3673650, 20.4221880 45.3680190, 20.4217830 45.3686280, 20.4212340 45.3692090, 20.4205830 45.3697120, 20.4141400 45.3734540, 20.4139410 45.3736260, 20.4139500 45.3737070, 20.4138680 45.3737850, 20.4137170 45.3737970, 20.4136320 45.3737540, 20.4135710 45.3734600, 20.4135000 45.3733440)', 4326));
INSERT INTO lines_locations_departures (departure, day_type, period, note, operator, lines_locations_id) VALUES
  ('06:40:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('12:30:00', 'workday', 'school_year', NULL, NULL, @ll),
  ('13:36:00', 'saturday', 'all_year', NULL, 'Banat Trans', @ll),
  ('13:36:00', 'sunday', 'all_year', NULL, 'Banat Trans', @ll),
  ('13:36:00', 'workday', 'all_year', NULL, 'Banat Trans', @ll),
  ('14:15:00', 'workday', 'all_year', 'Autobus nastavlja za Bočar', 'Banat Trans', @ll),
  ('15:15:00', 'saturday', 'all_year', 'Autobus nastavlja za Radojevo', 'Banat Trans', @ll),
  ('15:15:00', 'sunday', 'all_year', 'Autobus nastavlja za Radojevo', 'Banat Trans', @ll),
  ('15:15:00', 'workday', 'all_year', 'Autobus nastavlja za Radojevo', 'Banat Trans', @ll),
  ('16:15:00', 'saturday', 'all_year', NULL, 'Banat Trans', @ll),
  ('16:15:00', 'sunday', 'all_year', NULL, 'Banat Trans', @ll),
  ('16:15:00', 'workday', 'all_year', NULL, 'Banat Trans', @ll),
  ('20:00:00', 'saturday', 'all_year', 'Autobus nastavlja za Radojevo', 'Banat Trans', @ll),
  ('20:00:00', 'sunday', 'all_year', 'Autobus nastavlja za Radojevo', 'Banat Trans', @ll),
  ('20:00:00', 'workday', 'all_year', 'Autobus nastavlja za Radojevo', 'Banat Trans', @ll);

COMMIT;

-- Check afterwards:
-- SELECT l.lat_name, l.direction, COUNT(DISTINCT ll.id) stops, COUNT(d.id) departures FROM `lines` l
--   JOIN lines_locations ll ON ll.line_id = l.id LEFT JOIN lines_locations_departures d ON d.lines_locations_id = ll.id
--   WHERE l.category = 'suburban' GROUP BY l.id ORDER BY l.id;
