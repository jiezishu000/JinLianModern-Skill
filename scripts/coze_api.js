/**
 * 扣子(Coze)开放平台API封装
 * 技术栈：JavaScript (Node.js)
 * 核心接口：对话消息、用户记忆、工作流执行、Skill发布、数据统计
 */

const axios = require('axios');

// 扣子API基础配置
const COZE_CONFIG = {
  baseURL: 'https://api.coze.cn/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
};

/**
 * 创建API客户端
 * @param {string} apiKey - 扣子平台API密钥
 * @returns {object} - axios实例
 */
function createClient(apiKey) {
  return axios.create({
    ...COZE_CONFIG,
    headers: {
      ...COZE_CONFIG.headers,
      'Authorization': `Bearer ${apiKey}`
    }
  });
}

/**
 * 1. 对话消息API - 接收用户消息，返回AI回复
 * POST /v1/chat/completions
 * @param {object} client - API客户端
 * @param {object} params - 请求参数
 */
async function chatCompletions(client, params) {
  const {
    bot_id,
    user_id,
    message,
    conversation_id,
    stream = false
  } = params;
  
  try {
    const response = await client.post('/chat/completions', {
      bot_id,
      user_id,
      messages: [
        { role: 'user', content: message }
      ],
      conversation_id,
      stream
    });
    
    return {
      success: true,
      data: response.data,
      reply: response.data.choices?.[0]?.message?.content
    };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || error.message
    };
  }
}

/**
 * 2. 用户记忆API - 读写驯化档案
 * GET/POST /v1/users/{user_id}/memories
 * @param {object} client - API客户端
 * @param {string} userId - 用户ID
 * @param {object} memoryData - 记忆数据（写入时传入）
 */
async function userMemory(client, userId, memoryData = null) {
  try {
    if (memoryData) {
      // 写入记忆
      const response = await client.post(`/users/${userId}/memories`, {
        memories: memoryData
      });
      return {
        success: true,
        data: response.data,
        action: 'write'
      };
    } else {
      // 读取记忆
      const response = await client.get(`/users/${userId}/memories`);
      return {
        success: true,
        data: response.data,
        action: 'read'
      };
    }
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || error.message
    };
  }
}

/**
 * 3. 工作流执行API - 触发6节点工作流
 * POST /v1/workflows/{workflow_id}/run
 * @param {object} client - API客户端
 * @param {object} params - 请求参数
 */
async function runWorkflow(client, params) {
  const {
    workflow_id,
    user_id,
    input_data
  } = params;
  
  try {
    const response = await client.post(`/workflows/${workflow_id}/run`, {
      user_id,
      input: input_data
    });
    
    return {
      success: true,
      data: response.data,
      execution_id: response.data.execution_id,
      output: response.data.output
    };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || error.message
    };
  }
}

/**
 * 4. Skill发布API - 提交Skill到扣子商店
 * POST /v1/skills/publish
 * @param {object} client - API客户端
 * @param {object} skillData - Skill信息
 */
async function publishSkill(client, skillData) {
  const {
    name,
    description,
    category,
    icon_url,
    system_prompt,
    workflow_config,
    preset_questions
  } = skillData;
  
  try {
    const response = await client.post('/skills/publish', {
      name,
      description,
      category,
      icon_url,
      system_prompt,
      workflow_config,
      preset_questions
    });
    
    return {
      success: true,
      data: response.data,
      skill_id: response.data.skill_id,
      status: response.data.status
    };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || error.message
    };
  }
}

/**
 * 5. 数据统计API - 查看Skill运营数据
 * GET /v1/skills/{skill_id}/stats
 * @param {object} client - API客户端
 * @param {string} skillId - Skill ID
 * @param {object} query - 查询参数
 */
async function getSkillStats(client, skillId, query = {}) {
  const { start_date, end_date, metrics } = query;
  
  try {
    const response = await client.get(`/skills/${skillId}/stats`, {
      params: {
        start_date,
        end_date,
        metrics: metrics?.join(',')
      }
    });
    
    return {
      success: true,
      data: response.data,
      downloads: response.data.downloads,
      active_users: response.data.active_users,
      revenue: response.data.revenue
    };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || error.message
    };
  }
}

/**
 * 完整对话流程封装（金莲MODERN专用）
 * 整合安全检测、工作流执行、记忆读写
 * @param {object} client - API客户端
 * @param {object} params - 对话参数
 */
async function jinlianChatFlow(client, params) {
  const {
    user_id,
    message,
    workflow_id,
    bot_id
  } = params;
  
  // 1. 读取用户记忆
  const memoryResult = await userMemory(client, user_id);
  const userMemory = memoryResult.success ? memoryResult.data : {};
  
  // 2. 执行工作流
  const workflowResult = await runWorkflow(client, {
    workflow_id,
    user_id,
    input_data: {
      message,
      user_memory: userMemory,
      timestamp: new Date().toISOString()
    }
  });
  
  if (!workflowResult.success) {
    return {
      success: false,
      error: workflowResult.error,
      reply: '……我卡住了。等我一下，让我重新组织语言。'
    };
  }
  
  // 3. 获取AI回复
  const chatResult = await chatCompletions(client, {
    bot_id,
    user_id,
    message,
    conversation_id: workflowResult.data.conversation_id
  });
  
  if (!chatResult.success) {
    return {
      success: false,
      error: chatResult.error,
      reply: '……我卡住了。等我一下，让我重新组织语言。'
    };
  }
  
  // 4. 更新用户记忆
  const updatedMemory = {
    ...userMemory,
    last_interaction: new Date().toISOString(),
    total_interactions: (userMemory.total_interactions || 0) + 1
  };
  await userMemory(client, user_id, updatedMemory);
  
  return {
    success: true,
    reply: chatResult.reply,
    emotion_analysis: workflowResult.output?.emotion_analysis,
    used_mode: workflowResult.output?.target_mode
  };
}

// 导出模块
module.exports = {
  createClient,
  chatCompletions,
  userMemory,
  runWorkflow,
  publishSkill,
  getSkillStats,
  jinlianChatFlow
};
