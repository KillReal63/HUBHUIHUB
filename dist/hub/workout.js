/* A session is an independent snapshot, whether started in Today or in the gym. */
const Workout = (() => {
  function start(day, now = new Date()) {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const date = new Intl.DateTimeFormat('sv-SE', {timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
    return {id:crypto.randomUUID(),dayId:day.id,name:day.name,date,timezone,startedAt:now.toISOString(),finishedAt:null,
      exercises:day.exercises.map(e => ({id:e.id,name:e.name,group:e.group,note:e.note || '',
        sets:Array.from({length:e.sets}, () => ({reps:e.reps,weight:e.weight,done:false}))}))};
  }

  function previous(sessions, exerciseId, session) {
    const last = sessions.filter(s => s.finishedAt && s.id !== session.id && Date.parse(s.startedAt) < Date.parse(session.startedAt))
      .sort((a,b) => Date.parse(b.startedAt)-Date.parse(a.startedAt))
      .find(s => s.exercises.some(e => e.id === exerciseId && e.sets.some(x => x.done)));
    if (last) return {date:last.date, exercise:last.exercises.find(e => e.id === exerciseId)};
  }
  return {start,previous};
})();
