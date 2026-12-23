-- 008_suburban_categories.sql
-- Prepares the schema for suburban ("prigradski") buses and, later, trains.
--
--   * lines.category gains 'suburban' and 'train'. City, suburban, intercity and train lines share
--     the same tables and stops; the category keeps them apart in lists, maps and the city timetable.
--   * lines_locations_departures gains
--       period    all year, only in the school year, or only in school holidays
--       note      short remark shown next to the time (Latin script; the app transliterates)
--       operator  set when a departure is run by another company than the line's operator
--
-- Safe to run once; re-running fails on the duplicate columns and changes nothing.

ALTER TABLE `lines`
  MODIFY COLUMN `category` ENUM('city','intercity','suburban','train') NOT NULL DEFAULT 'city';

ALTER TABLE `lines_locations_departures`
  ADD COLUMN `period` ENUM('all_year','school_year','school_holidays') NOT NULL DEFAULT 'all_year' AFTER `day_type`,
  ADD COLUMN `note` VARCHAR(255) NULL AFTER `period`,
  ADD COLUMN `operator` VARCHAR(255) NULL AFTER `note`;
