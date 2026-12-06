(() => {
  const events = [
    { date: '2026-12-13', time: '13:00–16:00', price: 0, title: 'The Forks 串珠工作坊', venue: 'Explore Indigenous · The Forks Market', description: '跟着 Métis 串珠艺人学习或继续手上的串珠作品。提供茶和 bannock，名额有限，需提前登记。', url: 'https://www.theforks.com/events/calendar-of-events/event/1313', provider: 'The Forks' },
    { date: '2026-12-13', time: '11:00–17:00', price: 0, title: 'WAG–Qaumajuq 免费开放日', venue: 'Winnipeg Art Gallery–Qaumajuq', description: '免费参观温尼伯美术馆与 Qaumajuq，看看因纽特艺术和当期展览。当天安排以馆方页面为准。', url: 'https://www.wag.ca/events/signature-events/canada-life-free-sundays/', provider: 'WAG–Qaumajuq' }
  ];
  const grid = document.querySelector('#event-grid');
  const query = document.querySelector('#activity-query');
  const from = document.querySelector('#date-from');
  const to = document.querySelector('#date-to');
  const free = document.querySelector('#free-only');
  const formatDate = value => new Date(`${value}T12:00:00`).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' });
  function render() {
    const q = query.value.trim().toLocaleLowerCase();
    const list = events.filter(event => {
      const matchesText = !q || `${event.title} ${event.venue} ${event.description} ${event.provider}`.toLocaleLowerCase().includes(q);
      const matchesFrom = !from.value || event.date >= from.value;
      const matchesTo = !to.value || event.date <= to.value;
      return matchesText && matchesFrom && matchesTo && (!free.checked || event.price === 0);
    });
    grid.innerHTML = list.length ? list.map(e => `<article class="event-card"><div class="event-date">${formatDate(e.date)} · ${e.time} · 免费</div><h2>${e.title}</h2><div class="event-venue">${e.venue}</div><p>${e.description}</p><a href="${e.url}" target="_blank" rel="noreferrer">查看主办方详情 · ${e.provider} ↗</a></article>`).join('') : '<div class="no-results">没有符合当前条件的活动示例。</div>';
  }
  [query, from, to, free].forEach(control => control.addEventListener('input', render));
  document.querySelector('#clear-filters').addEventListener('click', () => { query.value = ''; from.value = ''; to.value = ''; free.checked = false; render(); });
  render();
})();
