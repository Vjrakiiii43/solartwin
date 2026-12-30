-- SolarTwin MySQL schema (generated from models.py). The app also creates these tables automatically on start.
CREATE DATABASE IF NOT EXISTS solartwin CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE solartwin;

CREATE TABLE users (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	full_name VARCHAR(120) NOT NULL, 
	email VARCHAR(190) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	location VARCHAR(120), 
	onboarded BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (email)
) ENGINE=InnoDB;

CREATE TABLE battery_comparisons (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	inputs JSON NOT NULL, 
	results JSON NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE generation_results (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	capacity_kw FLOAT NOT NULL, 
	peak_sun_hours FLOAT NOT NULL, 
	performance_ratio FLOAT NOT NULL, 
	weather VARCHAR(20) NOT NULL, 
	monthly_kwh FLOAT NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE health_monitor_records (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	day DATE NOT NULL, 
	expected_kwh FLOAT NOT NULL, 
	actual_kwh FLOAT NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE household_profiles (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	household_name VARCHAR(120) NOT NULL, 
	location VARCHAR(120) NOT NULL, 
	monthly_kwh FLOAT NOT NULL, 
	avg_bill FLOAT NOT NULL, 
	tariff FLOAT NOT NULL, 
	daytime_pct FLOAT NOT NULL, 
	preferred_kw FLOAT NOT NULL, 
	budget FLOAT NOT NULL, 
	grid_type VARCHAR(40) NOT NULL, 
	peak_sun_hours FLOAT NOT NULL, 
	performance_ratio FLOAT NOT NULL, 
	export_rate FLOAT NOT NULL, 
	installation_cost FLOAT NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (user_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE notifications (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	day DATE NOT NULL, 
	title VARCHAR(160) NOT NULL, 
	message TEXT NOT NULL, 
	severity VARCHAR(20) NOT NULL, 
	resolved BOOL NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE roof_details (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	length_m FLOAT NOT NULL, 
	width_m FLOAT NOT NULL, 
	obstacle_area FLOAT NOT NULL, 
	access_area FLOAT NOT NULL, 
	shading VARCHAR(20) NOT NULL, 
	m2_per_kw FLOAT NOT NULL, 
	usable_area FLOAT NOT NULL, 
	estimated_kw FLOAT NOT NULL, 
	suitability VARCHAR(20) NOT NULL, 
	source VARCHAR(20) NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE roof_images (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	filename VARCHAR(255) NOT NULL, 
	overlay_filename VARCHAR(255) NOT NULL, 
	regions_detected INTEGER NOT NULL, 
	roof_fraction FLOAT NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE saved_reports (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	filename VARCHAR(255) NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE solar_scenarios (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	inputs JSON NOT NULL, 
	results JSON NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE weather_records (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	location VARCHAR(120) NOT NULL, 
	`condition` VARCHAR(40) NOT NULL, 
	temperature_c FLOAT, 
	cloud_pct FLOAT, 
	source VARCHAR(20) NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;
