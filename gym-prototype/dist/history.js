'use strict';
const GymHistory = (() => {
  const sessions = () => state.sessions || [];
  const active = () => sessions().find(s => !s.finishedAt);
  const visible = () => location.hash === '#history' && !program() && !Catalog.active();
  const dateLabel = value => new Date(value + 'T12:00:00').toLocaleDateString('ru', {day:'numeric', month:'long', year:'numeric'});
  const completed = s => s.exercises.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0);
  const results = e => e.sets.filter(x => x.done).map(x => `${x.reps} повт.${x.weight === '' ? '' : ` × ${x.weight} кг`}`).join(' · ');
  let timer = null;
  try { timer = JSON.parse(sessionStorage.getItem('gym-rest-timer') || 'null'); } catch {}

  function historyView() {
    const list = sessions().filter(s => s.finishedAt).sort((a,b) => Date.parse(b.startedAt)-Date.parse(a.startedAt));
    return `<div class="heading"><div><p class="eyebrow">ТВОИ РЕЗУЛЬТАТЫ</p><h1>История тренировок</h1><p>Сохранённые подходы, повторения и вес.</p></div></div>
      ${active() ? '<p class="session-resume"><a class="button" href="/gym">Продолжить тренировку</a></p>' : ''}
      ${list.length ? list.map(s => `<details class="panel session-record"><summary><strong>${esc(s.name)}</strong><span>${dateLabel(s.date)} · ${completed(s)} подходов</span></summary>
        <p class="helper">${esc(s.timezone)} · ${Math.max(0,Math.round((Date.parse(s.finishedAt)-Date.parse(s.startedAt))/60000))} мин.</p>
        ${s.exercises.map(e => `<section class="session-result"><h3>${esc(e.name)}</h3><p>${esc(results(e) || 'Без выполненных подходов')}</p>${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}</section>`).join('')}</details>`).join('') :
      '<section class="panel empty"><h2>Первая тренировка впереди</h2><p>Начни тренировку и сохрани выполненные подходы. Здесь останутся результаты.</p><br><a class="button" href="/gym">К тренировке</a></section>'}`;
  }

  function setField(key,value) {
    const weight = key === 'weight', label = weight ? 'Вес, кг' : 'Повторения';
    const step = weight ? 2.5 : 1, unit = weight ? 'вес на 2,5 кг' : 'число повторений на 1';
    return `<div class="set-field"><span>${label}</span>
      <button type="button" class="secondary" data-adjust="${-step}" aria-label="Уменьшить ${unit}">−</button>
      <input data-set-${key} aria-label="${label}" type="number" min="0" ${weight?'max="2000" step="0.25" placeholder="—" inputmode="decimal"':'max="1000" step="1" required inputmode="numeric"'} value="${esc(value)}">
      <button type="button" class="secondary" data-adjust="${step}" aria-label="Увеличить ${unit}">+</button></div>`;
  }
  function difference(set, previous) {
    if (!previous?.done) return '';
    const change = (a,b,unit) => a === b || a === '' || b === '' ? '' :
      (a > b ? '+' : '−') + Math.abs(a-b).toLocaleString('ru') + ' ' + unit;
    return [change(set.weight,previous.weight,'кг'),change(set.reps,previous.reps,'повт.')].filter(Boolean).join(' · ');
  }
  function compareSet(row) {
    const label = row.querySelector('.set-change');
    if (!label) return;
    const weight = row.querySelector('[data-set-weight]'), reps = row.querySelector('[data-set-reps]');
    const previous = {weight:label.dataset.weight === '' ? '' : Number(label.dataset.weight),reps:Number(label.dataset.reps),done:true};
    label.textContent = reps.validity.valid && weight.validity.valid ?
      difference({weight:weight.value === '' ? '' : Number(weight.value),reps:Number(reps.value)},previous) : '';
  }
  function setRow(set, index, previous) {
    return `<div class="session-set" role="group" aria-label="Подход ${index+1}"><div class="set-head"><strong>Подход ${index+1}</strong>
      <label class="set-done"><span>Готово</span><input data-set-done type="checkbox" ${set.done ? 'checked' : ''}></label></div>
      <div class="set-values">${setField('weight',set.weight)}${setField('reps',set.reps)}</div>
      ${previous?.done ? `<div class="set-change" data-weight="${esc(previous.weight)}" data-reps="${previous.reps}" aria-live="polite">${difference(set,previous)}</div>` : ''}</div>`;
  }

  function activeView() {
    const session = active();
    return `<div class="heading"><div><p class="eyebrow">ТРЕНИРОВКА ИДЁТ</p><h1>${esc(session.name)}</h1><p>${dateLabel(session.date)} · ${esc(session.timezone)}</p></div></div>
      <section class="panel rest-timer" aria-label="Таймер отдыха"><div><h2>Отдых</h2><output id="rest-time" aria-live="off">Готов к подходу</output><span id="rest-status" role="status"></span></div>
        <div class="toolbar"><button class="secondary" data-rest="60">1 мин</button><button class="secondary" data-rest="90">1:30</button><button class="secondary" data-rest="120">2 мин</button><button class="secondary" data-rest="0">Сбросить таймер</button></div></section>
      <form id="session-form" data-session-id="${session.id}">
      ${session.exercises.map(e => { const last = Workout.previous(sessions(),e.id,session); return `<section class="panel session-exercise" data-session-exercise="${e.id}"><h2>${esc(e.name)}</h2>
        ${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}<p class="helper">${last ? `В прошлый раз · ${dateLabel(last.date)} · ${esc(results(last.exercise))}` : 'Первый результат этого упражнения'}</p>
        ${last ? '<button type="button" class="secondary" data-repeat-sets>Как в прошлый раз</button>' : ''}
        <div class="session-sets">${e.sets.map((set,index)=>setRow(set,index,last?.exercise.sets[index])).join('')}</div><div class="toolbar"><button type="button" class="secondary" data-session-add-set>＋ Подход</button><button type="button" class="secondary" data-session-remove-set>Убрать последний подход</button></div></section>`; }).join('')}
      <p class="helper">Плановые значения подставлены для удобства. Отметь выполненные подходы и сохрани прогресс перед выходом.</p>
      <div class="toolbar session-controls"><button type="submit" value="save">Сохранить прогресс</button><button type="submit" value="finish">Завершить тренировку</button><button type="button" class="secondary" data-session-discard>Отменить тренировку</button></div></form>`;
  }

  async function start() {
    if (gymStore.busy || gymStore.pending) return;
    if (active()) { navigate('/gym'); return; }
    const day = current();
    if (!day?.exercises.length) return;
    if (sessions().length >= 1000) { notify('Достигнут лимит: 1000 тренировок. Сначала выгрузи резервную копию.'); return; }
    const session = Workout.start(day);
    state.sessions = [...sessions(),session];
    if (await save()) { navigate('/gym'); notify('Тренировка начата'); }
  }

  function readForm(form) {
    const session = structuredClone(active());
    if (!session || session.id !== form.dataset.sessionId) throw Error('Тренировка изменилась. Открой её заново.');
    session.exercises.forEach(e => {
      const section = [...form.querySelectorAll('[data-session-exercise]')].find(el => el.dataset.sessionExercise === e.id);
      e.sets = [...section.querySelectorAll('.session-set')].map(row => ({reps:Number(row.querySelector('[data-set-reps]').value),
        weight:row.querySelector('[data-set-weight]').value === '' ? '' : Number(row.querySelector('[data-set-weight]').value),done:row.querySelector('[data-set-done]').checked}));
    });
    if (session.exercises.some(e => e.sets.some(s => s.done && s.reps === 0))) throw Error('Укажи повторения в выполненных подходах.');
    return session;
  }

  async function storeSession(session, finish) {
    if (gymStore.busy || gymStore.pending) return;
    if (finish) session.finishedAt = new Date().toISOString();
    state.sessions = sessions().map(s => s.id === session.id ? session : s);
    if (!await save()) return;
    dirty = false;
    if (finish) { setTimer(0); navigate('/gym/#history'); notify('Тренировка сохранена в истории'); }
    else { render(); notify('Прогресс сохранён'); }
  }

  function setTimer(seconds) {
    timer = seconds && active() ? {session:active().id,endsAt:Date.now()+seconds*1000} : null;
    try { if (timer) sessionStorage.setItem('gym-rest-timer',JSON.stringify(timer)); else sessionStorage.removeItem('gym-rest-timer'); } catch {}
    updateTimer();
  }
  function updateTimer() {
    const output = document.querySelector('#rest-time');
    if (!output) return;
    const seconds = timer?.session === active()?.id ? Math.max(0,Math.ceil((timer.endsAt-Date.now())/1000)) : null;
    output.textContent = seconds === null ? 'Готов к подходу' : seconds ? `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}` : 'Отдых окончен';
    const status = document.querySelector('#rest-status'), message = seconds === 0 ? 'Можно начинать следующий подход.' : '';
    if (status.textContent !== message) status.textContent = message;
  }
  setInterval(updateTimer,1000);
  document.addEventListener('visibilitychange',updateTimer);
  document.addEventListener('input',event => {
    if (event.target.closest('#session-form')) dirty = true;
    const row = event.target.closest('.session-set');
    if (row) compareSet(row);
  });
  document.addEventListener('change',event => {if(event.target.closest('#session-form'))dirty=true;});
  document.addEventListener('submit',event => {
    if (event.target.id !== 'session-form') return;
    event.preventDefault();
    let session;
    try { session = readForm(event.target); } catch (error) { notify(error.message); return; }
    const finish = event.submitter?.value === 'finish';
    if (finish && session.exercises.some(e => e.sets.some(s => !s.done))) {
      confirmAction('Завершить тренировку?', 'Неотмеченные подходы останутся невыполненными.', 'Завершить', () => storeSession(session,true));
    } else storeSession(session,finish);
  });
  document.addEventListener('click',event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.hasAttribute('data-session-start')) withDiscard(start);
    if (button.hasAttribute('data-rest')) setTimer(Number(button.dataset.rest));
    if (button.hasAttribute('data-session-discard')) confirmAction('Отменить тренировку?', 'Записанные подходы этой незавершённой тренировки будут удалены. История и программа останутся.', 'Отменить тренировку', async () => {
      const id = active()?.id;
      state.sessions = sessions().filter(s => s.id !== id);
      if (await save()) {dirty=false;setTimer(0);render();}
    });
    const section = button.closest('[data-session-exercise]');
    if (section && button.hasAttribute('data-adjust')) {
      const input = button.closest('.set-field').querySelector('input');
      const delta = Number(button.dataset.adjust);
      if (input.value === '' && delta < 0) return;
      input.value = Math.max(0, Math.min(Number(input.max), Number(input.value) + delta));
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    if (section && button.hasAttribute('data-repeat-sets')) {
      const last = Workout.previous(sessions(), section.dataset.sessionExercise, active());
      let copied = 0;
      section.querySelectorAll('.session-set').forEach((row,index) => {
        const set = last?.exercise.sets[index];
        if (!set?.done || row.querySelector('[data-set-done]').checked) return;
        row.querySelector('[data-set-reps]').value = set.reps;
        row.querySelector('[data-set-weight]').value = set.weight;
        compareSet(row);
        copied++;
      });
      if (copied) dirty = true;
      notify(copied ? 'Подставлены прошлые результаты. Подходов: ' + copied : 'Нет подходов для переноса');
    }
    if (section && button.hasAttribute('data-session-add-set')) {
      const rows = section.querySelectorAll('.session-set');
      if (rows.length >= 50) { notify('Не больше 50 подходов в упражнении'); return; }
      const last = rows[rows.length-1];
      const previous = Workout.previous(sessions(),section.dataset.sessionExercise,active());
      const weight = last.querySelector('[data-set-weight]').value;
      section.querySelector('.session-sets').insertAdjacentHTML('beforeend',setRow({reps:Number(last.querySelector('[data-set-reps]').value),weight:weight === '' ? '' : Number(weight),done:false},rows.length,previous?.exercise.sets[rows.length]));
      dirty=true;
    }
    if (section && button.hasAttribute('data-session-remove-set')) {
      const rows = section.querySelectorAll('.session-set');
      if (rows.length <= 1) return;
      const remove = () => {rows[rows.length-1].remove();dirty=true;};
      if (rows[rows.length-1].querySelector('[data-set-done]').checked) confirmAction('Убрать выполненный подход?', 'Его результат будет удалён из текущей тренировки.', 'Убрать подход',remove);
      else remove();
    }
  });
  return {active,visible,historyView,activeView,updateTimer};
})();
