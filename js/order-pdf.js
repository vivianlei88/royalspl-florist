// ============================================
// RoyalSpl Florist - 訂單 PDF 生成（html2canvas + jsPDF）
// 依賴：html2canvas、jspdf 需先於本檔案載入
// ============================================

// 店舖資訊（如需修改電話/地址/logo，改呢度就得）
var SHOP_INFO = {
    name: 'RoyalSpl Florist HONG KONG',
    email: 'info@royalspl.xyz',
    whatsapp: '+852 6503 6907',
    phone: '',
    address: '2F, 2-16, Wo Liu Hang St, Fo Tan, Hong Kong',
    logo: '/assets/royalspl-logo.jpg'
};

// 按站点语言选取商品名：英文站优先 nameEn，其余情况优先中文 name；缺省互相兜底
function pickItemName(o, it, names, i) {
    var en = it.nameEn || it.name_en || '';
    var zh = it.name || it.name_zh || it.product_name || (names && names[i]) || '';
    return (o && o.lang === 'en') ? (en || zh) : (zh || en);
}

function tplLang(o) { return (o && o.lang === 'en') ? 'en' : 'zh'; }

// 模板静态文案双语字典
function uiTexts(o) {
    var en = tplLang(o) === 'en';
    return {
        emptyItem: en ? 'No items' : '花禮商品',
        receiptTitle: en ? 'Official Receipt' : '購物收據 / Official Receipt',
        orderNo: en ? 'Order No.: ' : '訂單編號：',
        orderDate: en ? 'Order Date: ' : '下單日期：',
        deliveryDate: en ? 'Delivery Date: ' : '送貨日期：',
        deliveryArea: en ? 'Delivery Area: ' : '配送區域：',
        timeSlot: en ? 'Time Slot: ' : '配送時段：',
        payStatus: en ? 'Payment Status: ' : '付款狀態：',
        payMethod: en ? 'Payment Method: ' : '付款方式：',
        buyer: en ? 'Customer: ' : '訂購人：',
        phone: en ? 'Phone: ' : '電話：',
        email: en ? 'Email: ' : '電郵：',
        recipient: en ? 'Recipient: ' : '收件人：',
        address: en ? 'Address: ' : '地址：',
        image: en ? 'Image' : '圖片',
        product: en ? 'Product' : '商品',
        qty: en ? 'Qty' : '數量',
        unitPrice: en ? 'Unit Price' : '單價',
        subtotal: en ? 'Subtotal: ' : '小計：',
        deliveryFee: en ? 'Delivery: ' : '運費：',
        discount: en ? 'Discount: ' : '折扣：',
        total: en ? 'Total: ' : '總計：',
        card: en ? 'Card Message: ' : '心意卡：',
        remarks: en ? 'Special Notes: ' : '特別事項：',
        footerNote: en ? 'This is a computer-generated receipt, no signature required.<br>Thank you for your order!' : '此為電腦發出之收據，無需簽署<br>感謝您的訂購！',
        thanks: en ? 'Thank you for your order! Please contact ' : '感謝您的訂購！如有疑問請聯絡 ',
        autoMailPrefix: en ? 'This email is sent automatically by ' : '此郵件由 ',
        autoMailSuffix: en ? '' : ' 自動發出',
        refundTitle: en ? 'Refund Details' : '退款資料 / Refund Details',
        refundAmount: en ? 'Refund Amount' : '退款金額',
        refundMethod: en ? 'Refund Method' : '退款方式',
        refundNote: en ? 'Note' : '備註',
        defaultRefundMessage: en ? 'Your refund is being processed via the original payment method, typically 3-10 business days.' : '款項將按原付款方式退回，一般 3-10 個工作日到賬。Your refund is being processed via the original payment method, typically 3-10 business days.',
        defaultTitle: en ? 'Order Confirmation' : '訂單確認書'
    };
}

// 状态文案双语（同时兼容英文 key 与后台传入的中文状态）
function mapStatusText(o, raw) {
    var en = tplLang(o) === 'en';
    var map = {
        unpaid: en ? 'Unpaid' : '待付款',
        pending_payment: en ? 'Pending Payment' : '待確認付款',
        PendingConfirmPayment: en ? 'Pending Payment' : '待確認付款',
        paid: en ? 'Paid' : '已付款',
        shipped: en ? 'Shipped' : '已出貨',
        delivered: en ? 'Delivered' : '已送達',
        archived: en ? 'Archived' : '已封存',
        cancelled: en ? 'Cancelled' : '已取消',
        refunded: en ? 'Refunded' : '已退款',
        '已出貨': en ? 'Shipped' : '已出貨',
        '已送達': en ? 'Delivered' : '已送達',
        '已付款': en ? 'Paid' : '已付款',
        '已退款': en ? 'Refunded' : '已退款',
        '未付款': en ? 'Unpaid' : '未付款',
        '待確認付款': en ? 'Pending Payment' : '待確認付款',
        '已取消': en ? 'Cancelled' : '已取消'
    };
    return map[raw] || raw || '-';
}

function mapTimeSlot(o, raw) {
    var en = tplLang(o) === 'en';
    var map = {
        full_day: en ? 'All Day' : '全日',
        morning: en ? 'Morning (9:00-13:00)' : '上午 (9:00-13:00)',
        afternoon: en ? 'Afternoon (13:00-18:00)' : '下午 (13:00-18:00)',
        evening: en ? 'Evening (18:00-21:00)' : '晚上 (18:00-21:00)',
        specified_time: en ? 'Specified Time Slot' : '指定時段',
        same_day_express: en ? 'Same-Day Express' : '即日特快'
    };
    return map[raw] || raw || '-';
}

function mapPayMethod(o, rawKey, rawLabel) {
    var en = tplLang(o) === 'en';
    if (rawKey === 'fps') return en ? 'FPS (Faster Payment)' : '轉數快 FPS';
    if (rawKey === 'card') return en ? 'Credit Card / Apple Pay' : '信用卡/Apple Pay';
    return rawLabel || '-';
}

async function generateOrderPdfBase64(o) {
    var shop = Object.assign({}, SHOP_INFO, o.shop || {});
    var data = Object.assign({}, o, { shop: shop });
    var container = document.createElement('div');
    container.style.cssText = 'position:fixed;left:-9999px;top:0;width:640px;z-index:-1;background:#fff;';
    container.innerHTML = buildPdfHtml(data);
    document.body.appendChild(container);
    try {
        var canvas = await html2canvas(container, { scale: 2, backgroundColor: '#ffffff', useCORS: true, imageTimeout: 15000, windowWidth: 640 });
        var imgData = canvas.toDataURL('image/jpeg', 0.92);
        var pdf = new jspdf.jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
        var pageW = 210, pageH = 297;
        var imgW = pageW - 20;
        var imgH = canvas.height * imgW / canvas.width;
        if (imgH > pageH - 20) { imgH = pageH - 20; imgW = canvas.width * imgH / canvas.height; }
        pdf.addImage(imgData, 'JPEG', (pageW - imgW) / 2, 10, imgW, imgH);
        var dataUri = pdf.output('datauristring');
        return dataUri.split(',')[1];
    } finally {
        if (container.parentNode) container.parentNode.removeChild(container);
    }
}

function buildPdfHtml(o) {
    var shop = o.shop || SHOP_INFO;
    var shopName = o.shopName || shop.name || 'RoyalSpl Florist';
    var shopLogo = o.shopLogo || shop.logo || '';
    var shopPhone = o.shopPhone || shop.phone || shop.whatsapp || '';
    var shopEmail = o.shopEmail || shop.email || '';
    var shopAddress = o.shopAddress || shop.address || '';
    var T = uiTexts(o);

    // —— 解析訂單明細（支援 items 陣列 / product_names 字串 / product_images 陣列）——
    var rows = '';
    var items = o.items;
    if (typeof items === 'string') { try { items = JSON.parse(items); } catch (e) { items = null; } }

    var names = null, images = null;
    if (o.productNames) names = Array.isArray(o.productNames) ? o.productNames : String(o.productNames).split('|');
    if (o.productImages) images = Array.isArray(o.productImages) ? o.productImages : String(o.productImages).split('|');

    var itemCount = 0;
    if (items && items.length) {
        for (var i = 0; i < items.length; i++) {
            var it = items[i] || {};
            var nm = pickItemName(o, it, names, i);
            var img = it.image || it.image_url || (images && images[i]) || '';
            var q = it.quantity || 1;
            var pr = (it.price != null && it.price !== '') ? parseFloat(it.price) : 0;
            rows += orderItemRow(img, nm, q, pr, o);
            itemCount++;
        }
    } else if (names) {
        for (var j = 0; j < names.length; j++) {
            if (!names[j]) continue;
            var img2 = (images && images[j]) || '';
            var unitPrice = o.subtotal ? (parseFloat(o.subtotal) / names.filter(Boolean).length) : 0;
            rows += orderItemRow(img2, names[j], 1, unitPrice, o);
            itemCount++;
        }
    } else {
        rows = '<tr><td style="padding:10px;border:1px solid #D8DEE6;text-align:center;color:#888;" colspan="5">' + T.emptyItem + '</td></tr>';
        itemCount = 1;
    }

    var paymentStatus = mapStatusText(o, o.paymentStatus || o.status) || '-';

    // —— 配送時段映射 ——
    var deliveryTime = mapTimeSlot(o, o.deliveryTime);

    // —— 下單日期格式化 ——
    var orderDate = '-';
    if (o.createdAt) {
        try {
            var d = new Date(o.createdAt);
            orderDate = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
        } catch(e) {}
    }

    // —— 付款方式 ——
    var paymentMethod = mapPayMethod(o, o.payment_method, o.paymentMethod || '-');

    // —— 店舖聯絡資訊 ——
    var contactParts = [];
    if (shopPhone) contactParts.push(T.phone + shopPhone);
    if (shopEmail) contactParts.push(T.email + shopEmail);
    if (shopAddress) contactParts.push(T.address + shopAddress);
    contactParts.push((tplLang(o) === 'en' ? 'Website: ' : '網址：') + 'www.royalspl.shop');

    return '<div style="width:600px;margin:0 auto;font-family:Arial,\'Noto Sans TC\',\'Microsoft JhengHei\',sans-serif;padding:8px;background:#fff;color:#1A1B1C;">'
        + '<div style="border:1px solid #E4E3DD;border-radius:10px;padding:26px 30px;">'
        // 店舖Logo + 名稱
        + (shopLogo ? '<div style="text-align:center;margin-bottom:15px;"><img src="' + shopLogo + '" style="max-width:80px;max-height:80px;object-fit:contain;" onerror="this.style.display=\'none\';"></div>' : '')
        + '<h1 style="text-align:center;border-bottom:3px solid #1E3A5F;padding-bottom:15px;margin:0 0 10px 0;font-size:24px;">' + shopName + '</h1>'
        + '<p style="text-align:center;font-size:18px;font-weight:bold;margin:15px 0;color:#1A1A1A;">' + T.receiptTitle + '</p>'

        // 訂單資訊
        + '<table style="width:100%;margin:15px 0;border-collapse:collapse;font-size:13px;">'
        + '<tr><td style="padding:6px 0;"><b>' + T.orderNo + '</b>' + (o.orderCode || '-') + '</td><td style="padding:6px 0;"><b>' + T.orderDate + '</b>' + orderDate + '</td></tr>'
        + '<tr><td style="padding:6px 0;"><b>' + T.deliveryDate + '</b>' + (o.deliveryDate || '-') + '</td><td style="padding:6px 0;"><b>' + T.timeSlot + '</b>' + deliveryTime + '</td></tr>'
        + '<tr><td style="padding:6px 0;"><b>' + T.payStatus + '</b>' + paymentStatus + '</td><td style="padding:6px 0;"><b>' + T.payMethod + '</b>' + paymentMethod + '</td></tr>'
        + '</table>'

        // 訂購人資訊
        + '<table style="width:100%;margin:10px 0;border-collapse:collapse;font-size:13px;">'
        + '<tr><td style="padding:6px 0;"><b>' + T.buyer + '</b>' + (o.customerName || '-') + '</td><td style="padding:6px 0;"><b>' + T.phone + '</b>' + (o.customerPhone || '-') + '</td></tr>'
        + '<tr><td colspan="2" style="padding:6px 0;"><b>' + T.email + '</b>' + (o.customerEmail || '-') + '</td></tr>'
        + '</table>'

        // 收件人資訊
        + '<table style="width:100%;margin:10px 0;border-collapse:collapse;font-size:13px;">'
        + '<tr><td style="padding:6px 0;"><b>' + T.recipient + '</b>' + (o.recipientName || '-') + '</td><td style="padding:6px 0;"><b>' + T.phone + '</b>' + (o.recipientPhone || '-') + '</td></tr>'
        + '<tr><td colspan="2" style="padding:6px 0;"><b>' + T.address + '</b>' + (o.address || '-') + '</td></tr>'
        + '</table>'

        // 商品明細（含圖片）
        + '<table style="width:100%;border-collapse:collapse;font-size:13px;">'
        + '<tr style="background:#1E3A5F;color:#fff;">'
        + '<th style="padding:8px;border:1px solid #1E3A5F;width:56px;">' + T.image + '</th>'
        + '<th style="padding:8px;border:1px solid #1E3A5F;">' + T.product + '</th>'
        + '<th style="padding:8px;border:1px solid #1E3A5F;width:52px;">' + T.qty + '</th>'
        + '<th style="padding:8px;border:1px solid #1E3A5F;width:80px;">' + T.unitPrice + '</th>'
        + '<th style="padding:8px;border:1px solid #1E3A5F;width:80px;">' + T.subtotal + '</th>'
        + '</tr>'
        + rows
        + '</table>'

        // 金額合計
        + '<table style="width:58%;margin-left:auto;margin-top:14px;font-size:13px;border-collapse:collapse;">'
        + '<tr><td style="padding:5px 0;">' + T.subtotal + '</td><td style="padding:5px 0;text-align:right;">' + orderMoneyText(o, o.subtotal) + '</td></tr>'
        + '<tr><td style="padding:5px 0;">' + T.deliveryFee + '</td><td style="padding:5px 0;text-align:right;">' + orderMoneyText(o, o.deliveryFee) + '</td></tr>'
        + (o.discountAmount && parseFloat(o.discountAmount) > 0 ? '<tr><td style="padding:5px 0;color:#d32f2f;">' + T.discount + '</td><td style="padding:5px 0;text-align:right;color:#d32f2f;">-' + orderMoneyText(o, o.discountAmount) + '</td></tr>' : '')
        + '<tr style="font-size:18px;font-weight:bold;"><td style="padding:8px 0;border-top:2px solid #333;">' + T.total + '</td><td style="padding:8px 0;border-top:2px solid #333;text-align:right;">' + orderMoneyText(o, o.total || o.totalAmount) + '</td></tr>'
        + '</table>'

        // 心意卡
        + (o.cardMessage ? '<div style="background:#FFF8E1;padding:12px 15px;border-left:4px solid #FFC107;margin:18px 0;font-size:13px;"><b>' + T.card + '</b>' + o.cardMessage + '</div>' : '')

        // 店舖聯絡資訊
        + '<div style="margin-top:25px;padding-top:18px;border-top:1px solid #ddd;font-size:12px;color:#666;line-height:1.8;text-align:center;">'
        + contactParts.join('<br>')
        + '</div>'

        // 底部
        + '<p style="text-align:center;margin-top:18px;color:#999;font-size:11px;">' + T.footerNote + '</p>'
        + '</div>'
        + '</div>';
}

function orderItemRow(img, name, q, pr, o) {
    var imgCell = '';
    if (img) {
        imgCell = '<img src="' + img + '" style="width:44px;height:44px;object-fit:cover;border-radius:4px;display:block;" onerror="this.style.display=\'none\';" />';
    } else {
        imgCell = '<div style="width:44px;height:44px;background:#EEF1F5;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:20px;">🌸</div>';
    }
    return '<tr><td style="padding:7px;border:1px solid #D8DEE6;text-align:center;">' + imgCell + '</td>'
        + '<td style="padding:7px;border:1px solid #D8DEE6;">' + name + '</td>'
        + '<td style="padding:7px;border:1px solid #D8DEE6;text-align:center;">' + q + '</td>'
        + '<td style="padding:7px;border:1px solid #D8DEE6;text-align:right;">' + (pr ? orderMoneyText(o, pr) : '-') + '</td>'
        + '<td style="padding:7px;border:1px solid #D8DEE6;text-align:right;">' + (pr ? orderMoneyText(o, pr * q) : '-') + '</td></tr>';
}

function fmtMoney(v) {
    if (v == null || v === '') return '0';
    var n = Number(v);
    return (Math.round(n)).toLocaleString('en-US');
}

// 國際配送訂單 → 美金顯示（固定匯率 7.8）；本地訂單 → 港幣（與結帳所見即所付一致）
function orderMoneyText(o, v) {
    if (v == null || v === '') return '-';
    var n = Number(v) || 0;
    if (/^(國際|International)/i.test(o.deliveryArea || '')) {
        return 'US$' + (Math.round(n / 7.8 * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return 'HK$' + fmtMoney(n);
}

// ============================================
// 郵件版式：直接展示 PDF 訂單頁面（table 排版，支援 Gmail/Outlook 等電郵客戶端）
// 用法同 buildPdfHtml 一樣：傳入訂單資料物件 o
// ============================================
function buildOrderEmailHtml(o) {
    var shop = Object.assign({}, SHOP_INFO, o.shop || {});
    var T = uiTexts(o);
    var ABS_LOGO = 'https://www.royalspl.shop/assets/royalspl-logo.jpg';
    // —— 解析商品明細 ——
    var rows = '';
    var items = o.items;
    if (typeof items === 'string') { try { items = JSON.parse(items); } catch (e) { items = null; } }
    var names = null, images = null;
    if (o.productNames) names = Array.isArray(o.productNames) ? o.productNames : String(o.productNames).split('|');
    if (o.productImages) images = Array.isArray(o.productImages) ? o.productImages : String(o.productImages).split('|');
    var list = [];
    if (items && items.length) {
        for (var i = 0; i < items.length; i++) {
            var it = items[i] || {};
            list.push({
                name: pickItemName(o, it, names, i),
                img: it.image || it.image_url || (images && images[i]) || '',
                q: it.quantity || 1,
                pr: (it.price != null && it.price !== '') ? parseFloat(it.price) : 0
            });
        }
    } else if (names) {
        for (var j = 0; j < names.length; j++) { if (!names[j]) continue; list.push({ name: names[j], img: (images && images[j]) || '', q: 1, pr: 0 }); }
    }
    if (list.length) {
        for (var k = 0; k < list.length; k++) {
            var r = list[k];
            var imgCell = r.img
                ? '<img src="' + r.img + '" width="44" height="44" style="width:44px;height:44px;object-fit:cover;border-radius:4px;display:block;border:1px solid #eee;" alt=""/>'
                : '<div style="width:44px;height:44px;background:#EEF1F5;border-radius:4px;text-align:center;line-height:44px;font-size:18px;">🌸</div>';
            rows += '<tr>'
                + '<td style="padding:7px;border:1px solid #D8DEE6;text-align:center;vertical-align:middle;">' + imgCell + '</td>'
                + '<td style="padding:7px;border:1px solid #D8DEE6;vertical-align:middle;">' + r.name + '</td>'
                + '<td style="padding:7px;border:1px solid #D8DEE6;text-align:center;vertical-align:middle;">' + r.q + '</td>'
                + '<td style="padding:7px;border:1px solid #D8DEE6;text-align:right;vertical-align:middle;">' + (r.pr ? orderMoneyText(o, r.pr) : '-') + '</td>'
                + '<td style="padding:7px;border:1px solid #D8DEE6;text-align:right;vertical-align:middle;">' + (r.pr ? orderMoneyText(o, r.pr * r.q) : '-') + '</td>'
                + '</tr>';
        }
    } else {
        rows = '<tr><td style="padding:10px;border:1px solid #D8DEE6;text-align:center;color:#888;" colspan="5">' + T.emptyItem + '</td></tr>';
    }
    // —— 店舖聯絡 ——
    var contactParts = [];
    if (shop.email) contactParts.push(shop.email);
    if (shop.whatsapp) contactParts.push('WhatsApp ' + shop.whatsapp);
    if (shop.phone) contactParts.push(shop.phone);
    var contactLine = contactParts.join(' | ');
    var logoUrl = (shop.logo && shop.logo.indexOf('http') === 0) ? shop.logo : ABS_LOGO;
    // —— 訂購人 / 收貨人 ——
    var LB = tplLang(o) === 'en' ? ' (' : '（';
    var RB = tplLang(o) === 'en' ? ')' : '）';
    var customer = (o.customerName || '') + (o.customerPhone ? LB + o.customerPhone + RB : '') + (o.customerEmail ? ' · ' + o.customerEmail : '');
    if (!o.customerName && o.recipientName) customer = (o.recipientName || '') + (o.recipientPhone ? LB + o.recipientPhone + RB : '');
    var recipient = (o.recipientName || '') + (o.recipientPhone ? LB + o.recipientPhone + RB : '');
    var delivery = (o.deliveryDate || '-') + (o.deliveryTime ? LB + mapTimeSlot(o, o.deliveryTime) + RB : '');
    var e = function (s) { return (s == null || s === '') ? '-' : s; };
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F3EE;"><tr><td style="padding:18px 8px;">'
        + '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;margin:0 auto;background:#fff;border:1px solid #E4E3DD;border-radius:10px;font-family:Arial,Helvetica,\'Noto Sans TC\',\'Microsoft JhengHei\',sans-serif;color:#1A1B1C;">'
        // 店舖抬頭
        + '<tr><td style="background:#1E3A5F;padding:20px 24px;text-align:center;">'
        + '<img src="' + logoUrl + '" width="104" height="104" style="width:104px;height:104px;object-fit:contain;background:#fff;border-radius:10px;padding:6px;margin-bottom:10px;display:block;margin-left:auto;margin-right:auto;" alt="' + shop.name + '"/>'
        + '<div style="font-size:24px;font-weight:bold;letter-spacing:3px;color:#fff;">' + shop.name + '</div>'
        + '</td></tr>'
        + '<tr><td style="padding:22px 28px;">'
        + '<div style="text-align:center;font-size:15px;color:#1E3A5F;font-weight:bold;letter-spacing:4px;margin:2px 0 14px;">' + (o.title || T.defaultTitle) + '</div>'
        + (o.message ? '<p style="font-size:13px;color:#555;margin:0 0 14px;text-align:center;">' + o.message + '</p>' : '')
        // 訂單基本資料
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;margin-bottom:12px;">'
        + '<tr><td style="padding:3px 0;"><b>' + T.orderNo + '</b>' + e(o.orderCode) + '</td><td style="padding:3px 0;"><b>' + T.payStatus + '</b>' + e(mapStatusText(o, o.status)) + '</td></tr>'
        + '<tr><td style="padding:3px 0;"><b>' + T.deliveryDate + '</b>' + e(delivery) + '</td><td style="padding:3px 0;"><b>' + T.deliveryArea + '</b>' + e(o.deliveryArea) + '</td></tr>'
        + '</table>'
        // 訂購人 / 收貨人
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;background:#F4F6F9;border-radius:6px;margin-bottom:16px;">'
        + '<tr><td style="padding:8px 12px;border-bottom:1px solid #E4E3DD;"><b>' + T.buyer + '</b>' + e(customer) + '</td></tr>'
        + '<tr><td style="padding:8px 12px;border-bottom:1px solid #E4E3DD;"><b>' + T.recipient + '</b>' + e(recipient) + '</td></tr>'
        + '<tr><td style="padding:8px 12px;"><b>' + T.address + '</b>' + e(o.address) + '</td></tr>'
        + '</table>'
        // 商品明細
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse;">'
        + '<tr style="background:#1E3A5F;">'
        + '<th style="padding:8px;border:1px solid #1E3A5F;color:#fff;width:56px;">' + T.image + '</th>'
        + '<th style="padding:8px;border:1px solid #1E3A5F;color:#fff;">' + T.product + '</th>'
        + '<th style="padding:8px;border:1px solid #1E3A5F;color:#fff;width:52px;">' + T.qty + '</th>'
        + '<th style="padding:8px;border:1px solid #1E3A5F;color:#fff;width:80px;">' + T.unitPrice + '</th>'
        + '<th style="padding:8px;border:1px solid #1E3A5F;color:#fff;width:80px;">' + T.subtotal + '</th>'
        + '</tr>'
        + rows
        + '</table>'
        // 金額 / 退款資料
        + (o.refundAmount != null
            ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;font-size:13px;border-collapse:collapse;">'
                + '<tr><td colspan="2" style="background:#FBE9E7;padding:9px 12px;border:1px solid #E8B4B4;font-weight:bold;color:#c0392b;font-size:15px;">' + T.refundTitle + '</td></tr>'
                + '<tr><td style="padding:8px 12px;border:1px solid #E8B4B4;background:#FAFAFA;width:110px;"><b>' + T.orderNo + '</b></td><td style="padding:8px 12px;border:1px solid #E8B4B4;">' + e(o.orderCode) + '</td></tr>'
                + '<tr><td style="padding:8px 12px;border:1px solid #E8B4B4;background:#FAFAFA;"><b>' + T.refundAmount + '</b></td><td style="padding:8px 12px;border:1px solid #E8B4B4;font-weight:700;color:#c0392b;font-size:17px;">' + orderMoneyText(o, o.refundAmount) + '</td></tr>'
                + '<tr><td style="padding:8px 12px;border:1px solid #E8B4B4;background:#FAFAFA;"><b>' + T.refundMethod + '</b></td><td style="padding:8px 12px;border:1px solid #E8B4B4;">' + e(o.refundMethod) + '</td></tr>'
                + (o.refundNote ? '<tr><td style="padding:8px 12px;border:1px solid #E8B4B4;background:#FAFAFA;"><b>' + T.refundNote + '</b></td><td style="padding:8px 12px;border:1px solid #E8B4B4;">' + o.refundNote + '</td></tr>' : '')
                + '<tr><td colspan="2" style="padding:8px 12px;border:1px solid #E8B4B4;color:#666;font-size:12px;">' + (o.refundMessage || T.defaultRefundMessage) + '</td></tr>'
            + '</table>'
            : '<table role="presentation" width="58%" cellpadding="0" cellspacing="0" align="right" style="font-size:13px;margin-top:14px;">'
                + '<tr><td style="padding:4px 0;">' + T.subtotal + '</td><td style="padding:4px 0;text-align:right;">' + orderMoneyText(o, o.subtotal) + '</td></tr>'
                + '<tr><td style="padding:4px 0;">' + T.deliveryFee + '</td><td style="padding:4px 0;text-align:right;">' + orderMoneyText(o, o.deliveryFee) + '</td></tr>'
                + '<tr style="font-size:17px;font-weight:bold;"><td style="padding:6px 0;border-top:1px solid #ccc;">' + T.total + '</td><td style="padding:6px 0;border-top:1px solid #ccc;text-align:right;">' + orderMoneyText(o, o.total) + '</td></tr>'
            + '</table>')
        + (o.cardMessage ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;"><tr><td style="background:#FFF8E1;padding:10px 14px;border-left:4px solid #FFC107;font-size:13px;"><b>' + T.card + '</b>' + o.cardMessage + '</td></tr></table>' : '')
        + (o.remarks ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;"><tr><td style="background:#F0F4F8;padding:10px 14px;border-left:4px solid #8BC8EA;font-size:13px;"><b>' + T.remarks + '</b>' + o.remarks + '</td></tr></table>' : '')
        + '<p style="text-align:center;margin-top:22px;font-size:11px;color:#888;">' + T.thanks + shop.name + '</p>'
        + '</td></tr>'
        + '<tr><td style="background:#F7F5F1;padding:12px 24px;font-size:11px;color:#888;text-align:center;">' + T.autoMailPrefix + shop.name + T.autoMailSuffix + '</td></tr>'
        + '</table>'
        + '</td></tr></table>';
}
