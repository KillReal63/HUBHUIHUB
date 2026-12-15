"""Sample day for preview-local.py --demo. Only writes to its disposable loopback server."""
import datetime as dt
import http.client
import json
import uuid
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo


def populate(origin, token):
    url = urlsplit(origin)
    if url.hostname != '127.0.0.1':
        raise ValueError('Local preview only')

    def request(name, payload=None):
        connection = http.client.HTTPConnection('127.0.0.1', url.port, timeout=10)
        try:
            headers = {'Origin': origin, 'Cookie': 'session=' + token, 'Content-Type': 'application/json'}
            connection.request('POST' if payload else 'GET', '/api/' + name,
                               json.dumps(payload) if payload else None, headers)
            response = connection.getresponse()
            result = json.loads(response.read())
            if response.status != 200:
                raise RuntimeError(name, response.status, result.get('error'))
            return result
        finally:
            connection.close()

    def save(module, **payload):
        payload['version'] = request(module)['version']
        if module in ('food', 'gym', 'watch'):
            payload['operation'] = str(uuid.uuid4())
        request(module, payload)

    zone = 'Asia/Dubai'
    now = dt.datetime.now(ZoneInfo(zone))
    today = now.date().isoformat()
    last = now - dt.timedelta(days=3)
    start = last.date().isoformat()

    def task(key, title, time):
        return dict(id=key, title=title, time=time, note='', date=start, days=[], repeat='daily', timezone=zone)

    errands = task('order', 'Забрать заказ', '13:30')
    errands['subtasks'] = [dict(id='code', title='Найти код выдачи'), dict(id='pickup', title='Проверить комплект')]
    tasks = [task('morning', 'Полить растения', '08:00'), errands,
             task('walk', 'Прогуляться у воды', '17:45'), task('call', 'Позвонить домой', '19:30')]
    save('tasks', state=dict(tasks=tasks, done={'morning|' + today: now.isoformat()}))
    medicine = dict(id='example', name='Витамины', dose='1', category='pill', meal='during', note='', start=start, end='',
                    days=list(range(7)), times=['09:00', '21:00'])
    save('state', state=dict(meds=[medicine], taken={}, skipped={}, fixed={}))
    exercises = [dict(id='pull', name='Тяга блока', group='back', sets=3, reps=10, weight=30, note=''),
                 dict(id='press', name='Жим гантелей', group='chest', sets=2, reps=8, weight=12, note='')]
    day = dict(id='day-one', name='Спина и грудь', weekday=None, groups=['back', 'chest'], exercises=exercises)
    exercise = dict(id='pull', name='Тяга блока', group='back', note='',
                    sets=[dict(reps=n, weight=32.5, done=True) for n in (12, 11, 10)])
    session = dict(id='last', dayId=day['id'], name=day['name'], date=start, timezone=zone,
                   startedAt=last.isoformat(), finishedAt=(last+dt.timedelta(minutes=35)).isoformat(),
                   exercises=[exercise])
    gym = request('gym')['state']
    gym.update(days=[day], selected=day['id'], sessions=[session])
    save('gym', state=gym)
    food = request('food')['state']
    food.update(recipes=[dict(id='soup', name='Тыквенный суп', kind='Обед', note='', kcal=None, ingredients=[])],
                plans=[dict(id='lunch', recipeId='soup', date=today, servings=1)])
    save('food', state=food)
    for name in ['Хлеб', 'Помидоры', 'Оливковое масло']:
        save('food', command='shopping-add', name=name)
    save('watch', state=dict(items=[dict(id='movie', title='Тайная жизнь Уолтера Митти',
                                         kind='film', note='', url='', watched=False)]))
