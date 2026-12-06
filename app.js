(() => {
  const STORE_KEY = 'umcssa-spring-gala-workspace-v1';
  const PHASES = [
    { id: 'plan', name: '前期筹备', desc: '锁定日期与场地，明确各组的交付事项。', icon: '◷' },
    { id: 'ready', name: '活动前确认', desc: '定稿节目、票务、摊位、物资和人员安排。', icon: '✓' },
    { id: 'live', name: '活动当日', desc: '按时间线搭建、彩排、接待观众和执行晚会。', icon: '✦' },
    { id: 'wrap', name: '活动收尾', desc: '清场归还设备，完成结算、感谢和复盘。', icon: '↗' }
  ];
  const GROUPS = ['总控组', '场地技术组', '节目组', '宣传票务组', '前场志愿者组', '外联庙会组', '物资财务组'];
  const STATUS = { todo: '待办', doing: '进行中', done: '已完成' };
  const SEED_TASKS = [
    ['确认活动日期和场地预订', 'plan', '总控组', 'high'],
    ['统一主题与晚会流程', 'plan', '总控组', 'high'],
    ['确认功能分区与入场动线', 'plan', '场地技术组', 'high'],
    ['核对库存与采购需求', 'plan', '物资财务组', 'normal'],
    ['锁定节目顺序和联排安排', 'ready', '节目组', 'high'],
    ['定稿主持串词和中控提示', 'ready', '节目组', 'normal'],
    ['确认宣传物料和票务分区', 'ready', '宣传票务组', 'normal'],
    ['完成志愿者分岗与培训', 'ready', '前场志愿者组', 'high'],
    ['确认赞助商权益与摊位需求', 'ready', '外联庙会组', 'normal'],
    ['确认庙会游戏和兑奖规则', 'ready', '外联庙会组', 'normal'],
    ['完成舞台搭建与技术联检', 'live', '场地技术组', 'normal'],
    ['组织全流程联排与开场检查', 'live', '节目组', 'normal'],
    ['检票、引导观众和开放庙会', 'live', '前场志愿者组', 'normal'],
    ['执行节目、互动与抽奖', 'live', '总控组', 'normal'],
    ['撤场清点并归还设备', 'wrap', '场地技术组', 'normal'],
    ['核对费用、对接致谢并复盘', 'wrap', '物资财务组', 'normal']
  ].map((row, i) => ({ id: `seed-${i + 1}`, title: row[0], phase: row[1], group: row[2], assignee: '', due: '', status: 'todo', priority: row[3] }));
  const timeline = [
    ['10:00–12:00', '搭建与布置', '搭舞台、布置庙会摊位和签到兑奖台，检查音响、灯光及投屏。', '场地技术组'],
    ['12:00–13:00', '工作人员轮休', '安排轮班，留人值守并处理物资与场地问题。', '总控组'],
    ['13:00–16:00', '走台彩排与岗前培训', '联调节目与技术，确认展台就位。志愿者核对岗位、游戏规则及兑奖流程。', '节目组、前场志愿者组'],
    ['16:00–16:30', '开门前检查', '检票、引导、礼品发放、庙会展台和中控人员各就各位。', '总控组'],
    ['16:30–18:00', '观众入场与庙会开放', '检票、发放伴手礼、引导观众到座位或庙会区，并播放暖场内容。', '前场志愿者组、外联庙会组'],
    ['18:00–21:00', '正式晚会', '按最终节目单执行主持开场、表演、互动、赞助鸣谢和抽奖。', '总控组、节目组'],
    ['21:00 起', '闭幕与撤场', '引导观众退场，清点设备和奖品，保洁并交还场地。', '场地技术组、前场志愿者组']
  ];
  const phaseName = id => PHASES.find(p => p.id === id)?.name || '未分阶段';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const localISODate = date => {
    const d = date || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const prettyDate = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }) : '无截止日期';
  const defaultState = () => ({ tasks: structuredClone(SEED_TASKS), intakes: [], meetings: [], dismissedWelcome: false });
  let state;
  try {
    const saved = localStorage.getItem(STORE_KEY);
    state = saved ? { ...defaultState(), ...JSON.parse(saved) } : defaultState();
    if (!Array.isArray(state.tasks)) state.tasks = structuredClone(SEED_TASKS);
    if (!Array.isArray(state.intakes)) state.intakes = [];
    if (!Array.isArray(state.meetings)) state.meetings = [];
  } catch { state = defaultState(); }
  const root = document.querySelector('#view-root');
  const firstRun = document.querySelector('#first-run');
  const saveState = document.querySelector('#save-state');
  const titleEl = document.querySelector('#current-section');
  let boardFilters = { phase: 'all', group: 'all', person: 'all' };
  let meetingDraft = [];
  let pendingIntake = null;
  let toastTimer;
  let lastHash = '';

  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      saveState.innerHTML = '<i></i>已保存到此设备';
      window.setTimeout(() => { saveState.innerHTML = '<i></i>更改后自动保存'; }, 1800);
    } catch { toast('浏览器存储空间不足，建议导出备份。'); }
  }
  function toast(message) {
    document.querySelector('.toast')?.remove();
    const node = document.createElement('div'); node.className = 'toast'; node.setAttribute('role', 'status'); node.textContent = message;
    document.body.append(node); clearTimeout(toastTimer); toastTimer = setTimeout(() => node.remove(), 2600);
  }
  function updateWelcome() {
    firstRun.hidden = !!(state.dismissedWelcome || localStorage.getItem(STORE_KEY));
  }
  function statCard(label, value, note, icon) {
    return `<article class="stat-card"><div class="stat-head"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${note}</div></article>`;
  }
  function taskById(id) { return state.tasks.find(t => t.id === id); }
  function renderOverview() {
    const done = state.tasks.filter(t => t.status === 'done').length;
    const doing = state.tasks.filter(t => t.status === 'doing').length;
    const todo = state.tasks.filter(t => t.status === 'todo').length;
    const high = state.tasks.filter(t => t.priority === 'high' && t.status !== 'done').slice(0, 4);
    return `<section class="page-heading"><div><span class="eyebrow">活动筹备</span><h1>筹备总览</h1><p>查看学生会冬季活动的筹备进度和各组分工。</p></div><a class="text-link" href="#tasks">查看全部任务 →</a></section>
      <section class="gala-hero" aria-labelledby="gala-title"><div class="hero-top"><div><div class="hero-kicker">UMCSSA 冬季活动</div><h2 id="gala-title">2027 羊年春晚</h2><p>策划与执行工作台</p><div class="hero-links"><a href="#tasks">打开待办看板 ↗</a><a href="#schedule">查看活动流程 ↗</a></div></div></div><div class="hero-facts"><div class="hero-fact"><span>活动日期</span><strong>待学生会确认</strong></div><div class="hero-fact"><span>拟用场地</span><strong>曼大 University Centre 二楼 · MPR + MMH</strong></div><div class="hero-fact"><span>草案时间</span><strong>16:30 入场 · 18:00 开演</strong></div></div></section>
      <section class="stats-grid" aria-label="筹备任务统计">${statCard('筹备任务', state.tasks.length, '所有筹备阶段', '▤')}${statCard('待办事项', todo, '等待开始', '○')}${statCard('进行中', doing, '正在处理', '◷')}${statCard('已完成', done, '已确认完成', '✓')}</section>
      <section><div class="section-head"><div><h2>筹备阶段</h2><p>选择一个阶段，查看对应待办。</p></div></div><div class="phase-grid">${PHASES.map((p, i) => { const list = state.tasks.filter(t => t.phase === p.id); const complete = list.filter(t => t.status === 'done').length; const pct = list.length ? Math.round(complete / list.length * 100) : 0; return `<a class="phase-card" href="#tasks?phase=${p.id}"><div class="phase-card-head"><span class="phase-number">PHASE 0${i + 1}</span><span class="phase-icon">${p.icon}</span></div><h3>${p.name}</h3><p>${p.desc}</p><div class="progress-row"><span>${complete}/${list.length} 已完成</span><span>${pct}%</span></div><div class="progress-track"><span style="width:${pct}%"></span></div></a>`; }).join('')}</div></section>
      <div class="overview-bottom"><section class="panel"><div class="panel-title"><div><h2>优先跟进</h2><p>高优先级的未完成任务</p></div><a class="text-link" href="#tasks">查看看板</a></div><div class="priority-list">${high.length ? high.map(t => `<a class="priority-item" href="#tasks"><span class="priority-bullet">!</span><span class="priority-copy"><strong>${esc(t.title)}</strong><small>${esc(t.group)} · ${phaseName(t.phase)}</small></span><span class="tag high">${STATUS[t.status]}</span></a>`).join('') : '<div class="empty-state">当前没有高优先级待办。</div>'}</div></section>
      <section class="panel"><div class="panel-title"><div><h2>活动执行重点</h2><p>草案信息，日期与安排待确认</p></div><span class="tag">执行概要</span></div><ul class="pending-list"><li><strong>活动日期与场地</strong><span>2027 年具体日期待确认；拟用曼大 University Centre 二楼 MPR + MMH。</span></li><li><strong>观众动线</strong><span>签到检票、观众座位、庙会摊位和兑奖点需统一规划。</span></li><li><strong>节目与抽奖</strong><span>主持、节目、互动、赞助鸣谢与抽奖顺序须纳入同一执行单。</span></li></ul></section></div>`;
  }
  function renderSchedule() {
    return `<section class="page-heading"><div><span class="eyebrow">执行计划</span><h1>活动流程</h1><p>从前期锁定场地，到活动当日和结束后的交接。</p></div><a class="button button-dark" href="#tasks">查看全部待办 ↗</a></section>
      <div class="schedule-grid"><section class="panel"><div class="panel-title"><div><h2>活动当日时间线</h2><p>参考策划稿的全天时间线；原页面以温尼伯时间为准。</p></div><span class="tag">草案</span></div><div class="timeline">${timeline.map(row => `<article class="timeline-row"><time class="timeline-time">${row[0]}</time><div class="timeline-content"><h3>${row[1]}</h3><p>${row[2]}</p><div class="timeline-groups">${row[3]}</div></div></article>`).join('')}</div></section>
      <aside class="panel"><div class="panel-title"><div><h2>待定安排</h2><p>确认后更新执行表</p></div></div><ul class="pending-list"><li><strong>日期与场地</strong><span>2027 年具体日期待确认。拟用场地为曼大 University Centre 二楼 · MPR + MMH。</span></li><li><strong>主题与节目顺序</strong><span>主题视觉、节目单、主持串词及联排时间需由总控组与节目组确认。</span></li><li><strong>票务与入场</strong><span>票务分区、签到方式、容量上限及志愿者点位尚待最终方案。</span></li><li><strong>抽奖与赞助鸣谢</strong><span>奖品清单、赞助商权益及抽奖环节安排需对齐。</span></li></ul><a class="text-link" href="#tasks">去待办看板跟进 →</a></aside></div>`;
  }
  function taskCard(t) {
    return `<article class="task-card"><div class="task-details"><span class="tag">${phaseName(t.phase)}</span>${t.priority === 'high' ? '<span class="tag high">高优先级</span>' : ''}</div><h3>${esc(t.title)}</h3><div class="task-meta">${esc(t.group)} · ${esc(t.assignee || '待分配')}<br>${t.due ? `截止 ${prettyDate(t.due)}` : '无截止日期'}</div><div class="task-actions"><select aria-label="${esc(t.title)}的状态" data-status-id="${esc(t.id)}"><option value="todo" ${t.status === 'todo' ? 'selected' : ''}>待办</option><option value="doing" ${t.status === 'doing' ? 'selected' : ''}>进行中</option><option value="done" ${t.status === 'done' ? 'selected' : ''}>已完成</option></select><button class="edit-task" type="button" data-edit-task="${esc(t.id)}">编辑</button></div></article>`;
  }
  function renderTasks() {
    const people = [...new Set(state.tasks.map(t => t.assignee).filter(Boolean))].sort();
    const selected = state.tasks.filter(t => (boardFilters.phase === 'all' || t.phase === boardFilters.phase) && (boardFilters.group === 'all' || t.group === boardFilters.group) && (boardFilters.person === 'all' || t.assignee === boardFilters.person));
    const columns = [['todo', '待办'], ['doing', '进行中'], ['done', '已完成']];
    return `<section class="page-heading"><div><span class="eyebrow">分工跟踪</span><h1>待办看板</h1><p>按阶段和小组跟踪任务，更新负责人、截止日期与状态。</p></div><button class="button button-dark" type="button" data-new-task>＋ 新增待办</button></section>
      <div class="toolbar"><label>筹备阶段<select id="filter-phase"><option value="all">全部阶段</option>${PHASES.map(p => `<option value="${p.id}" ${boardFilters.phase === p.id ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label><label>负责小组<select id="filter-group"><option value="all">全部小组</option>${GROUPS.map(g => `<option ${boardFilters.group === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label><label>负责人<select id="filter-person"><option value="all">全部负责人</option>${people.map(n => `<option ${boardFilters.person === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label><span class="task-count">显示 ${selected.length} 项任务</span></div>
      <div class="kanban">${columns.map(([status, label]) => { const items = selected.filter(t => t.status === status); return `<section class="kanban-column" aria-label="${label}"><div class="column-heading"><span>${label}</span><span class="column-count">${items.length}</span></div><div class="task-stack">${items.map(taskCard).join('') || '<div class="empty-state">这里还没有任务</div>'}</div></section>`; }).join('')}</div>`;
  }
  function classify(text) {
    const s = text.toLowerCase();
    let phase = 'plan', group = '总控组', reason = '涉及整体方案或时间安排';
    if (/节目|主持|串词|彩排|联排|演出/.test(s)) { phase = 'ready'; group = '节目组'; reason = '匹配节目、主持或排练关键词'; }
    else if (/票|海报|宣传|报名|售票/.test(s)) { phase = 'ready'; group = '宣传票务组'; reason = '匹配宣传或票务关键词'; }
    else if (/志愿者|检票|签到|观众|引导|接待/.test(s)) { phase = 'ready'; group = '前场志愿者组'; reason = '匹配观众接待或志愿者关键词'; }
    else if (/摊位|庙会|赞助|商家|游戏|兑奖/.test(s)) { phase = 'ready'; group = '外联庙会组'; reason = '匹配庙会、赞助或兑奖关键词'; }
    else if (/采购|预算|费用|报销|库存|物资|奖品/.test(s)) { phase = 'plan'; group = '物资财务组'; reason = '匹配物资或财务关键词'; }
    else if (/舞台|音响|灯光|场地|电源|投影|动线|搭建/.test(s)) { phase = 'plan'; group = '场地技术组'; reason = '匹配场地或技术关键词'; }
    return { phase, group, reason };
  }
  function renderIntake() {
    return `<section class="page-heading"><div><span class="eyebrow">收集与分派</span><h1>需求提交</h1><p>录入春晚筹备需求，查看本地规则分类建议后保存。</p></div></section>
      <div class="schedule-grid"><section class="form-card"><div class="panel-title"><div><h2>提交新表单</h2><p>建议结果由浏览器内关键词规则生成，不调用 AI 服务。</p></div></div><form id="intake-form-local" class="form-grid"><label>需求标题<input name="title" required maxlength="100" placeholder="例如：核对庙会摊位的电源需求"></label><label>提交人<input name="submitter" maxlength="50" placeholder="例如：场地技术组"></label><label>需求说明<textarea name="description" required placeholder="描述需要处理的事、背景和时间要求"></textarea></label><div class="hint">提交后会显示建议筹备阶段、负责小组与分类理由；你可以核对后保存为筹备记录。</div><button class="button button-dark" type="submit">生成分类建议</button></form><div id="intake-preview"></div></section>
      <section class="panel"><div class="panel-title"><div><h2>提交记录</h2><p>需求建议与保存状态</p></div><span class="tag">${state.intakes.length} 条</span></div><div class="records">${state.intakes.length ? [...state.intakes].reverse().map(r => `<article class="record-item"><strong>${esc(r.title)}</strong><p>${esc(r.description)}</p><small>${esc(r.submitter || '未填写提交人')} · ${phaseName(r.phase)} · ${esc(r.group)}</small></article>`).join('') : '<div class="empty-state">提交并确认分类后，记录会显示在这里。</div>'}</div></section></div>`;
  }
  function parseMinutes(text) {
    return text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map((line, i) => {
      const cleaned = line.replace(/^待办\s*[:：]\s*/, '');
      const parts = cleaned.split(/[｜|]/).map(x => x.trim());
      if (parts.length >= 2) {
        const hasDate = /^\d{4}-\d{2}-\d{2}$/.test(parts[parts.length - 1]);
        return { title: parts.slice(1, hasDate ? -1 : undefined).join('｜') || parts[0], assignee: parts[0], due: hasDate ? parts[parts.length - 1] : '', checked: true, index: i };
      }
      return { title: cleaned, assignee: '', due: '', checked: true, index: i };
    });
  }
  function renderMeetings() {
    return `<section class="page-heading"><div><span class="eyebrow">会议行动项</span><h1>筹备纪要</h1><p>从筹备会记录整理行动项，校对后批量加入待办看板。</p></div></section>
      <div class="schedule-grid"><section class="form-card"><div class="panel-title"><div><h2>输入会议纪要</h2><p>一行一项；格式：待办：负责人｜事项｜YYYY-MM-DD</p></div><button class="button button-quiet" type="button" id="minutes-example">填入示例</button></div><form id="minutes-form" class="form-grid"><label>会议名称<input name="meeting" required maxlength="80" placeholder="例如：春晚执行组筹备会"></label><label>筹备阶段<select name="phase">${PHASES.map((p, i) => `<option value="${p.id}" ${i === 1 ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label><label>会议纪要<textarea name="notes" required placeholder="待办：舞台导演｜确认走台顺序｜2027-01-10"></textarea></label><button class="button button-dark" type="submit">提取行动项</button></form><div id="minutes-preview"></div></section>
      <section class="panel"><div class="panel-title"><div><h2>历史纪要</h2><p>本设备保存的会议记录</p></div></div><div class="records">${state.meetings.length ? [...state.meetings].reverse().map(m => `<article class="record-item"><strong>${esc(m.name)}</strong><p>${esc(m.notes).replace(/\n/g, '<br>')}</p><small>${phaseName(m.phase)} · ${prettyDate(m.created.slice(0, 10))} · ${m.added} 项行动项</small></article>`).join('') : '<div class="empty-state">保存会议记录后显示在这里。</div>'}</div></section></div>`;
  }
  function weekRange(dateString) {
    const d = new Date(`${dateString}T12:00:00`); const day = (d.getDay() + 6) % 7;
    const start = new Date(d); start.setDate(d.getDate() - day); const end = new Date(start); end.setDate(start.getDate() + 6);
    return { start: localISODate(start), end: localISODate(end) };
  }
  function renderReport() {
    const chosen = document.querySelector('#report-date')?.value || localISODate();
    const { start, end } = weekRange(chosen);
    const done = state.tasks.filter(t => t.status === 'done').length;
    const due = state.tasks.filter(t => t.due && t.due >= start && t.due <= end);
    const open = state.tasks.filter(t => t.status !== 'done');
    const ratio = state.tasks.length ? Math.round(done / state.tasks.length * 100) : 0;
    return `<section class="page-heading"><div><span class="eyebrow">进度回顾</span><h1>筹备周报</h1><p>按所选日期所在周汇总春晚筹备进度与待跟进事项。</p></div></section><section class="panel"><div class="panel-title"><div><h2>选择报告周期</h2><p>周一至周日 · 日期采用此设备的本地日历</p></div></div><div class="toolbar"><label>该周任一日期<input id="report-date" type="date" value="${chosen}"></label><span class="tag">${prettyDate(start)} – ${prettyDate(end)}</span><button class="button button-dark" id="generate-report" type="button">生成周报</button></div></section><div id="report-output" class="report-grid"><article class="report-card"><span class="eyebrow">整体进度</span><div class="report-number">${done} / ${state.tasks.length}</div><p>任务已完成 · 总体完成率 ${ratio}%</p><div class="progress-track"><span style="width:${ratio}%"></span></div></article><article class="report-card"><span class="eyebrow">本周截止事项</span><div class="report-number">${due.length}</div><p>${due.length ? '截止日期落在本周的任务' : '本周没有已设置截止日期的任务'}</p></article><article class="report-card"><span class="eyebrow">待跟进</span><div class="report-number">${open.length}</div><p>未完成任务；高优先级 ${open.filter(t => t.priority === 'high').length} 项</p><ul class="report-list">${open.slice(0, 4).map(t => `<li><span>${esc(t.title)}</span><span>${STATUS[t.status]}</span></li>`).join('') || '<li><span>无未完成任务</span></li>'}</ul></article><article class="report-card"><span class="eyebrow">本周新增需求</span><div class="report-number">${state.intakes.filter(r => r.created >= start && r.created <= end).length}</div><p>按本地记录日期统计。纪要与任务不会自动同步到其他设备。</p></article></div>`;
  }
  function render() {
    const currentHash = location.hash || '#overview';
    if (currentHash !== lastHash) {
      const routeQuery = currentHash.split('?')[1];
      const fromHash = routeQuery?.match(/phase=([a-z]+)/)?.[1];
      if (currentHash.startsWith('#tasks')) boardFilters.phase = PHASES.some(p => p.id === fromHash) ? fromHash : 'all';
      lastHash = currentHash;
    }
    const route = currentHash.slice(1).split('?')[0] || 'overview';
    const views = { overview: ['筹备总览', renderOverview], schedule: ['活动流程', renderSchedule], tasks: ['待办看板', renderTasks], intake: ['需求提交', renderIntake], meetings: ['筹备纪要', renderMeetings], report: ['筹备周报', renderReport] };
    const view = views[route] || views.overview;
    titleEl.textContent = view[0]; document.title = `${view[0]} · UMCSSA 羊年春晚`;
    document.querySelectorAll('[data-route]').forEach(a => { a.classList.toggle('active', a.dataset.route === route); if (a.dataset.route === route) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    root.innerHTML = view[1](); updateWelcome();
  }
  function openTask(task) {
    const dialog = document.querySelector('#task-dialog');
    document.querySelector('#task-dialog-title').textContent = task ? '编辑待办' : '新增待办';
    document.querySelector('#task-id').value = task?.id || '';
    document.querySelector('#task-title').value = task?.title || '';
    document.querySelector('#task-phase').value = task?.phase || 'plan';
    document.querySelector('#task-group').innerHTML = GROUPS.map(g => `<option ${g === (task?.group || GROUPS[0]) ? 'selected' : ''}>${g}</option>`).join('');
    document.querySelector('#task-assignee').value = task?.assignee || '';
    document.querySelector('#task-due').value = task?.due || '';
    document.querySelector('#task-status').value = task?.status || 'todo';
    document.querySelector('#task-priority').value = task?.priority || 'normal';
    dialog.showModal();
  }
  function backup() {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data: state }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `umcssa-gala-backup-${localISODate()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); toast('已下载 JSON 备份文件。');
  }
  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result); const data = parsed.data || parsed;
        if (!Array.isArray(data.tasks) || !Array.isArray(data.intakes || [])) throw new Error('格式不匹配');
        state = { ...defaultState(), ...data, tasks: data.tasks, intakes: data.intakes || [], meetings: data.meetings || [] };
        persist(); render(); toast('备份已载入并保存到此设备。');
      } catch { toast('无法载入：文件不是有效的工作台 JSON 备份。'); }
    };
    reader.readAsText(file);
  }

  root.addEventListener('click', event => {
    const edit = event.target.closest('[data-edit-task]'); if (edit) return openTask(taskById(edit.dataset.editTask));
    if (event.target.closest('[data-new-task]')) return openTask(null);
    if (event.target.closest('#minutes-example')) {
      const form = document.querySelector('#minutes-form'); form.elements.meeting.value = '春晚执行组筹备会'; form.elements.notes.value = '待办：舞台导演｜确认走台顺序｜2027-01-10\n待办：前场志愿者组｜核对签到与引导点位｜2027-01-12\n待办：物资财务组｜更新奖品预算清单'; return;
    }
    if (event.target.closest('#generate-report')) { const output = document.querySelector('#report-output'); output.scrollIntoView({ behavior: 'smooth', block: 'start' }); toast('已根据本地工作区记录生成周报。'); return; }
    if (event.target.closest('#save-intake-record')) {
      if (pendingIntake) { state.intakes.push({ ...pendingIntake, created: localISODate() }); persist(); pendingIntake = null; render(); toast('需求分类建议已保存到提交记录。'); }
      return;
    }
    if (event.target.closest('#add-minute-tasks')) {
      const selected = meetingDraft.filter((_, i) => document.querySelector(`[data-minute-index="${i}"]`)?.checked);
      const phase = document.querySelector('#minutes-phase')?.value || 'ready';
      selected.forEach(item => state.tasks.push({ id: `task-${crypto.randomUUID()}`, title: item.title, phase, group: GROUPS.find(g => item.assignee.includes(g)) || '总控组', assignee: item.assignee, due: item.due, status: 'todo', priority: 'normal' }));
      const form = document.querySelector('#minutes-form'); const name = form.elements.meeting.value; const notes = form.elements.notes.value;
      state.meetings.push({ name, notes, phase, added: selected.length, created: new Date().toISOString() }); persist(); meetingDraft = []; render(); toast(`已加入 ${selected.length} 项行动任务。`); return;
    }
  });
  root.addEventListener('change', event => {
    const target = event.target;
    if (target.matches('[data-status-id]')) { const task = taskById(target.dataset.statusId); if (task) { task.status = target.value; persist(); render(); } return; }
    if (target.id === 'filter-phase') boardFilters.phase = target.value;
    if (target.id === 'filter-group') boardFilters.group = target.value;
    if (target.id === 'filter-person') boardFilters.person = target.value;
    if (target.id.startsWith('filter-')) { render(); return; }
    if (target.id === 'report-date') { render(); return; }
  });
  root.addEventListener('submit', event => {
    if (event.target.id === 'intake-form-local') {
      event.preventDefault(); const data = new FormData(event.target); const suggestion = classify(`${data.get('title')} ${data.get('description')}`);
      pendingIntake = { title: data.get('title').trim(), submitter: data.get('submitter').trim(), description: data.get('description').trim(), ...suggestion, created: localISODate() };
      document.querySelector('#intake-preview').innerHTML = `<div class="result-card"><h3>本地规则分类建议</h3><p><strong>建议阶段：</strong>${phaseName(pendingIntake.phase)}</p><p><strong>负责小组：</strong>${esc(pendingIntake.group)}</p><p><strong>匹配依据：</strong>${esc(pendingIntake.reason)}</p><button class="button button-outline" id="save-intake-record" type="button">保存提交记录</button></div>`;
    }
    if (event.target.id === 'minutes-form') {
      event.preventDefault(); const data = new FormData(event.target); const phase = data.get('phase');
      meetingDraft = parseMinutes(data.get('notes'));
      document.querySelector('#minutes-preview').innerHTML = `<div class="result-card"><h3>校对行动项</h3><p>${meetingDraft.length} 项可加入「${phaseName(phase)}」。取消勾选可跳过。</p><input type="hidden" id="minutes-phase" value="${esc(phase)}"><div class="action-list">${meetingDraft.map((item, i) => `<label class="action-row"><input type="checkbox" data-minute-index="${i}" checked><span><strong>${esc(item.title)}</strong><small>${item.assignee ? `负责人：${esc(item.assignee)}` : '待分配'}${item.due ? ` · 截止 ${esc(item.due)}` : ''}</small></span></label>`).join('')}</div><button class="button button-dark" id="add-minute-tasks" type="button" style="margin-top:11px">确认并加入待办</button></div>`;
    }
  });
  document.querySelector('#task-form').addEventListener('submit', event => {
    event.preventDefault(); const id = document.querySelector('#task-id').value;
    const value = { title: document.querySelector('#task-title').value.trim(), phase: document.querySelector('#task-phase').value, group: document.querySelector('#task-group').value, assignee: document.querySelector('#task-assignee').value.trim(), due: document.querySelector('#task-due').value, status: document.querySelector('#task-status').value, priority: document.querySelector('#task-priority').value };
    if (id) Object.assign(taskById(id), value); else state.tasks.push({ ...value, id: `task-${crypto.randomUUID()}` });
    persist(); document.querySelector('#task-dialog').close(); render(); toast(id ? '任务已更新。' : '已新增任务。');
  });
  document.querySelectorAll('[data-close-dialog]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  document.querySelector('#backup-button').addEventListener('click', () => document.querySelector('#backup-dialog').showModal());
  document.querySelector('#export-backup-button').addEventListener('click', () => { document.querySelector('#backup-dialog').close(); backup(); });
  document.querySelector('#restore-backup-button').addEventListener('click', () => { document.querySelector('#backup-dialog').close(); document.querySelector('#restore-file').click(); });
  document.querySelector('#restore-button').addEventListener('click', () => document.querySelector('#restore-file').click());
  document.querySelector('#restore-file').addEventListener('change', event => { if (event.target.files?.[0]) importBackup(event.target.files[0]); event.target.value = ''; });
  document.querySelector('#dismiss-first-run').addEventListener('click', () => { state.dismissedWelcome = true; persist(); updateWelcome(); });
  window.addEventListener('hashchange', render);
  render();
})();
