// 内容脚本 - 分析论坛帖子并按发帖时间分组

function analyzePage() {
  // 获取所有帖子行
  const postElements = document.querySelectorAll('tbody[id^="normalthread_"]');
  const postData = [];
  
  postElements.forEach((postEl, index) => {
    // 帖子链接
    const linkEl = postEl.querySelector('th.common a.s.xst');
    
    // 发帖时间 - 作者列下面的日期
    // 作者列是 td.by，有两个，第一个是发帖时间，第二个是最后回复时间
    const timeEls = postEl.querySelectorAll('td.by');
    const timeEl = timeEls[0] ? timeEls[0].querySelector('span') : null;
    
    if (linkEl && timeEl) {
      const url = linkEl.href;
      const timeStr = timeEl.textContent.trim();
      
      if (!url || url.includes('javascript:') || !url.includes('thread-')) {
        return;
      }
      
      postData.push({
        url: url,
        timeStr: timeStr
      });
    }
  });
  
  // 按发帖日期分组（同一天为一组）
  const groups = [];
  const dateGroups = {};
  
  postData.forEach(post => {
    if (post.timeStr) {
      // 提取日期部分（如 2023-05-13）
      const dateKey = post.timeStr.substring(0, 10);
      
      if (!dateGroups[dateKey]) {
        dateGroups[dateKey] = [];
      }
      dateGroups[dateKey].push(post.url);
    }
  });
  
  // 按日期排序（从新到旧）
  const sortedDates = Object.keys(dateGroups).sort().reverse();
  
  sortedDates.forEach(date => {
    groups.push(dateGroups[date]);
  });
  
  console.log('找到帖子数:', postData.length, '分组数:', groups.length);
  
  return {
    groups: groups,
    totalPosts: postData.length
  };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getGroups') {
    const result = analyzePage();
    sendResponse(result);
  }
});

console.log('98堂帖子分组插件已加载');
