-- Add the missing link table to an existing Bloom database. No existing rows are changed.
USE bloom;
CREATE TABLE IF NOT EXISTS opportunity_skills (
  opportunity_id INT NOT NULL,
  skill_id       INT NOT NULL,
  PRIMARY KEY (opportunity_id, skill_id),
  CONSTRAINT fk_os_opp FOREIGN KEY (opportunity_id) REFERENCES opportunities(id) ON DELETE CASCADE,
  CONSTRAINT fk_os_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB;
