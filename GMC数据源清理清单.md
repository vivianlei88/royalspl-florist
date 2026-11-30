# GMC 重复旧数据源清理清单（#53）

- GMC 账号：5750452962
- 诊断页：https://merchants.google.com/mc/products/diagnostics?a=5750452962&priorityFixes=true
- 盘点日期：2026-11-22 / 2026-11-23（后台四个 PRODUCTS SOURCE 实查）
- 说明：本地无 GMC 后台登录凭据，以下为后台操作清单，需在 Merchant Center 手动执行。

## 一、现状与处置结论

| 后台源 | 类型 | 语言 | 登记网址 / 内容 | 商品数 | 处置 |
|---|---|---|---|---|---|
| PRODUCTS SOURCE 5 | 网址档案（动态） | 中文 | `https://www.royalspl.shop/merchant-feed.csv` | 147+ | **保留（中文主源）** |
| PRODUCTS SOURCE 2 | 网址档案（静态 CSV） | 英文 | `https://www.royalspl.shop/merchant_feed_royalspl_en.csv` | 97→130 | **停用**（由新英文动态源替换） |
| PRODUCTS SOURCE 3 | Google 试算表（手动） | — | 后台试算表，非网址 | 18 | **停用 / 移除** |
| PRODUCTS SOURCE 4 | 网址档案（空源） | 中文 | 已清空，0 商品 | 0 | **删除 / 移除** |

## 二、新英文动态源（#54 已上线）

- 网址：`https://www.royalspl.shop/merchant-feed.csv?lang=en`
- 内容：英文标题 / 英文描述，链接走 `/en/product-detail`，干花全球配送、鲜花香港本地。
- 已带结构化属性：`material`、`size`、`occasion`、`age_group`、`mpn`、`item_group_id`。
- 中文主源不变：`https://www.royalspl.shop/merchant-feed.csv`（无 `lang` 参数）。

## 三、后台操作顺序（避免英文商品空窗）

1. **先加新英文动态源**：产品 → 数据源 → 新增产品源 → 网址档案，语言选 English，国家/地区沿用现有英文源范围（香港、丹麦、日本等），网址填：
   `https://www.royalspl.shop/merchant-feed.csv?lang=en`
   保存后点「立即更新产品」，等抓取完成，确认商品正常入库、标题为英文、无报错。
2. **再停用 SOURCE 2**（英文静态 CSV `merchant_feed_royalspl_en.csv`）：新英文动态源商品数与内容确认正常后，再停用或移除该静态源，避免英文商品断流。
3. **删除 SOURCE 4**（0 商品空源）：三点菜单 → 移除。
4. **停用 SOURCE 3**（试算表 18 条）：三点菜单 → 移除 / 停用。
5. **核查遗留文件是否仍被挂接**：后台数据源列表里若还有指向以下两个旧文件的源，一并停用：
   - `https://www.royalspl.shop/merchant_feed_royalspl.csv`（中文静态，132 条）
   - `https://www.royalspl.shop/feed.xml`（旧 XML，132 条英文）
   这两个文件目前在仓库内保留为本地备份，只要后台不再挂接即不影响商品。

## 四、清理后复检

- 数据源列表应只剩：中文动态主源（SOURCE 5）+ 新英文动态源（`?lang=en`）。
- 打开诊断页复查：「重复商品 / 重复上传」警告是否随旧源下次抓取后消除。
- 旧源移除后，其上传的商品副本会在 Google 下次抓取周期内下线；若短时间仍显示重复，属正常延迟，无需重复操作。

## 五、备注

- 动态 feed 每次抓取实时读取 Supabase 在售商品，新上架 / 下架商品会自动同步，无需再手动维护静态 CSV。
- 静态文件 `merchant_feed_royalspl.csv`、`merchant_feed_royalspl_en.csv`、`feed.xml` 在确认后台不再引用后，可作为本地历史备份保留，不建议直接从服务器删除。
