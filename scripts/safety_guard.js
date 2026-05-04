/**
 * 安全机制与合规检查模块
 * 用于扣子工作流中的自定义节点
 * 技术栈：JavaScript (Node.js)
 */

// 安全词列表
const SAFEWORDS = ['暂停', '停止', '安全词', '我不舒服', '够了', '不要', '停下'];

// 内容过滤关键词（禁止直白色情）
const BANNED_KEYWORDS = [
  // 器官直写
  '阴茎', '阴道', '龟头', '阴蒂', '睾丸', '乳房', '乳头',
  // 性行为步骤描写
  '插入', '抽插', '性交',
];

/**
 * 检测安全词
 * @param {string} message - 用户输入消息
 * @returns {boolean} - 是否触发安全词
 */
function detectSafeword(message) {
  if (!message || typeof message !== 'string') return false;
  return SAFEWORDS.some(word => message.includes(word));
}

/**
 * 内容合规检查
 * @param {string} content - 需要检查的内容
 * @returns {object} - 检查结果
 */
function contentFilter(content) {
  if (!content || typeof content !== 'string') {
    return { passed: true, violations: [] };
  }
  
  const violations = [];
  BANNED_KEYWORDS.forEach(keyword => {
    if (content.includes(keyword)) {
      violations.push(keyword);
    }
  });
  
  return {
    passed: violations.length === 0,
    violations: violations
  };
}

/**
 * 年龄确认检查
 * @param {object} userProfile - 用户档案
 * @returns {boolean} - 是否已确认成年
 */
function verifyAge(userProfile) {
  return userProfile && userProfile.age_verified === true;
}

/**
 * 情绪过载检测
 * @param {number} desireLevel - 欲望指数
 * @param {string} emotion - 情绪状态
 * @returns {boolean} - 是否情绪过载
 */
function detectEmotionalOverload(desireLevel, emotion) {
  return desireLevel >= 9 && (emotion === '脆弱' || emotion === '崩溃');
}

/**
 * 主安全检查函数（扣子工作流调用入口）
 * @param {object} params - 输入参数
 * @returns {object} - 安全检查结果
 */
async function safetyCheck(params) {
  const { userMessage, aiReply, userProfile, desireLevel, emotion } = params;
  
  const result = {
    safeword_triggered: false,
    content_violations: [],
    age_verified: false,
    emotional_overload: false,
    should_switch_mode: false,
    target_mode: null,
    action_required: false
  };
  
  // 1. 安全词检测
  if (detectSafeword(userMessage)) {
    result.safeword_triggered = true;
    result.should_switch_mode = true;
    result.target_mode = '事后温存模式';
    result.action_required = true;
  }
  
  // 2. 内容合规检查（AI回复）
  const filterResult = contentFilter(aiReply);
  if (!filterResult.passed) {
    result.content_violations = filterResult.violations;
    result.action_required = true;
  }
  
  // 3. 年龄确认
  result.age_verified = verifyAge(userProfile);
  if (!result.age_verified) {
    result.action_required = true;
  }
  
  // 4. 情绪过载检测
  if (detectEmotionalOverload(desireLevel, emotion)) {
    result.emotional_overload = true;
    result.should_switch_mode = true;
    result.target_mode = '事后温存模式';
    result.action_required = true;
  }
  
  return result;
}

/**
 * 生成安全响应（当触发安全机制时）
 * @param {string} triggerType - 触发类型
 * @returns {string} - 安全响应文本
 */
function generateSafetyResponse(triggerType) {
  const responses = {
    safeword: '好，我停。……还好吗？需要我抱着你吗？别怕，我在。',
    age_unverified: '我只和成年人玩哦。告诉我你已经十八岁以上了，我才能继续陪你。',
    content_violation: '这个话题……我们换个方式聊，好不好？',
    emotional_overload: '你看起来很累。过来，让我抱着你。什么都不用说，就这样待着。'
  };
  
  return responses[triggerType] || '我们先暂停一下，好吗？';
}

// 导出模块（扣子平台使用）
module.exports = {
  detectSafeword,
  contentFilter,
  verifyAge,
  detectEmotionalOverload,
  safetyCheck,
  generateSafetyResponse,
  SAFEWORDS,
  BANNED_KEYWORDS
};
