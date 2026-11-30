// RoyalSpl AI 客服
(function() {
    let chatHistory = [];
    let aiFailCount = 0;
    let isHumanMode = false;
    let currentProduct = null;
    let pageContext = null; // 客人停留頁面上下文
    let userInfo = { email: null, name: null, orders: [] };
    let chatSessionId = localStorage.getItem('royalspl_chat_session') || '';
    if (!chatSessionId) {
        chatSessionId = 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        localStorage.setItem('royalspl_chat_session', chatSessionId);
    }
    let chatConfig = {
        welcome_message: '您好！我是 RoyalSpl AI 客服，有什么可以帮您？🌸',
        whatsapp_number: '85265036907',
        transfer_keywords: '人工,客服,真人,投诉,退款,退貨,投訴,#人工',
        max_fail_count: 2,
        is_active: true
    };

    var SUPABASE_URL = 'https://gefqlrmozxbgfhxgngtg.supabase.co';
    var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZnFscm1venhiZ2ZoeGduZ3RnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYyOTI0MDQsImV4cCI6MjEwMTg2ODQwNH0.oH0fI1xpKn6arQlpvznrXXMMWsD1ZxNazRP4LZeZ68Y';

    // 保存會話到數據庫
    async function saveChatSession() {
        try {
            const pageUrl = window.location.href;
            const pageTitle = document.title;
            // 生成友好的頁面描述：頁面類型 + 詳細信息（商品/分類名等）
            let pageDesc = '';
            if (pageContext) {
                pageDesc = pageContext.pageType || '';
                if (pageContext.detail) pageDesc += ' | ' + pageContext.detail;
                if (pageContext.product) pageDesc += ' | 商品ID:' + pageContext.product.id;
            }
            const currentPage = (pageDesc || pageTitle) + ' | ' + pageUrl.substring(0, 120);
            // 檢查會話是否存在
            const checkResp = await fetch(SUPABASE_URL + '/rest/v1/chat_sessions?session_id=eq.' + encodeURIComponent(chatSessionId) + '&select=id&limit=1', {
                headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + SUPABASE_ANON_KEY }
            });
            const checkData = await checkResp.json();
            if (checkData && checkData.length > 0) {
                // 更新會話的當前頁面
                await fetch(SUPABASE_URL + '/rest/v1/chat_sessions?session_id=eq.' + encodeURIComponent(chatSessionId), {
                    method: 'PATCH',
                    headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ current_page: currentPage, last_message_at: new Date().toISOString() })
                });
            } else {
                // 創建新會話
                await fetch(SUPABASE_URL + '/rest/v1/chat_sessions', {
                    method: 'POST',
                    headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
                    body: JSON.stringify({ session_id: chatSessionId, current_page: currentPage })
                });
            }
            // 客人身份單獨寫入（新列未就緒時忽略，不影響會話與消息主流程）
            if (userInfo.email || userInfo.name) {
                await fetch(SUPABASE_URL + '/rest/v1/chat_sessions?session_id=eq.' + encodeURIComponent(chatSessionId), {
                    method: 'PATCH',
                    headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ customer_email: userInfo.email || null, customer_name: userInfo.name || null })
                }).catch(function() {});
            }
        } catch(e) { console.error('保存會話失敗:', e); }
    }

    // 保存消息到數據庫
    async function saveChatMessage(content, senderType, senderName) {
        try {
            await saveChatSession();
            await fetch(SUPABASE_URL + '/rest/v1/chat_messages', {
                method: 'POST',
                headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
                body: JSON.stringify({ session_id: chatSessionId, sender_type: senderType, sender_name: senderName || '', content: content })
            });
        } catch(e) { console.error('保存消息失敗:', e); }
    }

    // 加载配置
    async function loadConfig() {
        try {
            const resp = await fetch('/ai-chat-settings');
            const data = await resp.json();
            if (data && !data.error) {
                chatConfig = Object.assign(chatConfig, data);
            }
        } catch(e) { console.error('加载客服配置失败:', e); }
    }

    // 检测用户登录和订单
    async function loadUserInfo() {
        try {
            // 等待 supabase 库加载
            if (!window.supabase) {
                await new Promise(resolve => {
                    const check = setInterval(() => {
                        if (window.supabase) { clearInterval(check); resolve(); }
                    }, 100);
                    setTimeout(() => { clearInterval(check); resolve(); }, 3000);
                });
            }
            
            if (window.supabase) {
                const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
                const { data: { user } } = await sb.auth.getUser();
                if (user) {
                    userInfo.email = user.email;
                    var meta = user.user_metadata || {};
                    userInfo.name = meta.name || meta.full_name || meta.customer_name || meta.display_name || '';
                    // 查询用户最近订单
                    const { data: orders } = await sb.from('orders')
                        .select('id,order_code,status,total_amount,created_at')
                        .eq('user_id', user.id)
                        .order('created_at', { ascending: false })
                        .limit(5);
                    if (orders) userInfo.orders = orders;
                }
            }
        } catch(e) { console.error('加载用户信息失败:', e); }
    }

    // 检测客人停留頁面上下文（URL、頁面類型、商品/分類資料）
    function detectPageContext() {
        const href = window.location.href || '';
        const path = (window.location.pathname || '').toLowerCase();
        const urlParams = new URLSearchParams(window.location.search);
        let pageType = '其他頁面';
        let pageDetail = '';
        let pageName = document.title || '';

        // 商品詳情頁
        if (path.indexOf('product-detail') > -1 || path.indexOf('product_detail') > -1) {
            pageType = '商品詳情頁';
            const productId = urlParams.get('id');
            if (productId && document.querySelector('.detail-title-zh')) {
                currentProduct = {
                    id: productId,
                    name: document.querySelector('.detail-title-zh')?.textContent,
                    price: document.querySelector('.detail-price')?.textContent
                };
                pageDetail = '正在瀏覽商品【' + currentProduct.name + '】(ID:' + productId + (currentProduct.price ? '，價格' + currentProduct.price : '') + ')';
            } else if (productId) {
                pageDetail = '正在瀏覽商品ID:' + productId;
            }
        }
        // 分類/商品列表頁
        else if (path.indexOf('products') > -1) {
            pageType = '商品分類頁';
            const cat = urlParams.get('category');
            pageDetail = cat ? '正在瀏覽分類【' + decodeURIComponent(cat) + '】' : '正在瀏覽全部商品';
        }
        // 購物車頁
        else if (path.indexOf('cart') > -1) {
            pageType = '購物車頁';
            pageDetail = '正在瀏覽購物車';
        }
        // 結帳頁
        else if (path.indexOf('checkout') > -1) {
            pageType = '結帳頁';
            pageDetail = '正在結帳流程';
        }
        // 首頁
        else if (path === '/' || path === '/index.html' || path === '') {
            pageType = '首頁';
            pageDetail = '正在瀏覽首頁';
        }
        // 訂單查詢頁
        else if (path.indexOf('order') > -1) {
            pageType = '訂單頁';
            pageDetail = '正在查看訂單';
        }

        pageContext = {
            url: href.substring(0, 200),
            pageType: pageType,
            pageName: pageName,
            detail: pageDetail,
            product: currentProduct ? { id: currentProduct.id, name: currentProduct.name, price: currentProduct.price } : null
        };
    }

    // 检测是否需要转人工
    function shouldTransfer(message) {
        const msg = message.toLowerCase();
        const keywords = chatConfig.transfer_keywords.split(',').map(k => k.trim().toLowerCase());
        return keywords.some(kw => msg.includes(kw));
    }

    // 检测 AI 是否无法回答
    function isAIUnable(reply) {
        const unablePatterns = ['抱歉', '对不起', '无法回答', '不太清楚', '建议您联系', '请联系人工'];
        return unablePatterns.some(p => reply.includes(p));
    }

    // 创建客服窗口
    function getWelcomeMessage() {
        const lang = navigator.language || navigator.userLanguage || 'zh';
        const msg = chatConfig.welcome_message || '';
        // 如果欢迎语包含中英文分隔符 ||，自动选择
        if (msg.includes('||')) {
            const parts = msg.split('||');
            if (lang.toLowerCase().startsWith('en')) {
                return parts[1]?.trim() || parts[0];
            }
            return parts[0]?.trim() || parts[1] || msg;
        }
        return msg;
    }

    function createWidget() {
        const widget = document.createElement('div');
        widget.className = 'ai-chat-widget';
        widget.innerHTML = `
            <button class="ai-chat-button" onclick="toggleChat()">💬</button>
            <div class="ai-chat-window" id="aiChatWindow">
                <div class="ai-chat-header">
                    <h4>RoyalSpl 客服</h4>
                    <button class="ai-chat-close" onclick="toggleChat()">×</button>
                </div>
                <div class="ai-chat-messages" id="aiChatMessages">
                    <div class="ai-message">${getWelcomeMessage()}</div>
                </div>
                <div class="ai-chat-input">
                    <label class="ai-chat-upload" title="上传图片">
                        📷
                        <input type="file" id="aiChatImage" accept="image/*" style="display:none" onchange="handleImageUpload(event)">
                    </label>
                    <input type="text" id="aiChatInput" placeholder="输入您的问题..." onkeypress="if(event.key==='Enter')sendMessage()">
                    <button onclick="sendMessage()">发送</button>
                </div>
                <div id="aiChatImagePreview" style="display:none;padding:5px 15px;">
                    <img id="aiChatPreviewImg" style="max-width:80px;max-height:80px;border-radius:5px;">
                    <span onclick="clearImage()" style="cursor:pointer;color:#999;margin-left:5px;">✕</span>
                </div>
                <div class="ai-chat-transfer">
                    <button onclick="openWhatsApp()">💬 联系WhatsApp</button>
                </div>
            </div>
        `;
        document.body.appendChild(widget);
    }

    // 切换窗口
    window.toggleChat = function() {
        const win = document.getElementById('aiChatWindow');
        win.classList.toggle('active');
        if (win.classList.contains('active')) {
            detectPageContext();
        }
    };

    let pendingImage = null;

    // 图片上传处理
    window.handleImageUpload = function(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function(e) {
            pendingImage = e.target.result; // base64
            document.getElementById('aiChatImagePreview').style.display = 'block';
            document.getElementById('aiChatPreviewImg').src = pendingImage;
        };
        reader.readAsDataURL(file);
    };

    window.clearImage = function() {
        pendingImage = null;
        document.getElementById('aiChatImagePreview').style.display = 'none';
        document.getElementById('aiChatImage').value = '';
    };

    // 发送消息
    window.sendMessage = async function() {
        const input = document.getElementById('aiChatInput');
        const message = input.value.trim();
        if (!message) return;

        if (isHumanMode) {
            addMessage(message, 'user');
            input.value = '';
            return;
        }

        // 检测到人工/客服关键词 → 直接跳轉 WhatsApp
        if (shouldTransfer(message)) {
            addMessage(message, 'user');
            addMessage('好的，正在為您開啟 WhatsApp 聯繫...', 'ai');
            input.value = '';
            setTimeout(openWhatsApp, 600);
            return;
        }

        if (pendingImage) {
            addMessage('[图片] ' + message, 'user');
            saveChatMessage('[图片] ' + message, 'visitor', '訪客');
        } else {
            addMessage(message, 'user');
            saveChatMessage(message, 'visitor', '訪客');
        }
        input.value = '';
        const imgToSend = pendingImage;
        clearImage();
        showTyping();

        try {
            const controller = new AbortController();
            const timeoutTimer = setTimeout(() => controller.abort(), 90000);
            const resp = await fetch('/ai-chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: message,
                    history: chatHistory,
                    productInfo: currentProduct,
                    pageContext: pageContext,
                    userEmail: userInfo.email,
                    userOrders: userInfo.orders,
                    imageBase64: imgToSend
                }),
                signal: controller.signal
            });
            clearTimeout(timeoutTimer);
            const data = await resp.json();
            hideTyping();

            if (data.reply) {
                // 处理回复：商品/訂單鏈接渲染成淘寶風格卡片，其餘鏈接可點擊
                await displayAiReply(data.reply);
                saveChatMessage(data.reply, 'ai', 'AI客服');
                chatHistory.push({ role: 'user', content: message });
                chatHistory.push({ role: 'assistant', content: data.reply });

                // 检测 AI 无法回答
                if (isAIUnable(data.reply)) {
                    aiFailCount++;
                    if (aiFailCount >= chatConfig.max_fail_count) {
                        setTimeout(() => {
                            addMessage('抱歉多次未能解答您的问题，已為您開啟 WhatsApp 聯繫。', 'ai');
                            setTimeout(openWhatsApp, 800);
                        }, 500);
                        aiFailCount = 0;
                    }
                } else {
                    aiFailCount = 0;
                }
            } else {
                addMessage('抱歉，服务暂时不可用，請稍後重試或點擊「聯繫WhatsApp」。', 'ai');
            }
        } catch(e) {
            hideTyping();
            if (e && e.name === 'AbortError') {
                addMessage('回覆等待時間較長（可能正在讀取您提供的網頁），請稍後再試或點擊「聯繫WhatsApp」。', 'ai');
            } else {
                addMessage('網絡錯誤，請檢查連接或點擊「聯繫WhatsApp」。', 'ai');
            }
        }
    };

    // 添加消息（纯文本）
    function addMessage(text, type) {
        const container = document.getElementById('aiChatMessages');
        const div = document.createElement('div');
        div.className = type === 'user' ? 'ai-message user-message' : 'ai-message';
        div.textContent = text;
        container.appendChild(div);
        container.scrollTop = container.scrollHeight;
    }

    // 添加消息（HTML，支持链接）
    function addMessageHtml(html, type) {
        const container = document.getElementById('aiChatMessages');
        const div = document.createElement('div');
        div.className = type === 'user' ? 'ai-message user-message' : 'ai-message';
        div.innerHTML = html;
        container.appendChild(div);
        container.scrollTop = container.scrollHeight;
    }

    // ===== 淘寶風格：把回覆中的商品/訂單鏈接渲染成卡片 =====
    // 用 REST API 撈商品資料（唔依賴 supabase 庫，更可靠）
    async function fetchProductsByIds(ids) {
        try {
            const idList = ids.join(',');
            const resp = await fetch(SUPABASE_URL + '/rest/v1/products?select=id,name_zh,name_en,price,image_url,images&id=in.(' + idList + ')', {
                headers: {
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
                }
            });
            if (!resp.ok) return [];
            const data = await resp.json();
            return Array.isArray(data) ? data : [];
        } catch(e) { console.error('撈商品失敗:', e); return []; }
    }
    // 用 REST API 撈訂單資料
    async function fetchOrdersByIds(ids) {
        try {
            const idList = ids.join(',');
            const resp = await fetch(SUPABASE_URL + '/rest/v1/orders?select=id,order_code,status,total_amount,subtotal,created_at,items,product_images,product_names&id=in.(' + idList + ')', {
                headers: {
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
                }
            });
            if (!resp.ok) return [];
            const data = await resp.json();
            return Array.isArray(data) ? data : [];
        } catch(e) { console.error('撈訂單失敗:', e); return []; }
    }
    // 用 REST API 撈分類資料（AI 有時推薦分類，id 指向 categories 表）
    async function fetchCategoriesByIds(ids) {
        try {
            const idList = ids.join(',');
            const resp = await fetch(SUPABASE_URL + '/rest/v1/categories?select=id,name_zh,name_en,image_url,description&id=in.(' + idList + ')', {
                headers: {
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
                }
            });
            if (!resp.ok) return [];
            const data = await resp.json();
            return Array.isArray(data) ? data : [];
        } catch(e) { console.error('撈分類失敗:', e); return []; }
    }
    // 用 REST API 撈分類資料（AI 有時推薦分類，id 指向 categories 表）
    async function fetchCategoriesByIds(ids) {
        try {
            const idList = ids.join(',');
            const resp = await fetch(SUPABASE_URL + '/rest/v1/categories?select=id,name_zh,name_en,image_url,description&id=in.(' + idList + ')', {
                headers: {
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
                }
            });
            if (!resp.ok) return [];
            const data = await resp.json();
            return Array.isArray(data) ? data : [];
        } catch(e) { console.error('撈分類失敗:', e); return []; }
    }
    // 用分類名撈分類（AI 可能輸出 products.html?category=名稱）
    async function fetchCategoryByName(name) {
        try {
            const enc = encodeURIComponent(name);
            const resp = await fetch(SUPABASE_URL + '/rest/v1/categories?select=id,name_zh,name_en,image_url,description&or=(name_zh.eq.' + enc + ',name_en.ilike.*' + enc + '*)', {
                headers: {
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
                }
            });
            if (!resp.ok) return null;
            const data = await resp.json();
            return (Array.isArray(data) && data.length > 0) ? data[0] : null;
        } catch(e) { console.error('撈分類名失敗:', e); return null; }
    }
    // 撈商品資料（圖片/名稱/價格）渲染成可點擊卡片；同時兼容 product-detail 與 products?category 兩種連結
    async function enrichProductCards(replyHtml) {
        // --- 第 1 部分：/product-detail.html?id=X（商品ID；查唔到商品則兜底為分類ID）---
        const pRegex = /\/product-detail\.html\?id=(\d+)/g;
        const ids = [];
        let m;
        while ((m = pRegex.exec(replyHtml)) !== null) {
            if (ids.indexOf(m[1]) === -1) ids.push(m[1]);
        }
        if (ids.length > 0) {
            const products = await fetchProductsByIds(ids);
            const pMap = {};
            if (products && products.length > 0) {
                products.forEach(function(p) { pMap[String(p.id)] = p; });
            }
            const missIds = ids.filter(function(id) { return !pMap[id]; });
            const cMap = {};
            if (missIds.length > 0) {
                const cats = await fetchCategoriesByIds(missIds);
                if (cats && cats.length > 0) {
                    cats.forEach(function(c) { cMap[String(c.id)] = c; });
                }
            }
            ids.forEach(function(id) {
                const urlPattern = new RegExp('(鏈接[：: ]*|Link[：: ]*|link[：: ]*|\\()?/?product-detail\\.html\\?id=' + id + '(\\))?');
                const p = pMap[id];
                if (p) {
                    const img = (p.images && p.images.length > 0) ? p.images[0] : (p.image_url || '');
                    const card = buildProductCard(p.id, img, p.name_zh, p.name_en, p.price);
                    // 逐行處理：若整行只是「商品名 - HK$價格 - 鏈接：」這類冗餘推薦文字，整行替換為卡片
                    replyHtml = replyHtml.split('\n').map(function(line) {
                        if (urlPattern.test(line)) {
                            const textOnly = line.replace(/<[^>]+>/g, '').trim();
                            const isRecommendLine = /^[\s\S]{0,80}[-–—]\s*HK\$\d/.test(textOnly) || /鏈接\s*[：:]/.test(textOnly) || /Link\s*[：:]/.test(textOnly);
                            if (isRecommendLine && textOnly.length <= 150) {
                                return card;
                            }
                            return line.replace(urlPattern, function(m2, prefix, suffix) { return card; });
                        }
                        return line;
                    }).join('\n');
                    return;
                }
                const c = cMap[id];
                if (c) {
                    const card = buildCategoryCard(c.id, c.image_url || '', c.name_zh, c.name_en, c.description);
                    replyHtml = replyHtml.replace(new RegExp('(鏈接[：: ]*|Link[：: ]*|link[：: ]*|\\()?/?product-detail\\.html\\?id=' + id + '(\\))?', 'g'), function(m2, prefix, suffix) { return card; });
                }
            });
        }
        // --- 第 2 部分：/products.html?category=X 或 /products?category=X（分類ID或分類名）---
        const cRegex = /\/products(?:\.html)?\?category=([^)\s]+)/g;
        const catKeys = [];
        let cm;
        while ((cm = cRegex.exec(replyHtml)) !== null) {
            if (catKeys.indexOf(cm[1]) === -1) catKeys.push(cm[1]);
        }
        if (catKeys.length > 0) {
            // 數字 ID 批量查
            const idKeys = catKeys.filter(function(k) { return /^\d+$/.test(k); });
            const cMap2 = {};
            if (idKeys.length > 0) {
                const cats = await fetchCategoriesByIds(idKeys);
                if (cats && cats.length > 0) {
                    cats.forEach(function(c) { cMap2[String(c.id)] = c; });
                }
            }
            for (var ci = 0; ci < catKeys.length; ci++) {
                var key = catKeys[ci];
                var c = null;
                if (/^\d+$/.test(key)) {
                    c = cMap2[key] || null;
                } else {
                    c = await fetchCategoryByName(decodeURIComponent(key));
                }
                if (!c) continue;
                var card = buildCategoryCard(c.id, c.image_url || '', c.name_zh, c.name_en, c.description);
                var pattern = new RegExp('(鏈接[：: ]*|\\()?/?products(?:\\.html)?\\?category=' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\))?', 'g');
                replyHtml = replyHtml.replace(pattern, function(match, prefix, suffix) { return card; });
            }
        }
        return replyHtml;
    }

    function buildCategoryCard(id, img, nameZh, nameEn, desc) {
        var imgHtml = img ? '<img src="' + img + '" alt="' + (nameZh || '') + '">' : '<div class="ai-card-noimg">🌸</div>';
        // 用分類名做 URL 參數（products.html 用分類名過濾）；若名稱含特殊字符用 encodeURIComponent
        var linkName = encodeURIComponent(nameZh || nameEn || ('category_' + id));
        return '<a href="/products.html?category=' + linkName + '" target="_blank" class="ai-product-card">' +
            '<span class="ai-card-img">' + imgHtml + '</span>' +
            '<span class="ai-card-body">' +
            '<span class="ai-card-name">' + (nameZh || '') + '</span>' +
            (nameEn ? '<span class="ai-card-name-en">' + nameEn + '</span>' : '') +
            '<span class="ai-card-sub">' + ((desc || '').substring(0, 30)) + '</span>' +
            '</span>' +
            '<span class="ai-card-go">查看分類 ›</span>' +
            '</a>';
    }

    function buildProductCard(id, img, nameZh, nameEn, price) {
        var imgHtml = img ? '<img src="' + img + '" alt="' + (nameZh || '') + '">' : '<div class="ai-card-noimg">🌸</div>';
        return '<a href="/product-detail.html?id=' + id + '" target="_blank" class="ai-product-card">' +
            '<span class="ai-card-img">' + imgHtml + '</span>' +
            '<span class="ai-card-body">' +
            '<span class="ai-card-name">' + (nameZh || '') + '</span>' +
            (nameEn ? '<span class="ai-card-name-en">' + nameEn + '</span>' : '') +
            '<span class="ai-card-price">HK$' + price + '</span>' +
            '</span>' +
            '<span class="ai-card-go">查看 ›</span>' +
            '</a>';
    }

    // 撈訂單資料渲染成訂單卡片
    async function enrichOrderCards(replyHtml) {
        const regex = /\/order-detail\.html\?id=(\d+)/g;
        const ids = [];
        let m;
        while ((m = regex.exec(replyHtml)) !== null) {
            if (ids.indexOf(m[1]) === -1) ids.push(m[1]);
        }
        if (ids.length === 0) return replyHtml;
        const orders = await fetchOrdersByIds(ids);
        if (!orders || orders.length === 0) return replyHtml;
        const oMap = {};
        orders.forEach(function(o) { oMap[String(o.id)] = o; });
        ids.forEach(function(id) {
            const o = oMap[id];
            if (!o) return;
            const card = buildOrderCard(o);
            const urlPattern = new RegExp('(鏈接[：: ]*|\\()?/?order-detail\\.html\\?id=' + id + '(\\))?', 'g');
            replyHtml = replyHtml.replace(urlPattern, function(match, prefix, suffix) {
                return card;
            });
        });
        return replyHtml;
    }

    function buildOrderCard(o) {
        // 取訂單第一件商品圖片
        let img = '';
        if (o.items && Array.isArray(o.items) && o.items.length > 0 && o.items[0].image) {
            img = o.items[0].image;
        } else if (o.product_images) {
            try {
                const arr = JSON.parse(o.product_images);
                if (arr && arr.length > 0) img = arr[0];
            } catch(e) {
                img = (o.product_images || '').split('|')[0];
            }
        }
        const statusMap = { pending: '待付款', paid: '已付款', processing: '處理中', shipped: '已發貨', delivered: '已完成', cancelled: '已取消', completed: '已完成' };
        const statusText = statusMap[o.status] || o.status || '';
        const nameText = (o.items && o.items.length > 0 && o.items[0].name) ? o.items[0].name : (o.product_names || '');
        const imgHtml = img ? '<img src="' + img + '" alt="訂單">' : '<div class="ai-card-noimg">📦</div>';
        return '<a href="/order-detail.html?id=' + o.id + '" target="_blank" class="ai-order-card">' +
            '<span class="ai-card-img">' + imgHtml + '</span>' +
            '<span class="ai-card-body">' +
            '<span class="ai-card-name">' + (nameText || '訂單 ' + o.order_code) + '</span>' +
            '<span class="ai-card-sub">訂單號 ' + (o.order_code || o.id) + '</span>' +
            '<span class="ai-card-sub">' + (statusText ? '狀態 ' + statusText : '') + '</span>' +
            '<span class="ai-card-price">HK$' + (o.total_amount != null ? o.total_amount : '-') + '</span>' +
            '</span>' +
            '<span class="ai-card-go">查看 ›</span>' +
            '</a>';
    }

    // 處理回覆：先換卡片再顯示
    async function displayAiReply(reply) {
        // 先用佔位符保護 AI 回覆中的裸 URL，避免卡片生成後被二次替換破壞
        const urlTokens = [];
        let replyHtml = reply.replace(/(https?:\/\/[^\s<>"'）)]+)/g, function(m) {
            // 只保護外部 URL，唔好保護卡片鏈接同圖片 URL
            if (m.indexOf('/product-detail.html') > -1 || m.indexOf('/order-detail.html') > -1 || m.indexOf('/products.html') > -1) {
                return m;
            }
            urlTokens.push(m);
            return '%%URLTOKEN' + (urlTokens.length - 1) + '%%';
        });
        // 還原可能被包成 <a> 的卡片鏈接（AI 偶爾輸出完整 <a> 標籤）
        replyHtml = replyHtml.replace(/<a href="(\/product-detail\.html\?id=\d+)"[^>]*>[^<]*<\/a>/g, '$1');
        replyHtml = replyHtml.replace(/<a href="(\/order-detail\.html\?id=\d+)"[^>]*>[^<]*<\/a>/g, '$1');
        // 轉換為卡片（商品/訂單/分類）
        try {
            replyHtml = await enrichProductCards(replyHtml);
            replyHtml = await enrichOrderCards(replyHtml);
        } catch(e) { console.error('渲染卡片失敗:', e); }
        // 最後還原外部 URL 佔位符為可點擊鏈接
        replyHtml = replyHtml.replace(/%%URLTOKEN(\d+)%%/g, function(m, idx) {
            const u = urlTokens[parseInt(idx, 10)];
            return u ? '<a href="' + u + '" target="_blank" rel="noopener">' + u + '</a>' : m;
        });
        addMessageHtml(replyHtml, 'ai');
    }

    // 显示输入中
    function showTyping() {
        const container = document.getElementById('aiChatMessages');
        const div = document.createElement('div');
        div.className = 'ai-message ai-typing';
        div.id = 'aiTyping';
        div.textContent = '正在输入...';
        container.appendChild(div);
        container.scrollTop = container.scrollHeight;
    }

    function hideTyping() {
        const typing = document.getElementById('aiTyping');
        if (typing) typing.remove();
    }

    // 直接跳轉 WhatsApp（淘寶風格：點擊即開 WhatsApp 對話）
    window.openWhatsApp = function() {
        const num = (chatConfig.whatsapp_number || '85265036907').replace(/[^0-9]/g, '');
        window.open('https://wa.me/' + num, '_blank');
    };
    // 兼容舊邏輯：showHumanSupport 同樣直接跳轉 WhatsApp
    window.showHumanSupport = function() {
        window.openWhatsApp();
    };

    // 提交留言
    window.submitMessage = async function() {
        const name = document.getElementById('msgName').value.trim();
        const phone = document.getElementById('msgPhone').value.trim();
        const message = document.getElementById('msgContent').value.trim();

        if (!name || !phone || !message) {
            alert('请填写完整信息');
            return;
        }

        try {
            const resp = await fetch('/customer-message', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, phone, message })
            });
            const data = await resp.json();
            if (data.success) {
                alert('留言提交成功！我们会尽快联系您。');
                document.getElementById('msgName').value = '';
                document.getElementById('msgPhone').value = '';
                document.getElementById('msgContent').value = '';
            } else {
                alert('提交失败：' + (data.error || '未知错误'));
            }
        } catch(e) {
            alert('提交失败：' + e.message);
        }
    };

    // 初始化
    async function init() {
        await loadConfig();
        loadUserInfo(); // 异步加载，不阻塞
        // 頁面加載即偵測並記錄當前頁面（後台客服可實時看到訪客所在頁面）
        detectPageContext();
        saveChatSession();
        // 定時更新當前頁面（訪客切換頁面後，後台也能看到最新位置）
        setInterval(function() {
            detectPageContext();
            saveChatSession();
        }, 30000);
        // SPA/hash 切換時即時更新
        window.addEventListener('popstate', function() {
            setTimeout(function() { detectPageContext(); saveChatSession(); }, 300);
        });
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', createWidget);
        } else {
            createWidget();
        }
    }
    init();
})();
