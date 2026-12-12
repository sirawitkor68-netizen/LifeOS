/* LifeOS tasks-form.js: quick add / edit pop-up. Type the name, tap the rest. */
window.TaskForm = (() => {
  'use strict';
  const { h } = UI;

  const DUE = [['today', '📅 Today'], ['tomorrow', '🌅 Tomorrow'], ['week', '🗓️ This week'], ['pick', '🔎 Pick date'], ['none', '♾️ No date']];
  const TIMES = [['', '🚫 No time'], ['09:00', '🌅 09:00'], ['13:00', '☀️ 13:00'], ['18:00', '🌇 18:00'], ['pick', '🕐 Pick time']];
  const short = (s) => (s.length > 22 ? s.slice(0, 21) + '…' : s);

  function choiceFor(date) {
    if (!date) return 'none';
    if (date === Tasks.dueFor('today')) return 'today';
    if (date === Tasks.dueFor('tomorrow')) return 'tomorrow';
    return 'pick';
  }
  function timeChoiceFor(time) {
    if (!time) return '';
    return TIMES.some((x) => x[0] === time) ? time : 'pick';
  }

  // opts: { task (to edit), choice (default due chip), questId, onDone(task) }
  function open(opts) {
    const o = opts || {};
    const t = o.task || null;
    const last = Store.settings().lastTaskType;
    const st = {
      title: t ? t.title : '',
      type: t ? t.type : (Tasks.TYPES[last] ? last : 'study'),
      choice: t ? choiceFor(t.dueDate) : (o.choice || 'today'),
      date: t ? t.dueDate : Tasks.dueFor(o.choice || 'today'),
      time: t ? t.dueTime : '',
      timeChoice: t ? timeChoiceFor(t.dueTime) : '',
      questId: t ? t.questId : (o.questId || '')
    };

    const chips = (list, current, onPick) => h('div', { class: 'btn-group' },
      list.map(([key, label]) => UI.chip(label, { active: current === key, onClick: () => onPick(key) })));
    const block = (label, ...kids) => h('div', {}, h('div', { class: 'form-label', text: label }), kids);

    const titleInput = h('input', {
      type: 'text', maxlength: 120, value: st.title, 'aria-label': 'Task name',
      placeholder: 'e.g. Fill in the scholarship form',
      onInput: (e) => { st.title = e.target.value; },
      onKeydown: (e) => { if (e.key === 'Enter') save(); }
    });
    const dynamic = h('div', { class: 'stack' });

    function pickDue(key) {
      st.choice = key;
      if (key === 'pick') { if (!st.date) st.date = Tasks.dueFor('today'); }
      else st.date = Tasks.dueFor(key);
      if (!st.date) { st.time = ''; st.timeChoice = ''; }
      draw();
    }
    function pickTime(key) {
      st.timeChoice = key;
      if (key !== 'pick') st.time = key;
      draw();
    }

    function draw() {
      const types = Object.entries(Tasks.TYPES).map(([k, v]) => [k, v.emoji + ' ' + v.label]);
      const quests = Quests.byStatus('active');
      dynamic.replaceChildren(
        block('What kind of task?', chips(types, st.type, (k) => { st.type = k; draw(); })),
        block('When?',
          chips(DUE, st.choice, pickDue),
          st.choice === 'pick'
            ? h('input', { type: 'date', value: st.date, 'aria-label': 'Pick a date', style: 'margin-top:10px', onChange: (e) => { st.date = e.target.value; draw(); } })
            : null),
        st.date
          ? block('What time? (optional)',
              chips(TIMES, st.timeChoice, pickTime),
              st.timeChoice === 'pick'
                ? h('input', { type: 'time', value: st.time, 'aria-label': 'Pick a time', style: 'margin-top:10px', onChange: (e) => { st.time = e.target.value; } })
                : null)
          : null,
        quests.length
          ? block('Part of a quest? (optional)',
              chips([['', '🚫 None'], ...quests.map((q) => [q.id, '⚔️ ' + short(q.title)])], st.questId, (k) => { st.questId = k; draw(); }))
          : null);
    }

    function save() {
      const data = { title: st.title, type: st.type, dueDate: st.date, dueTime: st.time, questId: st.questId };
      const res = t ? Tasks.update(t.id, data) : Tasks.add(data);
      if (!res.ok) { UI.toast(res.error, { tone: 'danger' }); return; }
      Store.saveSettings({ lastTaskType: st.type });
      m.close();
      UI.toast(t ? 'Saved' : '🌱 Task added', { tone: 'success' });
      if (o.onDone) o.onDone(res.task);
    }

    draw();
    const m = UI.modal({
      title: t ? 'Edit task' : 'New task',
      content: h('div', { class: 'stack' },
        block('What is it?', titleInput),
        dynamic),
      actions: [
        UI.button('Cancel', { onClick: () => m.close() }),
        UI.button(t ? 'Save' : 'Add task', { variant: 'primary', onClick: save })
      ]
    });
    if (!t) setTimeout(() => titleInput.focus(), 80);
  }

  return { open };
})();