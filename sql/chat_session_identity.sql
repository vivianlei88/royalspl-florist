-- 客服會話表補客人身份欄位
-- 用途：後台「客服對話記錄」可識別登錄過的客人（電郵／姓名），未登錄訪客仍顯示會話編號。
-- 執行方式：Supabase Dashboard → SQL Editor → New query → 貼上本檔 → Run

ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS customer_email TEXT;
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS customer_name TEXT;

-- 便於按客人電郵檢索（可選）
CREATE INDEX IF NOT EXISTS idx_chat_sessions_customer_email ON chat_sessions(customer_email);
