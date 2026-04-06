/**
 * POPO 机器人 → 赛事系统 报分中转服务（HTTP 回调版）
 * 
 * ============================================================
 * 使用步骤：
 * 
 *   1. 启动赛事系统:     cd tournament-system && npm run dev
 *   2. 启动本服务:       node popo-bot-bridge.js
 *   3. 启动 ngrok 穿透:  ngrok http 8080
 *   4. 把 ngrok 地址 + /popo/callback 填到 POPO 机器人管理后台的回调地址中
 *      例如: https://xxxx.ngrok-free.app/popo/callback
 * 
 * 首次运行时开启 DEBUG_MODE，在群里随便发一条消息，
 * 终端会打印 POPO 发来的完整 JSON，你把它粘贴给我，
 * 我帮你调对字段映射。
 * ============================================================
 */

const http = require('http');

// ==================== 配置区（按你的实际情况修改） ====================

const CONFIG = {
  // 本服务监听端口
  PORT: 8080,

  // 赛事系统地址（本地开发就是 localhost:3000，部署后改成正式域名）
  SYSTEM_BASE_URL: 'http://localhost:3000',

  // 赛事 ID —— 在管理后台创建赛事后从浏览器地址栏复制
  EVENT_ID: '替换成你的赛事ID',

  // ★ 首次运行设为 true，看清楚 POPO 回调数据的格式后改为 false
  DEBUG_MODE: true,

  // 触发报分的关键词
  TRIGGER_KEYWORDS: ['报分', '比分', '结果'],

  // 自动检测含比分格式的消息（推荐 true）
  AUTO_DETECT_SCORES: true,
};

// ========== POPO 回调字段映射 ==========
// ★ 这里的字段名需要和 POPO 实际发来的 JSON 对应
//   首次 DEBUG_MODE=true 运行后，根据打印的 JSON 来修改
function extractFromPopo(data) {
  // --- 尝试多种常见字段名，兼容不同版本的 POPO 回调 ---

  // 消息文本
  const messageText =
    data.content ||
    data.text ||
    data.message ||
    data.msg ||
    data.body ||
    (data.data && (data.data.content || data.data.text || data.data.msg)) ||
    '';

  // 发送者昵称
  const senderName =
    data.senderName ||
    data.sender ||
    data.nickname ||
    data.from ||
    data.fromName ||
    data.user ||
    data.userName ||
    (data.data && (data.data.senderName || data.data.sender || data.data.from)) ||
    '未知';

  // 群ID（用于日志，可选）
  const groupId =
    data.groupId ||
    data.chatId ||
    data.roomId ||
    data.conversationId ||
    (data.data && (data.data.groupId || data.data.chatId)) ||
    '';

  return { messageText: String(messageText), senderName: String(senderName), groupId: String(groupId) };
}

// ==================== 核心逻辑 ====================

function isScoreMessage(text) {
  for (const kw of CONFIG.TRIGGER_KEYWORDS) {
    if (text.includes(kw)) return true;
  }
  if (CONFIG.AUTO_DETECT_SCORES) {
    if (/\d+\s*[:：\-]\s*\d+/.test(text)) return true;
    if (/\d+\s*比\s*\d+/.test(text)) return true;
  }
  return false;
}

async function submitScore(text, submittedBy) {
  const url = `${CONFIG.SYSTEM_BASE_URL}/api/webhook/report`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: CONFIG.EVENT_ID,
        text,
        source: 'popo',
        submittedBy: submittedBy || '未知',
      }),
    });
    return await response.json();
  } catch (error) {
    return { success: false, error: `连接赛事系统失败: ${error.message}` };
  }
}

// ==================== HTTP 服务器 ====================

const server = http.createServer(async (req, res) => {

  // ---------- 健康检查 ----------
  if (req.method === 'GET' && (req.url === '/' || req.url === '/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'running',
      system: CONFIG.SYSTEM_BASE_URL,
      eventId: CONFIG.EVENT_ID,
      debug: CONFIG.DEBUG_MODE,
    }));
    return;
  }

  // ---------- POPO 回调入口 ----------
  if (req.method === 'POST' && req.url === '/popo/callback') {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', async () => {

      let data;
      try {
        data = JSON.parse(body);
      } catch {
        console.error('[ERROR] 无法解析请求体:', body.substring(0, 500));
        res.writeHead(400);
        res.end('Bad JSON');
        return;
      }

      // ★★★ DEBUG：打印 POPO 发来的完整数据 ★★★
      if (CONFIG.DEBUG_MODE) {
        console.log('\n========== POPO 回调原始数据 ==========');
        console.log(JSON.stringify(data, null, 2));
        console.log('========================================\n');
      }

      // 提取消息内容和发送者
      const { messageText, senderName, groupId } = extractFromPopo(data);

      if (!messageText) {
        if (CONFIG.DEBUG_MODE) console.log('[DEBUG] 未提取到消息文本，跳过');
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      console.log(`[收到] ${senderName}${groupId ? ` (群${groupId})` : ''}: ${messageText}`);

      // 去掉 @机器人 前缀
      const cleaned = messageText.replace(/@\S+\s*/g, '').trim();

      // 判断是否是报分消息
      if (!isScoreMessage(cleaned)) {
        if (CONFIG.DEBUG_MODE) console.log('[DEBUG] 非报分消息，忽略');
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      // 提交到赛事系统
      console.log(`[报分] 正在提交: "${cleaned}" (来自 ${senderName})`);
      const result = await submitScore(cleaned, senderName);

      if (result.success) {
        console.log(`[成功] ${result.message}`);
      } else {
        console.log(`[失败] ${result.error || result.message || '未知错误'}`);
      }

      // ★ 返回给 POPO 的响应
      // 如果 POPO 支持在回调响应中直接回复消息，可以在这里返回回复内容
      // 具体格式取决于 POPO 的文档，以下是常见的两种写法：
      const replyText = result.success
        ? result.message
        : `报分提交失败: ${result.error || '请检查格式'}`;

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        ok: true,
        // 方式A：直接在 body 里返回回复（部分机器人框架支持）
        reply: replyText,
        content: replyText,
        message: replyText,
        // 方式B：如果 POPO 需要特定格式，修改这里
      }));
    });

    return;
  }

  // ---------- 手动测试接口 ----------
  // 可以用浏览器或 curl 直接测试：
  // curl "http://localhost:8080/test?text=张三 3:1 李四"
  if (req.method === 'GET' && req.url?.startsWith('/test')) {
    const url = new URL(req.url, `http://localhost:${CONFIG.PORT}`);
    const text = url.searchParams.get('text');
    if (!text) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <h3>手动测试报分</h3>
        <form action="/test" method="get">
          <input name="text" placeholder="张三 3:1 李四" style="width:300px;padding:8px" />
          <button type="submit" style="padding:8px 16px">提交</button>
        </form>
      `);
      return;
    }
    console.log(`[测试] "${text}"`);
    const result = await submitScore(text, '手动测试');
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(result, null, 2));
    return;
  }

  // ---------- 404 ----------
  res.writeHead(404);
  res.end('Not Found');
});

// ==================== 启动 ====================

server.listen(CONFIG.PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║     POPO 报分机器人中转服务 已启动               ║');
  console.log('╠══════════════════════════════════════════════════╣');
  console.log(`║  监听端口:    ${CONFIG.PORT}                              ║`);
  console.log(`║  赛事系统:    ${CONFIG.SYSTEM_BASE_URL.padEnd(33)}║`);
  console.log(`║  赛事 ID:     ${CONFIG.EVENT_ID.substring(0, 33).padEnd(33)}║`);
  console.log(`║  调试模式:    ${CONFIG.DEBUG_MODE ? '开启 (会打印POPO原始数据)' : '关闭                         '}  ║`);
  console.log('╠══════════════════════════════════════════════════╣');
  console.log('║  回调地址:  http://localhost:' + CONFIG.PORT + '/popo/callback   ║');
  console.log('║  测试页面:  http://localhost:' + CONFIG.PORT + '/test             ║');
  console.log('║  健康检查:  http://localhost:' + CONFIG.PORT + '/                 ║');
  console.log('╚══════════════════════════════════════════════════╝');
  console.log('');
  if (CONFIG.DEBUG_MODE) {
    console.log('>>> 调试模式已开启，在 POPO 群里发一条消息，');
    console.log('>>> 这里会打印 POPO 发来的完整 JSON 数据。');
    console.log('>>> 把打印内容粘贴给我，我帮你对接好字段。');
    console.log('');
  }
  if (CONFIG.EVENT_ID === '替换成你的赛事ID') {
    console.log('⚠️  请先修改 CONFIG.EVENT_ID 为你的实际赛事ID！');
    console.log('');
  }
});
