let currentGroupIndex = 0;
let groups = [];
let lastPageUrl = '';

// 从存储中读取进度
async function loadProgress() {
  const result = await chrome.storage.local.get(['groupIndex', 'pageUrl']);
  if (result.groupIndex !== undefined) {
    currentGroupIndex = result.groupIndex;
  }
  lastPageUrl = result.pageUrl || '';
}

// 保存进度到存储
async function saveProgress() {
  await chrome.storage.local.set({
    groupIndex: currentGroupIndex,
    pageUrl: lastPageUrl
  });
}

// 提取页码（从URL中提取最后的数字）
function getPageNumber(url) {
  const match = url.match(/forum-\d+-(\d+)\.html/);
  return match ? parseInt(match[1]) : null;
}

// 提取板块ID
function getForumId(url) {
  const match = url.match(/forum-(\d+)-/);
  return match ? match[1] : null;
}

// 页面加载时自动分析
document.addEventListener('DOMContentLoaded', async () => {
  await loadProgress();
  await analyzePage();
});

async function analyzePage() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const currentUrl = tab.url;
    
    if (!tab.url.includes('forum-') || !tab.url.includes('dmn12.vip') && !tab.url.includes('sehuatang.net')) {
      updateStatus('请在论坛帖子列表页使用此插件');
      return;
    }
    
    // 获取当前板块ID和页码
    const currentForumId = getForumId(currentUrl);
    const currentPage = getPageNumber(currentUrl);
    
    // 获取上次分析的板块ID和页码
    const lastForumId = getForumId(lastPageUrl);
    const lastPage = getPageNumber(lastPageUrl);
    
    // 翻页重置：板块相同但页码不同，就重置进度
    if (lastPageUrl && currentForumId === lastForumId && currentPage !== lastPage) {
      currentGroupIndex = 0;
      console.log('翻页了，重置进度');
    }
    // 不同板块也重置
    else if (lastPageUrl && currentForumId !== lastForumId) {
      currentGroupIndex = 0;
    }
    
    const result = await chrome.tabs.sendMessage(tab.id, { action: 'getGroups' });
    
    if (!result || !result.groups || result.groups.length === 0) {
      updateStatus('未找到帖子，请刷新页面重试');
      return;
    }
    
    groups = result.groups;
    lastPageUrl = currentUrl;
    
    // 如果当前分组索引超出范围，重置
    if (currentGroupIndex >= groups.length) {
      currentGroupIndex = groups.length;
    }
    
    await saveProgress();
    updateUI();
    updateStatus(`已找到 ${groups.length} 个分组，共 ${result.totalPosts} 个帖子`);
  } catch (error) {
    updateStatus('请刷新页面后重试');
    console.error(error);
  }
}

function updateUI() {
  document.getElementById('groupCount').textContent = groups.length;
  
  const displayIndex = Math.min(currentGroupIndex + 1, groups.length);
  document.getElementById('currentGroup').textContent = displayIndex + ' / ' + groups.length;
  
  const totalPosts = groups.reduce((sum, g) => sum + g.length, 0);
  document.getElementById('totalPosts').textContent = totalPosts;
  
  // 更新分组列表
  const groupList = document.getElementById('groupList');
  groupList.innerHTML = '';
  
  groups.forEach((group, index) => {
    const div = document.createElement('div');
    div.className = 'group-item';
    if (index < currentGroupIndex) {
      div.className += ' opened';
      div.textContent = `分组 ${index + 1}: ${group.length} 个帖子 [已打开]`;
    } else if (index === currentGroupIndex) {
      div.className += ' current';
      div.textContent = `分组 ${index + 1}: ${group.length} 个帖子 [待打开]`;
    } else {
      div.textContent = `分组 ${index + 1}: ${group.length} 个帖子`;
    }
    groupList.appendChild(div);
  });
  
  // 更新按钮状态
  const openBtn = document.getElementById('openBtn');
  if (currentGroupIndex >= groups.length) {
    openBtn.disabled = true;
    openBtn.textContent = '✓ 当前页面所有帖子已打开完毕';
  } else {
    openBtn.disabled = false;
    openBtn.textContent = `▶ 打开分组 ${currentGroupIndex + 1} 的帖子 (${groups[currentGroupIndex].length}个)`;
  }
}

function updateStatus(msg) {
  document.getElementById('status').textContent = msg;
}

// 打开当前分组
document.getElementById('openBtn').addEventListener('click', async () => {
  if (currentGroupIndex >= groups.length) return;
  
  const currentGroup = groups[currentGroupIndex];
  
  updateStatus(`正在打开分组 ${currentGroupIndex + 1}...`);
  
  // 批量打开帖子
  for (const postUrl of currentGroup) {
    chrome.tabs.create({ url: postUrl, active: false });
  }
  
  currentGroupIndex++;
  await saveProgress();
  updateUI();
  updateStatus(`分组 ${currentGroupIndex} 帖子已打开 (${currentGroup.length}个)`);
});

// 重置按钮
document.getElementById('resetBtn').addEventListener('click', async () => {
  currentGroupIndex = 0;
  await saveProgress();
  await analyzePage();
});
