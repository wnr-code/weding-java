-- Push subscriptions for visitors who explicitly opt in to wedding reminders.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS push_reminder_deliveries (
  endpoint TEXT NOT NULL,
  reminder_key TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (endpoint, reminder_key),
  FOREIGN KEY (endpoint) REFERENCES push_subscriptions(endpoint) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_push_reminder_deliveries_sent ON push_reminder_deliveries(sent_at);
