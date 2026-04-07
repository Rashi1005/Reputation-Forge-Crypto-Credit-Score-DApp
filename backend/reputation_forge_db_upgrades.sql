-- Reputation Forge DBMS upgrades for MySQL 8.0+
-- Safe to run after backing up the database.

USE reputation_forge;

-- ---------------------------------------------------------------------------
-- 0) Optional audit enhancement
--    The requested score-delta trigger stores a human-readable note.
--    Add a nullable note column if it does not already exist.
-- ---------------------------------------------------------------------------
SET @note_column_exists := (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'audit_log'
      AND column_name = 'note'
);

SET @audit_note_sql := IF(
    @note_column_exists = 0,
    'ALTER TABLE audit_log ADD COLUMN note VARCHAR(32) NULL AFTER action',
    'SELECT 1'
);

PREPARE stmt_add_note FROM @audit_note_sql;
EXECUTE stmt_add_note;
DEALLOCATE PREPARE stmt_add_note;

-- ---------------------------------------------------------------------------
-- 1) VIEW: leaderboard_view
--    Encapsulates the leaderboard JOIN + GROUP BY + MAX(score) + COUNT logic.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW leaderboard_view AS
SELECT
    w.id AS wallet_id,
    w.address,
    w.network,
    MAX(cs.score) AS highest_score,
    COUNT(cs.id) AS score_attempts,
    MAX(cs.created_at) AS last_scored_at
FROM wallets AS w
JOIN credit_scores AS cs
    ON cs.wallet_id = w.id
GROUP BY
    w.id,
    w.address,
    w.network;

-- Usage:
SELECT *
FROM leaderboard_view
LIMIT 5;

-- DBMS concept: a VIEW is a virtual table backed by a stored query.
-- DBMS concept: aggregation keeps leaderboard logic reusable and centralized.

-- ---------------------------------------------------------------------------
-- 2) INDEXES for query optimization
-- ---------------------------------------------------------------------------
CREATE INDEX idx_credit_scores_wallet_created_at
    ON credit_scores (wallet_id, created_at);

CREATE INDEX idx_credit_scores_wallet_score
    ON credit_scores (wallet_id, score);

CREATE INDEX idx_wallets_address
    ON wallets (address);

-- Sample leaderboard query for EXPLAIN comparison.
-- Before indexes, MySQL often falls back to full scans and filesorts.
EXPLAIN
SELECT
    w.address,
    MAX(cs.score) AS highest_score,
    COUNT(cs.id) AS attempts
FROM wallets AS w
JOIN credit_scores AS cs
    ON cs.wallet_id = w.id
GROUP BY
    w.id,
    w.address
ORDER BY highest_score DESC
LIMIT 5;

-- After indexes, the optimizer can use index lookups for join/filter paths.
-- DBMS concept: indexes reduce I/O by giving MySQL faster access paths.
-- DBMS concept: EXPLAIN shows the execution plan so you can verify the gain.

-- ---------------------------------------------------------------------------
-- 3) Stored Procedure: GetWalletStats(IN p_address VARCHAR(42))
--    Returns highest score, average score, total attempts, first seen date,
--    and last scored date in one grouped query.
-- ---------------------------------------------------------------------------
DELIMITER $$

DROP PROCEDURE IF EXISTS GetWalletStats $$

CREATE PROCEDURE GetWalletStats(IN p_address VARCHAR(42))
BEGIN
    SELECT
        w.address,
        MAX(cs.score) AS highest_score_ever,
        AVG(cs.score) AS average_score,
        COUNT(cs.id) AS total_attempts,
        MIN(cs.created_at) AS first_seen_date,
        MAX(cs.created_at) AS last_scored_date
    FROM wallets AS w
    LEFT JOIN credit_scores AS cs
        ON cs.wallet_id = w.id
    WHERE w.address = p_address
    GROUP BY
        w.id,
        w.address;
END $$

DELIMITER ;

-- Usage:
CALL GetWalletStats('0x1234567890abcdef1234567890abcdef12345678');

-- DBMS concept: stored procedures encapsulate reusable SQL logic.
-- DBMS concept: aggregate functions turn many score rows into one summary row.

-- ---------------------------------------------------------------------------
-- 4) Trigger: AfterScoreUpdate
--    AFTER INSERT on credit_scores.
--    Tracks the delta from the previous score for the same wallet.
-- ---------------------------------------------------------------------------
DELIMITER $$

DROP TRIGGER IF EXISTS AfterScoreUpdate $$

CREATE TRIGGER AfterScoreUpdate
AFTER INSERT ON credit_scores
FOR EACH ROW
BEGIN
    DECLARE v_previous_score INT DEFAULT NULL;
    DECLARE v_delta INT DEFAULT 0;
    DECLARE v_note VARCHAR(32);

    -- Get the most recent score before the newly inserted row.
    SELECT cs.score
    INTO v_previous_score
    FROM credit_scores AS cs
    WHERE cs.wallet_id = NEW.wallet_id
      AND cs.id < NEW.id
    ORDER BY cs.id DESC
    LIMIT 1;

    -- First score has no previous row, so treat the score as the baseline.
    IF v_previous_score IS NULL THEN
        SET v_delta = NEW.score;
    ELSE
        SET v_delta = NEW.score - v_previous_score;
    END IF;

    SET v_note = CONCAT(
        IF(v_delta >= 0, '+', ''),
        v_delta,
        ' points'
    );

    INSERT INTO audit_log (
        wallet_id,
        score,
        action,
        note,
        logged_at
    ) VALUES (
        NEW.wallet_id,
        NEW.score,
        'SCORE_DELTA',
        v_note,
        NOW()
    );
END $$

DELIMITER ;

-- Usage:
INSERT INTO credit_scores (wallet_id, score, activity_score, defi_points, created_at)
VALUES (1, 742, 80, 55, NOW());

-- DBMS concept: triggers run automatically in response to table events.
-- DBMS concept: audit logging captures derived data without app-side code.

-- ---------------------------------------------------------------------------
-- 5) Window function query: RANK() and PERCENT_RANK()
--    Returns rank + percentile for one specific wallet address.
-- ---------------------------------------------------------------------------
WITH wallet_scores AS (
    SELECT
        w.id AS wallet_id,
        w.address,
        MAX(cs.score) AS highest_score
    FROM wallets AS w
    JOIN credit_scores AS cs
        ON cs.wallet_id = w.id
    GROUP BY
        w.id,
        w.address
), ranked_wallets AS (
    SELECT
        wallet_id,
        address,
        highest_score,
        RANK() OVER (ORDER BY highest_score DESC) AS score_rank,
        PERCENT_RANK() OVER (ORDER BY highest_score DESC) AS score_percent_rank
    FROM wallet_scores
)
SELECT
    address,
    highest_score,
    score_rank,
    ROUND(score_percent_rank * 100, 2) AS percentile
FROM ranked_wallets
WHERE address = '0x1234567890abcdef1234567890abcdef12345678';

-- Usage:
-- Replace the address literal with the wallet you want to inspect.

-- DBMS concept: window functions rank rows without collapsing the result set.
-- DBMS concept: PERCENT_RANK() shows relative standing across the whole dataset.

-- ---------------------------------------------------------------------------
-- 6) Monthly score trend query
--    Groups wallet score history by month for charting.
-- ---------------------------------------------------------------------------
SELECT
    DATE_FORMAT(created_at, '%Y-%m') AS month,
    AVG(score) AS avg_score,
    MAX(score) AS max_score,
    COUNT(*) AS attempts
FROM credit_scores
WHERE wallet_id = 1
GROUP BY DATE_FORMAT(created_at, '%Y-%m')
ORDER BY month ASC;

-- Usage:
-- Change wallet_id to the wallet you want to chart.

-- DBMS concept: time-series aggregation summarizes events over calendar buckets.
-- DBMS concept: DATE_FORMAT() makes the output chart-friendly for the frontend.
