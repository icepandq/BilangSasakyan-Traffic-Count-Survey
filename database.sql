-- BilangSasakyan: Traffic Count Survey
-- Safe to import twice (drops tables first). No CREATE DATABASE / USE lines.
-- Demo logins: head / head@123 (survey head), enum1, enum2, enum3 / enum@123 (enumerators)

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS counts;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS count_sites;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('survey_head','enumerator') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE count_sites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  location_description VARCHAR(255) NOT NULL DEFAULT '',
  created_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  site_id INT NOT NULL,
  enumerator_id INT NOT NULL,
  session_date DATE NOT NULL,
  start_hour TINYINT UNSIGNED NOT NULL,
  status ENUM('assigned','submitted') NOT NULL DEFAULT 'assigned',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (site_id) REFERENCES count_sites(id) ON DELETE CASCADE,
  FOREIGN KEY (enumerator_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE counts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id INT NOT NULL,
  vehicle_type ENUM('tricycle','jeepney','car','truck','motorcycle') NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_session_type (session_id, vehicle_type),
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Users (passwords are bcrypt hashes)
INSERT INTO users (id, name, username, password_hash, role) VALUES
 (1, 'Survey Head', 'head',  '$2y$10$JEThd6LhMo61OKblr4yWJ.cyGhWzmc7XZkl1B7lzahWrKaIekTnIi', 'survey_head'),
 (2, 'Enumerator One',   'enum1', '$2y$10$umWt4g53B4OiJfxeoFCfTuMikiZ2vxtH6FRb.1ue0kJfXfiZU3xCq', 'enumerator'),
 (3, 'Enumerator Two',   'enum2', '$2y$10$umWt4g53B4OiJfxeoFCfTuMikiZ2vxtH6FRb.1ue0kJfXfiZU3xCq', 'enumerator'),
 (4, 'Enumerator Three', 'enum3', '$2y$10$umWt4g53B4OiJfxeoFCfTuMikiZ2vxtH6FRb.1ue0kJfXfiZU3xCq', 'enumerator');

INSERT INTO count_sites (id, name, location_description, created_by) VALUES
 (1, 'Rizal-Mabini Corner', 'Four-way intersection beside the public market', 1),
 (2, 'Poblacion Crossing',  'Three-way junction near the town plaza', 1),
 (3, 'National Highway Gate', 'Barangay entrance, near the elementary school', 1);

-- Sessions. 1-5 submitted (used for results). 6 = assigned to enum1 (PASS: enum1 may edit, FAIL: enum2 may not).
-- 7 = submitted session of enum2 (FAIL: cannot be edited anymore).
INSERT INTO sessions (id, site_id, enumerator_id, session_date, start_hour, status) VALUES
 (1, 1, 2, '2026-11-09', 7,  'submitted'),
 (2, 1, 2, '2026-11-09', 8,  'submitted'),
 (3, 1, 3, '2026-11-09', 17, 'submitted'),
 (4, 2, 3, '2026-11-10', 8,  'submitted'),
 (5, 2, 4, '2026-11-10', 12, 'submitted'),
 (6, 3, 2, '2026-11-12', 7,  'assigned'),
 (7, 3, 3, '2026-11-12', 16, 'submitted');

INSERT INTO counts (session_id, vehicle_type, quantity) VALUES
 (1,'tricycle',40),(1,'jeepney',12),(1,'car',25),(1,'truck',3),(1,'motorcycle',60),
 (2,'tricycle',70),(2,'jeepney',20),(2,'car',45),(2,'truck',6),(2,'motorcycle',110),
 (3,'tricycle',55),(3,'jeepney',15),(3,'car',30),(3,'truck',4),(3,'motorcycle',80),
 (4,'tricycle',30),(4,'jeepney',10),(4,'car',20),(4,'truck',2),(4,'motorcycle',45),
 (5,'tricycle',18),(5,'jeepney',6),(5,'car',14),(5,'truck',1),(5,'motorcycle',22),
 (6,'tricycle',5),
 (7,'tricycle',22),(7,'jeepney',8),(7,'car',16),(7,'truck',2),(7,'motorcycle',35);
