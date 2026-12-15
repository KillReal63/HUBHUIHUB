/* Today is the default home. The classic dashboard remains available in the menu. */
(() => {
  'use strict';
  const views = {timeline:'Лента', sections:'Разделы', now:'Сейчас'};
  const key = 'my-day-home-view';
  const query = new URLSearchParams(location.search);
  let view = query.get('view');
  try {
    if (view === 'classic' || Object.hasOwn(views,view)) localStorage.setItem(key,view);
    else view = localStorage.getItem(key);
  } catch {}
  const find = selector => document.querySelector(selector);
  if (view === 'classic') {
    const link = document.createElement('a');
    link.className = 'day-entry';
    link.href = '/?view=timeline';
    link.textContent = 'Открыть «Сегодня» →';
    find('main nav').after(link);
    return;
  }
  if (!Object.hasOwn(views,view)) view = 'timeline';
  const names = {tasks:'Дела', state:'Лекарства', gym:'Тренировка', food:'Питание', watch:'Что посмотреть', shopping:'Покупки'};
  const modules = ['tasks','state','gym','food','watch'];
  const paths = {
    menu:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    refresh:'M20 11a8 8 0 1 0-2 6 M20 4v7h-7',
    tasks:'M9 5h6v4H9z M8 7H5v14h14V7h-3 M9 15l2 2 4-5',
    state:'M4.6 11.6l7-7a5.5 5.5 0 0 1 7.8 7.8l-7 7a5.5 5.5 0 0 1-7.8-7.8z M8 8l8 8',
    gym:'M2 10v4m3-8v12m3-10v8m0-4h8m0-4v8m3-10v12m3-8v4',
    food:'M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 2-4 5-4 10h4m0-10v18',
    shopping:'M3 8h18l-2 13H5z M8 10V7a4 4 0 0 1 8 0v3',
    watch:'M4 5h16v14H4z M10 9l5 3-5 3z',
    check:'M5 12l5 5 9-10', arrow:'m9 6 6 6-6 6', close:'M6 6l12 12M18 6 6 18'
  };
  function icon(id) {
    return '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
  }
  function el(tag,cls,text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function button(label,cls,action) {
    const b = el('button',cls,label);
    b.type = 'button';
    b.onclick = action;
    return b;
  }
  function link(href,cls,title) {
    const a = el('a',cls,title);
    a.href = href;
    return a;
  }
  const main = find('main'), menu = el('dialog','app-settings-dialog day-menu');
  menu.setAttribute('aria-labelledby','day-menu-title');
  menu.innerHTML = '<div class="app-dialog-head"><h2 id="day-menu-title">Приложения</h2><button type="button" aria-label="Закрыть меню">'+icon('close')+'</button></div>';
  menu.querySelector('button').onclick = () => menu.close();
  menu.addEventListener('click',event => { if (event.target.closest('a')) menu.close(); });
  const nav = find('main nav');
  for (const a of nav.querySelectorAll('a')) {
    const app = a.pathname.split('/')[1];
    a.querySelector('.mark').innerHTML = icon(app === 'vovrema' ? 'state' : app);
    a.lastElementChild.innerHTML = icon('arrow');
  }
  menu.append(nav,link('/?view=classic','day-entry','Классическая главная'));
  document.body.append(menu);
  const menuButton = button('Меню','day-menu-open',() => menu.showModal());
  menuButton.insertAdjacentHTML('afterbegin',icon('menu'));
  menuButton.setAttribute('aria-haspopup','dialog');
  find('.app-identity').replaceChildren(menuButton);
  find('#hub-settings').append(find('#logout'));
  const update = button('','app-settings-button',() => refresh(true));
  update.setAttribute('aria-label','Обновить');
  update.innerHTML = icon('refresh');
  find('.hub-header-actions').prepend(update);
  find('.intro').remove();
  document.documentElement.dataset.dayView = view;
  main.innerHTML = `<div class="day-heading"><div><p id="today"></p><h1>Сегодня</h1></div>
    <div class="day-score" hidden><svg viewBox="0 0 96 54" aria-hidden="true"><path d="M5 49a43 43 0 0 1 86 0" pathLength="100"/><path d="M5 49a43 43 0 0 1 86 0" pathLength="100"/></svg><strong></strong><small>выполнено</small></div></div>
    <div class="day-tabs" role="group" aria-label="Вид главной"></div>
    <div class="day-status" role="status"></div><div class="day-content"></div>`;
  const tabs = find('.day-tabs'), content = find('.day-content'), status = find('.day-status');
  let noticeTimer;
  function notice(message) {
    clearTimeout(noticeTimer);
    status.textContent = message;
    noticeTimer = setTimeout(() => { status.textContent = ''; },4000);
  }
  for (const [id,label] of Object.entries(views)) {
    const b = button(label,'',() => {
      if (view === id) return;
      view = id;
      expanded.clear();
      document.documentElement.dataset.dayView = view;
      try { localStorage.setItem(key,view); } catch {}
      const url = new URL(location.href);
      url.searchParams.set('view',view);
      history.replaceState(null,'',url);
      selectView();
      render();
    });
    b.dataset.view = id;
    tabs.append(b);
  }
  function selectView() {
    for (const b of tabs.children) b.setAttribute('aria-pressed',String(b.dataset.view === view));
  }
  selectView();

  const records = new Map(), errors = new Set(), expanded = new Map();
  let active = false, generation = 0, controller, saving = false;
  const state = name => records.get(name)?.state;
  function setSession(value) {
    if (active === value) return;
    generation++;
    active = value;
    controller?.abort();
    controller = null;
    saving = false;
    content.inert = false;
    menuButton.hidden = update.hidden = !value;
    if (menu.open) menu.close();
    records.clear();
    errors.clear();
    expanded.clear();
    status.replaceChildren();
    content.replaceChildren();
    find('.day-score').hidden = true;
    if (value) refresh(true);
  }
  menuButton.hidden = update.hidden = true;
  async function request(name,signal,body) {
    const response = await fetch('/api/'+name,{cache:'no-store',credentials:'same-origin',signal,
      ...(body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {})});
    if (response.status === 401) throw Object.assign(Error(),{status:401});
    const result = await response.json();
    if (!response.ok) throw Object.assign(Error(result.error),{status:response.status});
    return result;
  }
  async function refresh(manual=false) {
    if (!active || saving || controller || document.hidden || find('dialog[open]')) return;
    controller = new AbortController();
    const signal = controller.signal;
    update.disabled = true;
    if (manual) status.textContent = '';
    if (!records.size) content.innerHTML = HubSkeleton.html('day');
    const loaded = await Promise.all(modules.map(async name => {
      try { return [name,await request(name,signal)]; }
      catch (error) {
        if (!signal.aborted && error.status === 401) window.hubSessionExpired();
        return [name,null];
      }
    }));
    if (signal.aborted) return;
    controller = null;
    update.disabled = false;
    let changed = errors.size > 0;
    errors.clear();
    for (const [name,data] of loaded) {
      if (data) {
        if (records.get(name)?.version !== data.version) changed = true;
        records.set(name,data);
      }
      else { records.delete(name); errors.add(name); }
    }
    if (manual || changed || errors.size || content.dataset.minute !== String(Math.floor(Date.now()/60000))) render();
  }

  // Never apply a stale read over a save. If delivery is uncertain, read back
  // the server version before allowing another action on this module.
  async function save(name,mutate,message) {
    if (!active || saving || !records.has(name)) return;
    const run = generation;
    const {state:before,version} = records.get(name);
    controller?.abort();
    controller = null;
    saving = content.inert = update.disabled = true;
    clearTimeout(noticeTimer);
    status.textContent = 'Сохраняем…';
    let reload = false;
    try {
      const next = structuredClone(before);
      const payload = mutate(next) || {state:next};
      const versioned = ['gym','watch','food'].includes(name);
      const body = {...payload,version,...(versioned ? {operation:crypto.randomUUID()} : {})};
      const result = await request(name,undefined,body);
      if (run !== generation) return;
      records.set(name,{version:result.version,state:result.state || next});
      notice(message);
      render();
    } catch (error) {
      if (run !== generation) return;
      if (error.status === 401) return window.hubSessionExpired();
      notice(error.status === 409 ? 'Запись изменилась на другом устройстве. Проверь обновлённые данные.' :
        error.status && error.status < 500 ? error.message : 'Ответ не получен. Проверь отметку после обновления.');
      records.delete(name);
      errors.add(name);
      render();
      reload = true;
    } finally {
      if (run === generation) {
        saving = content.inert = update.disabled = false;
        if (reload) refresh();
      }
    }
  }

  function toggle(row) {
    save(row.kind,next => {
      if (row.kind === 'tasks') {
        if (row.done) delete next.done[row.id];
        else next.done[row.id] = new Date().toISOString();
      } else {
        next.fixed ??= {};
        if (row.done) { delete next.taken[row.id]; delete next.fixed[row.id]; }
        else { next.taken[row.id] = new Date().toISOString(); next.fixed[row.id] = row.moment; }
      }
    },row.done ? 'Отметка снята' : row.kind === 'tasks' ? 'Дело выполнено' : 'Приём отмечен');
  }
  function check(title,done,action) {
    const b = button('','day-check',action);
    b.setAttribute('aria-label',title);
    b.setAttribute('aria-pressed',String(done));
    b.innerHTML = '<span>'+icon('check')+'</span>';
    return b;
  }
  function fold(id,title,count,open=false,kind='') {
    const d = el('details','day-fold');
    d.open = expanded.get(id) ?? open;
    d.ontoggle = () => { if (d.isConnected) expanded.set(id,d.open); };
    const summary = el('summary');
    if (kind) summary.innerHTML = icon(kind);
    summary.append(el('strong','',title),el('span','day-count',count));
    summary.insertAdjacentHTML('beforeend',icon('arrow'));
    d.append(summary);
    return d;
  }
  function checklist(row) {
    const checked = row.task.subtaskDone?.[row.original] || [];
    const d = fold('sub-'+row.id,'Шаги',checked.length+' / '+row.task.subtasks.length);
    d.classList.add('day-steps');
    for (const item of row.task.subtasks) {
      const done = checked.includes(item.id);
      const b = button(item.title,'day-step',() => save('tasks',next => {
        const task = next.tasks.find(t => t.id === row.task.id);
        const marks = new Set(checked);
        if (done) marks.delete(item.id); else marks.add(item.id);
        task.subtaskDone ??= {};
        if (marks.size) task.subtaskDone[row.original] = [...marks];
        else delete task.subtaskDone[row.original];
      },done ? 'Отметка снята' : 'Шаг выполнен'));
      b.setAttribute('aria-pressed',String(done));
      b.insertAdjacentHTML('afterbegin','<span>'+icon('check')+'</span>');
      d.append(b);
    }
    return d;
  }

  function eventRow(row,focus=false) {
    const box = el('article','day-event'+(row.done?' is-done':'')+(focus?' day-focus':''));
    box.dataset.event = row.id;
    const line = el('div','day-line');
    const time = el('time','',row.time);
    const copy = link(row.href,'day-copy');
    const meta = [row.kind === 'state' ? 'Приём' : 'Дело',row.dose,row.meal,row.zone].filter(Boolean).join(' · ');
    copy.append(el('strong','',row.title),el('small','',meta));
    const action = row.kind === 'tasks' ? 'Выполнить' : 'Отметить приём';
    if (focus) {
      const tagline = el('div','day-tag',row.order < 0 ? 'Время прошло' : row.order === 0 ? 'Сейчас' : 'Ближайшее');
      tagline.insertAdjacentHTML('afterbegin',icon(row.kind));
      line.append(tagline,time,copy);
    } else {
      line.append(time,copy,check((row.done?'Снять отметку':action)+' · '+row.title+' · '+row.time,row.done,() => toggle(row)));
    }
    box.append(line);
    if (!row.done && row.task?.subtasks?.length) box.append(checklist(row));
    if (focus) box.append(button(action,'day-primary',() => toggle(row)));
    return box;
  }
  function group(title) {
    const section = el('section','day-block');
    section.append(el('h2','day-label',title));
    return section;
  }
  function renderSchedule(rows) {
    const todo = rows.filter(r => !r.done), done = rows.filter(r => r.done);
    const score = find('.day-score');
    score.hidden = !rows.length || errors.has('tasks') || errors.has('state');
    score.title = 'Дела и приёмы по расписанию';
    score.querySelector('strong').textContent = done.length+' / '+rows.length;
    score.querySelector('path:last-child').setAttribute('stroke-dasharray',(done.length/(rows.length||1)*100)+' 100');
    if (!todo.length && !errors.has('tasks') && !errors.has('state')) {
      const empty = el('section','day-empty');
      empty.append(el('h2','',done.length?'Всё по расписанию выполнено':'Расписание свободно'),
        link('/tasks/','','Открыть дела →'));
      content.append(empty);
    }
    if (view === 'sections') {
      for (const name of ['tasks','state']) {
        const list = rows.filter(r => r.kind === name);
        if (!list.length) continue;
        const section = fold(name,names[name],list.filter(r=>r.done).length+' / '+list.length,true,name);
        for (const r of list) section.append(eventRow(r));
        content.append(section);
      }
      return;
    }
    if (view === 'now' && todo.length) {
      const next = todo.find(r => r.order >= 0) || todo.at(-1);
      content.append(eventRow(next,true));
      todo.splice(todo.indexOf(next),1);
    }
    if (todo.length) {
      const list = group(view === 'now' ? 'Остальное на сегодня' : 'Расписание');
      for (const row of todo) list.append(eventRow(row));
      content.append(list);
    }
    if (done.length) {
      const completed = fold('done','Выполнено',done.length);
      for (const row of done) completed.append(eventRow(row));
      content.append(completed);
    }
  }
  function itemRow(title,meta,href,action) {
    const row = el('div','day-item'), copy = link(href,'day-copy');
    copy.append(el('strong','',title));
    if (meta) copy.append(el('small','',meta));
    row.append(copy);
    if (action) row.append(action);
    return row;
  }
  function gymPanel(gym) {
    const activeSession = gym.sessions?.find(s => !s.finishedAt);
    const day = gym.days.find(d => d.id === gym.selected) || gym.days[0];
    if (!activeSession && !day?.exercises.length) return;
    if (!activeSession) {
      const completed = gym.sessions?.some(s => s.dayId === day.id && s.finishedAt && s.date === TaskSchedule.dayAt(Intl.DateTimeFormat().resolvedOptions().timeZone));
      const section = fold('gym',names.gym,completed ? 'Завершена' : day.exercises.length+' упр.',!completed && view !== 'now','gym');
      const start = button(completed?'Ещё раз':'Начать','day-action',() => {
        if (gym.sessions?.length >= 1000) { notice('Достигнут лимит тренировок.'); return; }
        expanded.set('gym',true);
        save('gym',next => {
          next.sessions ??= [];
          next.sessions.push(Workout.start(day));
        },'Тренировка начата');
      });
      section.append(itemRow(day.name,'Выбранный день','/gym/?day='+encodeURIComponent(day.id),start));
      return section;
    }
    const sets = activeSession.exercises.flatMap(e => e.sets);
    const count = sets.filter(s => s.done).length;
    const section = fold('gym',names.gym,count+' / '+sets.length,true,'gym');
    section.append(itemRow(activeSession.name,'Изменить вес и повторы →','/gym/'));
    for (const exercise of activeSession.exercises) {
      const block = el('div','day-lift');
      block.append(el('strong','',exercise.name));
      exercise.sets.forEach((set,index) => {
        const label = 'Подход '+(index+1);
        const info = set.reps+' повт.'+(set.weight === '' ? '' : ' × '+set.weight+' кг');
        const b = check(exercise.name+' · '+label,set.done,() => {
          if (!set.done && !set.reps) { notice('Укажи повторы в тренировке.'); return; }
          save('gym',next => {
            const session = next.sessions.find(s => s.id === activeSession.id);
            session.exercises.find(e => e.id === exercise.id).sets[index].done = !set.done;
          },set.done ? 'Отметка снята' : 'Подход сохранён');
        });
        block.append(itemRow(label,info,'/gym/',b));
      });
      section.append(block);
    }
    section.append(button('Завершить тренировку','day-action',() => {
      if (!confirm(count === sets.length ? 'Сохранить тренировку в истории?' : 'Завершить тренировку? Неотмеченные подходы останутся невыполненными.')) return;
      expanded.set('gym',false);
      save('gym',next => {
        next.sessions.find(s => s.id === activeSession.id).finishedAt = new Date().toISOString();
      },'Тренировка сохранена в истории');
    }));
    return section;
  }
  function renderExtras({menu:plans=[],expiry=[]}) {
    const extras = group('Без времени');
    const gym = state('gym') && gymPanel(state('gym'));
    if (gym) extras.append(gym);
    const food = state('food');
    if (plans.length || expiry.length) {
      const section = fold('food',names.food,plans.length ? 'Меню' : 'Запасы',view === 'sections','food');
      for (const plan of plans) {
        const entry = food.plans.find(p => p.id === plan.id);
        const recipe = food.recipes.find(r => r.id === entry.recipeId);
        const recorded = food.meals.some(m => m.date === entry.date && m.name === recipe.name && m.kind === recipe.kind);
        const action = button(recorded?'Ещё раз':'В дневник','day-action',() => {
          if (!confirm((recorded?'Такое блюдо уже есть в дневнике. Добавить ещё':'Записать в дневник')+' «'+recipe.name+'»? Одна запись без списания запасов.')) return;
          save('food',next => {
            next.meals.push({id:crypto.randomUUID(),date:entry.date,time:new Date().toTimeString().slice(0,5),
              name:recipe.name,kind:recipe.kind,note:recipe.note,kcal:recipe.kcal,consumed:null});
          },'Добавлено в дневник');
        });
        section.append(itemRow(plan.title,recorded?'Есть в дневнике':plan.meta,plan.href,action));
      }
      if (expiry.length) section.append(el('h3','day-label','Использовать первым'));
      for (const stock of expiry) section.append(itemRow(stock.title,stock.meta,stock.href));
      extras.append(section);
    }
    const items = food?.manualShopping || [];
    if (items.length) {
      const list = fold('shopping',names.shopping,items.filter(i => i.done).length+' / '+items.length,view === 'sections','shopping');
      for (const i of items) {
        list.append(itemRow(i.name,'','/shopping/',check(i.name,i.done,() =>
          save('food',() => ({command:'shopping-check',item:i.id,done:!i.done}),i.done?'Отметка снята':'Покупка отмечена'))));
      }
      extras.append(list);
    }
    const films = state('watch')?.items || [];
    if (films.length) {
      const list = fold('watch',names.watch,films.filter(i => !i.watched).length,false,'watch');
      const kinds = {film:'Фильм',series:'Сериал',other:'Другое'};
      for (const i of films.filter(i => !i.watched)) {
        list.append(itemRow(i.title,kinds[i.kind],'/watch/',check('Просмотрено · '+i.title,false,() =>
          save('watch',next => { next.items.find(f => f.id === i.id).watched = true; },'Перенесено в просмотренные'))));
      }
      list.append(link('/watch/','day-entry','Просмотренные и весь список →'));
      extras.append(list);
    }
    if (extras.children.length > 1) {
      if (view === 'sections') extras.firstElementChild.remove();
      content.append(extras);
    }
  }
  function render() {
    if (!active || (!records.size && !errors.size)) return;
    const now = new Date();
    find('#today').textContent = now.toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long'});
    content.replaceChildren();
    content.dataset.minute = String(Math.floor(now.getTime()/60000));
    for (const name of errors) {
      const error = el('div','day-error',names[name]+' · Не удалось загрузить');
      error.append(button('Повторить','',() => refresh(true)));
      content.append(error);
    }
    const build = name => state(name) ? HubTodayLogic.build(name,state(name),now,undefined,true) : {};
    const rows = [...(build('tasks').tasks || []),...(build('state').medicine || [])].sort((a,b) => a.order-b.order);
    renderSchedule(rows);
    renderExtras(build('food'));
  }
  window.HubToday = {setSession,refresh,loadingView:'day'};
  window.addEventListener('focus',() => refresh());
  window.addEventListener('pageshow',event => { if (event.persisted) refresh(true); });
  document.addEventListener('visibilitychange',() => { if (!document.hidden) refresh(); });
  setInterval(() => refresh(),30000);
})();
