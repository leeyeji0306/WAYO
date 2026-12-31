CREATE TABLE IF NOT EXISTS career_fields (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE          -- IT, 디자인, 의료 ...
) DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS careers (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  type        ENUM('job','major') NOT NULL,
  source_code VARCHAR(20) NOT NULL,         -- 커리어넷 직업·학과 코드
  field_id    INT NULL,
  name        VARCHAR(100) NOT NULL,
  summary     TEXT,                         -- 하는 일 / 학과 소개
  detail      JSON,                         -- 직업·전공마다 다른 정보
  checked_at  DATE,
  UNIQUE (type, source_code),
  FOREIGN KEY (field_id) REFERENCES career_fields(id)
) DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS career_traits (
  career_id  INT NOT NULL,
  trait_type ENUM('interest','strength') NOT NULL,
  trait      VARCHAR(20) NOT NULL,          -- 만들기, 다루는 힘 ...
  reason     VARCHAR(200) NOT NULL,         -- 추천 이유 문장
  PRIMARY KEY (career_id, trait_type, trait),
  FOREIGN KEY (career_id) REFERENCES careers(id)
) DEFAULT CHARSET = utf8mb4;

CREATE TABLE IF NOT EXISTS career_relations (
  job_id   INT NOT NULL,
  major_id INT NOT NULL,
  PRIMARY KEY (job_id, major_id),
  FOREIGN KEY (job_id) REFERENCES careers(id),
  FOREIGN KEY (major_id) REFERENCES careers(id)
) DEFAULT CHARSET = utf8mb4;
