-- 訂單送貨憑證（送達照片）欄位
-- 用途：訂單標記「已送達」後，後台可上傳多張送貨現場照片（每張附一句備註），
--       客人於訂單詳情可查看作為送達憑證；滿 48 小時前台自動隱藏，後台仍留檔。
-- 執行方式：Supabase Dashboard → SQL Editor → New query → 貼上本檔 → Run

-- 送達憑證照片陣列：每筆元素結構 { "url": R2圖片網址, "note": 該張備註, "uploaded_at": ISO時間 }
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_photos JSONB DEFAULT '[]'::jsonb;
